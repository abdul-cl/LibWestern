'use client';

import { useThree } from '@react-three/fiber';
import { useCallback } from 'react';
import type { LightShadow, WebGLRenderer } from 'three';

// The sun never moves and neither do the buildings, so their shadows are drawn once and kept: panning the map costs no
// shadow pass. Whatever changes what casts a shadow asks for them to be drawn again.

/** Asks for the shadows to be drawn again in the next frame: for a caster that appears, moves, changes shape or goes. */
export function useRedrawShadows(): () => void {
  const get = useThree(s => s.get);
  return useCallback(() => {
    const { gl, invalidate } = get();
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [get]);
}

type ShadowRenderer = { domElement: EventTarget; shadowMap: Pick<WebGLRenderer['shadowMap'], 'autoUpdate' | 'needsUpdate'> };

/**
 * Has `gl` draw shadows only when asked. It makes one `request` of its own: when the browser gives back a lost WebGL
 * context (a phone tab coming back), the shadow map is empty. Returns the undo.
 */
export function shadowsOnRequest(gl: ShadowRenderer, request: () => void): () => void {
  gl.shadowMap.autoUpdate = false;
  gl.domElement.addEventListener('webglcontextrestored', request);
  return () => {
    gl.domElement.removeEventListener('webglcontextrestored', request);
    gl.shadowMap.autoUpdate = true;
  };
}

/** Gives a light's shadow a new size. The old map is freed; three makes one that fits the next time it draws shadows. */
export function resizeShadow(shadow: LightShadow, size: number): void {
  shadow.mapSize.set(size, size);
  shadow.map?.dispose();
  shadow.map = null;
}
