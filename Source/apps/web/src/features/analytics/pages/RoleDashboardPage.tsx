/**
 * Role-based home dashboard (ANLY-9)
 * Mirrors 01-dashboard.html — widgets change by user role.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useDashboard } from '../hooks/use-analytics';
import { useAuth } from '../../../context/AuthContext';

function WidgetCard({ widget }: { widget: { id: string; title: string; data: unknown } }): React.ReactElement {
  const data = widget.data as Record<string, unknown> | null | undefined;
  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <h4 className="font-semibold text-gray-700 mb-3 text-sm">{widget.title}</h4>
      {data ? (
        <pre className="text-xs text-gray-500 overflow-auto max-h-32 whitespace-pre-wrap">
          {JSON.stringify(data, null, 2)}
        </pre>
      ) : (
        <p className="text-sm text-gray-400">Loading...</p>
      )}
    </div>
  );
}

export function RoleDashboardPage(): React.ReactElement {
  const navigate = useNavigate();
  const { user } = useAuth();
  const role = user?.role ?? 'VIEWER';
  const { data, isLoading } = useDashboard(role);

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <PageShell
      title={`Good morning, ${user?.first_name ?? 'User'}`}
      subtitle={`${today} · ${role.replace(/_/g, ' ')} dashboard`}
    >
      {/* Quick action bar */}
      <div className="flex gap-3 mb-6 flex-wrap">
        <button className="btn btn-sm btn-primary" onClick={() => navigate('/analytics')}>
          Analytics
        </button>
        <button className="btn btn-sm btn-outline" onClick={() => navigate('/analytics/reports')}>
          Reports
        </button>
        <button className="btn btn-sm btn-outline" onClick={() => navigate('/analytics/builder')}>
          Custom Report
        </button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-gray-400">Loading dashboard...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.widgets ?? []).map((widget) => (
            <WidgetCard key={widget.id} widget={widget} />
          ))}
          {(data?.widgets ?? []).length === 0 && (
            <div className="col-span-full text-center py-12 text-gray-400">
              No widgets configured for role: {role}
            </div>
          )}
        </div>
      )}
    </PageShell>
  );
}
