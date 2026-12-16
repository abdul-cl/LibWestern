import { CACHE_CONTROL, parseAt } from '@/lib/api/params';
import { defaultDeps, getSpotDetail } from '@/lib/service';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const parsed = parseAt(new URL(req.url).searchParams.get('at'), defaultDeps.now());
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const detail = await getSpotDetail(id, parsed.at);
  if (!detail) return Response.json({ error: 'spot not found' }, { status: 404 });
  return Response.json({ at: parsed.at.toISOString(), ...detail }, { headers: { 'Cache-Control': CACHE_CONTROL } });
}
