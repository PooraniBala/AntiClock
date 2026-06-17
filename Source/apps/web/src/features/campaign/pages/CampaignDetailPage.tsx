/**
 * Campaign detail page — shows campaign info, segments, metrics summary.
 */
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCampaign, useCampaignMetrics } from '../hooks/use-campaigns';
import { cn } from '../../../lib/cn';

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

export function CampaignDetailPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const campaignId = id ?? '';

  const { data: campaign, isLoading } = useCampaign(campaignId);
  const { data: metrics } = useCampaignMetrics(campaignId);

  if (isLoading) {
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
        <button className="btn btn-primary mt-4" onClick={() => navigate('/campaigns')}>Back</button>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen bg-[#f4f5f0]">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-3">
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/campaigns')}>←</button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{campaign.name}</h1>
              <p className="text-sm text-gray-500 mt-1">{campaign.type} Campaign · {campaign.status}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              className="btn btn-outline btn-sm"
              onClick={() => navigate(`/campaigns/${campaignId}/analytics`)}
            >
              Analytics
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => navigate(`/campaigns/${campaignId}/edit`)}
            >
              Edit
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Main info */}
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-200">
              <h2 className="font-semibold text-gray-700 mb-3">Campaign Info</h2>
              {campaign.description && (
                <p className="text-sm text-gray-600 mb-4">{campaign.description}</p>
              )}
              <div className="grid grid-cols-2 gap-4 text-sm">
                {campaign.startDate && (
                  <div>
                    <p className="text-gray-500">Start Date</p>
                    <p className="font-medium text-gray-900">{new Date(campaign.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                )}
                {campaign.endDate && (
                  <div>
                    <p className="text-gray-500">End Date</p>
                    <p className="font-medium text-gray-900">{new Date(campaign.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                )}
                {campaign.budget && (
                  <div>
                    <p className="text-gray-500">Budget</p>
                    <p className="font-medium text-gray-900">{formatINR(campaign.budget)}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Segments */}
            {campaign.segments && campaign.segments.length > 0 && (
              <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-200">
                <h2 className="font-semibold text-gray-700 mb-3">Audience Segments</h2>
                <div className="space-y-2">
                  {campaign.segments.map((seg) => (
                    <div key={seg.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-800">{seg.name}</span>
                      <span className="text-sm text-gray-500">{seg.memberCount.toLocaleString('en-IN')} members</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Metrics sidebar */}
          <div className="space-y-5">
            <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-200">
              <h2 className="font-semibold text-gray-700 mb-3">Performance</h2>
              {metrics ? (
                <div className="space-y-3 text-sm">
                  {[
                    { label: 'Sent', value: (metrics.sent as number ?? 0).toLocaleString('en-IN') },
                    { label: 'Delivered', value: (metrics.delivered as number ?? 0).toLocaleString('en-IN') },
                    { label: 'Open Rate', value: `${(metrics.openRate as number ?? 0).toFixed(1)}%` },
                    { label: 'Click Rate', value: `${(metrics.clickRate as number ?? 0).toFixed(1)}%` },
                    { label: 'Conversions', value: (metrics.conversions as number ?? 0).toLocaleString('en-IN') },
                  ].map((m) => (
                    <div key={m.label} className="flex justify-between">
                      <span className="text-gray-500">{m.label}</span>
                      <span className="font-medium text-gray-900">{m.value}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400">No metrics yet</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
