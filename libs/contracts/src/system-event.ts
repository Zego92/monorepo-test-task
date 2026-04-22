import { z } from 'zod';
import { scopeStringSchema } from './scope.js';

export const systemEventSchema = z.object({
  userId: z.number().int().positive(),
  scope: scopeStringSchema,
  date: z.coerce.date(),
});

export type SystemEvent = z.infer<typeof systemEventSchema>;
