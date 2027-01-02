import { readFileSync } from 'node:fs';
import { Color, DirectionalLight, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { BOUNCE, fitShadow, SKY, SKY_INTENSITY, SUN_COLOR, SUN_INTENSITY, SUN_POSITION } from '@/components/map/light';
import { LINE_SHADE } from '@/components/map/look';
import { STATUS_COLORS } from '@/lib/map/theme';
import type { CampusData } from '@/lib/map/types';

const SUN = new Vector3(...SUN_POSITION).normalize();

/** The light on a face as three's Lambert shading works it out: the share of its own colour the face shows. */
function lightOn(normal: Vector3, inSun = true): Color {
  const up = 0.5 * normal.y + 0.5;
  const fill = new Color(BOUNCE).lerp(new Color(SKY), up).multiplyScalar(SKY_INTENSITY / Math.PI);
  const sun = new Color(SUN_COLOR).multiplyScalar((SUN_INTENSITY / Math.PI) * Math.max(0, normal.dot(SUN)));
  return inSun ? fill.add(sun) : fill;
}
const ROOF = new Vector3(0, 1, 0);
const shown = (color: string, light: Color): Color => new Color(color).multiply(light);
/** Distance between two colours as displayed, in 8-bit steps per channel. */
const apart = (a: Color, b: Color): number => {
  const [p, q] = [a, b].map(c => c.getHex());
  return Math.max(...[16, 8, 0].map(s => Math.abs(((p >> s) & 255) - ((q >> s) & 255))));
};

describe('the light', () => {
  test('a roof in the sun shows the colour the key gives its status, a touch warmer', () => {
    for (const color of Object.values(STATUS_COLORS)) expect(apart(shown(color, lightOn(ROOF)), new Color(color))).toBeLessThanOrEqual(14);
    const { r, g, b } = lightOn(ROOF);
    expect(r).toBeCloseTo(1, 1);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });

  test('the sun is warm and the shade it leaves is cooler', () => {
    const lit = lightOn(ROOF);
    const shade = lightOn(ROOF, false);
    expect(shade.b / shade.r).toBeGreaterThan((lit.b / lit.r) * 1.25);
  });

  test('roof, sunny wall and shaded wall are three clear steps, and no status is lost in the shade', () => {
    const south = lightOn(new Vector3(0, 0, 1));
    const east = lightOn(new Vector3(1, 0, 0));
    expect(lightOn(ROOF).g).toBeGreaterThan(south.g * 1.3);
    expect(south.g).toBeGreaterThan(east.g * 1.3);
    expect(east.g).toBeGreaterThan(0.33);
  });
});

test('the lines on a building are darker than its walls, in the sun and out of it', () => {
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (const inSun of [true, false]) {
      const { r, g, b } = lightOn(new Vector3(x, 0, z), inSun);
      expect(LINE_SHADE, `${x} ${z}`).toBeLessThan(Math.min(r, g, b) * 0.9);
    }
  }
});

describe('fitShadow', () => {
  test('the shadows cover every study building, and the ground for some way round it', () => {
    const { buildings } = JSON.parse(readFileSync(new URL('../../../public/campus.json', import.meta.url), 'utf8')) as CampusData;
    const light = new DirectionalLight();
    light.position.set(...SUN_POSITION);
    light.updateMatrixWorld();
    fitShadow(light.shadow);
    light.shadow.updateMatrices(light);
    for (const { ring, height, buildingId } of buildings.filter(b => b.buildingId)) {
      for (const [x, z] of ring) {
        for (const [dx, dz] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]]) {
          const at = new Vector3(x + dx, height * 2, z + dz).applyMatrix4(light.shadow.matrix);
          for (const v of [at.x, at.y, at.z]) {
            expect(v, buildingId).toBeGreaterThan(0);
            expect(v, buildingId).toBeLessThan(1);
          }
        }
      }
    }
  });
});
