/**
 * Analytics Dashboard Page (ANLY-8)
 * Mirrors 11-analytics.html — charts, KPI cards, filters, drill-down links.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { PageShell } from '../../../components/layout/PageShell';
import { useReport } from '../hooks/use-analytics';

const COLORS = ['#507d2a', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];

function KpiCard({ label, value, color }: { label: string; value: string; color: string }): React.ReactElement {
  return (
    <div className="bg-white rounded-xl shadow-sm p-5 flex items-center gap-4">
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: color + '22' }}
      >
        <span className="text-lg font-bold" style={{ color }}>
          {value[0]}
        </span>
      </div>
      <div>
        <p className="text-[22px] font-bold text-gray-900">{value}</p>
        <p className="text-[12px] text-gray-500">{label}</p>
      </div>
    </div>
  );
}

export function AnalyticsDashboardPage(): React.ReactElement {
  const navigate = useNavigate();
  const [activeReport, setActiveReport] = useState<string>('pipeline_summary');
  const { data: pipelineData } = useReport('pipeline_summary');
  const { data: leadData } = useReport('lead_funnel');
  const { data: ticketData } = useReport('ticket_volume');
  const { data: revenueData } = useReport('revenue_forecast');

  const pipeline = pipelineData as { total_deals?: number; total_value?: number; by_stage?: { stage: string; count: number; value: number }[] } | undefined;
  const leads = leadData as { stages?: { status: string; count: number }[]; conversion_rate?: number } | undefined;
  const tickets = ticketData as { total?: number; by_status?: { status: string; count: number }[] } | undefined;
  const revenue = revenueData as { periods?: { period: string; weighted_value: number }[]; total_weighted?: number } | undefined;

  const handleDrillDown = (report: string, filter?: string): void => {
    navigate(`/analytics/reports/${report}${filter ? `?filter=${filter}` : ''}`);
  };

  return (
    <PageShell
      title="Analytics & Reporting"
      subtitle="Cross-module insights, pre-built reports, and custom analytics"
    >
      {/* Filter bar */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <span className="text-sm text-gray-500">Quick report:</span>
        {['pipeline_summary', 'lead_funnel', 'revenue_forecast', 'ticket_volume'].map((r) => (
          <button
            key={r}
            onClick={() => setActiveReport(r)}
            className={`btn btn-sm ${activeReport === r ? 'btn-primary' : 'btn-ghost'}`}
          >
            {r.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
          </button>
        ))}
        <div className="flex-1" />
        <button
          className="btn btn-sm btn-outline"
          onClick={() => navigate('/analytics/reports')}
        >
          All Reports
        </button>
        <button
          className="btn btn-sm btn-primary"
          onClick={() => navigate('/analytics/builder')}
        >
          + Custom Report
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Active Deals"
          value={String(pipeline?.total_deals ?? '—')}
          color="#507d2a"
        />
        <KpiCard
          label="Pipeline Value"
          value={pipeline?.total_value ? `₹${(pipeline.total_value / 100000).toFixed(1)}L` : '—'}
          color="#2563eb"
        />
        <KpiCard
          label="Lead Conv. Rate"
          value={leads?.conversion_rate != null ? `${leads.conversion_rate}%` : '—'}
          color="#d97706"
        />
        <KpiCard
          label="Open Tickets"
          value={String(tickets?.total ?? '—')}
          color="#dc2626"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Pipeline by stage */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">Pipeline by Stage</h3>
            <button
              className="text-xs text-[#507d2a] hover:underline"
              onClick={() => handleDrillDown('pipeline_summary')}
            >
              Drill down
            </button>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={pipeline?.by_stage ?? []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar
                dataKey="count"
                fill="#507d2a"
                onClick={(d) => handleDrillDown('pipeline_summary', d.stage as string)}
                style={{ cursor: 'pointer' }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Lead funnel */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">Lead Conversion Funnel</h3>
            <button
              className="text-xs text-[#507d2a] hover:underline"
              onClick={() => handleDrillDown('lead_funnel')}
            >
              Drill down
            </button>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={leads?.stages ?? []} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="status" tick={{ fontSize: 11 }} width={90} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Revenue forecast */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">Revenue Forecast (Weighted)</h3>
            <button
              className="text-xs text-[#507d2a] hover:underline"
              onClick={() => handleDrillDown('revenue_forecast')}
            >
              Drill down
            </button>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={revenue?.periods ?? []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="weighted_value" stroke="#d97706" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Ticket volume */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">Ticket Volume by Status</h3>
            <button
              className="text-xs text-[#507d2a] hover:underline"
              onClick={() => handleDrillDown('ticket_volume')}
            >
              Drill down
            </button>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={tickets?.by_status ?? []}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                outerRadius={80}
                onClick={(d) => handleDrillDown('ticket_volume', d.status as string)}
                style={{ cursor: 'pointer' }}
              >
                {(tickets?.by_status ?? []).map((_, idx) => (
                  <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick nav to all reports */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h3 className="font-semibold text-gray-800 mb-3">All Pre-built Reports</h3>
        <div className="flex flex-wrap gap-2">
          {[
            'pipeline_summary', 'lead_funnel', 'revenue_forecast', 'rep_performance',
            'account_health', 'sla_compliance', 'ticket_volume', 'campaign_roi',
            'contract_renewal', 'invoice_aging',
          ].map((r) => (
            <button
              key={r}
              className="btn btn-xs btn-outline"
              onClick={() => navigate(`/analytics/reports/${r}`)}
            >
              {r.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </button>
          ))}
        </div>
      </div>
    </PageShell>
  );
}
