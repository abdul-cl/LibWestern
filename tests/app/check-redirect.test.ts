import { getRedirectUrl, unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';
import { describe, expect, test } from 'vitest';
import nextConfig from '@/next.config';

const visit = (path: string) => unstable_getResponseFromNextConfig({ url: `https://libwestern.test${path}`, nextConfig });

describe('/check', () => {
  test('has moved to /spots for good', async () => {
    const res = await visit('/check');
    expect(res.status).toBe(308);
    expect(getRedirectUrl(res)).toBe('https://libwestern.test/spots');
  });

  test.each(['2026-12-18T15:00', '2026-12-18T15:00:00-05:00'])('keeps the picked time %s', async at => {
    const to = new URL(getRedirectUrl(await visit(`/check?at=${encodeURIComponent(at)}`)) ?? '');
    expect(to.pathname).toBe('/spots');
    expect(to.searchParams.get('at')).toBe(at);
  });

  test('leaves every other page alone', async () => {
    expect(getRedirectUrl(await visit('/spots?at=2026-12-18T15:00'))).toBeNull();
    expect(getRedirectUrl(await visit('/'))).toBeNull();
  });
});
