import { Injectable, Logger } from '@nestjs/common';
import { type OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { PersistedNotification } from '@nt/contracts';
import type { Server } from 'socket.io';

@Injectable()
@WebSocketGateway({
  cors: { origin: (process.env.API_CORS_ORIGIN ?? 'http://localhost:3000').split(',') },
  namespace: '/notifications',
  transports: ['websocket'],
})
export class NotificationsGateway implements OnGatewayInit {
  private readonly logger = new Logger(NotificationsGateway.name);
  private static readonly MAX_BUFFER = 100;

  @WebSocketServer()
  private server?: Server;

  private readonly pendingEmits: PersistedNotification[] = [];

  afterInit(server: Server): void {
    this.server = server;
    while (this.pendingEmits.length > 0) {
      const next = this.pendingEmits.shift()!;
      server.emit('notification.created', next);
    }
  }

  broadcast(notification: PersistedNotification): void {
    if (!this.server) {
      if (this.pendingEmits.length >= NotificationsGateway.MAX_BUFFER) {
        this.pendingEmits.shift();
      }
      this.pendingEmits.push(notification);
      return;
    }
    this.server.emit('notification.created', notification);
    this.logger.debug(`broadcast notification ${notification.id}`);
  }
}
