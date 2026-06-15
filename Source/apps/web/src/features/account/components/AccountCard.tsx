import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../../lib/cn';
import type { Account } from '../api/accountApi';

const TIER_STYLES: Record<string, string> = {
  STRATEGIC: 'bg-green-100 text-green-700',
  ENTERPRISE: 'bg-blue-100 text-blue-700',
  MID_MARKET: 'bg-purple-100 text-purple-700',
  SMB: 'bg-gray-100 text-gray-600',
  STARTUP: 'bg-orange-100 text-orange-600',
};

const TIER_LABELS: Record<string, string> = {
  STRATEGIC: 'Strategic',
  ENTERPRISE: 'Enterprise',
  MID_MARKET: 'Mid-Market',
  SMB: 'SMB',
  STARTUP: 'Startup',
};

const AVATAR_COLORS = [
  'bg-blue-600',
  'bg-green-700',
  'bg-indigo-600',
  'bg-teal-600',
  'bg-purple-600',
  'bg-rose-600',
];

function getAvatarColor(name: string): string {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

function healthColor(score: number): string {
  if (score >= 75) return 'text-green-600';
  if (score >= 50) return 'text-yellow-600';
  return 'text-red-500';
}

interface AccountCardProps {
  account: Account;
  onDelete?: (id: string) => void;
}

export function AccountCard({ account, onDelete }: AccountCardProps): React.ReactElement {
  const initials = account.name.charAt(0).toUpperCase();
  const avatarColor = getAvatarColor(account.name);
  const tierLabel = TIER_LABELS[account.tier] ?? account.tier;
  const tierStyle = TIER_STYLES[account.tier] ?? 'bg-gray-100 text-gray-500';

  return (
    <div
      className="bg-white rounded-2xl p-5"
      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
      data-testid="account-card"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div
            className={cn('w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-[16px]', avatarColor)}
          >
            {initials}
          </div>
          <div>
            <p className="font-bold text-gray-900">{account.name}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {account.industry ?? 'General'} · {tierLabel}
            </p>
          </div>
        </div>
        <span className={cn('text-[11px] font-bold px-2 py-0.5 rounded-full', tierStyle)}>
          {tierLabel}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[12px] mb-4">
        <div className="bg-gray-50 rounded-xl p-2.5">
          <p className="text-gray-400 mb-0.5">ARR</p>
          <p className="font-bold text-gray-900">
            {account.annualRevenue ? `₹${Number(account.annualRevenue).toLocaleString('en-IN')}` : '—'}
          </p>
        </div>
        <div className="bg-gray-50 rounded-xl p-2.5">
          <p className="text-gray-400 mb-0.5">Employees</p>
          <p className="font-bold text-gray-900">{account.employeeCount ?? '—'}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-2.5">
          <p className="text-gray-400 mb-0.5">Health</p>
          <p className={cn('font-bold', healthColor(account.healthScore))}>{account.healthScore}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-2.5">
          <p className="text-gray-400 mb-0.5">Tier</p>
          <p className="font-bold text-gray-900">{tierLabel}</p>
        </div>
      </div>

      <div className="flex gap-2">
        <Link
          to={`/accounts/${account.id}`}
          className="flex-1 text-[12px] font-semibold py-2 rounded-xl text-white text-center"
          style={{ background: '#507d2a' }}
        >
          View Account
        </Link>
        {onDelete && (
          <button
            onClick={() => onDelete(account.id)}
            className="text-[12px] font-semibold px-3 py-2 rounded-xl bg-gray-100 text-gray-700 hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}
