import {
  afterEach, describe, expect, it, vi,
} from 'vitest';

import { fetchLikeStatus, LIKE_API_BASE, submitLike } from '../src/story/tololoLikes';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Tololo like counter client', () => {
  it('reads the count and liked state for Tololo', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ count: 42, liked: true }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchLikeStatus()).resolves.toEqual({ count: 42, liked: true });
    expect(fetchMock).toHaveBeenCalledWith(`${LIKE_API_BASE}/api/likes?target=tololo`, {
      signal: undefined,
    });
  });

  it('posts a Turnstile token and returns the updated count', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ count: 43, liked: true, added: true }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(submitLike('challenge-token')).resolves.toEqual({
      count: 43,
      liked: true,
      added: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(`${LIKE_API_BASE}/api/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: 'tololo', token: 'challenge-token' }),
    });
  });

  it('surfaces server errors from the like endpoint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Turnstile challenge was not accepted.' }), {
        status: 400,
      }),
    ));

    await expect(submitLike('bad-token')).rejects.toThrow('Turnstile challenge was not accepted.');
  });
});
