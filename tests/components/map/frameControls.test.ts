import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { dampingOver, FrameControls } from '@/components/map/frameControls';
import { controlSettings } from '@/lib/map/controls';

const WIDTH = 1000;
const HEIGHT = 800;

/** Just enough of an element for three's controls to listen on, and a way to send it events. */
function stage() {
  const listeners = new Map<string, Set<(e: object) => void>>();
  const target = {
    addEventListener: (type: string, fn: (e: object) => void) => {
      listeners.set(type, (listeners.get(type) ?? new Set()).add(fn));
    },
    removeEventListener: (type: string, fn: (e: object) => void) => listeners.get(type)?.delete(fn),
  };
  const element = {
    ...target,
    style: {},
    ownerDocument: target,
    getRootNode: () => target,
    clientWidth: WIDTH,
    clientHeight: HEIGHT,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: WIDTH, height: HEIGHT }),
    setPointerCapture() {},
    releasePointerCapture() {},
  };
  return {
    element: element as unknown as HTMLElement,
    send(type: string, x: number, y: number, extra: object = {}) {
      const event = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y, pageX: x, pageY: y, deltaMode: 0, preventDefault() {}, ...extra };
      for (const fn of [...(listeners.get(type) ?? [])]) fn(event);
    },
  };
}

function setup(coarse = false) {
  const camera = new PerspectiveCamera(40, WIDTH / HEIGHT, 3, 9000);
  camera.position.set(450, 636, 450);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const requestFrame = vi.fn();
  const controls = new FrameControls(camera, requestFrame);
  Object.assign(controls, controlSettings(coarse));
  const { element, send } = stage();
  controls.connect(element);
  /** One rendered frame. */
  const frame = (seconds = 1 / 60) => {
    controls.step(seconds);
    camera.updateMatrixWorld();
  };
  frame();
  requestFrame.mockClear();
  return { camera, controls, requestFrame, send, frame };
}

const travelled = (run: (s: ReturnType<typeof setup>) => void, coarse = false): number => {
  const s = setup(coarse);
  const before = s.camera.position.clone();
  run(s);
  return s.camera.position.distanceTo(before);
};

describe('dampingOver', () => {
  test('one 60 Hz frame covers what two updates did', () => {
    expect(dampingOver(0.08, 1 / 60)).toBeCloseTo(1 - 0.92 * 0.92, 12);
  });

  test('two half steps cover the same ground as one whole one', () => {
    const half = dampingOver(0.08, 1 / 120);
    expect(1 - (1 - half) ** 2).toBeCloseTo(dampingOver(0.08, 1 / 60), 12);
    expect(dampingOver(0.08, 0)).toBe(0);
  });
});

describe('FrameControls', () => {
  test('a drag asks for a frame, and the camera moves only on that frame', () => {
    const { camera, requestFrame, send, frame } = setup();
    const before = camera.position.clone();
    send('pointerdown', 500, 400);
    send('pointermove', 520, 400);
    send('pointermove', 560, 400);
    expect(requestFrame).toHaveBeenCalled();
    expect(camera.position).toEqual(before);
    frame();
    expect(camera.position.distanceTo(before)).toBeGreaterThan(1);
  });

  test('damping counts once per frame, however many moves came before it', () => {
    const drag = (moves: number[]) =>
      travelled(({ send, frame }) => {
        send('pointerdown', 500, 400);
        for (const x of moves) send('pointermove', x, 400);
        frame();
      });
    const one = drag([560]);
    expect(drag([510, 520, 530, 540, 550, 560])).toBeCloseTo(one, 6);
    // That frame covers its share of the way to the pointer, and no more.
    const whole = travelled(({ send, frame }) => {
      send('pointerdown', 500, 400);
      send('pointermove', 560, 400);
      for (let i = 0; i < 200; i++) frame();
    });
    expect(one / whole).toBeCloseTo(dampingOver(0.08, 1 / 60), 3);
  });

  test('a finger drag too, where each move adds to the last', () => {
    const drag = (moves: number[]) =>
      travelled(({ send, frame }) => {
        const touch = { pointerType: 'touch' };
        send('pointerdown', 500, 400, touch);
        for (const x of moves) send('pointermove', x, 400, touch);
        frame();
      }, true);
    expect(drag([520, 540, 560])).toBeCloseTo(drag([560]), 6);
  });

  test('coasts alike on a 60 Hz and a 120 Hz screen', () => {
    const after = (hz: number) =>
      travelled(({ send, frame }) => {
        send('pointerdown', 500, 400);
        send('pointermove', 600, 430);
        send('pointerup', 600, 430);
        for (let i = 0; i < hz / 5; i++) frame(1 / hz);
      });
    expect(after(120) / after(60)).toBeCloseTo(1, 6);
  });

  test('wheel turns between two frames add up, and zoom on the frame', () => {
    const { camera, controls, send, frame } = setup();
    const distance = () => camera.position.distanceTo(controls.target);
    const before = distance();
    send('wheel', 500, 400, { deltaY: -100 });
    send('wheel', 500, 400, { deltaY: -100 });
    expect(distance()).toBe(before);
    frame();
    expect(distance() / before).toBeCloseTo(0.95 * 0.95, 6);
  });

  test('update() from outside (a camera glide) only asks for the frame that follows', () => {
    const { camera, controls, requestFrame, frame } = setup();
    controls.target.set(100, 0, 0);
    const facing = camera.quaternion.clone();
    expect(controls.update()).toBe(false);
    expect(requestFrame).toHaveBeenCalledTimes(1);
    expect(camera.quaternion.angleTo(facing)).toBe(0);
    frame();
    const ahead = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    expect(ahead.angleTo(new Vector3(100, 0, 0).sub(camera.position))).toBeLessThan(1e-6);
  });

  test('a long pause before a frame does not make it jump', () => {
    const jump = (seconds: number) =>
      travelled(({ send, frame }) => {
        send('pointerdown', 500, 400);
        send('pointermove', 600, 400);
        frame(seconds);
      });
    expect(jump(12)).toBeCloseTo(jump(1 / 30), 9);
  });
});
