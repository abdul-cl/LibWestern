'use client';

import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import type * as THREE from 'three';
import { BOUNCE, fitShadow, SKY, SKY_INTENSITY, SUN_COLOR, SUN_INTENSITY, SUN_POSITION } from './light';
import { resizeShadow, shadowsOnRequest, useRedrawShadows } from './shadows';

/** The scene's light: the sky, and the single warm sun, whose shadows are drawn only when something asks (see shadows). */
export default function Sun({ shadowMapSize }: { shadowMapSize: number }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const gl = useThree(s => s.gl);
  const redraw = useRedrawShadows();
  useLayoutEffect(() => shadowsOnRequest(gl, redraw), [gl, redraw]);
  useLayoutEffect(() => {
    if (light.current) fitShadow(light.current.shadow);
  }, []);
  // The size changes when the window crosses the phone breakpoint.
  useLayoutEffect(() => {
    if (light.current) resizeShadow(light.current.shadow, shadowMapSize);
    redraw();
  }, [shadowMapSize, redraw]);
  return (
    <>
      <hemisphereLight args={[SKY, BOUNCE, SKY_INTENSITY]} />
      <directionalLight ref={light} position={SUN_POSITION} color={SUN_COLOR} intensity={SUN_INTENSITY} castShadow shadow-bias={-0.0002} shadow-normalBias={0.8} />
    </>
  );
}
