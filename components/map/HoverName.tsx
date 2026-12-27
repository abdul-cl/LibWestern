'use client';

import { useLayoutEffect, useRef } from 'react';
import { type AnchorStore, type Box, boxAbove, isNear, onPixel } from '@/lib/map/anchors';
import { coversOf } from './covers';

/** Keeps this far (px) inside the map, and from what lies over it. */
const INSET = 8;

/** `n` limited to [lo, hi]; `lo` wins when the range is empty. */
const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(n, hi));

interface Props {
  /** The building under the pointer. */
  id: string;
  /** Its full name. */
  name: string;
  anchors: AnchorStore;
}

/**
 * The full name of the building under the pointer, in place of its label. It says no more than that: a click opens the
 * rest. A plate of its own, so that neither the labels round it nor the one the pointer may be on have to change size. It
 * follows the building, all of it on the map and beside an open popup rather than under it, and is only for the eye: the labels are named in full for screen readers.
 */
export default function HoverName({ id, name, anchors }: Props) {
  const plate = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = plate.current;
    const stage = el?.offsetParent;
    if (!el || !stage) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    const box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
    const place = () => {
      const anchor = anchors.getAnchor(id);
      if (!anchor) return;
      boxAbove(anchor, w, h, box);
      const right = stage.clientWidth - w - INSET;
      let x = clamp(box.left, INSET, right);
      const y = clamp(box.top, INSET, stage.clientHeight - h - INSET);
      for (const cover of coversOf(anchors).boxes) {
        if (!isNear({ left: x, top: y, right: x + w, bottom: y + h }, cover, 0)) continue;
        const beside = anchor.x < (cover.left + cover.right) / 2 ? cover.left - w - INSET : cover.right + INSET;
        if (beside >= INSET && beside <= right) x = beside;
      }
      el.style.transform = `translate3d(${onPixel(x)}px, ${onPixel(y)}px, 0)`;
    };
    place();
    return anchors.subscribe(place);
  }, [id, name, anchors]);
  return (
    <p ref={plate} className="hover-name" aria-hidden="true">
      {name}
    </p>
  );
}
