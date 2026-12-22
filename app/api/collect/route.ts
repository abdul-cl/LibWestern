import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { drizzleStore, getDb } from '@/db/store';
import { collect, defaultCollectDeps } from '@/lib/collect/collect';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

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
  let db: ReturnType<typeof getDb>;
  try {
    db = getDb();
  } catch {
    // The driver's error can quote the connection string, so it is not logged.
    console.error('[collect] database not configured; check DATABASE_URL');
    return NextResponse.json({ error: 'database not configured' }, { status: 503 });
  }
  const results = await collect(drizzleStore(db), defaultCollectDeps);
  // 502 when every lid failed, so `curl -fsS` fails the cron job and the owner notices.
  const allFailed = results.length > 0 && results.every(r => !r.ok);
  return NextResponse.json(results, { status: allFailed ? 502 : 200 });
}
