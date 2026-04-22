'use client';

import { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchLimits, fetchNotifications, fetchSummary } from '@/lib/api';
import { useNotificationStream } from '@/lib/realtime';
import { FiltersBar } from '@/components/filters-bar';
import { NotificationsTable } from '@/components/notifications-table';
import { SummaryChart } from '@/components/summary-chart';
import type { LimitCode, Notification } from '@nt/contracts';

export default function HomePage() {
  const [filters, setFilters] = useState({ userId: '', limit: '' });
  const [page, setPage] = useState<string | undefined>(undefined);

  const listKey = useMemo(
    () => ['notifications', filters.userId, filters.limit, page] as const,
    [filters.userId, filters.limit, page],
  );

  const qc = useQueryClient();

  const limitsQuery = useQuery({ queryKey: ['limits'], queryFn: fetchLimits });
  const listQuery = useQuery({
    queryKey: listKey,
    queryFn: () =>
      fetchNotifications({
        ...(filters.userId ? { userId: Number(filters.userId) } : {}),
        ...(filters.limit ? { limit: filters.limit as LimitCode } : {}),
        ...(page ? { cursor: page } : {}),
        pageSize: 25,
      }),
    placeholderData: (prev) => prev,
  });
  const summaryQuery = useQuery({ queryKey: ['summary'], queryFn: fetchSummary });

  const handleRealtime = useCallback(
    (n: Notification) => {
      const userIdFilter = filters.userId ? Number(filters.userId) : undefined;
      const limitFilter = filters.limit ? (filters.limit as LimitCode) : undefined;

      const matchesFilters =
        (userIdFilter === undefined || n.userId === userIdFilter) &&
        (limitFilter === undefined || n.limit === limitFilter);

      if (matchesFilters) {
        qc.setQueryData<{ items: Notification[]; nextCursor: string | null } | undefined>(
          listKey,
          (prev) => {
            if (!prev) return prev;
            const alreadyHas = prev.items.some((item) => item.id === n.id);
            if (alreadyHas) return prev;
            return { ...prev, items: [n, ...prev.items].slice(0, 25) };
          },
        );
      }
      qc.invalidateQueries({ queryKey: ['summary'] });
    },
    [qc, listKey, filters.userId, filters.limit],
  );
  useNotificationStream(handleRealtime);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <header className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-slate-100">Limit notifications</h1>
          <p className="mt-1 text-sm text-slate-400">
            Live view of limits tripped by the event stream. Updates in real time via WebSocket.
          </p>
        </div>
        {listQuery.isFetching ? <span className="text-xs text-slate-400">refreshing…</span> : null}
      </header>

      {summaryQuery.data ? <SummaryChart summary={summaryQuery.data} /> : null}

      <FiltersBar
        limits={limitsQuery.data ?? []}
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(undefined);
        }}
        onReset={() => {
          setFilters({ userId: '', limit: '' });
          setPage(undefined);
        }}
      />

      {listQuery.isError ? (
        <div className="card border-red-500/30 bg-red-900/20 text-sm text-red-200">
          Failed to load notifications: {(listQuery.error as Error).message}
        </div>
      ) : null}

      <NotificationsTable items={listQuery.data?.items ?? []} />

      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500">
          {listQuery.data?.items.length ?? 0} rows shown
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!page}
            onClick={() => setPage(undefined)}
            className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
          >
            First page
          </button>
          <button
            type="button"
            disabled={!listQuery.data?.nextCursor}
            onClick={() => setPage(listQuery.data?.nextCursor ?? undefined)}
            className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
          >
            Next page
          </button>
        </div>
      </div>
    </main>
  );
}
