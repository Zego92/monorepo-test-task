import { z } from 'zod';

export const LimitCode = {
  ThreeUserDeletions: 'THREE_USER_DELETIONS',
  TopSecretRead: 'TOP_SECRET_READ',
  TwoUserUpdatedIn1Minute: 'TWO_USER_UPDATED_IN_1_MINUTE',
} as const;

export type LimitCode = (typeof LimitCode)[keyof typeof LimitCode];

export const limitCodeSchema = z.enum([
  LimitCode.ThreeUserDeletions,
  LimitCode.TopSecretRead,
  LimitCode.TwoUserUpdatedIn1Minute,
]);

export const LIMIT_DESCRIPTIONS: Record<LimitCode, string> = {
  [LimitCode.ThreeUserDeletions]: 'User performed 3 deletions in a row',
  [LimitCode.TopSecretRead]: 'User read a top-secret resource',
  [LimitCode.TwoUserUpdatedIn1Minute]: 'User updated 2 users within 1 minute',
};
