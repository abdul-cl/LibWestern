import { afterEach, describe, expect, test, vi } from 'vitest';
import { collect } from '@/lib/collect/collect';
import { POST } from '@/app/api/collect/route';

const req = (secret?: string) =>
  new Request('http://localhost/api/collect', {
    method: 'POST',
    headers: secret === undefined ? {} : { 'x-collect-secret': secret },
  });

vi.mock('@/db/store', () => ({ getDb: () => ({}), drizzleStore: () => ({}) }));
vi.mock('@/lib/collect/collect', () => ({ collect: vi.fn(), defaultCollectDeps: {} }));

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

  test('200 when at least one lid succeeded', async () => {
    vi.stubEnv('COLLECT_SECRET', 's3cret');
    vi.mocked(collect).mockResolvedValue([
      { lid: 1, changes: 2, ok: true },
      { lid: 2, changes: 0, ok: false, reason: 'x' },
    ]);
    const res = await POST(req('s3cret'));
    expect(res.status).toBe(200);
    expect(await res.json()).toHaveLength(2);
  });
  test('502 with the same body when every lid failed', async () => {
    vi.stubEnv('COLLECT_SECRET', 's3cret');
    const body = [{ lid: 1, changes: 0, ok: false, reason: 'x' }];
    vi.mocked(collect).mockResolvedValue(body);
    const res = await POST(req('s3cret'));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual(body);
  });
});
