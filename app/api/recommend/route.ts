import { SPOTS } from '@/data/spots';
import { CACHE_CONTROL, parseAt, recommendQuerySchema } from '@/lib/api/params';
import { defaultDeps, getRecommendations } from '@/lib/service';

export const dynamic = 'force-dynamic';

export async function GET(req: Request): Promise<Response> {
  const query = recommendQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!query.success) {
    return Response.json({ error: query.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') }, { status: 400 });
  }
  const { at: rawAt, elsewhere, ...q } = query.data;
  const parsed = parseAt(rawAt ?? null, defaultDeps.now());
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const leaving = elsewhere ? SPOTS.find(s => s.id === q.fromSpotId) : undefined;
  const recommendations = await getRecommendations(leaving ? { ...q, awayFrom: leaving.buildingId } : q, parsed.at);
  if (recommendations === null) return Response.json({ error: 'unknown spot' }, { status: 400 });
  return Response.json(
    { at: parsed.at.toISOString(), recommendations },
    { headers: { 'Cache-Control': CACHE_CONTROL } },
  );
}
