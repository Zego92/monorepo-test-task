import type {
  LimitDescriptor,
  ListNotificationsQuery,
  ListNotificationsResponse,
  Notification,
} from '@nt/contracts';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface ListFilters {
  userId?: number;
  limit?: Notification['limit'];
  from?: string;
  to?: string;
  cursor?: string;
  pageSize?: number;
}

export async function fetchNotifications(
  filters: ListFilters = {},
): Promise<ListNotificationsResponse> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== null) params.append(key, String(value));
  });

  const response = await fetch(`${API_URL}/notifications?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Failed to load notifications (${response.status})`);
  return (await response.json()) as ListNotificationsResponse;
}

export async function fetchLimits(): Promise<LimitDescriptor[]> {
  const response = await fetch(`${API_URL}/limits`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Failed to load limits (${response.status})`);
  return (await response.json()) as LimitDescriptor[];
}

export async function fetchSummary(): Promise<Record<string, number>> {
  const response = await fetch(`${API_URL}/notifications/summary`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Failed to load summary (${response.status})`);
  return (await response.json()) as Record<string, number>;
}

export { ListNotificationsQuery };
