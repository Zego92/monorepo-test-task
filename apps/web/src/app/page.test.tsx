import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LimitCode, type Notification } from '@nt/contracts';

vi.mock('@/lib/realtime', () => ({
  useNotificationStream: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  fetchLimits: vi.fn(),
  fetchNotifications: vi.fn(),
  fetchSummary: vi.fn(),
}));

// Silence recharts ResponsiveContainer — its internal ResizeObserver is noisy
// in jsdom and SummaryChart itself is not under test here.
vi.mock('@/components/summary-chart', () => ({
  SummaryChart: () => null,
}));

import HomePage from './page';
import { fetchLimits, fetchNotifications, fetchSummary } from '@/lib/api';
import { useNotificationStream } from '@/lib/realtime';

const mockedFetchLimits = vi.mocked(fetchLimits);
const mockedFetchNotifications = vi.mocked(fetchNotifications);
const mockedFetchSummary = vi.mocked(fetchSummary);
const mockedUseNotificationStream = vi.mocked(useNotificationStream);

const baselineRow: Notification = {
  id: 'baseline-1',
  userId: 999,
  limit: LimitCode.TopSecretRead,
  triggeredAt: new Date('2026-01-01T00:00:00Z'),
  triggerEventHash: 'baseline-hash',
  createdAt: new Date('2026-01-01T00:00:01Z'),
};

function renderHome() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  );
}

describe('<HomePage /> · WS filter', () => {
  let captured: ((n: Notification) => void) | null;

  beforeAll(() => {
    if (!('ResizeObserver' in globalThis)) {
      (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(() => {
    captured = null;
    mockedFetchLimits.mockResolvedValue([]);
    mockedFetchNotifications.mockResolvedValue({ items: [baselineRow], nextCursor: null });
    mockedFetchSummary.mockResolvedValue({
      TopSecretRead: 0,
      ThreeUserDeletions: 0,
      TwoUserUpdatedIn1Minute: 0,
    });
    mockedUseNotificationStream.mockImplementation((cb) => {
      captured = cb;
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('does NOT prepend notifications that do not match active filters', async () => {
    renderHome();

    // Baseline row hydrated from the initial list query (filters empty).
    expect(await screen.findByText('#999')).toBeInTheDocument();

    // Activate a userId filter = 42. This triggers a new list query under a
    // different listKey — wait for that second call to settle so the
    // useCallback that captures filters.userId = '42' is the active one.
    const userIdInput = screen.getByPlaceholderText('all') as HTMLInputElement;
    fireEvent.change(userIdInput, { target: { value: '42' } });

    await waitFor(() => {
      expect(mockedFetchNotifications).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 42 }),
      );
    });

    expect(captured).toBeTypeOf('function');

    // Incoming WS notification for a DIFFERENT user — must be skipped.
    await act(async () => {
      captured!({
        id: 'incoming-no-match',
        userId: 7,
        limit: LimitCode.TopSecretRead,
        triggeredAt: new Date('2026-02-02T00:00:00Z'),
        triggerEventHash: 'h-no-match',
        createdAt: new Date('2026-02-02T00:00:01Z'),
      });
    });

    // Let React flush any (non-)mutation before we assert absence.
    await new Promise((r) => setTimeout(r, 10));

    expect(screen.queryByText('#7')).not.toBeInTheDocument();
  });

  it('DOES prepend notifications that match active filters', async () => {
    renderHome();

    expect(await screen.findByText('#999')).toBeInTheDocument();

    const userIdInput = screen.getByPlaceholderText('all') as HTMLInputElement;
    fireEvent.change(userIdInput, { target: { value: '42' } });

    await waitFor(() => {
      expect(mockedFetchNotifications).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 42 }),
      );
    });

    expect(captured).toBeTypeOf('function');

    await act(async () => {
      captured!({
        id: 'incoming-match',
        userId: 42,
        limit: LimitCode.TopSecretRead,
        triggeredAt: new Date('2026-02-02T00:00:00Z'),
        triggerEventHash: 'h-match',
        createdAt: new Date('2026-02-02T00:00:01Z'),
      });
    });

    expect(await screen.findByText('#42')).toBeInTheDocument();
  });
});
