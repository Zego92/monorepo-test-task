import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LimitCode } from '@nt/contracts';
import { LimitBadge } from './limit-badge';

describe('LimitBadge', () => {
  it.each([
    [LimitCode.ThreeUserDeletions, '3 deletions'],
    [LimitCode.TopSecretRead, 'Top-secret read'],
    [LimitCode.TwoUserUpdatedIn1Minute, '2 updates / 1min'],
  ])('%s renders as %s', (code, label) => {
    render(<LimitBadge code={code} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('falls back to code when unknown', () => {
    render(<LimitBadge code="UNKNOWN_LIMIT" />);
    expect(screen.getByText('UNKNOWN_LIMIT')).toBeInTheDocument();
  });
});
