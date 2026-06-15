import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccounts, useDeleteAccount } from '../hooks/useAccounts';
import { AccountCard } from '../components/AccountCard';
import { Header } from '../../../components/layout/Header';
import { PageShell } from '../../../components/layout/PageShell';
import type { Account } from '../api/accountApi';

const TIERS = ['STRATEGIC', 'ENTERPRISE', 'MID_MARKET', 'SMB', 'STARTUP'] as const;

export function AccountListPage(): React.ReactElement {
  const [search, setSearch] = useState('');
  const [tier, setTier] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading, isError } = useAccounts({
    search: debouncedSearch || undefined,
    tier: tier || undefined,
  });

  const deleteMutation = useDeleteAccount();

  const accounts: Account[] = (data as { accounts: Account[]; total: number } | undefined)?.accounts ?? [];
  const total: number = (data as { accounts: Account[]; total: number } | undefined)?.total ?? 0;

  function handleDelete(id: string): void {
    if (confirm('Delete this account?')) {
      deleteMutation.mutate(id);
    }
  }

  const actions = (
    <div className="flex gap-2.5 items-center">
      <div className="relative">
        <svg
          className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          className="pl-9 pr-4 py-2 text-sm bg-gray-100 rounded-xl border-none focus:outline-none w-56"
          placeholder="Search accounts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="search-input"
        />
      </div>
      <select
        className="text-sm bg-gray-100 rounded-xl border-none focus:outline-none px-3 py-2"
        value={tier}
        onChange={(e) => setTier(e.target.value)}
        data-testid="tier-filter"
      >
        <option value="">All Tiers</option>
        {TIERS.map((t) => (
          <option key={t} value={t}>
            {t.replace('_', ' ')}
          </option>
        ))}
      </select>
      <Link
        to="/accounts/new"
        className="flex items-center gap-2 text-sm font-semibold text-white px-4 py-2 rounded-xl"
        style={{ background: '#507d2a' }}
        data-testid="add-account-btn"
      >
        <svg className="w-4 h-4" fill="none" stroke="white" strokeWidth="2.5" viewBox="0 0 24 24">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        Add Account
      </Link>
    </div>
  );

  return (
    <PageShell>
      <Header
        title="Accounts"
        subtitle={`${total} accounts`}
        actions={actions}
      />
      <main className="flex-1 p-6 overflow-x-hidden">
        {/* Stats row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
          <div
            className="bg-white rounded-2xl p-4 flex gap-3 items-center"
            style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: '#507d2a' }}>
              <svg className="w-5 h-5" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Total Accounts</p>
              <p className="text-[22px] font-extrabold text-gray-900">{total}</p>
            </div>
          </div>
          <div
            className="bg-white rounded-2xl p-4 flex gap-3 items-center"
            style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-cyan-600">
              <svg className="w-5 h-5" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Strategic</p>
              <p className="text-[22px] font-extrabold text-gray-900">
                {accounts.filter((a) => a.tier === 'STRATEGIC').length}
              </p>
            </div>
          </div>
          <div
            className="bg-white rounded-2xl p-4 flex gap-3 items-center"
            style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-amber-600">
              <svg className="w-5 h-5" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Enterprise</p>
              <p className="text-[22px] font-extrabold text-gray-900">
                {accounts.filter((a) => a.tier === 'ENTERPRISE').length}
              </p>
            </div>
          </div>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <span className="loading loading-spinner loading-lg text-[#507d2a]" />
          </div>
        )}

        {isError && (
          <div className="alert alert-error">
            <span>Failed to load accounts.</span>
          </div>
        )}

        {!isLoading && !isError && accounts.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <p className="font-semibold">No accounts found</p>
            <p className="text-sm mt-1">Try changing your search or filter.</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {accounts.map((account) => (
            <AccountCard key={account.id} account={account} onDelete={handleDelete} />
          ))}
        </div>
      </main>
    </PageShell>
  );
}
