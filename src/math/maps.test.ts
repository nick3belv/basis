import { describe, expect, it } from 'vitest';
import {
  applyLinearMap,
  composeLinearMaps,
  identity,
  interpolateLinearMaps,
  shape,
} from './linear';
import {
  describeMatrix,
  determinant,
  multiply,
  signedPolygonArea,
  transformedSquare,
  transformVector,
  rotation,
} from './linear2d';
import type { Mat2 } from './linear2d';
import { representations, matrixObject, planeMap } from '../features/transformations/model';
import { parseMatrixEntry, parseMatrixRows } from '../features/transformations/input';
import {
  clipLine,
  gridLines,
  screenToWorld,
  visibleBounds,
  worldToScreen,
  handleOffsets,
  nudgeVector,
  dragCoordinates,
} from '../rendering/plane2d';

describe('maps and synchronized representations', () => {
  it('composes a 4D-to-3D map and a projection into a plane', () => {
    const a = [
        [1, 0, 1],
        [0, 1, 0],
      ],
      b = [
        [1, 2, 0, 0],
        [0, 0, 0, 1],
        [0, 0, 3, 0],
      ],
      v = [1, 2, 3, 4];
    expect(applyLinearMap(composeLinearMaps(a, b), v)).toEqual([14, 4]);
    expect(applyLinearMap(a, applyLinearMap(b, v))).toEqual([14, 4]);
    expect(applyLinearMap(identity(4), v)).toEqual(v);
    expect(representations({ kind: 'matrix', entries: a })).toBeNull();
  });
  it('rejects invalid dimensions and entries', () => {
    for (const invalid of [[], [[]], [[1], [2, 3]], [[Infinity]], [[NaN]]])
      expect(() => shape(invalid)).toThrow();
    for (const n of [0, -1, 0.1, Infinity]) expect(() => identity(n)).toThrow();
    expect(() => applyLinearMap([[1, 2]], [1])).toThrow();
    expect(() => applyLinearMap([[1]], [NaN])).toThrow();
    expect(() => composeLinearMaps([[1, 2]], [[1]])).toThrow();
    expect(() => interpolateLinearMaps([[1]], [[1, 2]], 0.5)).toThrow();
  });
  it('agrees with the explicit 2D implementation across 625 integer matrices', () => {
    const b = rotation(0.45);
    for (let i = 0; i < 625; i++) {
      const [a, c, d, e] = [1, 5, 25, 125].map((n) => (Math.floor(i / n) % 5) - 2);
      const m: Mat2 = [
        [a, c],
        [d, e],
      ];
      expect(applyLinearMap(m, [3, -5])).toEqual(transformVector(m, [3, -5]));
      expect(signedPolygonArea(transformedSquare(m))).toBe(determinant(m) || 0);
      const composed = composeLinearMaps(m, b);
      multiply(m, b).forEach((row, r) =>
        row.forEach((v, j) => expect(v).toBeCloseTo(composed[r][j], 13)),
      );
    }
  });
  it('preserves the sign and rank of tiny nonzero determinants', () => {
    expect(
      describeMatrix([
        [1, 1],
        [1, 1 - 1e-12],
      ]),
    ).toMatchObject({ nearSingular: true, singular: false, rank: 2, orientation: 'reversed' });
    expect(
      describeMatrix([
        [1e-12, 0],
        [0, 1e-12],
      ]).nearSingular,
    ).toBe(false);
  });
  it('derives the equation, shape and determinant from the same frame', () => {
    const model = planeMap(
      matrixObject([
        [1, 0],
        [0, -1],
      ]),
    );
    expect(model.properties.determinant).toBe(-1);
    const mid = model.frame(0.5);
    expect(mid.basis).toEqual([
      [1, 0],
      [0, 0],
    ]);
    expect(mid.square).toEqual([
      [0, 0],
      [1, 0],
      [1, 0],
      [0, 0],
    ]);
    expect(mid.properties.areaScale).toBe(0);
  });
});
describe('textbook input', () => {
  it.each([
    ['−½', -0.5],
    ['1½', 1.5],
    ['−2¾', -2.75],
    ['⅔', 2 / 3],
    ['3 ⁄ 4', 0.75],
    ['√2/2', Math.SQRT1_2],
    ['-√(9)', -3],
    ['π/2', Math.PI / 2],
    ['1e-4', 0.0001],
    ['-10', -10],
    ['.5', 0.5],
  ] as const)('reads %s', (s, n) => expect(parseMatrixEntry(s)).toBeCloseTo(n, 12));
  it.each([
    '',
    '-',
    '1/0',
    '1/2/3',
    '0x10',
    'NaN',
    '10.1',
    '1e-999',
    '1e-101',
    '1/1e999',
    '√−1',
    'alert(1)',
  ])('rejects %s', (s) => expect(parseMatrixEntry(s)).toBeNull());
  it.each(['[1 2]\n[3 4]', '⎡1 2⎤\n⎣3 4⎦', '1\t2\n3\t4', '[[1,2],[3,4]]'])('pastes %s', (s) =>
    expect(parseMatrixRows(s)).toEqual([
      [1, 2],
      [3, 4],
    ]),
  );
  it('rejects incomplete or invalid pasted matrices', () => {
    for (const s of ['1 2 3', '1 2\n3 x', '1 2\n3 4\n5 6']) expect(parseMatrixRows(s)).toBeNull();
  });
});
describe('world and display', () => {
  const view = { origin: [120, 90] as const, width: 240, height: 180, pixelsPerUnit: 30 },
    bounds = visibleBounds(view);
  it('inverts screen y and round trips through the camera', () => {
    expect(bounds).toEqual({ left: -4, right: 4, top: 3, bottom: -3 });
    expect(worldToScreen([1, 2], view)).toEqual([150, 30]);
    expect(screenToWorld([150, 30], view)).toEqual([1, 2]);
  });
  it('clips infinite lines, including axis-aligned and degenerate cases', () => {
    expect(clipLine([0, 0], [1, 1], bounds)).toEqual([
      [-3, -3],
      [3, 3],
    ]);
    expect(clipLine([5, 0], [0, 1], bounds)).toBeNull();
    expect(clipLine([0, 0], [0, 0], bounds)).toBeNull();
  });
  it('draws a single line or no lines for collapsed maps', () => {
    expect(
      gridLines(
        [
          [1, 2],
          [0.5, 1],
        ],
        bounds,
      ).segments,
    ).toEqual([
      [
        [-4, -2],
        [4, 2],
      ],
    ]);
    expect(
      gridLines(
        [
          [0, 0],
          [0, 0],
        ],
        bounds,
      ).segments,
    ).toEqual([]);
  });
  it('bounds grid density and draws beyond the original patch', () => {
    const distant = gridLines(
      [
        [1, 0],
        [0, 1],
      ],
      { ...bounds, left: 101, right: 109 },
    );
    expect(distant.segments).toHaveLength(16);
    const dense = gridLines(
      [
        [0.001, 0],
        [0, 1],
      ],
      bounds,
    );
    expect(dense.stride).toBeGreaterThan(1);
    expect(dense.segments.length).toBeLessThan(145);
    expect(
      gridLines(
        [
          [1e-20, 0],
          [0, 1],
        ],
        bounds,
      ).stride,
    ).toBe(Infinity);
  });
  it('separates coincident handles, snaps on demand and preserves the untouched coordinate', () => {
    const [a, b] = handleOffsets([1, 1], [1, 1]);
    expect(a).not.toEqual(b);
    expect(nudgeVector([0.75, 0.5], 'ArrowUp')).toEqual([0.75, 0.6]);
    expect(nudgeVector([10, 0.5], 'ArrowRight', true)).toEqual([10, 0.5]);
    expect(dragCoordinates([0.75, -11], false)).toEqual([0.75, -10]);
    expect(dragCoordinates([0.76, 0.04], true)).toEqual([0.8, 0]);
  });
});
