'use client';

import { type ReactNode, type Ref, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { PlaceList, PlaceListHeader } from '@/components/mobile/PlaceList';
import type { BuildingSummary } from '@/lib/map/buildings';
import { listSubtitle, placeRows } from '@/lib/mobile/places';

export interface PlaceBrowserHandle {
  /** Focuses a place's row; false when it is not rendered (filtered out, or the list is not showing). */
  focusRow(id: string): boolean;
  focusTitle(): void;
}

interface Props {
  summaries: Map<string, BuildingSummary>;
  at: string | null;
  loading: boolean;
  error: string | null;
  onPick(id: string): void;
  /** Search was focused or tapped. */
  onSearchStart(): void;
  ref?: Ref<PlaceBrowserHandle>;
  children(parts: { header: ReactNode; body: ReactNode }): ReactNode;
}

/**
 * The phone list. It owns the search text, so typing re-renders only what the shell puts the two parts in, never the map.
 * The shell may show something else in their place (an open place); the search survives that.
 */
export default function PlaceBrowser({ summaries, at, loading, error, onPick, onSearchStart, ref, children }: Props) {
  const [query, setQuery] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // Both are worked out once per data refresh, not on every keystroke.
  const rows = useMemo(() => placeRows(summaries.values(), at), [summaries, at]);
  const subtitle = useMemo(() => listSubtitle(at), [at]);

  useImperativeHandle(
    ref,
    () => ({
      focusRow(id) {
        const row = list.current?.querySelector<HTMLElement>(`[data-place="${CSS.escape(id)}"]`);
        row?.focus({ preventScroll: true });
        return Boolean(row);
      },
      focusTitle() {
        title.current?.focus({ preventScroll: true });
      },
    }),
    [],
  );

  return children({
    header: (
      <PlaceListHeader titleRef={title} subtitle={subtitle} error={error} query={query} onQuery={setQuery} onSearchStart={onSearchStart} />
    ),
    body: <PlaceList ref={list} rows={rows} loading={loading} query={query} onPick={onPick} />,
  });
}
