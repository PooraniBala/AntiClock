import fs from 'fs';
import { parse } from 'csv-parse';
import { importQueue } from '../../../config/queues';
import { createLead, detectDuplicate } from '../lead.service';
import { LeadSource } from '../lead.types';

interface CsvRow {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  company_name: string;
  job_title?: string;
}

importQueue.process(async (job) => {
  const { filePath, actorId } = job.data as { filePath: string; actorId: string };

  let imported = 0;
  let duplicates = 0;
  const errors: { row: number; reason: string }[] = [];

  const rows: CsvRow[] = await new Promise((resolve, reject) => {
    const results: CsvRow[] = [];
    fs.createReadStream(filePath)
      .pipe(parse({ columns: true, skip_empty_lines: true }))
      .on('data', (row: CsvRow) => results.push(row))
      .on('end', () => resolve(results))
      .on('error', reject);
  });

  await job.progress({ total_rows: rows.length, imported: 0, duplicates: 0, errors: 0 });

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    try {
      if (!row.email || !row.company_name || !row.first_name || !row.last_name) {
        errors.push({ row: i + 2, reason: 'Missing required fields: first_name, last_name, email, company_name' });
        continue;
      }

      const dup = await detectDuplicate(row.email, row.phone);
      if (dup) {
        duplicates++;
        continue;
      }

      await createLead({
        first_name: row.first_name,
        last_name: row.last_name,
        email: row.email,
        phone: row.phone,
        company_name: row.company_name,
        job_title: row.job_title,
        lead_source: LeadSource.LINKEDIN,
      }, actorId);

      imported++;
    } catch {
      errors.push({ row: i + 2, reason: 'Processing error' });
    }

    if (i % 100 === 0) {
      await job.progress({ total_rows: rows.length, imported, duplicates, errors: errors.length });
    }
  }

  // Store error report (simplified — use Redis or DB in production)
  const reportKey = `import-errors-${job.id}`;
  job.data.errorReport = { key: reportKey, errors };

  await job.progress({ total_rows: rows.length, imported, duplicates, errors: errors.length });
  fs.unlink(filePath, () => null);

  return { total_rows: rows.length, imported, duplicates, errors: errors.length };
});
