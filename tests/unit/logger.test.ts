import { afterEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@/lib/logger';

afterEach(() => vi.restoreAllMocks());

describe('logger', () => {
  it('writes one JSON line with the error details', () => {
    const output = vi.spyOn(console, 'error').mockImplementation(() => {});

    logger.error('Something failed', { leadId: 7, error: new Error('boom') });

    expect(output).toHaveBeenCalledOnce();
    expect(JSON.parse(String(output.mock.calls[0]?.[0]))).toMatchObject({
      level: 'error',
      message: 'Something failed',
      leadId: 7,
      error: { name: 'Error', message: 'boom' },
    });
  });
});
