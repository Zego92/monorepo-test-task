import { z } from 'zod';
import { limitCodeSchema } from './limit-code.js';
import { notificationSchema } from './notification.js';

export const listNotificationsQuerySchema = z
  .object({
    userId: z.coerce.number().int().positive().optional(),
    limit: limitCodeSchema.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    cursor: z.string().optional(),
    pageSize: z.coerce.number().int().min(1).max(200).default(50),
  })
  .strict();

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;

export const listNotificationsResponseSchema = z.object({
  items: z.array(notificationSchema),
  nextCursor: z.string().nullable(),
});

export type ListNotificationsResponse = z.infer<typeof listNotificationsResponseSchema>;

export const summaryQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .strict();

export type SummaryQuery = z.infer<typeof summaryQuerySchema>;

export const limitDescriptorSchema = z.object({
  code: limitCodeSchema,
  description: z.string(),
});

export type LimitDescriptor = z.infer<typeof limitDescriptorSchema>;
