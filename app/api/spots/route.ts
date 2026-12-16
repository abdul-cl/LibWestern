import { CACHE_CONTROL, parseAt } from '@/lib/api/params';
import { defaultDeps, getSpotsView } from '@/lib/service';

export const dynamic = 'force-dynamic';

export async function GET(req: Request): Promise<Response> {
  const parsed = parseAt(new URL(req.url).searchParams.get('at'), defaultDeps.now());
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const spots = await getSpotsView(parsed.at);
  return Response.json({ at: parsed.at.toISOString(), spots }, { headers: { 'Cache-Control': CACHE_CONTROL } });
}
