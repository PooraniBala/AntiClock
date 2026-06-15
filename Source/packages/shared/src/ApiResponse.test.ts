import { describe, it, expect } from 'vitest';
import type { ApiResponse } from './ApiResponse';

describe('ApiResponse type', () => {
  it('can represent a successful response', () => {
    const response: ApiResponse<{ id: number }> = {
      data: { id: 1 },
      error: null,
      meta: null,
    };
    expect(response.data?.id).toBe(1);
    expect(response.error).toBeNull();
  });

  it('can represent an error response', () => {
    const response: ApiResponse<never> = {
      data: null,
      error: 'Not found',
      meta: { code: 'NOT_FOUND' },
    };
    expect(response.error).toBe('Not found');
    expect(response.meta?.code).toBe('NOT_FOUND');
  });
});
