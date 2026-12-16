import { CACHE_CONTROL, parseRoomsQuery } from '@/lib/api/params';
import { defaultDeps, getRooms } from '@/lib/service';

export const dynamic = 'force-dynamic';

export async function GET(req: Request): Promise<Response> {
  const parsed = parseRoomsQuery(new URL(req.url).searchParams, defaultDeps.now());
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const { lid, dateISO } = parsed.value;
  const result = await getRooms(lid, dateISO);
  return Response.json({ lid, date: dateISO, ...result }, { headers: { 'Cache-Control': CACHE_CONTROL } });
}
