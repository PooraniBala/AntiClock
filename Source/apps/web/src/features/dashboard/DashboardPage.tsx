import { PageShell } from '../../components/layout/PageShell';

export function DashboardPage(): React.ReactElement {
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <PageShell title="Good morning, Ravi" subtitle={`${today} · Your day at a glance`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Open Leads', value: '38', color: '#507d2a', bg: '#e9f2e0' },
          { label: 'Active Deals', value: '12', color: '#2563eb', bg: '#dbeafe' },
          { label: 'Open Tickets', value: '7', color: '#dc2626', bg: '#fee2e2' },
          { label: 'Revenue (MTD)', value: '₹24.6L', color: '#d97706', bg: '#fef3c7' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-xl shadow-sm p-5 flex items-center gap-4">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: kpi.bg }}
            >
              <span className="text-lg font-bold" style={{ color: kpi.color }}>
                {kpi.value[0]}
              </span>
            </div>
            <div>
              <p className="text-[22px] font-bold text-gray-900">{kpi.value}</p>
              <p className="text-[12px] text-gray-500">{kpi.label}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="bg-white rounded-xl shadow-sm p-6">
        <p className="text-gray-500 text-sm">Dashboard widgets will be added in ANLY epic.</p>
      </div>
    </PageShell>
  );
}
