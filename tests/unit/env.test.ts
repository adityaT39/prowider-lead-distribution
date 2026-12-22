import { describe, expect, it } from 'vitest';
import { readEnv } from '@/lib/env';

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
