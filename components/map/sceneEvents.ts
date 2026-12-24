'use client';

import { type Canvas, events as createPointerEvents, type ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { clickPointerType, pointerNdc } from '@/lib/map/pointer';
import { tapSlop } from '@/lib/map/tap';
import type { SpotHandlers } from './SpotBuilding';

/**
 * The Canvas's event source is the stage, not the canvas element, and pills inside it can be the event target, so the
 * default offsetX/Y pointer is wrong. Use client coordinates relative to the stage's rectangle (the stage does not
 * sit at the top-left of the window: the top bar is above it).
 */
export const stageEvents: Parameters<typeof Canvas>[0]['events'] = store => ({
  ...createPointerEvents(store),
  compute(event, state) {
    const rect = (event.currentTarget as Element | null)?.getBoundingClientRect() ?? state.size;
    const { x, y } = pointerNdc(event.clientX, event.clientY, rect);
    state.pointer.set(x, y);
    state.raycaster.setFromCamera(state.pointer, state.camera);
  },
});

export interface SceneRouter {
  handlers: SpotHandlers;
  /** A press began on the stage (anywhere: scene, pill or edge pointer). */
  pressed(e: { pointerType: string }): void;
  dragStart(): void;
  dragEnd(): void;
  /** A click on the background, past the ground. */
  missed(): void;
  /** A click on the ground, or on a building that is not a study building. */
  groundClick(e: ThreeEvent<MouseEvent>): void;
  /** The mouse is over an edge pointer (it sits above the scene): no building is hovered while it is. */
  chipOver(over: boolean): void;
}

/**
 * Turns scene and marker pointer events into MapApp's onHover/onSelect. The hovered building is the marker under the
 * pointer, else the building under it. Hover changes wait while the camera is being dragged, and are only reported
 * when they change (so a zoom after Esc does not reopen the popup).
 */
export function useSceneRouter(onHover: (id: string | null) => void, onSelect: (id: string | null, touch: boolean) => void): SceneRouter {
  const latest = useRef({ onHover, onSelect });
  useLayoutEffect(() => {
    latest.current = { onHover, onSelect };
  });
  const pointer = useRef({
    scene: null as string | null,
    marker: null as string | null,
    chip: false,
    dragging: false,
    reported: null as string | null,
    /** The pointer type of the last press on the stage, for a click that carries none. */
    press: null as string | null,
  });

  return useMemo(() => {
    const report = () => {
      const p = pointer.current;
      const id = p.chip ? null : (p.marker ?? p.scene);
      if (p.dragging || id === p.reported) return;
      p.reported = id;
      latest.current.onHover(id);
    };
    const select = (id: string | null, pointerType: string) => latest.current.onSelect(id, pointerType === 'touch');
    /** The pointer type of a click on the scene if it was a tap (the press barely moved), else null. */
    const tapType = (e: ThreeEvent<MouseEvent>): string | null => {
      const pointerType = clickPointerType(e.nativeEvent, pointer.current.press);
      return e.delta <= tapSlop(pointerType) ? pointerType : null;
    };
    return {
      handlers: {
        over: id => {
          pointer.current.scene = id;
          report();
        },
        out: id => {
          if (pointer.current.scene !== id) return;
          pointer.current.scene = null;
          report();
        },
        markerOver: id => {
          pointer.current.marker = id;
          report();
        },
        markerOut: id => {
          if (pointer.current.marker !== id) return;
          pointer.current.marker = null;
          report();
        },
        markerTap: select,
        click: (id, e) => {
          const pointerType = tapType(e);
          if (pointerType !== null) select(id, pointerType);
        },
      },
      pressed: e => {
        pointer.current.press = e.pointerType;
      },
      dragStart: () => {
        pointer.current.dragging = true;
      },
      dragEnd: () => {
        pointer.current.dragging = false;
        report();
      },
      chipOver: over => {
        pointer.current.chip = over;
        report();
      },
      missed: () => select(null, ''),
      groundClick: e => {
        const pointerType = tapType(e);
        if (pointerType !== null) select(null, pointerType);
      },
    };
  }, []);
}
