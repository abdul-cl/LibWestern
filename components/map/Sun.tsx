'use client';

import { useLayoutEffect, useRef } from 'react';
import type * as THREE from 'three';

// Light: a warm sky over a dark brown bounce, plus a low afternoon sun from the west-south-west, so the south and east
// walls the opening camera looks at split into lit and shaded faces. Tuned (no tone mapping) so roofs show the palette.
const SKY = '#f3e5d2';
const BOUNCE = '#2c2219';
const SKY_INTENSITY = 1.7;
const SUN_COLOR = '#ffdcb0';
const SUN_INTENSITY = 1.9;
const SUN_BEARING = (235 * Math.PI) / 180; // compass bearing the light comes from
const SUN_ELEVATION = (48 * Math.PI) / 180;
const SUN_DISTANCE = 1800;
const SUN_POSITION: [number, number, number] = [
  Math.sin(SUN_BEARING) * Math.cos(SUN_ELEVATION) * SUN_DISTANCE, // east
  Math.sin(SUN_ELEVATION) * SUN_DISTANCE,
  -Math.cos(SUN_BEARING) * Math.cos(SUN_ELEVATION) * SUN_DISTANCE, // south (bearing 0 = north = -z)
];
/** Half the width of the area that gets shadows (m), centred on Weldon. */
const SHADOW_REACH = 1600;

/**
 * Gives a light's shadow a new size. three (0.187) resizes the shadow map itself when mapSize changes (WebGLShadowMap calls
 * setSize); freeing the old map as well is harmless: three allocates one of the new size at the next render.
 */
function resizeShadow(shadow: THREE.LightShadow, size: number) {
  shadow.mapSize.set(size, size);
  shadow.map?.dispose();
  shadow.map = null;
}

/** The scene's light: the sky, and the single warm sun, whose shadow camera covers the campus and its neighbourhood. */
export default function Sun({ shadowMapSize }: { shadowMapSize: number }) {
  const light = useRef<THREE.DirectionalLight>(null);
  useLayoutEffect(() => {
    const shadow = light.current?.shadow;
    if (!shadow) return;
    Object.assign(shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 10, far: SUN_DISTANCE * 2.2 });
    shadow.camera.updateProjectionMatrix();
  }, []);
  // A new size (the window crossed the phone breakpoint) is handed to the shadow; see resizeShadow.
  useLayoutEffect(() => {
    const shadow = light.current?.shadow;
    if (!shadow) return;
    resizeShadow(shadow, shadowMapSize);
  }, [shadowMapSize]);
  return (
    <>
      <hemisphereLight args={[SKY, BOUNCE, SKY_INTENSITY]} />
      <directionalLight
        ref={light}
        position={SUN_POSITION}
        color={SUN_COLOR}
        intensity={SUN_INTENSITY}
        castShadow
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.8}
      />
    </>
  );
}
