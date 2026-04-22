import { z } from 'zod';

export const Resource = {
  User: 'user',
  Payment: 'payment',
  TopSecret: 'top-secret',
} as const;
export type Resource = (typeof Resource)[keyof typeof Resource];

export const Action = {
  Create: 'create',
  Read: 'read',
  Update: 'update',
  Delete: 'delete',
} as const;
export type Action = (typeof Action)[keyof typeof Action];

export const resourceSchema = z.enum([Resource.User, Resource.Payment, Resource.TopSecret]);
export const actionSchema = z.enum([Action.Create, Action.Read, Action.Update, Action.Delete]);

export const scopeStringSchema = z
  .string()
  .regex(/^[a-z-]+\.[a-z]+$/u, 'Scope must be "<resource>.<action>"');

export interface Scope {
  resource: Resource;
  action: Action;
  raw: string;
}

export function parseScope(raw: string): Scope {
  const parsed = scopeStringSchema.parse(raw);
  const [resourceRaw, actionRaw] = parsed.split('.');
  return {
    resource: resourceSchema.parse(resourceRaw),
    action: actionSchema.parse(actionRaw),
    raw: parsed,
  };
}
