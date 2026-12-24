import { SPOTS } from '@/data/spots';
import { CACHE_CONTROL, parseAt, recommendQuerySchema } from '@/lib/api/params';
import { defaultDeps, getRecommendations } from '@/lib/service';

export const dynamic = 'force-dynamic';

/** `elsewhere=true` with a spot id as `from` asks for places to go instead of that spot's building. */
export async function GET(req: Request): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const query = recommendQuerySchema.safeParse(Object.fromEntries(params));
  if (!query.success) {
    return Response.json({ error: query.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') }, { status: 400 });
  }
  const { at: rawAt, ...q } = query.data;
  const parsed = parseAt(rawAt ?? null, defaultDeps.now());
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const leaving = params.get('elsewhere') === 'true' ? SPOTS.find(s => s.id === q.fromSpotId) : undefined;
  const recommendations = await getRecommendations(leaving ? { ...q, awayFrom: leaving.buildingId } : q, parsed.at);
  if (recommendations === null) return Response.json({ error: 'unknown spot' }, { status: 400 });
  return Response.json(
    { at: parsed.at.toISOString(), recommendations },
    { headers: { 'Cache-Control': CACHE_CONTROL } },
  );
}
