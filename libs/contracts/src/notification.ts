import { z } from 'zod';
import { limitCodeSchema } from './limit-code.js';

export const notificationSchema = z.object({
  id: z.string(),
  userId: z.number().int().positive(),
  limit: limitCodeSchema,
  triggeredAt: z.coerce.date(),
  triggerEventHash: z.string().min(1),
  createdAt: z.coerce.date(),
});

export type Notification = z.infer<typeof notificationSchema>;

export type PersistedNotification = Notification;
