import { PoisonPillError } from './poison-pill.error.js';

describe('PoisonPillError', () => {
  it('preserves instanceof across rethrow', () => {
    const rethrow = (err: unknown): never => {
      throw err;
    };
    let caught: unknown;
    try {
      rethrow(new PoisonPillError('bad json'));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(PoisonPillError);
    expect(caught).toBeInstanceOf(Error);
  });

  it('sets name to PoisonPillError', () => {
    const error = new PoisonPillError('bad json');
    expect(error.name).toBe('PoisonPillError');
  });

  it('carries reason as message and wraps original cause', () => {
    const original = new Error('unexpected token < in JSON at position 0');
    const error = new PoisonPillError('parse failed', original);
    expect(error.message).toBe('parse failed');
    expect((error as { cause?: unknown }).cause).toBe(original);
  });
});
