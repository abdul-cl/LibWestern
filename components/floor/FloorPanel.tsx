'use client';

import { type RefObject, useEffect, useId, useRef } from 'react';
import { useShield } from '@/components/popup/useShield';
import { moveFocus } from '@/lib/moveFocus';
import { useUnfolding } from '@/lib/useUnfolding';
import FloorBody from './FloorBody';
import FloorHead from './FloorHead';
import type { FloorFocus } from './focus';
import type { FloorView } from './useFloor';

interface Props {
  view: FloorView;
  focus: FloorFocus;
  viewsAt: string | null;
  onFloor(floor: string): void;
  onBack(): void;
  onAt(at: string): void;
  /** The panel itself, for the camera to keep the floor clear of. */
  ref: RefObject<HTMLElement | null>;
}

const ignore = () => {};

/** On the desktop layout, what goes with an open floor's plan, down the left of the map. */
export default function FloorPanel({ view, focus, viewsAt, onFloor, onBack, onAt, ref }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useShield(ref, ignore);
  useUnfolding(scroller);
  // The list it was opened from is gone: focus goes on to the floor's name.
  useEffect(() => moveFocus(title.current), []);
  return (
    <section ref={ref} className="floor-panel" aria-labelledby={titleId}>
      <FloorHead view={view} viewsAt={viewsAt} onFloor={onFloor} onBack={onBack} title={title} titleId={titleId} />
      <div ref={scroller} className="floor-panel__body">
        <FloorBody key={view.floor.floor} view={view} focus={focus} onAt={onAt} follows />
      </div>
    </section>
  );
}
