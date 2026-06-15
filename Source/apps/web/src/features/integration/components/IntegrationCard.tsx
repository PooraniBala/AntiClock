/**
 * IntegrationCard — shows connection status + connect/disconnect button.
 * Used by the IntegrationsHub page (INTG-11).
 */
import { IntegrationConnection } from '../api/integration-api';
import { cn } from '../../../lib/cn';

interface Props {
  title: string;
  description: string;
  provider: string;
  connection: IntegrationConnection | undefined;
  onConnect: (provider: string) => void;
  onDisconnect: (provider: string) => void;
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export function IntegrationCard({
  title,
  description,
  provider,
  connection,
  onConnect,
  onDisconnect,
  isLoading,
  icon,
}: Props) {
  const isConnected = connection?.connected ?? false;
  const status = connection?.status ?? 'DISCONNECTED';

  const statusBadgeClass = cn('badge badge-sm', {
    'badge-success': status === 'CONNECTED',
    'badge-error': status === 'ERROR',
    'badge-warning': status === 'PENDING',
    'badge-ghost': status === 'DISCONNECTED',
  });

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col gap-4">
      <div className="flex items-start gap-4">
        {icon && (
          <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
               style={{ background: '#507d2a' }}>
            {icon}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-gray-900 text-[14px]">{title}</h3>
            <span className={statusBadgeClass}>{status}</span>
          </div>
          <p className="text-[12px] text-gray-500 mt-0.5">{description}</p>
        </div>
      </div>

      {isConnected && connection?.lastSyncAt && (
        <p className="text-[11px] text-gray-400">
          Last synced: {new Date(connection.lastSyncAt).toLocaleString()}
        </p>
      )}
      {isConnected && connection?.errorMessage && (
        <p className="text-[11px] text-red-500">{connection.errorMessage}</p>
      )}

      <div className="flex justify-end">
        {isConnected ? (
          <button
            className="btn btn-sm btn-outline btn-error"
            onClick={() => onDisconnect(provider)}
            disabled={isLoading}
          >
            Disconnect
          </button>
        ) : (
          <button
            className="btn btn-sm btn-primary"
            style={{ background: '#507d2a', borderColor: '#507d2a' }}
            onClick={() => onConnect(provider)}
            disabled={isLoading}
          >
            Connect
          </button>
        )}
      </div>
    </div>
  );
}
