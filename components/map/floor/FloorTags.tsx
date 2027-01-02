'use client';

import { invalidate } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { type FloorFocus, useLit, usePicked } from '@/components/floor/focus';
import BookNow from '@/components/place/BookNow';
import Lock from '@/components/study/Lock';
import { shownChance } from '@/lib/estimate/chance';
import { heatColor, ROOM_COLORS } from '@/lib/floors/colors';
import { areaFacts } from '@/lib/floors/describe';
import { type PlanLabel, planLabels } from '@/lib/floors/labels';
import type { FloorNow } from '@/lib/floors/now';
import { toWorld } from '@/lib/floors/plan';
import { roomWords } from '@/lib/floors/rooms';
import type { XY } from '@/lib/floors/types';
import type { XZ } from '@/lib/map/types';
import type { FloorScene } from './scene';
import type { TagBoard } from './tagBoard';

/** The colour of its place on the plan. */
const Mark = ({ color }: { color: string }) => <span className="ftag__mark" style={{ background: color }} />;

/** A label's own line, and below it, while it is pointed at or picked, what there is to say about its place. */
function Contents({ label, now, lit, picked }: { label: PlanLabel; now: FloorNow; lit: boolean; picked: boolean }) {
  if (label.kind === 'place') return <span className="ftag__line">{label.text}</span>;
  if (label.kind === 'room') {
    const { room } = label;
    const words = roomWords(room);
    return (
      <>
        <span className="ftag__line">
          {lit ? <Mark color={ROOM_COLORS[room.state]} /> : null}
          {lit ? room.name : room.short}
        </span>
        {lit ? (
          <span className="ftag__facts">
            {words}
            {words ? <br /> : null}
            {room.seats} seats{room.onlyFor ? `, only for ${room.onlyFor}` : null}
          </span>
        ) : null}
        {picked && room.bookUrl ? <BookNow name={room.name} url={room.bookUrl} free={room.state === 'free'} again /> : null}
      </>
    );
  }
  const { area } = label;
  const chance = now.chances.get(area.id);
  const limit = now.limits.get(area.id);
  return (
    <>
      <span className="ftag__line">
        {chance === undefined ? null : <Mark color={heatColor(chance)} />}
        <span className="ftag__name">{area.name}</span>
        {limit && !limit.mine ? <Lock /> : now.closed.has(area.id) ? <span className="ftag__closed">Closed</span> : chance === undefined ? null : <span className="ftag__pct">{shownChance(chance)}%</span>}
      </span>
      {lit ? (
        <span className="ftag__facts">
          {limit ? `Only for ${limit.who}. ` : null}
          {areaFacts(area, now.plan)}
        </span>
      ) : null}
      {picked && limit?.mine && limit.bookAt ? <BookNow name={area.name} url={limit.bookAt} free again /> : null}
    </>
  );
}

/** Measures every label in its two forms, and hands them to the scene. */
function layOut(layer: HTMLElement, labels: readonly PlanLabel[], frame: FloorScene['frame'], lit: string | null, board: TagBoard): void {
  const els = new Map(Array.from(layer.querySelectorAll<HTMLElement>('[data-key]'), el => [el.dataset.key!, el]));
  const sizes = (form: 'full' | 'short') => {
    for (const el of els.values()) el.dataset.form = form;
    return new Map(Array.from(els, ([key, el]) => [key, { w: el.offsetWidth, h: el.offsetHeight }]));
  };
  const short = sizes('short');
  const full = sizes('full');
  for (const key of board.keys()) if (!els.has(key)) board.delete(key);
  const { x: ox, z: oz } = frame;
  /** An arrow on the plan, on the campus map. */
  const arrow = (p: XY): XZ => {
    const [x, z] = toWorld(frame, p);
    return [x - ox, z - oz];
  };
  for (const { key, at, kind, half, rank } of labels) {
    const el = els.get(key);
    if (!el) continue;
    const [x, z] = toWorld(frame, at);
    const last = board.get(key);
    const active = key === lit;
    // Only a part with a figure, or a word in its place, has something shorter to show.
    const brief = kind === 'area' && !active && el.querySelector('.ftag__pct, .ftag__closed, .lock') !== null;
    const tag = { x: 0, y: 0, full: full.get(key)!, short: brief ? short.get(key)! : { w: 0, h: 0 }, span: Infinity, rank, active, form: last?.tag.form ?? ('hidden' as const), box: last?.tag.box ?? { left: 0, top: 0, right: 0, bottom: 0 } };
    if (last) [tag.x, tag.y, tag.span] = [last.tag.x, last.tag.y, last.tag.span];
    el.dataset.form = tag.form;
    board.set(key, { el, x, z, half: half ? [arrow([half[0], 0]), arrow([0, half[1]])] : null, tag, written: last?.el === el ? last.written : { x: NaN, y: NaN } });
  }
}

/**
 * The names and figures on the open floor, over the map stage: pressing one is pressing the plan below it. For screen
 * readers and the keyboard, the list beside the plan has all of it.
 */
export default function FloorTags({ scene, focus, board }: { scene: FloorScene; focus: FloorFocus; board: TagBoard }) {
  const { now, frame } = scene;
  const layer = useRef<HTMLDivElement>(null);
  const lit = useLit(focus);
  const picked = usePicked(focus);
  const labels = useMemo(() => planLabels(now), [now]);
  useLayoutEffect(() => {
    if (layer.current) layOut(layer.current, labels, frame, lit, board);
    invalidate();
  }, [labels, now, frame, lit, picked, board]);
  useLayoutEffect(() => () => board.clear(), [board]);
  return (
    <div ref={layer} className="ftags" aria-hidden="true">
      {labels.map(label => (
        <div key={label.key} className="ftag" data-key={label.key} data-kind={label.kind} data-state={label.kind === 'room' ? label.room.state : undefined} data-lit={label.key === lit || undefined}>
          <Contents label={label} now={now} lit={label.key === lit} picked={label.key === picked} />
        </div>
      ))}
    </div>
  );
}
