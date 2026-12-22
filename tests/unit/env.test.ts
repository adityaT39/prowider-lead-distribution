import { describe, expect, it } from 'vitest';
import { readEnv, readSecret } from '@/lib/env';

describe('readEnv', () => {
  it('accepts a PostgreSQL connection string', () => {
    const DATABASE_URL = 'postgresql://user:pass@localhost:5432/app';
    expect(readEnv({ DATABASE_URL })).toEqual({ DATABASE_URL });
  });

  it('names a missing variable', () => {
    expect(() => readEnv({})).toThrow('DATABASE_URL');
  });

  it('rejects another kind of URL without revealing it', () => {
    const read = () => readEnv({ DATABASE_URL: 'mysql://user:hunter2@localhost/app' });
    expect(read).toThrow('DATABASE_URL');
    expect(read).not.toThrow('hunter2');
  });
});

describe('readSecret', () => {
  it('returns a valid secret', () => {
    const TEST_TOOLS_PASSWORD = 'long enough';
    expect(readSecret('TEST_TOOLS_PASSWORD', { TEST_TOOLS_PASSWORD })).toBe(TEST_TOOLS_PASSWORD);
  });

  it('rejects a short secret without revealing it', () => {
    const read = () => readSecret('PAYMENT_WEBHOOK_SECRET', { PAYMENT_WEBHOOK_SECRET: 'hunter2' });
    expect(read).toThrow('PAYMENT_WEBHOOK_SECRET');
    expect(read).not.toThrow('hunter2');
  });
});
