'use client';

import { useState } from 'react';
import { type Lazy, useLazy } from '@/lib/map/useLazy';
import { useMinute } from './useMinute';

/**
 * What a section shows from `url`: asked for once it is `open`, then again as each minute begins. The last answer stays
 * up while the next one is on its way, if that one fails, and while the section closes.
 */
export function useSectionData<T>(url: string | null, parse: (body: unknown) => T | null, open: boolean): Lazy<T> {
  const minute = useMinute();
  const [last, setLast] = useState<{ url: string; data: T } | null>(null);
  const held = last !== null && last.url === url ? last : null;

  // useLazy asks once per url. A fragment never reaches the server, so changing it asks again; two are enough, as an
  // answer has expired by the time its turn comes round.
  const [turn, setTurn] = useState({ minute, n: 0 });
  if (turn.minute !== minute) setTurn({ minute, n: held ? 1 - turn.n : turn.n });

  const res = useLazy(open && url !== null ? `${url}#${turn.n}` : null, parse);
  if (url !== null && res.status === 'ready' && res.data !== held?.data) setLast({ url, data: res.data });

  return res.status !== 'ready' && held ? { status: 'ready', data: held.data } : res;
}
