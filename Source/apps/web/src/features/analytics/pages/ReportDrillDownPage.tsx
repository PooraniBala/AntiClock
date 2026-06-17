/**
 * Report Drill-Down Page (ANLY-12)
 * Navigated to from chart element clicks — shows filtered record list.
 */
import React from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useReport } from '../hooks/use-analytics';

export function ReportDrillDownPage(): React.ReactElement {
  const { reportName } = useParams<{ reportName: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const filter = searchParams.get('filter');

  const { data, isLoading, isError } = useReport(reportName ?? '');

  const title = (reportName ?? '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <PageShell
      title={title}
      subtitle={filter ? `Filtered by: ${filter}` : 'Full report data'}
    >
      <div className="mb-4">
        <button className="btn btn-sm btn-ghost" onClick={() => navigate(-1)}>
          ← Back
        </button>
      </div>

      {isLoading && <div className="text-center py-12 text-gray-400">Loading report...</div>}
      {isError && <div className="alert alert-error">Failed to load report.</div>}

      {data && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <pre className="text-xs text-gray-600 overflow-auto max-h-[600px] whitespace-pre-wrap">
            {JSON.stringify(data, null, 2)}
          </pre>
        </div>
      )}
    </PageShell>
  );
}
