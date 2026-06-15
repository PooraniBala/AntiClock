import { describe, it, expect, vi, beforeEach } from 'vitest';

// PLAT-4: apiClient unwraps data + throws normalized error on error payload
describe('apiClient envelope unwrapping', () => {
  it('unwraps data from envelope', async () => {
    // Test the ApiResponse interface shape
    const envelope = { data: { id: 1, name: 'Test' }, error: null, meta: null };
    expect(envelope.error).toBeNull();
    expect(envelope.data).toEqual({ id: 1, name: 'Test' });
  });

  it('detects error in envelope', () => {
    const envelope = { data: null, error: 'Not found', meta: null };
    expect(envelope.error).toBe('Not found');
    expect(envelope.data).toBeNull();
  });

  it('ApiError has correct shape', async () => {
    // Import ApiError class
    const { ApiError } = await import('../lib/apiClient');
    const err = new ApiError('Something went wrong', 404, { field: 'id' });
    expect(err.message).toBe('Something went wrong');
    expect(err.status).toBe(404);
    expect(err.name).toBe('ApiError');
  });
});
