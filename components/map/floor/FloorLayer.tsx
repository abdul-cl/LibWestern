'use client';

import { useCursor } from '@react-three/drei';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { type FloorFocus, usePointed } from '@/components/floor/focus';
import { areaKey, roomKey } from '@/lib/floors/now';
import { areaAt, roomAt, toPlan } from '@/lib/floors/plan';
import { pointInPolygon } from '@/lib/map/geo';
import { settle } from '@/lib/map/geometry';
import { THEME } from '@/lib/map/theme';
import type { XZ } from '@/lib/map/types';
import { FLIGHT_RATE } from '../glide';
import { MAX_STEP } from '../motion';
import FloorTray from './FloorTray';
import { FLOOR_Y, HEIGHT } from './look';
import type { FloorScene } from './scene';
import { type TagBoard, tagUnder, writeTags } from './tagBoard';
import { warmUp } from './warmUp';

/** Under an open floor, the campus lies behind a dark veil this strong, out to beyond what can be seen. */
const VEIL = 0.93;
const VEIL_SIZE = 9000;
/** The pointer meets the plan about half way up the furniture (m). */
const POINT_Y = FLOOR_Y + 0.5;
/** Labels are tied to their places this high above the floor (m), and may reach this far past their outermost seats. */
const LABEL_Y = FLOOR_Y + 1;
const PAST_SEATS = 1.5;
/** They may come this much (px) nearer than the floor to what is round it. */
const LABEL_MARGIN = 6;
const spot = new THREE.Vector3();
const right = new THREE.Vector3();

/** Where the labels' places are on the screen as the camera now stands, and how wide they are there. */
function project(board: TagBoard, camera: THREE.PerspectiveCamera, { width, height }: { width: number; height: number }): void {
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  const across = ([x, z]: XZ) => Math.abs(x * right.x + z * right.z);
  for (const { x, z, half, tag } of board.values()) {
    spot.set(x, LABEL_Y, z).applyMatrix4(camera.matrixWorldInverse);
    const pxPerMetre = (camera.projectionMatrix.elements[5] * height) / 2 / Math.max(1e-3, -spot.z);
    tag.span = half ? 2 * (across(half[0]) + across(half[1]) + PAST_SEATS) * pxPerMetre : Infinity;
    spot.applyMatrix4(camera.projectionMatrix);
    tag.x = ((spot.x + 1) / 2) * width;
    tag.y = ((1 - spot.y) / 2) * height;
  }
}

/** What is at a place on the plan: a study room, or a part of the floor with seats. */
function keyAt({ now: { plan } }: FloorScene, p: [number, number]): string | null {
  const room = roomAt(plan, p);
  if (room) return roomKey(room.eid);
  const area = areaAt(plan, p);
  return area ? areaKey(area.id) : null;
}

interface Props {
  scene: FloorScene | null;
  /** A building is open whose floors can be opened. */
  ready: boolean;
  focus: FloorFocus;
  board: TagBoard;
  /** How high a floor is in its building (m). */
  heightOf(scene: FloorScene): number;
  /** The pointer type of a click if it was a tap rather than the end of a drag, else null. */
  tap(e: ThreeEvent<MouseEvent>): string | null;
  /** A tap beside the floor. */
  onLeave(): void;
}

/** The open floor over the campus, those on their way back into their building, and the veil between them and the campus. */
export default function FloorLayer({ scene, ready, focus, board, heightOf, tap, onLeave }: Props) {
  // A floor that closes, or makes way for another, stays until it is back in its building.
  const [shown, setShown] = useState<{ scene: FloorScene | null; leaving: FloorScene[] }>({ scene: null, leaving: [] });
  if (shown.scene !== scene) {
    const last = shown.scene && shown.scene.key !== scene?.key ? [shown.scene] : [];
    setShown({ scene, leaving: [...shown.leaving, ...last].filter((s, i, all) => s.key !== scene?.key && all.findIndex(o => o.key === s.key) === i) });
  }
  const gone = useCallback((key: string) => setShown(s => ({ ...s, leaving: s.leaving.filter(l => l.key !== key) })), []);

  useCursor(usePointed(focus) !== null);

  const veil = useRef<THREE.Mesh>(null);
  const gl = useThree(s => s.gl);
  const camera = useThree(s => s.camera);
  const campus = useThree(s => s.scene);
  useEffect(() => {
    if (ready) warmUp(gl, camera, campus, veil.current);
  }, [ready, gl, camera, campus]);
  const cover = useRef(0);
  const open = scene !== null;
  const any = open || shown.leaving.length > 0;
  const { x = 0, z = 0 } = scene?.frame ?? shown.leaving[0]?.frame ?? {};
  useFrame((state, delta) => {
    const goal = open ? 1 : 0;
    if (cover.current !== goal) {
      cover.current = settle(cover.current, goal, FLIGHT_RATE * 0.8, Math.min(delta, MAX_STEP));
      state.invalidate();
    }
    if (!veil.current) return;
    veil.current.visible = any || cover.current > 0;
    (veil.current.material as THREE.MeshBasicMaterial).opacity = VEIL * cover.current;
  }, -2);
  // After the camera has moved (priority -1).
  useFrame(({ camera, size }) => {
    if (!scene || board.size === 0 || !(camera instanceof THREE.PerspectiveCamera)) return;
    project(board, camera, size);
    const { left, top, right, bottom } = scene.free();
    const { width, height } = size;
    writeTags(board, { left: left * width - LABEL_MARGIN, top: top * height - LABEL_MARGIN, right: right * width + LABEL_MARGIN, bottom: bottom * height + LABEL_MARGIN });
  });

  /** What the pointer is on: a label, or the plan below it. */
  const keyUnder = (e: ThreeEvent<PointerEvent | MouseEvent>): { key: string | null; beside: boolean } => {
    if (!scene) return { key: null, beside: false };
    const { left, top } = gl.domElement.getBoundingClientRect();
    const tag = tagUnder(board, e.nativeEvent.clientX - left, e.nativeEvent.clientY - top);
    if (tag && !/^(mark|block)/.test(tag)) return { key: tag, beside: false };
    const { origin: o, direction: d } = e.ray;
    const t = (POINT_Y - o.y) / d.y;
    const p = toPlan(scene.frame, [o.x + d.x * t, o.z + d.z * t]);
    return { key: keyAt(scene, p), beside: !pointInPolygon(p, scene.now.plan.outline) };
  };
  const move = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.nativeEvent.pointerType !== 'touch' && e.nativeEvent.buttons === 0) focus.point(keyUnder(e).key);
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (tap(e) === null) return;
    const { key, beside } = keyUnder(e);
    // A tap on what is picked, or on nothing, lets go of it; on nothing at all, beside the plan, it closes the floor.
    if (key !== null) focus.pick(key === focus.picked() ? null : key);
    else if (focus.picked() !== null) focus.pick(null);
    else if (beside) onLeave();
  };

  return (
    <>
      {/* It lies over all of the campus, whatever is in front of what. What is drawn after it, the floors, starts afresh. */}
      <mesh
        ref={veil}
        position={[x, FLOOR_Y - HEIGHT.board, z]}
        rotation-x={-Math.PI / 2}
        renderOrder={1}
        visible={false}
        onAfterRender={gl => gl.clearDepth()}
        {...(open ? { onPointerMove: move, onPointerOut: () => focus.point(null), onClick: click } : {})}
      >
        <planeGeometry args={[VEIL_SIZE, VEIL_SIZE]} />
        <meshBasicMaterial color={THEME.bg} transparent opacity={0} depthTest={false} depthWrite={false} fog={false} />
      </mesh>
      {[...shown.leaving, ...(scene ? [scene] : [])].map(s => (
        <FloorTray key={s.key} scene={s} from={heightOf(s)} open={s === scene} focus={focus} onGone={gone} />
      ))}
    </>
  );
}
