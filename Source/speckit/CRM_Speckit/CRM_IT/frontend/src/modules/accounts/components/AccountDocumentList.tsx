import React, { useEffect, useState, ChangeEvent, FormEvent } from 'react';
import { listDocuments, uploadDocument, deleteDocument, getDocumentDownloadUrl } from '../services/accounts.api';

interface Document {
  id: string;
  file_name: string;
  document_type: string;
  version_label: string | null;
  file_size: number;
  uploaded_by: string;
  uploaded_at: string;
}

interface Props {
  accountId: string;
  token: string;
  userRole: string;
}

const DOC_TYPES = ['CONTRACT', 'PROPOSAL', 'SOW', 'NDA', 'OTHER'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AccountDocumentList({ accountId, token, userRole }: Props) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [docType, setDocType] = useState('OTHER');
  const [versionLabel, setVersionLabel] = useState('');

  const isAdmin = userRole === 'CRM_ADMIN';

  async function load() {
    setLoading(true);
    try {
      const result = await listDocuments(accountId, token);
      setDocuments(result.data as Document[]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [accountId]);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('document_type', docType);
    if (versionLabel) fd.append('version_label', versionLabel);
    try {
      await uploadDocument(accountId, fd, token);
      setFile(null);
      setVersionLabel('');
      await load();
    } catch (err: unknown) {
      const msg = err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Upload failed';
      setError(msg);
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(docId: string, fileName: string) {
    if (!confirm(`Delete "${fileName}"? This is permanent.`)) return;
    try {
      await deleteDocument(accountId, docId, token);
      await load();
    } catch {
      alert('Failed to delete document');
    }
  }

  return (
    <div>
      <h3>Documents</h3>

      <form onSubmit={handleUpload} style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 16, flexWrap: 'wrap' }}>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>File *</label>
          <input
            type="file"
            accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg"
            onChange={(e: ChangeEvent<HTMLInputElement>) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>Type *</label>
          <select value={docType} onChange={(e) => setDocType(e.target.value)}>
            {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>Version</label>
          <input placeholder="e.g. v1.0" value={versionLabel} onChange={(e) => setVersionLabel(e.target.value)} />
        </div>
        <button type="submit" disabled={uploading || !file}>
          {uploading ? 'Uploading…' : 'Upload'}
        </button>
      </form>

      {error && <div style={{ color: 'red', marginBottom: 8 }}>{error}</div>}
      {loading && <div>Loading…</div>}

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            {['File', 'Type', 'Version', 'Size', 'Uploaded', ...(isAdmin ? [''] : [])].map((h) => (
              <th key={h} style={{ textAlign: 'left', padding: '8px 12px', borderBottom: '1px solid #ddd', fontSize: 12 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {documents.map((d) => (
            <tr key={d.id}>
              <td style={{ padding: '8px 12px' }}>
                <a href={getDocumentDownloadUrl(accountId, d.id)} target="_blank" rel="noreferrer">
                  {d.file_name}
                </a>
              </td>
              <td style={{ padding: '8px 12px' }}>{d.document_type}</td>
              <td style={{ padding: '8px 12px' }}>{d.version_label ?? '—'}</td>
              <td style={{ padding: '8px 12px' }}>{formatBytes(d.file_size)}</td>
              <td style={{ padding: '8px 12px', fontSize: 12, color: '#666' }}>{new Date(d.uploaded_at).toLocaleDateString()}</td>
              {isAdmin && (
                <td style={{ padding: '8px 12px' }}>
                  <button
                    onClick={() => handleDelete(d.id, d.file_name)}
                    style={{ color: '#dc3545', background: 'none', border: 'none', cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </td>
              )}
            </tr>
          ))}
          {documents.length === 0 && !loading && (
            <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#888' }}>No documents uploaded</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
