import { beforeEach, describe, expect, test, vi } from 'vitest';
import { GET } from '@/app/api/recommend/route';
import { getRecommendations } from '@/lib/service';

const NOW = new Date('2026-12-16T15:30:00Z');

vi.mock('@/lib/service', () => ({
  defaultDeps: { now: () => new Date('2026-12-16T15:30:00Z') },
  getRecommendations: vi.fn(async () => []),
}));

const get = (query: string) => GET(new Request(`https://x.test/api/recommend?${query}`));
const asked = () => vi.mocked(getRecommendations).mock.calls[0];

beforeEach(() => {
  vi.mocked(getRecommendations).mockClear();
});

describe('GET /api/recommend', () => {
  test('from is only where you are, so your own building stays in the running', async () => {
    const res = await get('from=weldon-ground&limit=3');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ at: NOW.toISOString(), recommendations: [] });
    expect(asked()).toEqual([{ fromSpotId: 'weldon-ground', limit: 3 }, NOW]);
  });

  test('elsewhere leaves out the building of the spot you are at', async () => {
    await get('from=weldon-ground&elsewhere=true');
    expect(asked()[0]).toEqual({ fromSpotId: 'weldon-ground', awayFrom: 'weldon' });
  });

  test('elsewhere means nothing without a known spot to leave', async () => {
    await get('from=43.0,-81.2&elsewhere=true');
    expect(asked()[0]).not.toHaveProperty('awayFrom');
  });

  test('an unknown spot and an invalid query are refused', async () => {
    vi.mocked(getRecommendations).mockResolvedValueOnce(null);
    expect((await get('from=nowhere&elsewhere=true')).status).toBe(400);
    expect((await get('group=0')).status).toBe(400);
    expect((await get('at=soon')).status).toBe(400);
  });
});
