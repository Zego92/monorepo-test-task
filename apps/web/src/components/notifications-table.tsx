'use client';

import { format } from 'date-fns';
import type { Notification } from '@nt/contracts';
import { LimitBadge } from './limit-badge';

export function NotificationsTable({ items }: { items: Notification[] }) {
  if (items.length === 0) {
    return (
      <div className="card text-center text-slate-400">
        No notifications yet. Start the test producer to see limits trigger in real time.
      </div>
    );
  }

  return (
    <div className="card overflow-hidden p-0">
      <table className="w-full text-left">
        <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
          <tr>
            <th className="px-4 py-3">User</th>
            <th className="px-4 py-3">Limit</th>
            <th className="px-4 py-3">Triggered at</th>
            <th className="px-4 py-3">Detected at</th>
          </tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr key={row.id} className="border-t border-white/5 transition hover:bg-white/5">
              <td className="px-4 py-3 font-mono text-sm text-slate-300">#{row.userId}</td>
              <td className="px-4 py-3">
                <LimitBadge code={row.limit} />
              </td>
              <td className="px-4 py-3 text-sm text-slate-300">
                {format(new Date(row.triggeredAt), 'yyyy-MM-dd HH:mm:ss')}
              </td>
              <td className="px-4 py-3 text-sm text-slate-400">
                {format(new Date(row.createdAt), 'yyyy-MM-dd HH:mm:ss')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
