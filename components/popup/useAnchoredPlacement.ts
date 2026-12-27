'use client';

import { type RefObject, useLayoutEffect } from 'react';
import { coversOf } from '@/components/map/covers';
import { type Anchor, type AnchorStore, type Box, onPixel } from '@/lib/map/anchors';
import { type Placement, placePopup, type PopupSide } from '@/lib/map/popup';

interface Parts {
  /** The area the popup may use. */
  layerRef: RefObject<HTMLElement | null>;
  popupRef: RefObject<HTMLElement | null>;
  /** The two parts its contents consist of. Neither is ever cut short, so together they say how tall it would like to be. */
  headRef: RefObject<HTMLElement | null>;
  bodyRef: RefObject<HTMLElement | null>;
}

/** The card's top and bottom border (px), which its parts leave out. */
const BORDERS = 2;
/** The height of an open section comes and goes in fractions of a pixel: what it leaves of the rest moves this little (px) for no reason. */
const ROUNDING = 2;

/**
 * Keeps the popup next to its building while it is `shown`: places it with placePopup whenever the building moves on the
 * stage (the anchor store fires once per frame that changed something), and whenever the popup's contents or the area it
 * may use change size. Its height follows the room there is all the way, so there is nothing to fit again after a pan, a
 * zoom or a glide. Writes the position, the height limit, the side and the tail to the DOM, each only
 * when it changes; React leaves them alone. The map is told what the popup lies over, for the labels there to make way.
 */
export function useAnchoredPlacement({ layerRef, popupRef, headRef, bodyRef }: Parts, anchors: AnchorStore, id: string, shown: boolean): void {
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const el = popupRef.current;
    const head = headRef.current;
    const body = bodyRef.current;
    // Layer, anchors and popup positions share one frame: the map stage, which fills the layer's offset parent.
    const stage = layer?.offsetParent;
    if (!shown || !layer || !el || !head || !body || !stage) return;

    const view = { top: 0, right: 0, bottom: 0, left: 0 };
    const centre = { x: 0, y: 0 };
    const size = { w: 0, h: 0, rest: 0, head: 0 };
    /** Stands in for the building's box while the scene has none. */
    const point: Box = { left: 0, top: 0, right: 0, bottom: 0 };
    const placed: Placement = { left: 0, top: 0, side: 'right', tail: null, maxHeight: 0, tight: false };
    let side: PopupSide | null = null;
    const written = { x: NaN, y: NaN, limit: NaN, cover: NaN, tail: NaN, side: '' };
    const covers = coversOf(anchors);
    const over: Box = { left: NaN, top: NaN, right: NaN, bottom: NaN };

    const measure = () => {
      view.left = layer.offsetLeft;
      view.top = layer.offsetTop;
      view.right = view.left + layer.offsetWidth;
      view.bottom = view.top + layer.offsetHeight;
      centre.x = stage.clientWidth / 2;
      centre.y = stage.clientHeight / 2;
      size.w = el.offsetWidth;
      size.head = head.offsetHeight;
      size.h = size.head + body.offsetHeight + BORDERS;
      let rest = size.h;
      for (const section of body.querySelectorAll<HTMLElement>('.psec__body')) rest -= section.offsetHeight;
      if (Math.abs(rest - size.rest) > ROUNDING) size.rest = rest;
    };
    const locate = (anchor: Readonly<Anchor> | undefined): Box => {
      // Behind the camera the projection is mirrored through the centre: flip it, so the popup waits on the building's side.
      const flip = anchor?.behind ?? false;
      const x = anchor ? (flip ? 2 * centre.x - anchor.x : anchor.x) : centre.x;
      const y = anchor ? (flip ? 2 * centre.y - anchor.y : anchor.y) : centre.y;
      point.left = point.right = x;
      point.top = point.bottom = y;
      return point;
    };
    const place = () => {
      const frame = anchors.frameOf(id);
      placePopup(frame ?? locate(anchors.getAnchor(id)), size, view, side, placed);
      side = frame ? placed.side : null; // it settles on a side once it knows how much room the building leaves
      const x = onPixel(placed.left - view.left);
      const y = onPixel(placed.top - view.top);
      if (x !== written.x || y !== written.y) {
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        written.x = x;
        written.y = y;
      }
      // Only a popup that has to be cut short gets a limit: one with room to spare then costs no layout as the map moves.
      const limit = size.h > placed.maxHeight ? placed.maxHeight : Infinity;
      if (limit !== written.limit) {
        el.style.maxHeight = limit === Infinity ? '' : `${limit}px`;
        written.limit = limit;
      }
      if (placed.side !== written.side) {
        el.dataset.side = placed.side;
        written.side = placed.side;
      }
      const tail = placed.tail ?? -1;
      if (tail !== written.tail) {
        el.dataset.tail = tail < 0 ? 'off' : 'on';
        if (tail >= 0) el.style.setProperty('--tail', `${tail}px`);
        written.tail = tail;
      }
      // How much of the scroller a header that stays in place covers: whatever is tabbed to then stops short of it.
      const cover = placed.tight ? 0 : size.head;
      if (cover !== written.cover) {
        el.dataset.tight = placed.tight ? 'on' : 'off';
        el.style.setProperty('--head-h', `${cover}px`);
        written.cover = cover;
      }
      const right = placed.left + size.w;
      const bottom = placed.top + Math.min(size.h, placed.maxHeight);
      if (placed.left !== over.left || placed.top !== over.top || right !== over.right || bottom !== over.bottom) {
        over.left = placed.left;
        over.top = placed.top;
        over.right = right;
        over.bottom = bottom;
        covers.put(el, over);
      }
    };

    measure();
    place();
    const unsubscribe = anchors.subscribe(place);
    const resized = new ResizeObserver(() => {
      measure();
      place();
    });
    for (const part of [layer, head, body]) resized.observe(part);
    return () => {
      unsubscribe();
      resized.disconnect();
      covers.put(el, null);
    };
  }, [layerRef, popupRef, headRef, bodyRef, anchors, id, shown]);
}
