'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { type Anchor, type AnchorStore, anchorFromNdc, anchorHeight, type Box } from '@/lib/map/anchors';
import { createDeclutterer } from '@/lib/map/declutter';
import { stackHeight } from '@/lib/map/geometry';
import type { SpotMotions } from './SpotBuilding';
import { labelBoxOf, type MarkerPins, placePin } from './SpotMarker';
import type { Place } from './useStudyBuildings';

/**
 * What the open building's popup does to that building's label: a hover preview's label is held where it was, a pinned
 * popup's follows its building out of sight (see AnchorTracker). Null on phones: they have no popup to cover it.
 */
export type PillCover = 'preview' | 'pinned' | null;

export function pillCover(pinned: boolean, phone: boolean): PillCover {
  if (phone) return null;
  return pinned ? 'pinned' : 'preview';
}

/**
 * Puts every label's pin on its building's anchor, but for the held one, and hides those of buildings out of sight: off
 * the stage, or under a phone's sheet.
 */
export function placePins(places: readonly Place[], pins: ReadonlyMap<string, HTMLElement>, anchors: AnchorStore, heldId: string | null, width: number, height: number): void {
  const bottom = Math.min(height, anchors.rim().bottom);
  for (let i = 0; i < places.length; i++) {
    const { id } = places[i];
    const pin = pins.get(id);
    const anchor = anchors.getAnchor(id);
    if (pin && anchor && id !== heldId) placePin(pin, anchor, width, bottom);
  }
}

/** Reused every frame: the projected point, and the anchor and the box handed to the store (which copies them). */
const projected = new THREE.Vector3();
const box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
const scratch: Anchor = { x: 0, y: 0, behind: false };

/**
 * Fills `out` with where a building is on a `width` x `height` stage, from the ground to the top of its floors come apart.
 * Null when part of it is behind the camera: there is no telling where that would be.
 */
export function frameOnStage({ ring, height: tall, floors }: Place, camera: THREE.Camera, width: number, height: number, out: Box): Box | null {
  const top = stackHeight(tall, floors, 1);
  out.left = out.top = Infinity;
  out.right = out.bottom = -Infinity;
  for (let i = 0; i < ring.length * 2; i++) {
    const [x, z] = ring[i >> 1];
    projected.set(x, i % 2 ? top : 0, z).applyMatrix4(camera.matrixWorldInverse);
    if (projected.z >= 0) return null;
    projected.applyMatrix4(camera.projectionMatrix);
    const px = ((projected.x + 1) * width) / 2;
    const py = ((1 - projected.y) * height) / 2;
    out.left = Math.min(out.left, px);
    out.right = Math.max(out.right, px);
    out.top = Math.min(out.top, py);
    out.bottom = Math.max(out.bottom, py);
  }
  return out;
}

interface Props {
  places: readonly Place[];
  motions: SpotMotions;
  pins: MarkerPins;
  anchors: AnchorStore;
  /** The building whose popup is open, and how that popup covers its label. */
  openId: string | null;
  cover: PillCover;
}

/**
 * The one per-frame pass over the study buildings, after the camera and the floor stacks have moved: projects each
 * building's anchor (its top-centre) onto the stage, records it in the anchor store, keeps the building's label on it,
 * then flushes the store so the popup and the edge pointers follow, and last lets the labels make room for one another
 * and for those pointers. Allocates nothing once every label has been seen.
 * The open building's anchor is the top of its opened stack, where its floors are heading, and its frame takes all of them
 * in: its popup keeps clear of where they will be instead of chasing them up. Its label is hidden meanwhile. During a hover
 * preview that label is left where it was when the preview opened (no writes, `heldId`), so a pointer resting on it
 * keeps hovering the building: R3F only hit-tests again when the pointer moves, so a label that slid out from under a
 * still pointer would end the hover, and the preview with it. A pinned popup's label keeps following its building, and
 * lets the pointer through (CSS), so no invisible label is left behind where the building was before a glide or pan.
 */
export default function AnchorTracker({ places, motions, pins, anchors, openId, cover }: Props) {
  const heldId = cover === 'preview' ? openId : null;
  const phone = cover === null;
  const [labels] = useState(() => createDeclutterer(labelBoxOf));
  const get = useThree(s => s.get);
  // The phone's sheet moved over the map, say. That moves no building, so it is not worth drawing the scene for.
  useEffect(
    () =>
      anchors.onRim(() => {
        const { width, height } = get().size;
        placePins(places, pins.current, anchors, heldId, width, height);
        labels.update(pins.current, anchors, width, height, phone);
      }),
    [places, pins, anchors, heldId, labels, get, phone],
  );
  useFrame(({ camera, size: { width, height } }) => {
    camera.updateMatrixWorld(); // the controls moved it this frame; its matrices otherwise update only at render
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      const explode = p.id === openId ? 1 : (motions.current.get(p.id)?.explode ?? 0);
      projected.set(p.x, anchorHeight(p.height, p.floors, explode), p.z).applyMatrix4(camera.matrixWorldInverse);
      const behind = projected.z >= 0; // the camera looks down its -z axis
      projected.applyMatrix4(camera.projectionMatrix);
      anchors.setAnchor(p.id, anchorFromNdc(projected.x, projected.y, behind, width, height, scratch));
      if (p.id === openId && !phone) anchors.setFrame(p.id, frameOnStage(p, camera, width, height, box));
    }
    // Before the flush: an edge pointer that hides in it hands its focus to its building's label, which must show by then.
    placePins(places, pins.current, anchors, heldId, width, height);
    anchors.flush();
    labels.update(pins.current, anchors, width, height, phone);
  });
  return null;
}
