import { describe, expect, it } from 'vitest';
import {
  IDENTITY,
  basisImages,
  describeMatrix,
  determinant,
  formatNumber,
  interpolateMatrix,
  multiply,
  rotation,
  signedPolygonArea,
  transformedSquare,
  transformVector,
  withColumn,
} from './linear2d';
import type { Mat2 } from './linear2d';

describe('column-vector convention', () => {
  it('leaves a vector unchanged under identity', () => {
    expect(transformVector(IDENTITY, [-3, 2])).toEqual([-3, 2]);
  });
  it('computes both coordinates explicitly', () => {
    expect(
      transformVector(
        [
          [2, 3],
          [-1, 4],
        ],
        [5, 2],
      ),
    ).toEqual([16, 3]);
  });
  it('uses columns as the images of the basis vectors', () => {
    const a: Mat2 = [
      [2, 3],
      [4, 5],
    ];
    expect(basisImages(a)).toEqual([transformVector(a, [1, 0]), transformVector(a, [0, 1])]);
  });
  it('updates one column without mutating its input', () => {
    expect(withColumn(IDENTITY, 0, [2, 3])).toEqual([
      [2, 0],
      [3, 1],
    ]);
    expect(withColumn(IDENTITY, 1, [-2, 4])).toEqual([
      [1, -2],
      [0, 4],
    ]);
    expect(IDENTITY).toEqual([
      [1, 0],
      [0, 1],
    ]);
  });
  it('composes in the documented order (B first)', () => {
    const a: Mat2 = [
      [1, 2],
      [0, 1],
    ];
    const b: Mat2 = [
      [3, 0],
      [0, 2],
    ];
    expect(multiply(a, b)).toEqual([
      [3, 4],
      [0, 2],
    ]);
    expect(transformVector(multiply(a, b), [4, -2])).toEqual(
      transformVector(a, transformVector(b, [4, -2])),
    );
    expect(multiply(a, b)).not.toEqual(multiply(b, a));
  });
  it('preserves vector addition and scalar multiplication', () => {
    const a: Mat2 = [
      [2, -3],
      [4, 1],
    ];
    const u = transformVector(a, [1, 2]);
    const v = transformVector(a, [-3, 4]);
    expect(transformVector(a, [-2, 6])).toEqual([u[0] + v[0], u[1] + v[1]]);
    expect(transformVector(a, [3, 6])).toEqual([3 * u[0], 3 * u[1]]);
  });
});

describe('area and orientation', () => {
  const cases: [string, Mat2, number][] = [
    ['identity', IDENTITY, 1],
    [
      'scale',
      [
        [2, 0],
        [0, 3],
      ],
      6,
    ],
    [
      'reflection',
      [
        [1, 0],
        [0, -1],
      ],
      -1,
    ],
    [
      'shear',
      [
        [1, 2],
        [0, 1],
      ],
      1,
    ],
    [
      'singular',
      [
        [1, 2],
        [0.5, 1],
      ],
      0,
    ],
    [
      'zero',
      [
        [0, 0],
        [0, 0],
      ],
      0,
    ],
    [
      'general',
      [
        [1.5, 0.75],
        [0.5, 1.5],
      ],
      1.875,
    ],
  ];
  it.each(cases)('%s determinant matches the signed transformed area', (_, matrix, det) => {
    expect(determinant(matrix)).toBeCloseTo(det, 12);
    expect(signedPolygonArea(transformedSquare(matrix))).toBeCloseTo(det, 12);
  });
  it('distinguishes a line from a point collapse', () => {
    expect(
      describeMatrix([
        [1, 2],
        [0.5, 1],
      ]).rank,
    ).toBe(1);
    expect(
      describeMatrix([
        [0, 0],
        [0, 0],
      ]).rank,
    ).toBe(0);
  });
  it('distinguishes signed determinant from unsigned area', () => {
    expect(
      describeMatrix([
        [1, 0],
        [0, -2],
      ]),
    ).toMatchObject({ determinant: -2, areaScale: 2, orientation: 'reversed' });
  });
  it('handles floating-point cancellation', () => {
    expect(
      describeMatrix([
        [1, 1],
        [1, 1 + 1e-12],
      ]).nearSingular,
    ).toBe(true);
    expect(
      describeMatrix([
        [1, 1],
        [1, 1.001],
      ]).singular,
    ).toBe(false);
  });
  it('does not mistake a tiny uniform scaling for a singular matrix', () => {
    expect(
      describeMatrix([
        [1e-8, 0],
        [0, 1e-8],
      ]).rank,
    ).toBe(2);
    expect(formatNumber(1e-16)).toBe('1.00e-16');
  });
  it('preserves area in a rotation and rotates counterclockwise', () => {
    const a = rotation(Math.PI / 2);
    expect(determinant(a)).toBeCloseTo(1);
    const [x, y] = transformVector(a, [1, 0]);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
  });
  it('has multiplicative determinants', () => {
    const a: Mat2 = [
      [2, -3],
      [4, 1],
    ];
    const b: Mat2 = [
      [0, 2],
      [3, 1],
    ];
    expect(determinant(multiply(a, b))).toBeCloseTo(determinant(a) * determinant(b));
  });
});

describe('animation', () => {
  const target: Mat2 = [
    [2, 3],
    [-1, 4],
  ];
  it('starts at identity and finishes at the target', () => {
    expect(interpolateMatrix(target, 0)).toEqual(IDENTITY);
    expect(interpolateMatrix(target, 1)).toEqual(target);
  });
  it('interpolates every entry', () => {
    expect(interpolateMatrix(target, 0.5)).toEqual([
      [1.5, 1.5],
      [-0.5, 2.5],
    ]);
  });
  it('clamps progress to the unit interval', () => {
    expect(interpolateMatrix(target, -1)).toEqual(IDENTITY);
    expect(interpolateMatrix(target, 2)).toEqual(target);
  });
  it.each([NaN, Infinity, -Infinity])('rejects nonfinite progress %s', (value) => {
    expect(() => interpolateMatrix(target, value)).toThrow(RangeError);
  });
  it('can become singular between invertible endpoints', () => {
    expect(
      determinant(
        interpolateMatrix(
          [
            [-1, 0],
            [0, -1],
          ],
          0.5,
        ),
      ),
    ).toBe(0);
  });
  it('computes frame area from the frame matrix, not by interpolating area', () => {
    expect(
      determinant(
        interpolateMatrix(
          [
            [3, 0],
            [0, 3],
          ],
          0.5,
        ),
      ),
    ).toBe(4);
  });
});

describe('number formatting', () => {
  it('avoids negative zero and preserves small nonzero values', () => {
    expect(formatNumber(-0)).toBe('0');
    expect(formatNumber(0.0001)).toBe('1.00e-4');
    expect(formatNumber(Math.SQRT1_2)).toBe('0.707');
  });
});
