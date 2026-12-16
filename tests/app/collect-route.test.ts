import { afterEach, describe, expect, test, vi } from 'vitest';
import { POST } from '@/app/api/collect/route';

const req = (secret?: string) =>
  new Request('http://localhost/api/collect', {
    method: 'POST',
    headers: secret === undefined ? {} : { 'x-collect-secret': secret },
  });

afterEach(() => vi.unstubAllEnvs());

describe('POST /api/collect', () => {
  test('401 without a secret header', async () => {
    vi.stubEnv('COLLECT_SECRET', 's3cret');
    vi.stubEnv('DATABASE_URL', '');
    expect((await POST(req())).status).toBe(401);
  });
  test('401 with a wrong secret (any length)', async () => {
    vi.stubEnv('COLLECT_SECRET', 's3cret');
    expect((await POST(req('nope'))).status).toBe(401);
    expect((await POST(req('s3cret-but-much-longer'))).status).toBe(401);
  });
  test('401 when COLLECT_SECRET is unset or empty, even for an empty header', async () => {
    vi.stubEnv('COLLECT_SECRET', '');
    expect((await POST(req(''))).status).toBe(401);
    expect((await POST(req('x'))).status).toBe(401);
    vi.unstubAllEnvs();
    delete process.env.COLLECT_SECRET;
    expect((await POST(req(''))).status).toBe(401);
  });
});
