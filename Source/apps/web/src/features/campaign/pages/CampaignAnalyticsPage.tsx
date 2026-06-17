/**
 * CAMP-11: Campaign analytics page — performance + ROI charts
 */
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { useCampaign, useCampaignMetrics, useCampaignROI } from '../hooks/use-campaigns';

function MetricCard({ label, value, sub }: { label: string; value: string | number; sub?: string }): React.ReactElement {
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-200">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

export function CampaignAnalyticsPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const campaignId = id ?? '';

  const { data: campaign, isLoading: loadingCampaign } = useCampaign(campaignId);
  const { data: metrics } = useCampaignMetrics(campaignId);
  const { data: roi } = useCampaignROI(campaignId);

  if (loadingCampaign) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="p-6 text-center">
        <p className="text-gray-500">Campaign not found.</p>
        <button className="btn btn-primary mt-4" onClick={() => navigate('/campaigns')}>
          Back to Campaigns
        </button>
      </div>
    );
  }

  const openRate = typeof metrics?.openRate === 'number' ? metrics.openRate : 0;
  const clickRate = typeof metrics?.clickRate === 'number' ? metrics.clickRate : 0;
  const conversionRate = typeof metrics?.conversionRate === 'number' ? metrics.conversionRate : 0;
  const sent = typeof metrics?.sent === 'number' ? metrics.sent : 0;
  const conversions = typeof metrics?.conversions === 'number' ? metrics.conversions : 0;

  // Build chart data from aggregated metrics
  const funnelData = [
    { name: 'Sent', value: sent },
    { name: 'Delivered', value: typeof metrics?.delivered === 'number' ? metrics.delivered : 0 },
    { name: 'Opened', value: typeof metrics?.opened === 'number' ? metrics.opened : 0 },
    { name: 'Clicked', value: typeof metrics?.clicked === 'number' ? metrics.clicked : 0 },
    { name: 'Converted', value: conversions },
  ];

  const roiData = roi
    ? [
        { name: 'Budget', value: Number(roi.budget) },
        { name: 'Revenue', value: Number(roi.revenue) },
      ]
    : [];

  return (
    <div className="p-6 min-h-screen bg-[#f4f5f0]">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => navigate(`/campaigns/${campaignId}`)}
          >
            ←
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{campaign.name}</h1>
            <p className="text-sm text-gray-500">Campaign Analytics</p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <MetricCard label="Emails Sent" value={sent.toLocaleString('en-IN')} />
          <MetricCard label="Open Rate" value={`${openRate.toFixed(1)}%`} sub="of delivered" />
          <MetricCard label="Click Rate" value={`${clickRate.toFixed(1)}%`} sub="of sent" />
          <MetricCard label="Conversion Rate" value={`${conversionRate.toFixed(1)}%`} sub={`${conversions} conversions`} />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
          {/* Funnel chart */}
          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-200">
            <h2 className="font-semibold text-gray-700 mb-4">Campaign Funnel</h2>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={funnelData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis type="category" dataKey="name" width={80} />
                <Tooltip formatter={(v: number) => v.toLocaleString('en-IN')} />
                <Bar dataKey="value" fill="#507d2a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* ROI chart */}
          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-200">
            <h2 className="font-semibold text-gray-700 mb-4">ROI Overview</h2>
            {roi ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <div className="text-center">
                    <p className="text-xs text-gray-500">Budget</p>
                    <p className="text-lg font-bold text-gray-900">{formatINR(Number(roi.budget))}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-500">Revenue</p>
                    <p className="text-lg font-bold text-green-600">{formatINR(Number(roi.revenue))}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-500">ROI</p>
                    <p className={`text-lg font-bold ${roi.roi >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {roi.roi.toFixed(1)}%
                    </p>
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={roiData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} />
                    <Tooltip formatter={(v: number) => formatINR(v)} />
                    <Bar dataKey="value" fill="#507d2a" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>

                <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-gray-100">
                  <div className="text-center">
                    <p className="text-sm font-semibold text-gray-900">{roi.leads}</p>
                    <p className="text-xs text-gray-500">Attributed Leads</p>
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-gray-900">{roi.opportunities}</p>
                    <p className="text-xs text-gray-500">Attributed Deals</p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-gray-400 text-sm text-center py-8">No ROI data available yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
