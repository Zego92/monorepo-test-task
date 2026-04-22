import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LimitCode, type Notification } from '@nt/contracts';
import { NotificationsTable } from './notifications-table';

describe('NotificationsTable', () => {
  it('renders empty state when no items', () => {
    render(<NotificationsTable items={[]} />);
    expect(screen.getByText(/No notifications yet/i)).toBeInTheDocument();
  });

  it('renders a row for every notification', () => {
    const items: Notification[] = [
      {
        id: '1',
        userId: 10,
        limit: LimitCode.TopSecretRead,
        triggeredAt: new Date('2025-05-01T00:00:00Z'),
        triggerEventHash: 'h1',
        createdAt: new Date('2025-05-01T00:00:01Z'),
      },
      {
        id: '2',
        userId: 11,
        limit: LimitCode.ThreeUserDeletions,
        triggeredAt: new Date('2025-05-01T00:00:02Z'),
        triggerEventHash: 'h2',
        createdAt: new Date('2025-05-01T00:00:03Z'),
      },
    ];
    render(<NotificationsTable items={items} />);
    expect(screen.getByText('#10')).toBeInTheDocument();
    expect(screen.getByText('#11')).toBeInTheDocument();
    expect(screen.getByText('Top-secret read')).toBeInTheDocument();
    expect(screen.getByText('3 deletions')).toBeInTheDocument();
  });
});
