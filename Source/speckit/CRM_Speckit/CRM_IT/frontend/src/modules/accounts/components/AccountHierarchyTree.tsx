import React, { useEffect, useState } from 'react';
import { getHierarchy, setParentAccount } from '../services/accounts.api';

interface HierarchyNode {
  id: string;
  name: string;
  level: number;
  children?: HierarchyNode[];
}

interface HierarchyData {
  account_id: string;
  ancestors: HierarchyNode[];
  children: HierarchyNode[];
}

interface Props {
  accountId: string;
  token: string;
  userRole: string;
  onRefresh: () => void;
}

function TreeNode({ node, depth = 0 }: { node: HierarchyNode; depth?: number }) {
  return (
    <div style={{ marginLeft: depth * 20 }}>
      <span>{'└─ '}{node.name}</span>
      {node.children?.map((c) => <TreeNode key={c.id} node={c} depth={depth + 1} />)}
    </div>
  );
}

export default function AccountHierarchyTree({ accountId, token, userRole, onRefresh }: Props) {
  const [hierarchy, setHierarchy] = useState<HierarchyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [newParentId, setNewParentId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await getHierarchy(accountId, token);
      setHierarchy(data as HierarchyData);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [accountId]);

  const canEdit = userRole === 'ACCOUNT_MANAGER' || userRole === 'CRM_ADMIN';

  async function handleSetParent() {
    setSaving(true);
    setError(null);
    try {
      await setParentAccount(accountId, newParentId || null, token);
      setNewParentId('');
      await load();
      onRefresh();
    } catch (err: unknown) {
      const msg = err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Failed to set parent';
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveParent() {
    setSaving(true);
    setError(null);
    try {
      await setParentAccount(accountId, null, token);
      await load();
      onRefresh();
    } catch {
      setError('Failed to remove parent');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div>Loading hierarchy…</div>;
  if (!hierarchy) return <div>No hierarchy data</div>;

  return (
    <div>
      <h3>Account Hierarchy</h3>
      {error && <div style={{ color: 'red', marginBottom: 8 }}>{error}</div>}

      {hierarchy.ancestors.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <strong>Ancestors</strong>
          {hierarchy.ancestors.map((a) => (
            <div key={a.id} style={{ marginLeft: Math.abs(a.level) * 20, color: '#555' }}>
              {'↑ '}{a.name}
            </div>
          ))}
        </div>
      )}

      <div style={{ fontWeight: 600, margin: '8px 0' }}>► This Account</div>

      {hierarchy.children.length > 0 ? (
        <div>
          <strong>Children</strong>
          {hierarchy.children.map((c) => <TreeNode key={c.id} node={c} />)}
        </div>
      ) : (
        <div style={{ color: '#888', marginTop: 8 }}>No child accounts</div>
      )}

      {canEdit && (
        <div style={{ marginTop: 24, display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            placeholder="Parent Account UUID"
            value={newParentId}
            onChange={(e) => setNewParentId(e.target.value)}
            style={{ flex: 1 }}
          />
          <button onClick={handleSetParent} disabled={saving || !newParentId}>
            {saving ? 'Saving…' : 'Set Parent'}
          </button>
          {hierarchy.ancestors.length > 0 && (
            <button onClick={handleRemoveParent} disabled={saving} style={{ color: '#dc3545' }}>
              Remove Parent
            </button>
          )}
        </div>
      )}
    </div>
  );
}
