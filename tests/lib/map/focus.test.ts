import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { focusShift } from '@/lib/map/focus';

/** A map camera (40 degree fov, like the scene's) at `position`, looking at `target`. */
function cameraAt(position: [number, number, number], target: Vector3, aspect = 1.6): PerspectiveCamera {
  const camera = new PerspectiveCamera(40, aspect, 3, 9000);
  camera.position.set(...position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return camera;
}

/** Where `point` lands on screen (NDC) once camera and target have both moved by `shift`. */
function ndcAfter(camera: PerspectiveCamera, shift: Vector3, point: Vector3): Vector3 {
  camera.position.add(shift);
  camera.updateMatrixWorld();
  return point.clone().project(camera);
}

describe('focusShift', () => {
  // The opening view: 900 m from Weldon, 45 degrees up, from the south-east.
  const target = new Vector3(0, 0, 0);
  const start: [number, number, number] = [450, 636.4, 450];

  test('moves the view so the point sits at the horizontal centre, screenY down the stage', () => {
    const camera = cameraAt(start, target);
    const nsc = new Vector3(193, 14.5, -303);
    const shift = focusShift(camera, target, nsc, 0.68, new Vector3());
    expect(shift.y).toBe(0); // a horizontal shift of camera and target together keeps distance and angles
    const p = ndcAfter(camera, shift, nsc);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(1 - 2 * 0.68, 6);
  });

  test('screenY 0.5 centres the point', () => {
    const camera = cameraAt([300, 250, -420], new Vector3(40, 0, -60), 0.56);
    const point = new Vector3(-220, 38.5, 958);
    const p = ndcAfter(camera, focusShift(camera, new Vector3(40, 0, -60), point, 0.5, new Vector3()), point);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(0, 6);
  });

  test('fills and returns `out`', () => {
    const out = new Vector3(9, 9, 9);
    expect(focusShift(cameraAt(start, target), target, new Vector3(10, 14.5, 10), 0.5, out)).toBe(out);
  });

  test('when the camera is below the point, it aims at the ground under the point instead', () => {
    const t = new Vector3(0, 0, 0);
    const camera = cameraAt([21, 22, 50], t); // zoomed right in, low over the ground
    const roof = new Vector3(-8, 38.5, 4); // an opened stack's anchor, above the camera
    const shift = focusShift(camera, t, roof, 0.68, new Vector3());
    const ground = ndcAfter(camera, shift, new Vector3(roof.x, 0, roof.z));
    expect(ground.x).toBeCloseTo(0, 6);
    expect(ground.y).toBeCloseTo(1 - 2 * 0.68, 6);
  });

  test('when the view ray misses the ground, it centres the target on the point', () => {
    const t = new Vector3(0, 80, 0);
    const camera = cameraAt([0, 50, 100], t); // looking up at the sky
    const shift = focusShift(camera, t, new Vector3(120, 14.5, -40), 0.5, new Vector3());
    expect(shift.toArray()).toEqual([120, 0, -40]);
  });
});
