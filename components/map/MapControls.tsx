'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { MapControls as ThreeMapControls } from 'three/examples/jsm/controls/MapControls.js';
import type { ControlSettings } from '@/lib/map/controls';
import { FrameControls } from './frameControls';

/** The map's camera controls: three's own MapControls, except that update() only asks for the frame that moves the camera. */
export type MapControlsImpl = ThreeMapControls;

interface Props {
  /** Where the camera looks at first. */
  target: readonly [number, number, number];
  /** Applied in place whenever it changes (a new object): no remount, so the view stays where it is. */
  settings: ControlSettings;
  /** The camera or its target moved. */
  onChange?(controls: MapControlsImpl): void;
  /** A drag, pinch or wheel turn began / the last finger or button let go. */
  onStart?(): void;
  onEnd?(): void;
}

interface Listeners {
  change(): void;
  start(): void;
  end(): void;
}

/**
 * Connects `controls` to `element` and forwards their events; returns the undo. three's disconnect() sets the
 * element's inline cursor to 'auto', which would hide the pointer cursor that useCursor puts on the body over a
 * building: whatever was there is put back.
 */
function attach(controls: ThreeMapControls, element: HTMLElement, on: Listeners): () => void {
  const cursor = element.style.cursor;
  controls.connect(element);
  controls.addEventListener('change', on.change);
  controls.addEventListener('start', on.start);
  controls.addEventListener('end', on.end);
  return () => {
    controls.removeEventListener('change', on.change);
    controls.removeEventListener('start', on.start);
    controls.removeEventListener('end', on.end);
    // dispose() only disconnects in three 0.187, so the same controls can connect again (StrictMode, a new stage).
    controls.disconnect();
    controls.dispose();
    element.style.cursor = cursor;
    // Forget the element, or the next connect() would disconnect it again (and set its cursor) on its way in.
    controls.domElement = null;
  };
}

/**
 * three's MapControls (examples/jsm), set up the way drei's `<MapControls makeDefault>` was: listening on R3F's event
 * source (the map stage), moved once per frame at priority -1 (see FrameControls), asking for a frame whenever there is
 * a move to make (the scene renders on demand), and published as the store's `controls`. Not drei's: drei wraps
 * three-stdlib's copy, whose pinch zooms toward the middle of the view; three's own zooms toward the point between the
 * fingers.
 *
 * three's controls capture the pointer on the stage at pointerdown, so DOM controls inside the stage (pills, edge
 * pointers) never get their own pointerup and cannot rely on their click: they detect taps with useTap.
 */
export default function MapControls({ target, settings, onChange, onStart, onEnd }: Props) {
  const camera = useThree(s => s.camera);
  const gl = useThree(s => s.gl);
  const connected: HTMLElement | undefined = useThree(s => s.events.connected);
  const invalidate = useThree(s => s.invalidate);
  const set = useThree(s => s.set);
  const get = useThree(s => s.get);
  const element = connected ?? gl.domElement;
  const controls = useMemo(() => new FrameControls(camera, invalidate), [camera, invalidate]);

  const handlers = useRef({ onChange, onStart, onEnd });
  useLayoutEffect(() => {
    handlers.current = { onChange, onStart, onEnd };
  });

  useLayoutEffect(() => {
    controls.target.set(target[0], target[1], target[2]);
  }, [controls, target]);

  useLayoutEffect(() => {
    const patch: Partial<MapControlsImpl> = settings;
    Object.assign(controls, patch);
    invalidate();
  }, [controls, settings, invalidate]);

  useEffect(
    () =>
      attach(controls, element, {
        change: () => {
          invalidate();
          handlers.current.onChange?.(controls);
        },
        start: () => handlers.current.onStart?.(),
        end: () => handlers.current.onEnd?.(),
      }),
    [controls, element, invalidate],
  );

  // As drei's makeDefault: the rest of the scene reads the controls (and their target) from the store.
  useEffect(() => {
    const previous = get().controls;
    set({ controls });
    return () => set({ controls: previous });
  }, [controls, get, set]);

  // The camera's one move per frame, for gestures, damping and glides alike. Priority -1: before the anchors are read (0).
  useFrame((_, delta) => {
    controls.step(delta);
  }, -1);
  return null;
}
