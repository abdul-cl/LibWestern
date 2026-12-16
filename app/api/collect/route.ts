import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { drizzleStore, getDb } from '@/db/store';
import { collect, defaultCollectDeps } from '@/lib/collect/collect';

export const dynamic = 'force-dynamic';

const sha256 = (s: string) => createHash('sha256').update(s).digest();

/** Digests are equal length, so timingSafeEqual neither throws nor leaks the secret's length. */
function authorized(header: string | null): boolean {
  const secret = process.env.COLLECT_SECRET;
  if (!secret || header === null) return false;
  return timingSafeEqual(sha256(header), sha256(secret));
}

export async function POST(req: Request): Promise<Response> {
  // The secret is checked before any database access.
  if (!authorized(req.headers.get('x-collect-secret'))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const results = await collect(drizzleStore(getDb()), defaultCollectDeps);
  // 502 when every lid failed, so `curl -fsS` fails the cron job and the owner notices.
  const allFailed = results.length > 0 && results.every(r => !r.ok);
  return NextResponse.json(results, { status: allFailed ? 502 : 200 });
}
