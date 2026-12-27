import * as THREE from 'three';
import type { FloorPlan, PlanBlock, XY } from '@/lib/floors/types';
import { heatRgb } from '@/lib/floors/colors';
import { chanceByPoint, type HeatGrid, strengthByPoint } from '@/lib/floors/heat';
import type { Taken } from '@/lib/floors/crowd';
import { PAINT } from './look';
import { boundsOf } from './shapes';

// The two pictures that lie on an open floor: the floor as it is painted, and the heat.

/** Pixels per metre of the painted floor, and the most a side may have. */
const SHARP = 14;
const LARGEST = 2048;
/** How far the shade at the foot of the walls reaches (m). */
const SHADE = 1.5;
/** From one step to the next (m), drawn wider than it is so that it reads. */
const STEP = 0.6;

function trace(ctx: CanvasRenderingContext2D, ring: readonly XY[]): void {
  ring.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Lines across a flight of stairs, the short way. */
function steps(ctx: CanvasRenderingContext2D, ring: readonly XY[]): void {
  ctx.save();
  ctx.beginPath();
  trace(ctx, ring);
  ctx.clip();
  // Along the ring's longest side.
  const longest = ring
    .map((a, i): [XY, XY] => [a, ring[(i + 1) % ring.length]])
    .reduce((a, b) => (Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) > Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]) ? b : a));
  const turn = Math.atan2(longest[1][1] - longest[0][1], longest[1][0] - longest[0][0]);
  const { x, y, width, depth } = boundsOf(ring);
  ctx.translate(x + width / 2, y + depth / 2);
  ctx.rotate(turn);
  const reach = Math.hypot(width, depth) / 2;
  ctx.beginPath();
  for (let at = -reach; at <= reach; at += STEP) {
    ctx.moveTo(at, -reach);
    ctx.lineTo(at, reach);
  }
  ctx.stroke();
  ctx.restore();
}

/** A lift's cross. */
function cross(ctx: CanvasRenderingContext2D, ring: readonly XY[]): void {
  const { x, y, width, depth } = boundsOf(ring);
  // From corner to corner, also where it stands at an angle.
  const [a, b, c, d]: readonly XY[] = ring.length === 4 ? ring : [[x, y], [x + width, y], [x + width, y + depth], [x, y + depth]];
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...c);
  ctx.moveTo(...b);
  ctx.lineTo(...d);
  trace(ctx, ring);
  ctx.stroke();
}

const APART = new Set<PlanBlock['kind']>(['room', 'washrooms', 'lift', 'stairs']);

/** The floor as it is painted, the plan's bounds filling the picture. Null where there is nothing to paint with. */
export function paintFloor(plan: FloorPlan): THREE.Texture | null {
  const ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext?.('2d');
  if (!ctx) return null;
  const { x, y, width, depth } = boundsOf(plan.outline);
  const scale = Math.min(SHARP, LARGEST / Math.max(width, depth));
  const { canvas } = ctx;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(depth * scale);
  ctx.scale(canvas.width / width, canvas.height / depth);
  ctx.translate(-x, -y);

  ctx.fillStyle = PAINT.floor;
  ctx.fillRect(x, y, width, depth);
  const apart = [...plan.blocks.filter(b => APART.has(b.kind)).map(b => b.ring), ...plan.areas.flatMap(a => (a.room ? [a.room] : []))];
  ctx.fillStyle = PAINT.apart;
  ctx.beginPath();
  for (const ring of apart) trace(ctx, ring);
  ctx.fill();

  // Soft shade where something stands on the floor, which seats it there. (A blurred shadow of the lines themselves.)
  ctx.strokeStyle = PAINT.shade;
  ctx.shadowColor = PAINT.shade;
  ctx.shadowBlur = SHADE * scale;
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  trace(ctx, plan.outline);
  for (const [x1, y1, x2, y2] of plan.walls) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  for (const b of plan.blocks) if (b.kind !== 'room') trace(ctx, b.ring);
  for (const r of plan.rooms) trace(ctx, r.ring);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  ctx.strokeStyle = PAINT.line;
  ctx.lineWidth = 0.12;
  for (const b of plan.blocks) {
    if (b.kind === 'stairs') steps(ctx, b.ring);
    if (b.kind === 'lift') cross(ctx, b.ring);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false; // its first row is the plan's top, like the heat's
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The colours of the heat, from no chance on the left to a sure one on the right. */
function rampTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) data.set([...heatRgb(i / (size - 1)), 255], i * 4);
  const ramp = new THREE.DataTexture(data, size, 1);
  ramp.colorSpace = THREE.SRGBColorSpace;
  ramp.magFilter = THREE.LinearFilter;
  ramp.minFilter = THREE.LinearFilter;
  ramp.needsUpdate = true;
  return ramp;
}

/** How much of the floor the heat covers. */
const HEAT_OPACITY = 0.86;

/** The heat on a floor: a flat, see-through picture that turns from one time's colours to the next. */
export interface HeatPicture {
  material: THREE.ShaderMaterial;
  /** Has it turn, from what it shows now, to the colours of these. */
  aim(taken: Taken): void;
  /** How far it has turned, 0 to 1. */
  turn(share: number): void;
  /** How far it has come on, 0 to 1. */
  glow(share: number): void;
  dispose(): void;
}

/**
 * Each point's chance times its strength, and its strength: now in red and blue, before that in green and alpha. Multiplied,
 * they can be blended across an edge where the estimate ends.
 */
export function createHeat(grid: HeatGrid): HeatPicture {
  const { cols, rows } = grid;
  const data = new Uint8Array(cols * rows * 4);
  const points = new THREE.DataTexture(data, cols, rows);
  points.magFilter = THREE.LinearFilter;
  points.minFilter = THREE.LinearFilter;
  points.unpackAlignment = 1;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { points: { value: points }, ramp: { value: rampTexture() }, turned: { value: 0 }, opacity: { value: 0 } },
    vertexShader: `
      varying vec2 at;
      void main() {
        at = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D points;
      uniform sampler2D ramp;
      uniform float turned;
      uniform float opacity;
      varying vec2 at;
      void main() {
        vec4 p = texture2D(points, at);
        float strength = mix(p.a, p.b, turned);
        if (strength < 0.004) discard;
        float chance = mix(p.g, p.r, turned) / strength;
        gl_FragColor = vec4(texture2D(ramp, vec2((chance * 255.0 + 0.5) / 256.0, 0.5)).rgb, strength * opacity);
        #include <colorspace_fragment>
      }`,
  });
  let share = 0;
  let coloured = '';
  let strength: Float32Array = new Float32Array();
  return {
    material,
    aim(taken) {
      const chances = chanceByPoint(grid, taken);
      // Where there is colour changes only with the areas that have an estimate, not with the time.
      const areas = [...taken.keys()].join();
      if (areas !== coloured) [coloured, strength] = [areas, strengthByPoint(grid, taken)];
      for (let i = 0; i < chances.length; i++) {
        const p = i * 4;
        data[p + 1] += (data[p] - data[p + 1]) * share;
        data[p + 3] += (data[p + 2] - data[p + 3]) * share;
        const s = chances[i] < 0 ? 0 : strength[i];
        data[p] = Math.round(chances[i] * s * 255);
        data[p + 2] = Math.round(s * 255);
      }
      points.needsUpdate = true;
      this.turn(0);
    },
    turn(next) {
      share = next;
      material.uniforms.turned.value = next;
    },
    glow(share) {
      material.uniforms.opacity.value = HEAT_OPACITY * share;
    },
    dispose() {
      points.dispose();
      (material.uniforms.ramp.value as THREE.Texture).dispose();
      material.dispose();
    },
  };
}
