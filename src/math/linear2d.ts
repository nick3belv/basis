/** Row-major matrices acting on column vectors: [[a,b],[c,d]] · [x,y].
 * No rendering, React, or animation dependencies belong in this module.
 */
import { Rational } from './rational';
import { interpolateLinearMaps } from './linear';

export type Vec2 = readonly [x: number, y: number];
export type Mat2 = readonly [row0: Vec2, row1: Vec2];

export const IDENTITY: Mat2 = [
  [1, 0],
  [0, 1],
];
export const UNIT_SQUARE: readonly Vec2[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

export function transformVector(matrix: Mat2, [x, y]: Vec2): Vec2 {
  const [[a, b], [c, d]] = matrix;
  return [a * x + b * y, c * x + d * y];
}

export function determinant([[a, b], [c, d]]: Mat2): number {
  const decimal = (x: number) => Rational.decimal(String(x));
  return decimal(a)
    .mul(decimal(d))
    .add(decimal(b).mul(decimal(c)).neg())
    .toNumber();
}

/** Composition: multiply(A, B) applies B first, then A. */
export function multiply(a: Mat2, b: Mat2): Mat2 {
  const first = transformVector(a, [b[0][0], b[1][0]]);
  const second = transformVector(a, [b[0][1], b[1][1]]);
  return [
    [first[0], second[0]],
    [first[1], second[1]],
  ];
}

export function basisImages(matrix: Mat2): readonly [Vec2, Vec2] {
  return [
    [matrix[0][0], matrix[1][0]],
    [matrix[0][1], matrix[1][1]],
  ];
}

export function withColumn(matrix: Mat2, column: 0 | 1, value: Vec2): Mat2 {
  return column === 0
    ? [
        [value[0], matrix[0][1]],
        [value[1], matrix[1][1]],
      ]
    : [
        [matrix[0][0], value[0]],
        [matrix[1][0], value[1]],
      ];
}

/** Entrywise interpolation, not a rotation along a circular arc.
 * Each intermediate frame is itself a linear transformation.
 */
export function interpolateMatrix(target: Mat2, progress: number): Mat2 {
  // The shared core validates equal shapes and preserves the 2×2 dimensions.
  return interpolateLinearMaps(IDENTITY, target, progress) as Mat2;
}

export function transformedSquare(matrix: Mat2): readonly Vec2[] {
  return UNIT_SQUARE.map((vertex) => transformVector(matrix, vertex));
}

/** Shoelace formula; sign records the polygon's orientation. */
export function signedPolygonArea(vertices: readonly Vec2[]): number {
  return (
    vertices.reduce((sum, point, index) => {
      const next = vertices[(index + 1) % vertices.length];
      return sum + point[0] * next[1] - point[1] * next[0];
    }, 0) / 2
  );
}

export function rotation(radians: number): Mat2 {
  return [
    [Math.cos(radians), -Math.sin(radians)],
    [Math.sin(radians), Math.cos(radians)],
  ];
}

/** A small nonzero determinant is NOT zero. Report numerical sensitivity
 * separately, rather than changing rank or claiming the plane has collapsed.
 * Rank describes the computed floating-point matrix, not symbolic arithmetic.
 */
export function describeMatrix(matrix: Mat2, det = determinant(matrix)) {
  const [[a, b], [c, d]] = matrix;
  const scale = Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
  const singular = det === 0;
  const nearSingular = !singular && Math.abs(det / scale / scale) < 1e-10;
  const zero = matrix.every((row) => row.every((value) => value === 0));
  return {
    determinant: det,
    areaScale: Math.abs(det),
    singular,
    nearSingular,
    rank: zero ? 0 : singular ? 1 : 2,
    orientation: singular ? 'collapsed' : det > 0 ? 'preserved' : 'reversed',
  } as const;
}

/** Display precision never feeds back into the mathematical state. */
export function formatNumber(value: number, digits = 3): string {
  if (value === 0) return '0';
  if (Math.abs(value) < 10 ** -digits) return value.toExponential(2);
  return Number(value.toFixed(digits)).toString();
}
