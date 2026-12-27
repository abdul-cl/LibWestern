import { PerspectiveCamera } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { frameOnStage, placePins } from '@/components/map/AnchorTracker';
import { createAnchorStore } from '@/lib/map/anchors';

vi.mock('@react-three/fiber', () => ({ invalidate: () => {}, useFrame: () => {}, useThree: () => {} }));

const pin = () => ({ style: {} as Record<string, string> }) as unknown as HTMLElement;

describe('placePins', () => {
  const places = ['ucc', 'weldon'].map(id => ({ id, x: 0, z: 0, height: 10, floors: 1, ring: [] }));
  const setup = () => {
    const anchors = createAnchorStore();
    anchors.setAnchor('ucc', { x: 200, y: 280, behind: false });
    anchors.setAnchor('weldon', { x: 180, y: 360, behind: false });
    return { anchors, pins: new Map([['ucc', pin()], ['weldon', pin()]]) };
  };
  const shown = (pins: Map<string, HTMLElement>) => [...pins].filter(([, el]) => el.style.visibility === 'visible').map(([id]) => id);

  test('shows the labels of buildings in sight', () => {
    const { anchors, pins } = setup();
    placePins(places, pins, anchors, null, 390, 740);
    expect(shown(pins)).toEqual(['ucc', 'weldon']);
  });

  test('on a phone, only those above the sheet, and more as it goes down', () => {
    const { anchors, pins } = setup();
    anchors.setRim([], 333);
    placePins(places, pins, anchors, null, 390, 740);
    expect(shown(pins)).toEqual(['ucc']);
    anchors.setRim([], 600);
    placePins(places, pins, anchors, null, 390, 740);
    expect(shown(pins)).toEqual(['ucc', 'weldon']);
  });

  test('leaves the label under a hover preview where it is', () => {
    const { anchors, pins } = setup();
    placePins(places, pins, anchors, 'ucc', 390, 740);
    expect(pins.get('ucc')?.style).toEqual({});
  });
});

describe("the open building's box on the map", () => {
  const ring: [number, number][] = [[-30, -20], [30, -20], [30, 20], [-30, 20]];
  const weldon = { id: 'weldon', x: 0, z: 0, height: 20, floors: 4, ring };
  const camera = new PerspectiveCamera(40, 1280 / 748, 3, 9000);
  const look = (x: number, y: number, z: number) => {
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    return frameOnStage(weldon, camera, 1280, 748, { left: 0, top: 0, right: 0, bottom: 0 });
  };

  test('holds every corner of it, from the ground to the top of its floors come apart', () => {
    const box = look(300, 400, 300)!;
    const top = 20 + 3 * 6;
    for (const [x, z] of ring) {
      for (const y of [0, top]) {
        const p = camera.position.clone().set(x, y, z).project(camera);
        expect(((p.x + 1) / 2) * 1280).toBeGreaterThanOrEqual(box.left - 1e-6);
        expect(((p.x + 1) / 2) * 1280).toBeLessThanOrEqual(box.right + 1e-6);
        expect(((1 - p.y) / 2) * 748).toBeGreaterThanOrEqual(box.top - 1e-6);
        expect(((1 - p.y) / 2) * 748).toBeLessThanOrEqual(box.bottom + 1e-6);
      }
    }
    expect(box.right - box.left).toBeGreaterThan(50);
    expect(box.right - box.left).toBeLessThan(300);
  });

  test('is not known while part of it is behind the camera', () => expect(look(0, 5, 10)).toBeNull());
});
