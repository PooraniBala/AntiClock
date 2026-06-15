import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAccount, useAccount360, useUpdateAccount } from '../hooks/useAccounts';
import { recomputeHealthScore } from '../api/accountApi';
import { Header } from '../../../components/layout/Header';
import { PageShell } from '../../../components/layout/PageShell';
import { cn } from '../../../lib/cn';
import type { Account, Account360 } from '../api/accountApi';

const TIER_LABELS: Record<string, string> = {
  STRATEGIC: 'Strategic',
  ENTERPRISE: 'Enterprise',
  MID_MARKET: 'Mid-Market',
  SMB: 'SMB',
  STARTUP: 'Startup',
};

function healthColor(score: number): string {
  if (score >= 75) return 'text-green-600 bg-green-50';
  if (score >= 50) return 'text-yellow-600 bg-yellow-50';
  return 'text-red-500 bg-red-50';
}

type TabId = 'contacts' | 'deals' | 'tickets' | 'contracts' | 'activities';
const TABS: { id: TabId; label: string }[] = [
  { id: 'contacts', label: 'Contacts' },
  { id: 'deals', label: 'Deals' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'contracts', label: 'Contracts' },
  { id: 'activities', label: 'Activities' },
];

export function Account360Page(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<TabId>('contacts');
  const [recomputeLoading, setRecomputeLoading] = useState(false);

  const { data: accountData, isLoading: accLoading } = useAccount(id ?? '');
  const { data: data360, isLoading: loading360, refetch } = useAccount360(id ?? '');
  const updateMutation = useUpdateAccount(id ?? '');

  const account = accountData as unknown as Account | undefined;
  const view = data360 as unknown as Account360 | undefined;

  async function handleRecompute(): Promise<void> {
    if (!id) return;
    setRecomputeLoading(true);
    try {
      await recomputeHealthScore(id);
      void refetch();
    } finally {
      setRecomputeLoading(false);
    }
  }

  const headerActions = (
    <div className="flex gap-2">
      <Link
        to={`/accounts/${id ?? ''}/edit`}
        className="px-4 py-2 rounded-xl text-[13px] font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200"
      >
        Edit
      </Link>
      <button
        onClick={() => void handleRecompute()}
        disabled={recomputeLoading}
        className="px-4 py-2 rounded-xl text-[13px] font-semibold text-white disabled:opacity-50"
        style={{ background: '#507d2a' }}
      >
        {recomputeLoading ? 'Computing...' : 'Refresh Health'}
      </button>
    </div>
  );

  if (accLoading || loading360) {
    return (
      <PageShell>
        <Header title="Account 360" />
        <div className="flex items-center justify-center py-20">
          <span className="loading loading-spinner loading-lg text-[#507d2a]" />
        </div>
      </PageShell>
    );
  }

  if (!account) {
    return (
      <PageShell>
        <Header title="Account Not Found" />
        <div className="p-6 text-center text-gray-500">Account not found.</div>
      </PageShell>
    );
  }

  const tierLabel = TIER_LABELS[account.tier] ?? account.tier;
  const hc = healthColor(account.healthScore);

  return (
    <PageShell>
      <Header title={account.name} subtitle={tierLabel} actions={headerActions} />
      <main className="flex-1 p-6 overflow-x-hidden">
        <div className="max-w-6xl mx-auto flex flex-col gap-5">

          {/* Profile card */}
          <div
            className="bg-white rounded-2xl p-5 flex flex-wrap gap-6 items-start"
            style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
            data-testid="account-profile"
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-bold text-2xl flex-shrink-0"
              style={{ background: '#507d2a' }}
            >
              {account.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-[20px] font-extrabold text-gray-900">{account.name}</h2>
              <p className="text-[13px] text-gray-500 mt-0.5">
                {account.industry ?? 'General'} · {tierLabel}
              </p>
              <div className="flex flex-wrap gap-4 mt-3 text-[12px]">
                {account.website && (
                  <a href={account.website} target="_blank" rel="noreferrer" className="text-[#507d2a] hover:underline">
                    {account.website}
                  </a>
                )}
                {account.phone && <span className="text-gray-500">{account.phone}</span>}
                {account.email && <span className="text-gray-500">{account.email}</span>}
              </div>
            </div>
            <div className="flex gap-3">
              <div className={cn('rounded-xl px-4 py-2 text-center', hc)} data-testid="health-score">
                <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70">Health</p>
                <p className="text-[22px] font-extrabold leading-tight">{account.healthScore}</p>
              </div>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Contacts', value: view?.contacts.length ?? 0 },
              { label: 'Deals', value: view?.deals.length ?? 0 },
              { label: 'Tickets', value: view?.tickets.length ?? 0 },
              { label: 'Contracts', value: view?.contracts.length ?? 0 },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white rounded-2xl p-4 text-center"
                style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
              >
                <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">{stat.label}</p>
                <p className="text-[24px] font-extrabold text-gray-900">{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div
            className="bg-white rounded-2xl overflow-hidden"
            style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
          >
            <div className="flex border-b border-gray-100">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'px-5 py-3 text-[13px] font-semibold transition-colors',
                    activeTab === tab.id
                      ? 'border-b-2 border-[#507d2a] text-[#507d2a]'
                      : 'text-gray-500 hover:text-gray-700'
                  )}
                  data-testid={`tab-${tab.id}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-5" data-testid="tab-content">
              {activeTab === 'contacts' && (
                <ContactsTab contacts={view?.contacts ?? []} />
              )}
              {activeTab === 'deals' && (
                <DealsTab deals={view?.deals ?? []} />
              )}
              {activeTab === 'tickets' && (
                <TicketsTab tickets={view?.tickets ?? []} />
              )}
              {activeTab === 'contracts' && (
                <ContractsTab contracts={view?.contracts ?? []} />
              )}
              {activeTab === 'activities' && (
                <ActivitiesTab activities={view?.activities ?? []} />
              )}
            </div>
          </div>
        </div>
      </main>
    </PageShell>
  );
}

function ContactsTab({ contacts }: { contacts: Account360['contacts'] }): React.ReactElement {
  if (contacts.length === 0) return <EmptyState label="contacts" />;
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-gray-400 text-[11px] uppercase border-b border-gray-100">
          <th className="pb-2 font-semibold">Name</th>
          <th className="pb-2 font-semibold">Email</th>
          <th className="pb-2 font-semibold">Primary</th>
        </tr>
      </thead>
      <tbody>
        {contacts.map((c) => (
          <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
            <td className="py-2 font-medium text-gray-900">{c.firstName} {c.lastName}</td>
            <td className="py-2 text-gray-500">{c.email ?? '—'}</td>
            <td className="py-2">{c.isPrimary && <span className="badge badge-sm bg-green-100 text-green-700 border-0">Primary</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DealsTab({ deals }: { deals: Account360['deals'] }): React.ReactElement {
  if (deals.length === 0) return <EmptyState label="deals" />;
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-gray-400 text-[11px] uppercase border-b border-gray-100">
          <th className="pb-2 font-semibold">Title</th>
          <th className="pb-2 font-semibold">Value</th>
          <th className="pb-2 font-semibold">Status</th>
        </tr>
      </thead>
      <tbody>
        {deals.map((d) => (
          <tr key={d.id} className="border-b border-gray-50 hover:bg-gray-50">
            <td className="py-2 font-medium text-gray-900">{d.title}</td>
            <td className="py-2 text-gray-500">{d.value ? `₹${Number(d.value).toLocaleString('en-IN')}` : '—'}</td>
            <td className="py-2"><span className="badge badge-sm">{d.status}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TicketsTab({ tickets }: { tickets: Account360['tickets'] }): React.ReactElement {
  if (tickets.length === 0) return <EmptyState label="tickets" />;
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-gray-400 text-[11px] uppercase border-b border-gray-100">
          <th className="pb-2 font-semibold">#</th>
          <th className="pb-2 font-semibold">Subject</th>
          <th className="pb-2 font-semibold">Status</th>
          <th className="pb-2 font-semibold">Priority</th>
        </tr>
      </thead>
      <tbody>
        {tickets.map((t) => (
          <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50">
            <td className="py-2 text-gray-400">{t.number}</td>
            <td className="py-2 font-medium text-gray-900">{t.subject ?? '—'}</td>
            <td className="py-2"><span className="badge badge-sm">{t.status}</span></td>
            <td className="py-2"><span className="badge badge-sm">{t.priority}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ContractsTab({ contracts }: { contracts: Account360['contracts'] }): React.ReactElement {
  if (contracts.length === 0) return <EmptyState label="contracts" />;
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-gray-400 text-[11px] uppercase border-b border-gray-100">
          <th className="pb-2 font-semibold">Number</th>
          <th className="pb-2 font-semibold">Status</th>
          <th className="pb-2 font-semibold">Start</th>
          <th className="pb-2 font-semibold">End</th>
        </tr>
      </thead>
      <tbody>
        {contracts.map((c) => (
          <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
            <td className="py-2 font-medium text-gray-900">{c.number}</td>
            <td className="py-2"><span className="badge badge-sm">{c.status}</span></td>
            <td className="py-2 text-gray-500">{c.startDate ? new Date(c.startDate).toLocaleDateString('en-IN') : '—'}</td>
            <td className="py-2 text-gray-500">{c.endDate ? new Date(c.endDate).toLocaleDateString('en-IN') : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ActivitiesTab({ activities }: { activities: Account360['activities'] }): React.ReactElement {
  if (activities.length === 0) return <EmptyState label="activities" />;
  return (
    <ul className="space-y-3">
      {activities.map((a) => (
        <li key={a.id} className="flex gap-3 items-start">
          <div className="w-8 h-8 rounded-xl bg-[#e9f2e0] flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-[#507d2a]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <p className="text-[13px] font-semibold text-gray-800">{a.subject}</p>
            <p className="text-[11px] text-gray-400">{a.type} · {new Date(a.createdAt).toLocaleDateString('en-IN')}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function EmptyState({ label }: { label: string }): React.ReactElement {
  return (
    <div className="text-center py-8 text-gray-400 text-[13px]">
      No {label} found for this account.
    </div>
  );
}
