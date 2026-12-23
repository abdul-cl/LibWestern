'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { type Anchor, type AnchorStore, anchorFromNdc, anchorHeight } from '@/lib/map/anchors';
import type { SpotMotions } from './SpotBuilding';
import { type MarkerPins, type PillWrite, placePill, unwrittenPill } from './SpotMarker';
import type { Place } from './useStudyBuildings';

/**
 * What the open building's popup does to that building's pill: a hover preview's pill is held where it was, a pinned
 * popup's follows its building out of sight (see AnchorTracker). Null on phones: they have no popup to cover it.
 */
export type PillCover = 'preview' | 'pinned' | null;

export function pillCover(pinned: boolean, phone: boolean): PillCover {
  if (phone) return null;
  return pinned ? 'pinned' : 'preview';
}

/** Reused every frame: the projected point, and the anchor handed to the store (which copies it). */
const projected = new THREE.Vector3();
const scratch: Anchor = { x: 0, y: 0, onScreen: false, behind: false };

interface Props {
  places: readonly Place[];
  motions: SpotMotions;
  pins: MarkerPins;
  anchors: AnchorStore;
  /** The building whose popup is open, and how that popup covers its pill. */
  openId: string | null;
  cover: PillCover;
}

/**
 * The one per-frame pass over the study buildings, after the camera and the floor stacks have moved: projects each
 * building's anchor (its top-centre) onto the stage, records it in the anchor store, keeps the building's pill on it,
 * then flushes the store so the popup (and edge pointers) follow. Allocates nothing once every pill has been seen.
 * The open building's anchor is the top of its opened stack, where its floors are heading: its popup waits there for
 * them instead of chasing them up (and flipping sides on the way). Its pill is hidden meanwhile. During a hover
 * preview that pill is left where it was when the preview opened (no writes, `heldId`), so a pointer resting on it
 * keeps hovering the building: R3F only hit-tests again when the pointer moves, so a pill that slid out from under a
 * still pointer would end the hover, and the preview with it. A pinned popup's pill keeps following its building, and
 * lets the pointer through (CSS), so no invisible pill is left behind where the building was before a glide or pan.
 */
export default function AnchorTracker({ places, motions, pins, anchors, openId, cover }: Props) {
  const heldId = cover === 'preview' ? openId : null;
  const written = useRef(new Map<string, PillWrite>());
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld(); // the controls moved it this frame; its matrices otherwise update only at render
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      const explode = p.id === openId ? 1 : (motions.current.get(p.id)?.explode ?? 0);
      projected.set(p.x, anchorHeight(p.height, p.floors, explode), p.z).applyMatrix4(camera.matrixWorldInverse);
      const behind = projected.z >= 0; // the camera looks down its -z axis
      projected.applyMatrix4(camera.projectionMatrix);
      anchors.setAnchor(p.id, anchorFromNdc(projected.x, projected.y, behind, size.width, size.height, scratch));
      const el = pins.current.get(p.id);
      const anchor = anchors.getAnchor(p.id);
      if (!el || !anchor || p.id === heldId) continue;
      let last = written.current.get(p.id);
      if (!last) written.current.set(p.id, (last = unwrittenPill()));
      placePill(el, anchor, size.width, size.height, last);
    }
    anchors.flush();
  });
  return null;
}
