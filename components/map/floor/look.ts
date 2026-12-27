import * as THREE from 'three';

// How an open floor looks: a wooden model of it, lying dark so that the heat is what glows. Heights are in metres, with the
// walls cut off above the furniture so that they hide nothing.

export const PAINT = {
  /** The floor itself, and the rooms off it. */
  floor: '#2f271f',
  apart: '#3a3026',
  /** What is under a wall's edge on the floor: soft shade. */
  shade: 'rgb(9 6 3 / 0.55)',
  /** Lines painted on the floor: steps, lifts. */
  line: 'rgb(203 180 154 / 0.34)',
  board: '#8d7458',
  wall: '#cbb49a',
  rail: '#a38c70',
  solid: '#5a4b3c',
  counter: '#8b745a',
  shelf: '#77634d',
  top: '#b59a7a',
  seat: '#e6d6bd',
  soft: '#c9ae8b',
  screen: '#94795c',
  /** Furniture that is pointed at or picked. */
  lit: '#fff8ea',
} as const;

export const HEIGHT = {
  /** How thick the board is that the floor stands on. */
  board: 0.7,
  wall: 1.7,
  rail: 1,
  /** A little lower than the walls round it: two tops at one height would flicker. */
  solid: 1.62,
  counter: 1.05,
  shelf: 1.5,
  room: 1.45,
} as const;

/** How high an open floor lies above the campus (m): over every roof on the map. */
export const FLOOR_Y = 75;

const colors = new Map<string, THREE.Color>();

/** The three.js colour of a paint, each made once. */
export function colorOf(paint: string): THREE.Color {
  let color = colors.get(paint);
  if (!color) colors.set(paint, (color = new THREE.Color(paint)));
  return color;
}
