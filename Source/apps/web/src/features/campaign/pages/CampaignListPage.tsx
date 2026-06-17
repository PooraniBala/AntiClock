/**
 * CAMP-9: Campaign list page — mirrors 10-campaigns.html
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCampaigns, useDeleteCampaign } from '../hooks/use-campaigns';
import type { Campaign, CampaignStatus, CampaignType } from '../api/campaign-api';
import { cn } from '../../../lib/cn';

const STATUS_CONFIG: Record<CampaignStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'badge-ghost text-gray-600' },
  ACTIVE: { label: 'Active', cls: 'badge-success text-white' },
  PAUSED: { label: 'Paused', cls: 'badge-warning' },
  COMPLETED: { label: 'Completed', cls: 'badge-info text-white' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-gray-200 text-gray-600' },
};

const TYPE_CONFIG: Record<CampaignType, { label: string; color: string }> = {
  EMAIL: { label: 'Email', color: 'bg-blue-100 text-blue-700' },
  SOCIAL: { label: 'Social', color: 'bg-purple-100 text-purple-700' },
  EVENT: { label: 'Event', color: 'bg-green-100 text-green-700' },
  WEBINAR: { label: 'Webinar', color: 'bg-orange-100 text-orange-700' },
  SMS: { label: 'SMS', color: 'bg-pink-100 text-pink-700' },
  CONTENT: { label: 'Content', color: 'bg-yellow-100 text-yellow-700' },
  PAID: { label: 'Paid', color: 'bg-red-100 text-red-700' },
};

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

function CampaignCard({ campaign, onDelete }: { campaign: Campaign; onDelete: (id: string) => void }): React.ReactElement {
  const navigate = useNavigate();
  const status = STATUS_CONFIG[campaign.status] ?? { label: campaign.status, cls: 'badge-ghost' };
  const type = TYPE_CONFIG[campaign.type] ?? { label: campaign.type, color: 'bg-gray-100 text-gray-600' };

  const metrics = campaign.metrics?.[0];
  const openRate = metrics?.openRate ?? 0;
  const clickRate = metrics?.clickRate ?? 0;
  const conversions = campaign.metrics?.reduce((sum, m) => sum + m.conversions, 0) ?? 0;

  return (
    <div
      className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 cursor-pointer hover:shadow-md transition-shadow"
      onClick={() => navigate(`/campaigns/${campaign.id}`)}
      data-testid={`campaign-card-${campaign.id}`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate">{campaign.name}</h3>
          <div className="flex items-center gap-2 mt-1">
            <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', type.color)}>{type.label}</span>
            <span className={cn('badge badge-sm', status.cls)}>{status.label}</span>
          </div>
        </div>
        <button
          className="btn btn-ghost btn-xs text-red-500 ml-2"
          onClick={(e) => {
            e.stopPropagation();
            if (window.confirm('Delete this campaign?')) onDelete(campaign.id);
          }}
          aria-label="Delete campaign"
        >
          Delete
        </button>
      </div>

      {campaign.description && (
        <p className="text-sm text-gray-500 mb-3 line-clamp-2">{campaign.description}</p>
      )}

      <div className="grid grid-cols-3 gap-3 text-center border-t border-gray-100 pt-3">
        <div>
          <p className="text-lg font-semibold text-gray-800">{openRate.toFixed(1)}%</p>
          <p className="text-xs text-gray-500">Open Rate</p>
        </div>
        <div>
          <p className="text-lg font-semibold text-gray-800">{clickRate.toFixed(1)}%</p>
          <p className="text-xs text-gray-500">Click Rate</p>
        </div>
        <div>
          <p className="text-lg font-semibold text-gray-800">{conversions}</p>
          <p className="text-xs text-gray-500">Conversions</p>
        </div>
      </div>

      {campaign.budget && (
        <div className="mt-3 pt-3 border-t border-gray-100 flex justify-between text-sm text-gray-500">
          <span>Budget: <strong className="text-gray-800">{formatINR(campaign.budget)}</strong></span>
          {campaign.startDate && (
            <span>{new Date(campaign.startDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>
          )}
        </div>
      )}
    </div>
  );
}

export function CampaignListPage(): React.ReactElement {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');

  const { data: campaigns = [], isLoading } = useCampaigns({
    status: statusFilter || undefined,
    type: typeFilter || undefined,
  });

  const { mutate: deleteCampaign } = useDeleteCampaign();

  const filtered = campaigns.filter((c) => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (typeFilter && c.type !== typeFilter) return false;
    return true;
  });

  return (
    <div className="p-6 min-h-screen bg-[#f4f5f0]">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaigns</h1>
          <p className="text-sm text-gray-500 mt-1">{campaigns.length} campaign{campaigns.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => navigate('/campaigns/new')}
        >
          + New Campaign
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-6 flex-wrap">
        <select
          className="select select-bordered select-sm bg-white"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>

        <select
          className="select select-bordered select-sm bg-white"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by type"
        >
          <option value="">All Types</option>
          {Object.entries(TYPE_CONFIG).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-lg font-medium">No campaigns found</p>
          <p className="text-sm mt-1">Create your first campaign to get started.</p>
          <button className="btn btn-primary mt-4" onClick={() => navigate('/campaigns/new')}>
            + New Campaign
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <CampaignCard key={c.id} campaign={c} onDelete={(id) => deleteCampaign(id)} />
          ))}
        </div>
      )}
    </div>
  );
}
