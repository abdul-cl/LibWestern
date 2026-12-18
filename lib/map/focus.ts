import { type Camera, Vector3 } from 'three';

const eye = new Vector3();
const ray = new Vector3();

/**
 * The horizontal shift (y = 0) that, applied to both the camera and its target, brings world `point` to the horizontal
 * centre of the view and `screenY` (a fraction of the view height from the top) down it, keeping the camera's height,
 * distance and angles. Aims at the ground under the point when the camera is not above the point, and centres the
 * target on the point when the view ray misses the ground. Fills and returns `out`.
 */
export function focusShift(camera: Camera, target: Vector3, point: Vector3, screenY: number, out: Vector3): Vector3 {
  camera.updateMatrixWorld();
  eye.setFromMatrixPosition(camera.matrixWorld);
  ray.set(0, 1 - 2 * screenY, 0.5).unproject(camera).sub(eye).normalize();
  // Moving the camera sideways moves the point along the plane at its height, so aim the ray at that plane.
  const plane = eye.y > point.y ? point.y : 0;
  const t = (plane - eye.y) / ray.y;
  if (eye.y > plane && ray.y < 0 && Number.isFinite(t)) {
    return out.set(point.x - (eye.x + ray.x * t), 0, point.z - (eye.z + ray.z * t));
  }
  return out.set(point.x - target.x, 0, point.z - target.z);
}
