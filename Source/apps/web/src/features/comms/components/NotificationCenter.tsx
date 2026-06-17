/**
 * Notification Center — header bell dropdown + unread state (COMM-9).
 * Embeddable as a dropdown in the app Header.
 */
import React, { useState } from 'react';
import { cn } from '../../../lib/cn';
import { useNotifications, useMarkRead, useMarkAllRead } from '../hooks/use-comms';
import type { Notification } from '../api/comms-api';

const TYPE_COLORS: Record<string, string> = {
  MENTION: 'bg-blue-100 text-blue-800',
  TASK_ASSIGNED: 'bg-yellow-100 text-yellow-800',
  TICKET_UPDATED: 'bg-purple-100 text-purple-800',
  DEAL_STAGE_CHANGED: 'bg-green-100 text-green-800',
  SLA_BREACH: 'bg-red-100 text-red-800',
  CONTRACT_EXPIRING: 'bg-orange-100 text-orange-800',
  INVOICE_OVERDUE: 'bg-red-200 text-red-900',
  GENERAL: 'bg-gray-100 text-gray-700',
};

interface NotificationItemProps {
  notification: Notification;
  onRead: (id: string) => void;
}

function NotificationItem({ notification, onRead }: NotificationItemProps): React.ReactElement {
  const colorClass = TYPE_COLORS[notification.type] ?? TYPE_COLORS['GENERAL'];

  return (
    <div
      data-testid={`notification-item-${notification.id}`}
      className={cn(
        'flex items-start gap-3 px-4 py-3 hover:bg-base-200 cursor-pointer transition-colors border-b border-base-200',
        !notification.isRead && 'bg-green-50'
      )}
      onClick={() => !notification.isRead && onRead(notification.id)}
    >
      <span className={cn('text-xs font-semibold px-2 py-0.5 rounded mt-0.5 whitespace-nowrap', colorClass)}>
        {notification.type.replace('_', ' ')}
      </span>
      <div className="flex-1 min-w-0">
        <p className={cn('text-sm', !notification.isRead && 'font-semibold')}>{notification.title}</p>
        {notification.body && (
          <p className="text-xs text-gray-500 truncate mt-0.5">{notification.body}</p>
        )}
        <p className="text-xs text-gray-400 mt-1">
          {new Date(notification.createdAt).toLocaleString()}
        </p>
      </div>
      {!notification.isRead && (
        <span className="w-2 h-2 rounded-full bg-[#507d2a] flex-shrink-0 mt-2" data-testid="unread-dot" />
      )}
    </div>
  );
}

export function NotificationCenter(): React.ReactElement {
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useNotifications({ take: 20 });
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const notifications = data?.items ?? [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAll = (): void => {
    markAllRead.mutate(undefined);
  };

  return (
    <div className="relative" data-testid="notification-center">
      {/* Bell button */}
      <button
        data-testid="bell-button"
        className="btn btn-ghost btn-sm btn-circle relative"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 && (
          <span
            data-testid="unread-badge"
            className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div
          data-testid="notification-dropdown"
          className="absolute right-0 top-10 w-80 bg-base-100 rounded-xl shadow-xl border border-base-200 z-50"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-base-200">
            <h3 className="font-semibold text-sm">Notifications</h3>
            {unreadCount > 0 && (
              <button
                data-testid="mark-all-read-btn"
                className="text-xs text-[#507d2a] hover:underline"
                onClick={handleMarkAll}
                disabled={markAllRead.isPending}
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {isLoading && (
              <div className="flex justify-center py-8">
                <span className="loading loading-spinner loading-md" />
              </div>
            )}
            {!isLoading && notifications.length === 0 && (
              <div className="text-center py-8 text-gray-400 text-sm" data-testid="empty-state">
                No notifications
              </div>
            )}
            {notifications.map((n) => (
              <NotificationItem
                key={n.id}
                notification={n}
                onRead={(id) => markRead.mutate(id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
