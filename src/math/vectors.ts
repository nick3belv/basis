import type { Vector } from './linear';
import type { Vec2 } from './linear2d';
export type Vec3 = readonly [number, number, number];
export type SpatialVector = Vec2 | Vec3;

function check(a: Vector, b: Vector = a) {
  if (!a.length || a.length !== b.length || !a.every(Number.isFinite) || !b.every(Number.isFinite))
    throw new RangeError('Expected finite vectors of equal dimension');
}
export function add(a: Vector, b: Vector) {
  check(a, b);
  return a.map((x, i) => x + b[i]);
}
export function subtract(a: Vector, b: Vector) {
  check(a, b);
  return a.map((x, i) => x - b[i]);
}
export function scale(a: Vector, k: number) {
  check(a);
  if (!Number.isFinite(k)) throw new RangeError('Expected a finite scalar');
  return a.map((x) => k * x || 0);
}
export function dot(a: Vector, b: Vector) {
  check(a, b);
  return a.reduce((s, x, i) => s + x * b[i], 0);
}
export function magnitude(a: Vector) {
  check(a);
  return Math.hypot(...a);
}
/** In the plane, embed both inputs in z = 0. The result still lives in R³. */
export function cross(a: Vector, b: Vector): Vec3 {
  check(a, b);
  if (a.length !== 2 && a.length !== 3)
    throw new RangeError('Cross products require two or three coordinates');
  const [x, y, z = 0] = a,
    [u, v, w = 0] = b;
  return [y * w - z * v, z * u - x * w, x * v - y * u];
}
export function unit(a: Vector) {
  const len = magnitude(a);
  return len === 0 ? null : a.map((x) => x / len);
}
export function project(a: Vector, b: Vector) {
  check(a, b);
  const denominator = dot(b, b);
  if (!denominator) return null;
  const numerator = dot(a, b);
  const factor = numerator / denominator;
  // Dividing first can underflow even when a projected component is representable.
  if (factor === 0 && numerator !== 0) {
    const direction = unit(b)!;
    return scale(direction, dot(a, direction));
  }
  return scale(b, factor);
}
/** Half-angle form remains stable for nearly parallel and antiparallel inputs. */
export function angle(a: Vector, b: Vector) {
  check(a, b);
  const u = unit(a),
    v = unit(b);
  return u && v ? 2 * Math.atan2(magnitude(subtract(u, v)), magnitude(add(u, v))) : null;
}
