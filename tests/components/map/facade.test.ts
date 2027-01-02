import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { createFacade, roofMap } from '@/components/map/facade';
import { insetOf } from '@/lib/map/inset';
import type { XZ } from '@/lib/map/types';

const HALL: XZ[] = [[10, 20], [30, 20], [30, 36], [10, 36]];

describe('a facade', () => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
  const main = (text: string) => text.slice(text.indexOf('void main'));

  test("finds its places in three's own Lambert shader, and paints before the light falls", () => {
    const shader = { uniforms: {}, vertexShader, fragmentShader };
    createFacade().draw(shader);
    for (const name of Object.keys(shader.uniforms)) expect(shader.vertexShader + shader.fragmentShader, name).toMatch(new RegExp(`uniform \\w+ ${name};`));
    for (const varying of ['vSpot', 'vFacing']) expect(main(shader.vertexShader), varying).toContain(`${varying} = `);
    const painted = main(shader.fragmentShader).indexOf('roof() : walls(');
    expect(painted).toBeGreaterThan(0);
    expect(painted).toBeLessThan(main(shader.fragmentShader).indexOf('#include <lights_fragment_begin>'));
  });

  test('tells the shader what it hears later, too, and leaves the rest of it alone', () => {
    const shader = { uniforms: { diffuse: { value: 'own' } } as Record<string, { value: unknown }>, vertexShader, fragmentShader };
    const facade = createFacade();
    facade.draw(shader);
    const map = roofMap(HALL);
    facade.shape({ height: 12, storeys: 3, lowest: true, lit: false, map });
    facade.roof(new THREE.Color(0.2, 0.4, 0.1), 2, 0.5);
    const told = Object.fromEntries(Object.entries(shader.uniforms).map(([name, { value }]) => [name, value]));
    expect(told).toEqual({ diffuse: 'own', uRoof: new THREE.Color(0.4, 0.8, 0.2), uHeight: 12, uStoreys: 3, uOpen: 0.5, uFoot: 1, uLit: 0, uInset: map.texture, uCorner: map.corner });
  });

  test('is the same program for every floor', () => {
    const [a, b] = [createFacade(), createFacade()].map(({ draw }) => Object.assign(new THREE.MeshLambertMaterial(), { onBeforeCompile: draw }));
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    expect(a.customProgramCacheKey()).not.toBe(new THREE.MeshLambertMaterial().customProgramCacheKey());
  });
});

test('a roof map is the distance from the walls as a texture, blended between the places it has', () => {
  const { corner, size, bytes } = insetOf(HALL);
  const { texture, corner: from } = roofMap(HALL);
  expect(from.toArray()).toEqual(corner);
  expect(texture.image).toMatchObject({ width: size[0], height: size[1], data: bytes });
  expect([texture.format, texture.type, texture.magFilter, texture.minFilter]).toEqual([THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter, THREE.LinearFilter]);
  expect(texture.unpackAlignment).toBe(1); // its rows are any number of bytes long
  expect(texture.version).toBe(1); // to be sent to the graphics card
});
