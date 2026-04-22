export class PoisonPillError extends Error {
  override readonly name = 'PoisonPillError';

  constructor(reason: string, cause?: unknown) {
    super(reason, cause !== undefined ? { cause } : undefined);
  }
}
