'use client';

import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { THEME } from '@/lib/map/theme';
import type { MapControlsImpl } from './MapControls';

/** Fog starts and ends at these multiples of the camera's distance to its target, so the fade looks alike at any zoom. */
const FOG_NEAR = 0.95;
const FOG_FAR = 3.6;

/** The fog the far map fades into, kept at the same depth relative to the view as the camera zooms. */
export default function Fog() {
  useFrame(({ camera, scene, controls }) => {
    const fog = scene.fog;
    const target = (controls as MapControlsImpl | null)?.target;
    if (!(fog instanceof THREE.Fog) || !target) return;
    const d = camera.position.distanceTo(target);
    fog.near = d * FOG_NEAR;
    fog.far = d * FOG_FAR;
  });
  return <fog attach="fog" args={[THEME.bg, 1200, 3600]} />;
}
