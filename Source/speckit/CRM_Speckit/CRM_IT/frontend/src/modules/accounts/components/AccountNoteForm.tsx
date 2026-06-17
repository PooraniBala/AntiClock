import React, { useState, FormEvent } from 'react';
import { addNote } from '../services/accounts.api';

interface Props {
  accountId: string;
  token: string;
  onAdded: () => void;
}

export default function AccountNoteForm({ accountId, token, onAdded }: Props) {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await addNote(accountId, content, token);
      setContent('');
      onAdded();
    } catch {
      setError('Failed to add note');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8, marginTop: 16 }}>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Add an account-level note…"
        rows={3}
        style={{ flex: 1, resize: 'vertical' }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <button type="submit" disabled={loading || !content.trim()}>
          {loading ? 'Adding…' : 'Add Note'}
        </button>
        {error && <span style={{ color: 'red', fontSize: 12 }}>{error}</span>}
      </div>
    </form>
  );
}
