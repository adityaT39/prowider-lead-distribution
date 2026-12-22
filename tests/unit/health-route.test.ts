import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/health/route';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';

vi.mock('@/lib/db', () => ({ getDb: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

describe('GET /api/health', () => {
  it('answers 503 and logs the cause when the database is unavailable', async () => {
    const cause = new Error('connection refused');
    vi.mocked(getDb).mockImplementation(() => {
      throw cause;
    });
    const logError = vi.spyOn(logger, 'error').mockImplementation(() => {});

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('connection refused');
    expect(logError).toHaveBeenCalledWith('Health check failed', { error: cause });
  });
});
