import * as THREE from 'three';
import { INSET_OUT, INSET_REACH, INSET_STEP, insetOf } from '@/lib/map/inset';
import { THEME } from '@/lib/map/theme';
import type { XZ } from '@/lib/map/types';
import { SUN_POSITION } from './light';

// How a floor of a study building is drawn. On its walls, a dark gap at the foot and a light edge at the top, so that floors look
// like floors and not like one block; on its roof, a raised edge with a soft shade inside it. The shader works all of this out, so
// lines are smooth, have a size in metres close by, and never get thinner than a pixel or two from afar.

/** How much of the wall's colour the gap between two floors keeps: at the bottom of the gap, and right under the floor. */
export const GAP_SHADE = [0.36, 0.2] as const;

const VERTEX_HEAD = /* glsl */ `
uniform float uHeight;
uniform float uOpen;
varying vec3 vSpot;
varying vec3 vFacing;
`;
// The geometry is 1 m tall, and its mesh stretches it. A roof with a floor right on top of it folds up into a point, or specks of it
// would show through the seam between the two.
const VERTEX = /* glsl */ `
vSpot = vec3(position.x, position.y * uHeight, position.z);
vFacing = normal;
if (normal.y > 0.5 && uOpen == 0.0) transformed = vec3(0.0);
`;

const float = (n: number): string => n.toFixed(4);

/** Which way the sun is, along the ground. */
const SUN = new THREE.Vector2(SUN_POSITION[0], SUN_POSITION[2]).normalize().toArray();

const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uRoof;
uniform float uHeight;
uniform float uStoreys;
uniform float uOpen;
uniform float uFoot;
uniform float uLit;
uniform sampler2D uInset;
uniform vec2 uCorner;
varying vec3 vSpot;
varying vec3 vFacing;

const vec2 SUN = vec2(${SUN.map(float).join(', ')});
const vec3 CREAM = vec3(${new THREE.Color(THEME.text).toArray().map(float).join(', ')});

// How much x changes from one pixel to the next.
float pixel(float x) {
  return max(length(vec2(dFdx(x), dFdy(x))), 1e-4);
}
// How much of such a pixel is past a line, and how much is in a band.
float past(float x, float line, float px) {
  return clamp((x - line) / px + 0.5, 0.0, 1.0);
}
float band(float x, float from, float to, float px) {
  return past(x, from, px) - past(x, to, px);
}

vec3 roof() {
  vec2 at = ((vSpot.xz - uCorner) / ${float(INSET_STEP)} + 0.5) / vec2(textureSize(uInset, 0));
  float d = texture2D(uInset, at).r * ${float(INSET_REACH + INSET_OUT)} - ${float(INSET_OUT)}; // how far in from the nearest wall
  float px = pixel(d);
  float kerb = max(1.0, 1.6 * px);
  float raised = 1.0 - past(d, kerb, px);
  float shade = 1.0 - 0.18 * (1.0 - smoothstep(1.0, ${float(INSET_REACH)}, d)); // the light that the raised edge keeps off the roof
  shade *= 1.0 - 0.35 * band(d, kerb, kerb + max(0.3, px), px);
  return mix(uRoof * mix(shade, 1.22, raised), CREAM, raised * (0.18 + 0.5 * uLit));
}

vec3 walls(vec3 paint) {
  float y = vSpot.y;
  float px = pixel(y);
  // The fewer pixels a floor is tall, the more of it goes to the gap, so that thin floors still show from far away.
  float gap = min(max(0.7, 2.0 * px), mix(0.42, 0.24, smoothstep(5.0, 12.0, uHeight / px)) * uHeight);
  float edge = mix(min(max(0.45, 1.2 * px), 0.2 * uHeight), min(max(1.1, 2.6 * px), 0.24 * uHeight), uOpen);
  float glint = min(edge, max(0.35, 1.1 * px));
  // A floor that is only a few pixels tall has no room for all of this. It gets a soft line at its foot.
  float room = max(smoothstep(2.0, 4.0, uHeight / px), uLit);

  // Walls out of the sun all get the same light, so each is toned by the way it faces: that keeps the corners between them. They are
  // also lighter than that light makes them, or yellow would pass for orange.
  float tone = 1.0 + 0.1 * dot(vFacing.xz, vec2(0.574, 0.819));
  tone *= mix(1.28, 1.0, smoothstep(0.0, 0.3, dot(vFacing.xz, SUN)));
  tone *= 1.0 - 0.3 * uFoot * (1.0 - smoothstep(0.0, 4.0, y));
  float storey = uHeight / uStoreys;
  float line = abs(y - storey * clamp(floor(y / storey + 0.5), 1.0, max(1.0, uStoreys - 1.0)));
  tone *= 1.0 - 0.25 * step(1.5, uStoreys) * (1.0 - past(line, max(0.15, 0.6 * px), px));
  tone *= 1.0 - 0.6 * room * uOpen * band(y, uHeight - edge - min(max(0.35, 1.2 * px), 0.08 * uHeight), uHeight - edge, px); // in the shade of the roof's edge
  float dark = mix(${float(GAP_SHADE[0])}, ${float(GAP_SHADE[1])}, clamp(y / gap, 0.0, 1.0));
  tone = mix(mix(0.5 * tone, dark, room), tone, past(y, gap, px * mix(1.5, 1.0, room)));

  vec3 color = mix(paint * tone, uRoof * mix(1.45, 1.0, uOpen), room * past(y, uHeight - edge, px));
  float top = room * past(y, uHeight - glint, px);
  return mix(mix(color, uRoof * 1.45, top), CREAM, top * (0.1 + 0.5 * uLit));
}
`;

const FRAGMENT = /* glsl */ `
diffuseColor.rgb = abs(vFacing.y) > 0.5 ? roof() : walls(diffuseColor.rgb);
`;

/** How far in from the walls each part of a roof is, for the shader. */
export interface RoofMap {
  texture: THREE.DataTexture;
  corner: THREE.Vector2;
}

export function roofMap(ring: XZ[], holes?: XZ[][]): RoofMap {
  const { corner, size, bytes } = insetOf(ring, holes);
  const texture = new THREE.DataTexture(bytes, ...size, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, corner: new THREE.Vector2(...corner) };
}

/** What a floor is like, apart from its colours. */
export interface Floor {
  /** How tall it is (m). */
  height: number;
  /** How many storeys it stands for, with faint lines between them. */
  storeys: number;
  /** It stands on the ground, so its walls darken towards it. */
  lowest: boolean;
  /** It is pointed at, so its edges light up. */
  lit: boolean;
  map: RoofMap;
}

type Shader = Pick<THREE.WebGLProgramParametersWithUniforms, 'uniforms' | 'vertexShader' | 'fragmentShader'>;

/** Has one floor drawn. Its walls are the colour of its material. */
export function createFacade() {
  const uniforms = {
    uRoof: { value: new THREE.Color() },
    uHeight: { value: 1 },
    uStoreys: { value: 1 },
    uOpen: { value: 0 },
    uFoot: { value: 0 },
    uLit: { value: 0 },
    uInset: { value: null as THREE.DataTexture | null },
    uCorner: { value: new THREE.Vector2() },
  };
  return {
    /** The onBeforeCompile of its material, which has to be a Lambert one. Being the same for every floor, they share a program. */
    draw(shader: Shader): void {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${VERTEX_HEAD}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${VERTEX}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${FRAGMENT_HEAD}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${FRAGMENT}`);
    },
    shape({ height, storeys, lowest, lit, map }: Floor): void {
      uniforms.uHeight.value = height;
      uniforms.uStoreys.value = storeys;
      uniforms.uFoot.value = lowest ? 1 : 0;
      uniforms.uLit.value = lit ? 1 : 0;
      uniforms.uInset.value = map.texture;
      uniforms.uCorner.value = map.corner;
    },
    /** `open`: how far its roof is in the open, 0 to 1. The edge of such a roof is deep enough to show on the walls. */
    roof(color: THREE.Color, shine: number, open: number): void {
      uniforms.uRoof.value.copy(color).multiplyScalar(shine);
      uniforms.uOpen.value = open;
    },
  };
}
