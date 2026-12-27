import type { Camera } from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';

/**
 * three takes its damping factor per update(), and calls update() from every pointer, wheel and key handler as well as in
 * the frame: twice a frame for a drag on a 60 Hz screen. The factor in lib/map/controls was tuned that way, so it is
 * read as applying this many times a second: a drag keeps its feel, and feels the same on a faster screen.
 */
const UPDATES_PER_SECOND = 120;
/** Longest step taken (s). With on-demand rendering the first frame after a pause reports the whole pause. */
const MAX_STEP = 1 / 30;

/** A part of the map (m, see lib/map/types). */
export interface Area {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** The share of what is left of a move that `seconds` cover, for a damping `factor` tuned at UPDATES_PER_SECOND. */
export function dampingOver(factor: number, seconds: number): number {
  return 1 - Math.pow(1 - factor, seconds * UPDATES_PER_SECOND);
}

/**
 * three's MapControls, moved once per frame. Its own handlers, and the camera glides, call update() as before, but that
 * only asks for a frame: `step` then applies everything that came in since the last one, and the damping, once.
 */
export class FrameControls extends MapControls {
  private readonly requestFrame: () => void;
  /** What the target has to stay on, when that is less than the whole map (see CameraControls). */
  area: Area | null = null;

  constructor(camera: Camera, requestFrame: () => void) {
    super(camera);
    this.requestFrame = requestFrame;
  }

  override update(): boolean {
    this.requestFrame?.(); // not set yet when three's constructor calls this
    return false;
  }

  /** Moves the camera by the `seconds` a frame took. */
  step(seconds: number): void {
    const { dampingFactor } = this;
    this.dampingFactor = dampingOver(dampingFactor, Math.min(seconds, MAX_STEP));
    super.update();
    this.dampingFactor = dampingFactor;
  }
}
