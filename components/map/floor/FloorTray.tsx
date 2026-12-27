'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { type FloorFocus, useLit } from '@/components/floor/focus';
import { ROOM_COLORS } from '@/lib/floors/colors';
import { type FloorRoom, roomKey } from '@/lib/floors/now';
import { MAX_STEP } from '../motion';
import { colorOf, FLOOR_Y } from './look';
import { buildFloor } from './model';
import { AT_ONCE, createFloorMover } from './progress';
import type { FloorScene } from './scene';

/** The heat lies this far above the floor (m). */
const HEAT_Y = 0.04;
/** The colours take this long (s) to turn when the time looked at changes. */
const TURN_S = 0.5;
/** How much lighter a room is that is pointed at. */
const LIT_ROOM = 1.28;
/** A flat thing has no height at all, which would leave its light undefined. */
const FLAT = 1e-3;

const lessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** After the veil over the campus. */
const TRAY_ORDER = 2;

interface Props {
  scene: FloorScene;
  /** How high its floor is in the building (m): it comes out of there, and goes back in. */
  from: number;
  open: boolean;
  focus: FloorFocus;
  onGone(key: string): void;
}

/** One floor of a building, lifted out of it: a model with its walls cut low, its furniture, its study rooms, and the heat on its floor. */
export default function FloorTray({ scene, from, open, focus, onGone }: Props) {
  const { key, frame, now } = scene;
  const invalidate = useThree(s => s.invalidate);
  const model = useMemo(() => buildFloor(now.plan), [now.plan]);
  useEffect(() => () => model.dispose(), [model]);
  const [mover] = useState(createFloorMover);
  const root = useRef<THREE.Group>(null);
  const standing = useRef<THREE.Group>(null);
  const sheet = useRef<THREE.Mesh>(null);
  /** How far the colours have turned to those of the time looked at. */
  const turned = useRef(0);

  useLayoutEffect(() => {
    model.heat.aim(now.taken);
    turned.current = 0;
    invalidate();
  }, [model, now.taken, invalidate]);
  useLayoutEffect(() => {
    mover.aim(open);
    invalidate();
  }, [mover, open, invalidate]);

  // Before the camera moves (priority -1), so that they set off together.
  useFrame((state, delta) => {
    const dt = lessMotion() ? AT_ONCE : Math.min(delta, MAX_STEP);
    const moving = mover.step(dt);
    turned.current = Math.min(1, turned.current + dt / TURN_S);
    const { lift, stand, glow, show } = mover.now;
    model.fade(show);
    root.current?.position.setY(from + (FLOOR_Y - from) * lift);
    standing.current?.scale.setY(Math.max(FLAT, stand));
    model.heat.turn(1 - (1 - turned.current) ** 2);
    model.heat.glow(glow);
    if (sheet.current) sheet.current.visible = glow > 0;
    if (moving || turned.current < 1) state.invalidate();
    else if (!open) onGone(key);
  }, -2);

  const lit = useLit(focus);
  const litArea = open && lit?.startsWith('area/') ? lit.slice(5) : null;
  useLayoutEffect(() => {
    if (litArea === null) return;
    model.light(litArea, true);
    invalidate();
    return () => {
      model.light(litArea, false);
      invalidate();
    };
  }, [model, litArea, invalidate]);

  const { shapes, top, side, tinted, walls, boxes, drums, rooms, heat } = model;
  return (
    <group ref={root} position={[frame.x, from, frame.z]} rotation-y={(-frame.turn * Math.PI) / 180} renderOrder={TRAY_ORDER}>
      <mesh geometry={shapes.board} material={[top, side]} />
      <mesh ref={sheet} geometry={model.sheet} material={heat.material} position-y={HEAT_Y} renderOrder={1} />
      <group ref={standing} renderOrder={TRAY_ORDER}>
        <primitive object={walls} />
        <primitive object={boxes} />
        <primitive object={drums} />
        {shapes.masses ? <mesh geometry={shapes.masses} material={tinted} /> : null}
        {rooms.map(({ eid, geometry, material }) => {
          const room = now.rooms.find(r => r.eid === eid);
          return room ? <RoomBlock key={eid} geometry={geometry} material={material} state={room.state} lit={open && lit === roomKey(eid)} /> : null;
        })}
      </group>
    </group>
  );
}

/** A study room, in the colour of how it stands. */
function RoomBlock({ geometry, material, state, lit }: { geometry: THREE.BufferGeometry; material: THREE.Material; state: FloorRoom['state']; lit: boolean }) {
  const color = useMemo(() => {
    const own = colorOf(ROOM_COLORS[state]);
    return lit ? own.clone().multiplyScalar(LIT_ROOM) : own;
  }, [state, lit]);
  return (
    <mesh geometry={geometry}>
      <primitive object={material} attach="material" color={color} />
    </mesh>
  );
}
