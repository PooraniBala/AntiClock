/**
 * IntegrationsHubPage — INTG-11
 * Lists all available integrations with connect/disconnect controls.
 */
import { useState, useEffect } from 'react';
import { useIntegrations, useConnectIntegration, useDisconnectIntegration } from '../hooks/use-integrations';
import { IntegrationCard } from '../components/IntegrationCard';
import { IntegrationConnection } from '../api/integration-api';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';

const INTEGRATION_CATALOG = [
  { provider: 'GMAIL', title: 'Gmail', description: 'Sync emails and auto-log to contacts', category: 'Email' },
  { provider: 'OUTLOOK', title: 'Outlook', description: 'Sync Outlook mailbox and calendar', category: 'Email' },
  { provider: 'GOOGLE_CALENDAR', title: 'Google Calendar', description: 'Sync meetings and tasks', category: 'Calendar' },
  { provider: 'SLACK', title: 'Slack', description: 'Route deal and ticket events to channels', category: 'Messaging' },
  { provider: 'TEAMS', title: 'Microsoft Teams', description: 'Send CRM notifications to Teams channels', category: 'Messaging' },
  { provider: 'JIRA', title: 'Jira', description: 'Bidirectional issue sync with projects', category: 'Project' },
  { provider: 'AZURE_DEVOPS', title: 'Azure DevOps', description: 'Sync work items with CRM tasks', category: 'Project' },
  { provider: 'ZOHO_BOOKS', title: 'Zoho Books', description: 'Push invoices and sync payment status', category: 'Accounting' },
  { provider: 'QUICKBOOKS', title: 'QuickBooks', description: 'Invoice sync and payment tracking', category: 'Accounting' },
  { provider: 'DOCUSIGN', title: 'DocuSign', description: 'Send contracts for e-signature', category: 'eSign' },
  { provider: 'ZOHO_SIGN', title: 'Zoho Sign', description: 'Electronic signature workflow', category: 'eSign' },
  { provider: 'MAILCHIMP', title: 'Mailchimp', description: 'Campaign send and metrics ingest', category: 'Marketing' },
  { provider: 'SENDGRID', title: 'SendGrid', description: 'Transactional and marketing email', category: 'Marketing' },
  { provider: 'LINKEDIN', title: 'LinkedIn Sales Navigator', description: 'Import contacts and company data', category: 'Social' },
  { provider: 'TWILIO', title: 'Twilio', description: 'Outbound SMS and call logging', category: 'Telephony' },
  { provider: 'MSG91', title: 'MSG91', description: 'SMS and OTP via MSG91', category: 'Telephony' },
];

const CATEGORIES = ['All', 'Email', 'Calendar', 'Messaging', 'Project', 'Accounting', 'eSign', 'Marketing', 'Social', 'Telephony'];

function PlugIcon() {
  return (
    <svg className="w-5 h-5" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}

export function IntegrationsHubPage() {
  const { data: connections = [], isLoading } = useIntegrations();
  const connectMutation = useConnectIntegration();
  const disconnectMutation = useDisconnectIntegration();
  const [activeCategory, setActiveCategory] = useState('All');
  // Build a lookup map: provider → connection
  const connMap: Record<string, IntegrationConnection> = {};
  for (const c of connections) {
    connMap[c.provider] = c;
  }

  const filteredCatalog = activeCategory === 'All'
    ? INTEGRATION_CATALOG
    : INTEGRATION_CATALOG.filter(i => i.category === activeCategory);

  const connectedCount = connections.filter(c => c.connected).length;

  const handleConnect = (provider: string) => {
    // In a real implementation, this would open an OAuth popup.
    // For demo purposes, connect with a dummy token.
    connectMutation.mutate({
      provider,
      access_token: `demo-token-${provider.toLowerCase()}`,
    });
  };

  const handleDisconnect = (provider: string) => {
    disconnectMutation.mutate(provider);
  };

  useSetHeaderActions(null, []);

  return (
    <div className="p-6 max-w-6xl">
      {/* Header summary */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[20px] font-bold text-gray-900">Integrations</h1>
          <p className="text-[13px] text-gray-500 mt-0.5">
            {connectedCount} of {INTEGRATION_CATALOG.length} integrations connected
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: '#507d2a' }}>
            <PlugIcon />
          </div>
        </div>
      </div>

      {/* Category filter tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`btn btn-sm rounded-full ${activeCategory === cat
              ? 'text-white border-transparent'
              : 'btn-ghost text-gray-600 border-gray-200'
            }`}
            style={activeCategory === cat ? { background: '#507d2a', borderColor: '#507d2a' } : {}}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Integration cards grid */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-md" style={{ color: '#507d2a' }} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="integration-grid">
          {filteredCatalog.map(item => (
            <IntegrationCard
              key={item.provider}
              provider={item.provider}
              title={item.title}
              description={item.description}
              connection={connMap[item.provider]}
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
              isLoading={connectMutation.isPending || disconnectMutation.isPending}
              icon={<PlugIcon />}
            />
          ))}
        </div>
      )}

      {/* Connected list summary */}
      {connectedCount > 0 && (
        <div className="mt-8 bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-[14px] font-semibold text-gray-900 mb-4">Connected Integrations</h2>
          <table className="w-full">
            <thead>
              <tr>
                <th className="text-left text-[11px] uppercase text-gray-500 pb-2">Provider</th>
                <th className="text-left text-[11px] uppercase text-gray-500 pb-2">Status</th>
                <th className="text-left text-[11px] uppercase text-gray-500 pb-2">Last Sync</th>
              </tr>
            </thead>
            <tbody>
              {connections.filter(c => c.connected).map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="py-2 text-[13px] text-gray-700">{c.provider}</td>
                  <td className="py-2">
                    <span className="badge badge-sm badge-success">{c.status}</span>
                  </td>
                  <td className="py-2 text-[12px] text-gray-500">
                    {c.lastSyncAt ? new Date(c.lastSyncAt).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
