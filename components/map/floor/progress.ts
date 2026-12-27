import { FLIGHT_RATE, glideLeft } from '../glide';

/** How far an open floor has come, 0 to 1 each. */
export interface Progress {
  /** From its place in the building to its place over the map. */
  lift: number;
  /** Its walls and furniture: flat, to standing up. */
  stand: number;
  /** Its heat. */
  glow: number;
  /** From not there, to solid: it is drawn over its building, so it has to come and go there. */
  show: number;
}

/** When, after a floor sets off, its walls stand up and its heat comes on, and how long each takes (s). */
const STAND = [0.24, 0.42] as const;
const GLOW = [0.5, 0.4] as const;
const SHOW = 0.16;
const THERE = 0.95;
/** How long they take to go again (s), when it starts to fade, and when it is back where it came from. */
const FALL = 0.26;
const DIM = 0.14;
const FADE = [0.28, 0.24] as const;
const GONE = 0.55;
/** Longer than any of it (s): straight there. */
export const AT_ONCE = 100;

const ease = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
};

export interface FloorMover {
  readonly now: Readonly<Progress>;
  /** Has it come out, or go back in, from wherever it is. */
  aim(open: boolean): void;
  /** Moves on by `seconds`. True while it has further to go. */
  step(seconds: number): boolean;
}

/** An open floor on its way out of its building, and later back in. */
export function createFloorMover(): FloorMover {
  const now: Progress = { lift: 0, stand: 0, glow: 0, show: 0 };
  let from: Progress = { ...now };
  let open = true;
  let time = 0;
  return {
    now,
    aim(next) {
      if (next === open) return;
      open = next;
      from = { ...now };
      time = 0;
    },
    step(seconds) {
      const end = open ? THERE : GONE;
      if (time >= end) return false;
      time += seconds;
      const left = time >= end ? 0 : glideLeft(FLIGHT_RATE * time);
      if (open) {
        now.lift = 1 - (1 - from.lift) * left;
        now.stand = from.stand + (1 - from.stand) * ease((time - STAND[0]) / STAND[1]);
        now.glow = from.glow + (1 - from.glow) * ease((time - GLOW[0]) / GLOW[1]);
        now.show = from.show + (1 - from.show) * ease(time / SHOW);
      } else {
        now.lift = from.lift * left;
        now.stand = from.stand * (1 - ease(time / FALL));
        now.glow = from.glow * (1 - ease(time / DIM));
        now.show = from.show * (1 - ease((time - FADE[0]) / FADE[1]));
      }
      return time < end;
    },
  };
}
