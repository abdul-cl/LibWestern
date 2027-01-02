// Which labels on the map show in full and which shrink to a dot, so that none ever covers another. `declutter` is pure;
// createDeclutterer runs it on the labels in sight and writes what changed. Neither allocates per frame.

import { type AnchorStore, type Box, boxAbove, isAnchorSeen, isNear, LABEL_DOT_PX } from './anchors';

/** `full`: the whole plate. `dot`: only the status dot, on its stem. `hidden`: a dot that something would half cover, so it is not drawn. */
export type LabelForm = 'full' | 'dot' | 'hidden';

/** One label: where it is, how big its plate is, what ranks it, and the form it has now. */
export interface LabelBox {
  /** Its anchor, at the foot of its stem (stage px): the plate is centred above it. */
  x: number;
  y: number;
  /** The plate's size (px). No width: there is nothing to show but the dot. */
  w: number;
  h: number;
  open: boolean;
  /** Holding the keyboard focus. (The one under the pointer needs no room: see HoverName.) */
  focused: boolean;
  /** Seat chance 0-100, or -1 without one. */
  chance: number;
  seats: number;
  form: LabelForm;
}

export interface DeclutterOptions {
  /** The size (px) of the map in sight: a plate its edge would cut is a dot. */
  width: number;
  height: number;
  /** Boxes the labels keep clear of: the edge pointers. */
  chips?: ReadonlyArray<Readonly<Box>>;
  /** Every dot stays: no plate opens over another label's dot. For phones, where a plate only adds the percent and the dot is the place. */
  keepDots?: boolean;
  /** The map stands still, so no label can flicker: one that shrank opens wherever there is room. */
  still?: boolean;
}

/** Plates keep this far (px) from anything else on the map. */
const GAP_PX = 4;
/** A label that shrank needs this much more room (px) before it opens again, so it does not flicker as the map moves. */
const SLACK_PX = 10;
/** The map stands still once its labels have not been laid out for this long (ms). */
const STILL_MS = 150;

/** Reusable working memory for declutterInto. */
export interface DeclutterScratch {
  /** Indices of the labels, the most important first. */
  order: number[];
  forms: LabelForm[];
  mine: Box;
  other: Box;
}

const emptyBox = (): Box => ({ left: 0, top: 0, right: 0, bottom: 0 });

export function createDeclutterScratch(): DeclutterScratch {
  return { order: [], forms: [], mine: emptyBox(), other: emptyBox() };
}

const plateBox = (l: Readonly<LabelBox>, out: Box): Box => boxAbove(l, l.w, l.h, out);
const dotBox = (l: Readonly<LabelBox>, out: Box): Box => boxAbove(l, LABEL_DOT_PX, LABEL_DOT_PX, out);

function isNearAny(a: Readonly<Box>, boxes: ReadonlyArray<Readonly<Box>> | undefined, gap: number): boolean {
  if (!boxes) return false;
  for (let i = 0; i < boxes.length; i++) if (isNear(a, boxes[i], gap)) return true;
  return false;
}

/** Open first, then the one with the focus, then the better seat chance, then the larger building. */
function outranks(a: Readonly<LabelBox>, b: Readonly<LabelBox>): boolean {
  if (a.open !== b.open) return a.open;
  if (a.focused !== b.focused) return a.focused;
  if (a.chance !== b.chance) return a.chance > b.chance;
  return a.seats > b.seats;
}

/** Whether the label ranked `k` has room for its plate, now that the more important ones have theirs. */
function fits(labels: readonly Readonly<LabelBox>[], opts: DeclutterOptions, s: DeclutterScratch, k: number): boolean {
  const l = labels[s.order[k]];
  if (l.w <= 0) return false;
  // The chosen building always keeps its name.
  if (l.open) return true;
  const slack = l.form === 'full' || opts.still ? 0 : SLACK_PX;
  const gap = GAP_PX + slack;
  const mine = plateBox(l, s.mine);
  if (mine.left < slack || mine.top < slack || mine.right > opts.width - slack || mine.bottom > opts.height - slack) return false;
  if (isNearAny(mine, opts.chips, gap)) return false;
  for (let i = 0; i < labels.length; i++) {
    if (i === k) continue;
    if (i > k && !opts.keepDots) break; // the less important ones give way
    const other = labels[s.order[i]];
    const open = i < k && s.forms[s.order[i]] === 'full';
    if (isNear(mine, open ? plateBox(other, s.other) : dotBox(other, s.other), gap)) return false;
  }
  return true;
}

/** Whether a plate would cover some of label `i`'s dot, or an edge pointer that found nowhere else to go (see edges). */
function isCovered(labels: readonly Readonly<LabelBox>[], opts: DeclutterOptions, s: DeclutterScratch, i: number): boolean {
  const l = labels[i];
  const gap = l.form === 'hidden' && !opts.still ? SLACK_PX : 0;
  const mine = dotBox(l, s.mine);
  if (!opts.keepDots && isNearAny(mine, opts.chips, gap)) return true;
  for (let j = 0; j < labels.length; j++) {
    if (s.forms[j] === 'full' && isNear(mine, plateBox(labels[j], s.other), gap)) return true;
  }
  return false;
}

/**
 * Decides every label's form. The most important ones choose first: the open building, the one with the keyboard focus, then those
 * with the better seat chance, then the larger buildings. A label is full if its plate is clear of the plates and dots
 * already placed, the edge pointers and the edge of the map; otherwise it is a dot. `labels[i].form` is the form it
 * has now, which it keeps until there is clearly room, or clearly none. (On a map that stands still it makes no difference.)
 * Fills and returns `scratch.forms`, in the order of `labels` (valid until the next call with the same scratch).
 */
export function declutterInto(labels: readonly Readonly<LabelBox>[], opts: DeclutterOptions, s: DeclutterScratch): readonly LabelForm[] {
  const n = labels.length;
  s.order.length = n;
  s.forms.length = n;
  // Insertion sort (a couple of dozen labels); a full tie keeps the order given.
  for (let i = 0; i < n; i++) {
    let j = i;
    for (; j > 0 && outranks(labels[i], labels[s.order[j - 1]]); j--) s.order[j] = s.order[j - 1];
    s.order[j] = i;
  }
  for (let k = 0; k < n; k++) s.forms[s.order[k]] = fits(labels, opts, s, k) ? 'full' : 'dot';
  for (let i = 0; i < n; i++) if (s.forms[i] === 'dot' && isCovered(labels, opts, s, i)) s.forms[i] = 'hidden';
  return s.forms;
}

/** declutterInto with a scratch of its own (allocates; for tests and one-off use). */
export function declutter(labels: readonly Readonly<LabelBox>[], opts: DeclutterOptions): readonly LabelForm[] {
  return declutterInto(labels, opts, createDeclutterScratch());
}

export interface Declutterer {
  /** Gives every label in sight on a `width` x `height` stage its form. Call it once a frame, after the anchors are flushed. */
  update(pins: ReadonlyMap<string, HTMLElement>, anchors: AnchorStore, width: number, height: number, keepDots: boolean): void;
  /** Lays the same labels out for a map that stands still. Happens by itself a moment after the last update. */
  settle(): void;
  /** The map is going away: nothing happens by itself any more. */
  stop(): void;
}

/**
 * Runs declutter on the labels in sight and writes each new form to its pin (`data-form`, which
 * labels.css draws; React sets the pin's classes, so those are left to it). `labelOf` gives a pin's label, or undefined
 * while it has not been laid out. Labels out of sight take no room and keep the form they had.
 * Once the map stands still, the same view has the same labels, however the map came there.
 */
export function createDeclutterer(labelOf: (pin: HTMLElement) => LabelBox | undefined): Declutterer {
  const scratch = createDeclutterScratch();
  const labels: LabelBox[] = [];
  const shown: HTMLElement[] = [];
  const opts: Required<DeclutterOptions> = { width: 0, height: 0, chips: [], keepDots: false, still: false };
  let store: AnchorStore | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  // One shared function, so visiting the pins makes no closure.
  const collect = (pin: HTMLElement, id: string) => {
    const label = labelOf(pin);
    const anchor = store?.getAnchor(id);
    if (!label || !anchor || !isAnchorSeen(anchor, opts.width, opts.height)) return;
    label.x = anchor.x;
    label.y = anchor.y;
    labels.push(label);
    shown.push(pin);
  };

  const layOut = (still: boolean) => {
    opts.still = still;
    const forms = declutterInto(labels, opts, scratch);
    for (let i = 0; i < labels.length; i++) {
      if (labels[i].form === forms[i]) continue;
      labels[i].form = forms[i];
      shown[i].dataset.form = forms[i];
    }
  };
  const settle = () => layOut(true);

  return {
    update(pins, anchors, width, height, keepDots) {
      store = anchors;
      const { chips, bottom } = anchors.rim();
      opts.width = width;
      opts.height = Math.min(height, bottom);
      opts.chips = chips;
      opts.keepDots = keepDots;
      labels.length = 0;
      shown.length = 0;
      pins.forEach(collect);
      layOut(false);
      clearTimeout(timer);
      timer = setTimeout(settle, STILL_MS);
    },
    settle,
    stop: () => clearTimeout(timer),
  };
}
