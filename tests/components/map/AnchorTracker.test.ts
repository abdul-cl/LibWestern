import { describe, expect, test, vi } from 'vitest';
import { placePins } from '@/components/map/AnchorTracker';
import { createAnchorStore } from '@/lib/map/anchors';

vi.mock('@react-three/fiber', () => ({ invalidate: () => {}, useFrame: () => {}, useThree: () => {} }));

const pin = () => ({ style: {} as Record<string, string> }) as unknown as HTMLElement;

describe('placePins', () => {
  const places = ['ucc', 'weldon'].map(id => ({ id, x: 0, z: 0, height: 10, floors: 1 }));
  const setup = () => {
    const anchors = createAnchorStore();
    anchors.setAnchor('ucc', { x: 200, y: 280, onScreen: true, behind: false });
    anchors.setAnchor('weldon', { x: 180, y: 360, onScreen: true, behind: false });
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
