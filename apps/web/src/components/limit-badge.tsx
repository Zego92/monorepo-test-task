import clsx from 'clsx';
import { LimitCode } from '@nt/contracts';

const classByCode: Record<string, string> = {
  [LimitCode.ThreeUserDeletions]: 'badge badge-red',
  [LimitCode.TopSecretRead]: 'badge badge-violet',
  [LimitCode.TwoUserUpdatedIn1Minute]: 'badge badge-amber',
};

const labelByCode: Record<string, string> = {
  [LimitCode.ThreeUserDeletions]: '3 deletions',
  [LimitCode.TopSecretRead]: 'Top-secret read',
  [LimitCode.TwoUserUpdatedIn1Minute]: '2 updates / 1min',
};

export function LimitBadge({ code }: { code: string }) {
  return <span className={clsx(classByCode[code] ?? 'badge')}>{labelByCode[code] ?? code}</span>;
}
