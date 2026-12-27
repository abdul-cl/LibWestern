'use client';

import { type ReactNode, type Ref, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { PlaceList, PlaceListHeader } from '@/components/mobile/PlaceList';
import { useMinute } from '@/components/panel/useMinute';
import { allClosed, type BuildingSummary } from '@/lib/map/buildings';
import { listSubtitle, placeRows } from '@/lib/mobile/places';
import { moveFocus } from '@/lib/moveFocus';

export interface PlaceBrowserHandle {
  /** Focuses a place's row; false when it is not rendered (filtered out, or the list is not showing). */
  focusRow(id: string): boolean;
  focusTitle(): void;
}

interface Props {
  summaries: Map<string, BuildingSummary>;
  /** The time the summaries are for; it lags behind `at` while a newly picked time loads. */
  viewsAt: string | null;
  at: string | null;
  loading: boolean;
  error: string | null;
  onPick(id: string): void;
  /** Search was focused or tapped. */
  onSearchStart(): void;
  onSearch(query: string): void;
  ref?: Ref<PlaceBrowserHandle>;
  children(parts: { header: ReactNode; body: ReactNode }): ReactNode;
}

/**
 * The phone list. It owns the search text, so typing re-renders only what the shell puts the two parts in, never the map.
 * The shell may show something else in their place (an open place); the search survives that.
 */
export default function PlaceBrowser({ summaries, viewsAt, at, loading, error, onPick, onSearchStart, onSearch, ref, children }: Props) {
  const [query, setQuery] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // Not worked out on every keystroke, but every minute, since "tomorrow" turns into today overnight.
  const minute = useMinute();
  const rows = useMemo(() => placeRows(summaries.values(), viewsAt, new Date(minute)), [summaries, viewsAt, minute]);
  const closed = viewsAt === at && allClosed(summaries);
  const subtitle = useMemo(() => listSubtitle(at, closed), [at, closed]);

  useImperativeHandle(
    ref,
    () => ({
      focusRow(id) {
        const row = list.current?.querySelector<HTMLElement>(`[data-place="${CSS.escape(id)}"]`);
        moveFocus(row);
        return Boolean(row);
      },
      focusTitle() {
        moveFocus(title.current);
      },
    }),
    [],
  );

  const search = (q: string) => {
    setQuery(q);
    onSearch(q);
  };

  return children({
    header: (
      <PlaceListHeader titleRef={title} subtitle={subtitle} error={error} query={query} onQuery={search} onSearchStart={onSearchStart} />
    ),
    body: <PlaceList ref={list} rows={rows} at={at} loading={loading} error={error} query={query} onPick={onPick} />,
  });
}
