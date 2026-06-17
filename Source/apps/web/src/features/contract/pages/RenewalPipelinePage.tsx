/**
 * CONTR-12: Renewal Pipeline Widget / Page — groups expiring contracts in 30/60/90 buckets.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useRenewals } from '../hooks/use-contracts';
import type { Contract } from '../api/contract-api';
import { cn } from '../../../lib/cn';

interface BucketProps {
  label: string;
  days: number;
  contracts: Contract[];
  color: string;
  bgColor: string;
}

function ContractCard({ contract }: { contract: Contract }): React.ReactElement {
  const navigate = useNavigate();
  return (
    <div
      className="bg-white rounded-lg border border-gray-100 p-3 cursor-pointer hover:shadow-sm transition-shadow"
      onClick={() => navigate(`/contracts/${contract.id}`)}
      data-testid={`renewal-card-${contract.id}`}
    >
      <p className="text-xs font-mono text-gray-400 mb-0.5">{contract.contractNumber}</p>
      <p className="text-sm font-semibold text-gray-800 line-clamp-1">{contract.title}</p>
      {contract.endDate && (
        <p className="text-xs text-gray-500 mt-1">
          Expires {new Date(contract.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
      )}
      {contract.value && (
        <p className="text-xs font-medium mt-1" style={{ color: '#507d2a' }}>
          {new Intl.NumberFormat('en-IN', { style: 'currency', currency: contract.currency }).format(parseFloat(contract.value))}
        </p>
      )}
      <div className="flex items-center gap-2 mt-2">
        {contract.autoRenew && (
          <span className="text-xs bg-green-50 text-green-700 px-1.5 py-0.5 rounded">Auto-renew</span>
        )}
      </div>
    </div>
  );
}

function RenewalBucket({ label, days, contracts, color, bgColor }: BucketProps): React.ReactElement {
  return (
    <div className="flex-1 min-w-0" data-testid={`bucket-${days}`}>
      <div
        className="rounded-t-xl px-4 py-3 flex items-center justify-between"
        style={{ backgroundColor: bgColor }}
      >
        <h3 className="text-sm font-semibold" style={{ color }}>
          {label}
        </h3>
        <span
          className="text-xs font-bold px-2 py-0.5 rounded-full text-white"
          style={{ backgroundColor: color }}
        >
          {contracts.length}
        </span>
      </div>
      <div
        className="rounded-b-xl border-t-0 border border-gray-100 p-3 min-h-[200px] flex flex-col gap-2"
        style={{ borderColor: bgColor }}
      >
        {contracts.length === 0 ? (
          <p className="text-xs text-gray-400 italic mt-4 text-center">No contracts in this range</p>
        ) : (
          contracts.map((c) => <ContractCard key={c.id} contract={c} />)
        )}
      </div>
    </div>
  );
}

export function RenewalPipelinePage(): React.ReactElement {
  const { data: pipeline, isLoading } = useRenewals();

  const totalExpiring =
    (pipeline?.within_30?.length ?? 0) +
    (pipeline?.within_60?.length ?? 0) +
    (pipeline?.within_90?.length ?? 0);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Renewal Pipeline</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Contracts expiring within 90 days
            {totalExpiring > 0 && (
              <span className="ml-2 text-orange-600 font-medium">{totalExpiring} need attention</span>
            )}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <span className="loading loading-spinner loading-md" style={{ color: '#507d2a' }} />
        </div>
      ) : (
        <div className="flex gap-4" data-testid="renewal-pipeline">
          <RenewalBucket
            label="Within 30 Days"
            days={30}
            contracts={pipeline?.within_30 ?? []}
            color="#ef4444"
            bgColor="#fef2f2"
          />
          <RenewalBucket
            label="Within 60 Days"
            days={60}
            contracts={pipeline?.within_60 ?? []}
            color="#f97316"
            bgColor="#fff7ed"
          />
          <RenewalBucket
            label="Within 90 Days"
            days={90}
            contracts={pipeline?.within_90 ?? []}
            color="#eab308"
            bgColor="#fefce8"
          />
        </div>
      )}
    </div>
  );
}
