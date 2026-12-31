import type { RefObject } from 'react';
import type { CampusHandle } from '@/components/map/CampusCanvas';

export interface CameraRef extends RefObject<CampusHandle | null> {
  /** Brings a building `screenY()` down the map (see CampusHandle), now or once the map is up. Null: nowhere to put it yet. */
  bring(id: string, screenY: () => number | null): void;
  /** The place has closed: it is not to be brought after all. */
  forget(): void;
  /** Takes the map back to the opening view. One that is not up yet opens there anyway. */
  goHome(): void;
  /** The reader pressed, scrolled or typed. They may have moved the map, so if it is up it is theirs from here on. */
  touched(): void;
}

/**
 * The ref the 3D scene puts its camera handle in. A place can be chosen from the list before the scene is up, so this
 * remembers the last building to bring and asks each new handle for it. The first is not enough: it comes before the
 * controls, and cannot move anything yet.
 */
export function createCameraRef(): CameraRef {
  let handle: CampusHandle | null = null;
  let wanted: { id: string; screenY(): number | null } | null = null;
  const ask = () => {
    const y = handle && wanted ? wanted.screenY() : null;
    if (handle && wanted && y !== null) handle.focusBuilding(wanted.id, { screenY: y });
  };
  return {
    get current() {
      return handle;
    },
    set current(next) {
      handle = next;
      ask();
    },
    bring(id, screenY) {
      wanted = { id, screenY };
      ask();
    },
    forget() {
      wanted = null;
    },
    goHome() {
      wanted = null;
      handle?.goHome();
    },
    touched() {
      if (handle) wanted = null;
    },
  };
}
