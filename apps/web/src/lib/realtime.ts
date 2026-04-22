'use client';

import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Notification } from '@nt/contracts';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:3001';

export function useNotificationStream(onEvent: (n: Notification) => void): void {
  const ref = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = io(`${WS_URL}/notifications`, {
      transports: ['websocket'],
      autoConnect: true,
    });
    ref.current = socket;
    socket.on('notification.created', (raw: Notification) => {
      onEvent({
        ...raw,
        triggeredAt: new Date(raw.triggeredAt),
        createdAt: new Date(raw.createdAt),
      });
    });
    return () => {
      socket.disconnect();
      ref.current = null;
    };
  }, [onEvent]);
}
