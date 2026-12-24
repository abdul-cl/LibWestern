// Which labels on the map show in full and which shrink to a dot, so that none ever covers another. `declutter` is pure;
// createDeclutterer runs it on the labels on the stage and writes what changed. Neither allocates per frame.

import { type AnchorStore, type Box, isAnchorSeen, LABEL_DOT_PX, LABEL_STEM_PX } from './anchors';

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
  /** Under the pointer, or holding the keyboard focus. */
  pointed: boolean;
  /** Seat chance 0-100, or -1 without one. */
  chance: number;
  seats: number;
  form: LabelForm;
}

export interface DeclutterOptions {
  /** The stage's size (px): a plate its edge would cut is a dot. */
  width: number;
  height: number;
  /** Boxes the labels keep clear of: the edge pointers. */
  chips?: ReadonlyArray<Readonly<Box>>;
  /** No plate opens over another label's dot. For phones, where a plate only adds the percent and the dot is the place. */
  keepDots?: boolean;
}

/** Plates keep this far (px) from anything else on the map. */
const GAP_PX = 4;
/** A label that shrank needs this much more room (px) before it opens again, so it does not flicker as the map moves. */
const SLACK_PX = 6;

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

/** Fills `out` with a `w` x `h` box standing on a label's stem. */
function above(l: Readonly<LabelBox>, w: number, h: number, out: Box): Box {
  out.left = l.x - w / 2;
  out.right = l.x + w / 2;
  out.bottom = l.y - LABEL_STEM_PX;
  out.top = out.bottom - h;
  return out;
}

const plateBox = (l: Readonly<LabelBox>, out: Box): Box => above(l, l.w, l.h, out);
const dotBox = (l: Readonly<LabelBox>, out: Box): Box => above(l, LABEL_DOT_PX, LABEL_DOT_PX, out);

/** Whether two boxes are less than `gap` px apart. */
const near = (a: Readonly<Box>, b: Readonly<Box>, gap: number): boolean =>
  a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;

function nearAny(a: Readonly<Box>, boxes: ReadonlyArray<Readonly<Box>> | undefined, gap: number): boolean {
  if (!boxes) return false;
  for (let i = 0; i < boxes.length; i++) if (near(a, boxes[i], gap)) return true;
  return false;
}

/** Open first, then pointed at, then the better seat chance, then the larger building. */
function outranks(a: Readonly<LabelBox>, b: Readonly<LabelBox>): boolean {
  if (a.open !== b.open) return a.open;
  if (a.pointed !== b.pointed) return a.pointed;
  if (a.chance !== b.chance) return a.chance > b.chance;
  return a.seats > b.seats;
}

/** Whether the label ranked `k` has room for its plate, now that the more important ones have theirs. */
function fits(labels: readonly Readonly<LabelBox>[], opts: DeclutterOptions, s: DeclutterScratch, k: number): boolean {
  const l = labels[s.order[k]];
  if (l.w <= 0) return false;
  // The chosen building always keeps its name, and a pointer resting on its plate never loses it.
  if (l.open) return true;
  const slack = l.form === 'full' ? 0 : SLACK_PX;
  const gap = GAP_PX + slack;
  const mine = plateBox(l, s.mine);
  if (mine.left < slack || mine.top < slack || mine.right > opts.width - slack || mine.bottom > opts.height - slack) return false;
  if (nearAny(mine, opts.chips, gap)) return false;
  for (let i = 0; i < labels.length; i++) {
    if (i === k) continue;
    if (i > k && !opts.keepDots) break; // the less important ones give way
    const other = labels[s.order[i]];
    const open = i < k && s.forms[s.order[i]] === 'full';
    if (near(mine, open ? plateBox(other, s.other) : dotBox(other, s.other), gap)) return false;
  }
  return true;
}

/** Whether a plate or an edge pointer would cover some of label `i`'s dot. */
function isCovered(labels: readonly Readonly<LabelBox>[], opts: DeclutterOptions, s: DeclutterScratch, i: number): boolean {
  const l = labels[i];
  const gap = l.form === 'hidden' ? SLACK_PX : 0;
  const mine = dotBox(l, s.mine);
  if (nearAny(mine, opts.chips, gap)) return true;
  for (let j = 0; j < labels.length; j++) {
    if (s.forms[j] === 'full' && near(mine, plateBox(labels[j], s.other), gap)) return true;
  }
  return false;
}

/**
 * Decides every label's form. The most important ones choose first: the open building, the one pointed at, then those
 * with the better seat chance, then the larger buildings. A label is full if its plate is clear of the plates and dots
 * already placed, the edge pointers and the edge of the stage; otherwise it is a dot. `labels[i].form` is the form it
 * has now, which it keeps until there is clearly room, or clearly none.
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
  /** Gives every label on a `width` x `height` stage its form. Call it once a frame, after the anchors are flushed. */
  update(pins: ReadonlyMap<string, HTMLElement>, anchors: AnchorStore, width: number, height: number, keepDots: boolean): void;
}

/**
 * Runs declutter on the labels whose pins are on the stage and writes each new form to its pin (`data-form`, which
 * labels.css draws; React sets the pin's classes, so those are left to it). `labelOf` gives a pin's label, or undefined
 * while it has not been laid out. Labels off the stage take no room and keep the form they had.
 */
export function createDeclutterer(labelOf: (pin: HTMLElement) => LabelBox | undefined): Declutterer {
  const scratch = createDeclutterScratch();
  const labels: LabelBox[] = [];
  const shown: HTMLElement[] = [];
  const opts: Required<DeclutterOptions> = { width: 0, height: 0, chips: [], keepDots: false };
  let store: AnchorStore | null = null;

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

  return {
    update(pins, anchors, width, height, keepDots) {
      store = anchors;
      opts.width = width;
      opts.height = height;
      opts.chips = anchors.chips();
      opts.keepDots = keepDots;
      labels.length = 0;
      shown.length = 0;
      pins.forEach(collect);
      const forms = declutterInto(labels, opts, scratch);
      for (let i = 0; i < labels.length; i++) {
        if (labels[i].form === forms[i]) continue;
        labels[i].form = forms[i];
        shown[i].dataset.form = forms[i];
      }
    },
  };
}
