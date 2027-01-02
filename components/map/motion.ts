'use client';

import { useLayoutEffect, useRef } from 'react';
import { settle } from '@/lib/map/geometry';

// How the study buildings move. One frame callback (see StudyBuildings) steps whichever are on their way somewhere; the
// rest, and a campus at rest, cost nothing. Stepping allocates nothing.

/** How far a study building is into each of its states, 0 to 1. */
export interface SpotMotion {
  /** Its floors: stacked flush, to apart. */
  explode: number;
  /** Its colours: as painted, to lightened. */
  light: number;
  /** The outline at its foot: none, to full. */
  outline: number;
  /** Its colours: as they were before they last changed, to as they are now. */
  turn: number;
}

/** Where a building can be sent. Its colours only ever turn to the ones it has now. */
export type SpotGoal = Omit<SpotMotion, 'turn'>;

type Show = (motion: Readonly<SpotMotion>) => void;

/** Something in the scene that moves now and then. */
export interface Mover {
  /** Moves on by `seconds`. True while it has further to go. */
  step(seconds: number): boolean;
}

/** One study building's motion, where it is heading, and the parts of the building that show it. */
export interface SpotMover extends Mover {
  readonly motion: Readonly<SpotMotion>;
  /** Sets where it is heading. */
  aim(goal: Readonly<SpotGoal>): void;
  /** Its colours have changed: shows those they were again, to turn from there. */
  recolour(): void;
  /** Calls `show` at every step from now on. Returns the undo. */
  join(show: Show): () => void;
}

/** Easing rate (per second): about 300 ms to settle. */
const RATE = 10;
/** The same for colours that turn: about half a second, like those of an open floor. */
const TURN_RATE = 7;
/** Longest step taken (s). With on-demand rendering the first frame after a pause reports the whole pause. */
export const MAX_STEP = 1 / 30;

export function createSpotMover(): SpotMover {
  const motion: SpotMotion = { explode: 0, light: 0, outline: 0, turn: 1 };
  let goal: Readonly<SpotGoal> = { ...motion };
  const parts: Show[] = [];
  return {
    motion,
    aim(next) {
      goal = next;
    },
    recolour() {
      motion.turn = 0;
      for (let i = 0; i < parts.length; i++) parts[i](motion);
    },
    join(show) {
      parts.push(show);
      return () => {
        const i = parts.indexOf(show);
        if (i >= 0) parts.splice(i, 1);
      };
    },
    step(seconds) {
      motion.explode = settle(motion.explode, goal.explode, RATE, seconds);
      motion.light = settle(motion.light, goal.light, RATE, seconds);
      motion.outline = settle(motion.outline, goal.outline, RATE, seconds);
      motion.turn = settle(motion.turn, 1, TURN_RATE, seconds);
      for (let i = 0; i < parts.length; i++) parts[i](motion);
      return motion.explode !== goal.explode || motion.light !== goal.light || motion.outline !== goal.outline || motion.turn !== 1;
    },
  };
}

/** The movers on their way somewhere. */
export interface Movers {
  /** `mover` has somewhere to go; harmless if it is already under way. */
  wake(mover: Mover): void;
  drop(mover: Mover): void;
  /** Steps everything under way by one frame's `seconds`, and lets go of what has arrived. True while anything is left. */
  step(seconds: number): boolean;
}

export function createMovers(): Movers {
  const awake: Mover[] = [];
  return {
    wake(mover) {
      if (!awake.includes(mover)) awake.push(mover);
    },
    drop(mover) {
      const i = awake.indexOf(mover);
      if (i >= 0) awake.splice(i, 1);
    },
    step(seconds) {
      const dt = Math.min(seconds, MAX_STEP);
      let left = 0;
      for (let i = 0; i < awake.length; i++) {
        const mover = awake[i];
        if (mover.step(dt)) awake[left++] = mover;
      }
      awake.length = left;
      return left > 0;
    },
  };
}

/** Shows a building's motion with `show`: at every step, and after every render, since React may have reset what it drew. */
export function useSpotMotion(mover: SpotMover, show: Show): void {
  const latest = useRef(show);
  useLayoutEffect(() => {
    latest.current = show;
    show(mover.motion);
  });
  useLayoutEffect(() => mover.join(motion => latest.current(motion)), [mover]);
}
