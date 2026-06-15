import React, { type ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function Header({ title = 'Dashboard', subtitle, actions }: HeaderProps): React.ReactElement {
  return (
    <header
      className="bg-white border-b border-gray-200 px-6 py-3.5 flex items-center justify-between sticky top-0 flex-wrap z-10"
      style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}
    >
      <div>
        <h1 className="text-[17px] font-bold text-gray-900">{title}</h1>
        {subtitle && <p className="text-[12px] text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2.5">
        {actions}
        {/* Bell */}
        <button
          aria-label="Notifications"
          className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors relative"
        >
          <svg className="w-4.5 h-4.5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
        </button>
        {/* Avatar */}
        <Link
          to="/profile"
          aria-label="Profile"
          className="w-9 h-9 rounded-xl bg-[#e9f2e0] flex items-center justify-center hover:opacity-80 transition-opacity no-underline"
        >
          <span className="text-[12px] font-bold text-[#507d2a]">RS</span>
        </Link>
      </div>
    </header>
  );
}
