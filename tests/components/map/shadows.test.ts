import { DirectionalLight, WebGLRenderTarget } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { resizeShadow, shadowsOnRequest } from '@/components/map/shadows';

describe('resizeShadow', () => {
  test('sets the size and frees the old map, so the next render makes one that fits', () => {
    const { shadow } = new DirectionalLight();
    const old = new WebGLRenderTarget(4096, 4096);
    const freed = vi.fn();
    old.addEventListener('dispose', freed);
    shadow.map = old;
    resizeShadow(shadow, 2048);
    expect(shadow.mapSize.toArray()).toEqual([2048, 2048]);
    expect(freed).toHaveBeenCalledTimes(1);
    expect(shadow.map).toBeNull();
  });

  test('works before anything has been drawn', () => {
    const { shadow } = new DirectionalLight();
    resizeShadow(shadow, 4096);
    expect(shadow.mapSize.toArray()).toEqual([4096, 4096]);
    expect(shadow.map).toBeNull();
  });
});

describe('shadowsOnRequest', () => {
  function renderer() {
    const canvas = new EventTarget();
    return { canvas, gl: { domElement: canvas, shadowMap: { autoUpdate: true, needsUpdate: false } } };
  }

  test('turns off the redraw every frame, and puts it back', () => {
    const { gl } = renderer();
    const undo = shadowsOnRequest(gl, () => {});
    expect(gl.shadowMap.autoUpdate).toBe(false);
    undo();
    expect(gl.shadowMap.autoUpdate).toBe(true);
  });

  test('asks again when the browser gives a lost WebGL context back (the map comes back empty)', () => {
    const { gl, canvas } = renderer();
    const request = vi.fn();
    const undo = shadowsOnRequest(gl, request);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(request).toHaveBeenCalledTimes(1);
    undo();
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(request).toHaveBeenCalledTimes(1);
  });
});
