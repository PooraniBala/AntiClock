/**
 * SLA-10 · UI: SLA compliance report view (chart + table)
 */
import React from 'react';
import { useSlaCompliance } from '../hooks/use-sla';
import { PageShell } from '../../../components/layout/PageShell';
import { Header } from '../../../components/layout/Header';
import type { SLAComplianceReport, SLAComplianceEntry } from '../api/sla-api';

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: '#ef4444',
  URGENT: '#f97316',
  HIGH: '#f59e0b',
  MEDIUM: '#3b82f6',
  LOW: '#10b981',
};

export function SlaCompliancePage(): React.ReactElement {
  const { data, isLoading, isError } = useSlaCompliance();
  const report = data as SLAComplianceReport | undefined;

  const chartData = (report?.entries ?? []).map((entry: SLAComplianceEntry) => ({
    name: entry.priority + (entry.accountTier ? ` / ${entry.accountTier}` : ''),
    Met: entry.met,
    Breached: entry.breached,
    Pending: entry.pending,
    complianceRate: entry.complianceRate,
  }));

  const summaryCards = [
    {
      label: 'Total Tickets',
      value: report?.totalTickets ?? 0,
      color: 'bg-blue-500',
    },
    {
      label: 'SLA Met',
      value: report?.totalMet ?? 0,
      color: 'bg-green-500',
    },
    {
      label: 'SLA Breached',
      value: report?.totalBreached ?? 0,
      color: 'bg-red-500',
    },
    {
      label: 'Compliance Rate',
      value: `${report?.overallComplianceRate ?? 0}%`,
      color: 'bg-[#507d2a]',
    },
  ];

  return (
    <PageShell>
      <Header title="SLA Compliance Report" subtitle="Response and resolution SLA performance" />
      <main className="flex-1 p-6 overflow-x-hidden">
        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6" data-testid="summary-cards">
          {summaryCards.map((card) => (
            <div key={card.label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-8 h-8 rounded-lg ${card.color} flex items-center justify-center`}>
                  <svg className="w-4 h-4" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <span className="text-sm text-gray-500">{card.label}</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{card.value}</p>
            </div>
          ))}
        </div>

        {/* Bar chart */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">SLA Met vs Breached by Priority</h2>
          {isLoading && (
            <div className="h-64 flex items-center justify-center text-gray-400">Loading...</div>
          )}
          {isError && (
            <div className="h-64 flex items-center justify-center text-red-500">
              Failed to load compliance data.
            </div>
          )}
          {!isLoading && !isError && chartData.length === 0 && (
            <div className="h-64 flex items-center justify-center text-gray-400">
              No SLA data available yet.
            </div>
          )}
          {!isLoading && !isError && chartData.length > 0 && (
            <div data-testid="compliance-chart" className="space-y-3">
              {chartData.map((item, i) => {
                const total = item.Met + item.Breached + item.Pending || 1;
                const metPct = (item.Met / total) * 100;
                const breachPct = (item.Breached / total) * 100;
                const pendingPct = (item.Pending / total) * 100;
                return (
                  <div key={i}>
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                      <span className="font-medium">{item.name}</span>
                      <span>{item.complianceRate}% compliance</span>
                    </div>
                    <div className="flex h-5 rounded-full overflow-hidden bg-gray-100">
                      {metPct > 0 && (
                        <div style={{ width: `${metPct}%` }} className="bg-green-500" title={`Met: ${item.Met}`} />
                      )}
                      {breachPct > 0 && (
                        <div style={{ width: `${breachPct}%` }} className="bg-red-500" title={`Breached: ${item.Breached}`} />
                      )}
                      {pendingPct > 0 && (
                        <div style={{ width: `${pendingPct}%` }} className="bg-gray-300" title={`Pending: ${item.Pending}`} />
                      )}
                    </div>
                  </div>
                );
              })}
              <div className="flex gap-4 text-xs text-gray-500 pt-1">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-green-500 inline-block" />Met</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-500 inline-block" />Breached</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-gray-300 inline-block" />Pending</span>
              </div>
            </div>
          )}
        </div>

        {/* Detailed table */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">Breakdown by Priority &amp; Tier</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="table w-full" data-testid="compliance-table">
              <thead>
                <tr className="text-xs text-gray-500 uppercase">
                  <th>Priority</th>
                  <th>Account Tier</th>
                  <th>Total</th>
                  <th>Met</th>
                  <th>Breached</th>
                  <th>Pending</th>
                  <th>Compliance %</th>
                </tr>
              </thead>
              <tbody>
                {(report?.entries ?? []).map((entry: SLAComplianceEntry, i: number) => (
                  <tr key={i} className="hover:bg-gray-50" data-testid="compliance-row">
                    <td>
                      <span
                        className="badge badge-sm"
                        style={{ backgroundColor: PRIORITY_COLORS[entry.priority] ?? '#9ca3af', color: 'white' }}
                      >
                        {entry.priority}
                      </span>
                    </td>
                    <td>{entry.accountTier ?? <span className="text-gray-400">All</span>}</td>
                    <td>{entry.total}</td>
                    <td className="text-green-600 font-medium">{entry.met}</td>
                    <td className="text-red-600 font-medium">{entry.breached}</td>
                    <td className="text-gray-500">{entry.pending}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-1.5">
                          <div
                            className="bg-[#507d2a] h-1.5 rounded-full"
                            style={{ width: `${entry.complianceRate}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium">{entry.complianceRate}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
                {(report?.entries ?? []).length === 0 && !isLoading && (
                  <tr>
                    <td colSpan={7} className="text-center text-gray-400 py-8">
                      No compliance data available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </PageShell>
  );
}
