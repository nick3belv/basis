import { applyLinearMap, identity, interpolateLinearMaps, shape } from './linear';
import type { Matrix } from './linear';
import type { Vec3 } from './vectors';
export type Mat3 = readonly [Vec3, Vec3, Vec3];
export const IDENTITY3 = identity(3) as Mat3;
export const CUBE: readonly Vec3[] = Array.from({ length: 8 }, (_, i) => [
  i & 1,
  (i >> 1) & 1,
  (i >> 2) & 1,
]);
export function basis3(m: Mat3): readonly Vec3[] {
  return [0, 1, 2].map((i) => [m[0][i], m[1][i], m[2][i]]);
}
export function transformedCube(m: Mat3): readonly Vec3[] {
  return CUBE.map((v) => applyLinearMap(m, v) as Vec3);
}
export function interpolate3(m: Mat3, t: number) {
  return interpolateLinearMaps(IDENTITY3, m, t) as Mat3;
}
export function asMat3(m: Matrix): Mat3 {
  const [r, c] = shape(m);
  if (r !== 3 || c !== 3) throw new RangeError('Expected a 3 × 3 matrix');
  return m as Mat3;
}

/** Lift each shortest round-trip decimal to a common power of ten. This keeps
 * cancellation in the determinant and all nine minors consistent, including
 * dependent decimal rows. Irrational inputs are still numerical approximations.
 */
function minors(m: Mat3) {
  const decimals = m.flat().map((x) => {
    const [s, e = '0'] = x.toString().split('e');
    return { n: BigInt(s.replace('.', '')), power: Number(e) - (s.split('.')[1]?.length ?? 0) };
  });
  const power = Math.min(...decimals.map((x) => x.power));
  const [a, b, c, d, e, f, g, h, i] = decimals.map(
    (x) => x.n * BigInt(10) ** BigInt(x.power - power),
  );
  const pairs = [
    e * i - f * h,
    d * i - f * g,
    d * h - e * g,
    b * i - c * h,
    a * i - c * g,
    a * h - b * g,
    b * f - c * e,
    a * f - c * d,
    a * e - b * d,
  ];
  const triple = a * pairs[0] - b * pairs[1] + c * pairs[2];
  const rank = triple ? 3 : pairs.some(Boolean) ? 2 : decimals.some((x) => x.n) ? 1 : 0;
  return { rank, determinant: Number(String(triple) + 'e' + 3 * power) };
}
export function describe3(
  m: Mat3,
  { rank, determinant }: { rank: number; determinant: number } = minors(m),
) {
  const max = Math.max(...m.flat().map(Math.abs));
  return {
    rank,
    determinant,
    volumeScale: Math.abs(determinant),
    invertible: rank === 3,
    singular: rank < 3,
    nearSingular: rank === 3 && Math.abs(determinant / max / max / max) < 1e-10,
    orientation: rank < 3 ? 'collapsed' : determinant < 0 ? 'reversed' : 'preserved',
  } as const;
}
export function determinant3(m: Mat3) {
  return minors(m).determinant;
}

export const cubeFaces = [
  [0, 1, 3, 2],
  [4, 5, 7, 6],
  [0, 1, 5, 4],
  [2, 3, 7, 6],
  [0, 2, 6, 4],
  [1, 3, 7, 5],
];
