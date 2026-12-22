import { asMat3, basis3, describe3, transformedCube, interpolate3 } from '../../math/linear3d';
import {
  basisImages,
  describeMatrix,
  interpolateMatrix,
  transformedSquare,
} from '../../math/linear2d';
import type { Mat2 } from '../../math/linear2d';
import { shape } from '../../math/linear';
import type { Matrix } from '../../math/linear';

export type MatrixObject = { kind: 'matrix'; entries: Matrix };
export function matrixObject(entries: Matrix) {
  return { kind: 'matrix' as const, entries };
}

/** Choose the representations from the object, independent of its input method. */
export function representations(object: MatrixObject) {
  const [rows, columns] = shape(object.entries);
  if (rows === 3 && columns === 3) {
    const matrix = asMat3(object.entries);
    return {
      kind: 'space-map' as const,
      entries: matrix,
      properties: describe3(matrix),
      frame(progress: number) {
        const transform = interpolate3(matrix, progress);
        return {
          target: matrix,
          transform,
          basis: basis3(transform),
          cube: transformedCube(transform),
          properties: describe3(transform),
        };
      },
    };
  }
  if (rows !== 2 || columns !== 2) return null;
  const matrix = object.entries as Mat2;
  return {
    kind: 'plane-map' as const,
    entries: matrix,
    cells: matrix.map((row, i) => row.map((value, j) => ({ row: i, column: j, value }))),
    properties: describeMatrix(matrix),
    frame(progress: number) {
      const transform = interpolateMatrix(matrix, progress);
      return {
        target: matrix,
        transform,
        basis: basisImages(transform),
        square: transformedSquare(transform),
        properties: describeMatrix(transform),
      };
    },
  };
}
export function planeMap(object: ReturnType<typeof matrixObject>) {
  const views = representations(object);
  if (views?.kind !== 'plane-map') throw new RangeError('This view requires a 2 × 2 matrix');
  return views;
}
export type PlaneMap = ReturnType<typeof planeMap>;
export type PlaneFrame = ReturnType<PlaneMap['frame']>;

export function matrixModel(entries: Matrix) {
  const model = representations(matrixObject(entries));
  if (!model) throw new RangeError('Expected a 2 × 2 or 3 × 3 matrix');
  return model;
}
export type MatrixModel = ReturnType<typeof matrixModel>;
