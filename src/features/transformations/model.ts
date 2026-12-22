import { asMat3, basis3, describe3, transformedCube, interpolate3 } from '../../math/linear3d';
import {
  basisImages,
  describeMatrix,
  interpolateMatrix,
  transformedSquare,
} from '../../math/linear2d';
import type { Mat2 } from '../../math/linear2d';
import { Rational } from '../../math/rational';
import { subspaces } from '../../math/subspaces';
import { parseCoefficient } from '../systems/input';
import { vectorTokens, parseVector } from './input';
import { shape } from '../../math/linear';
import type { Matrix } from '../../math/linear';

type Notation = (string | null)[][];
export type MatrixObject = { kind: 'matrix'; entries: Matrix; notation?: Notation };

function coordinate(value: number, text?: string | null) {
  return (text && parseCoefficient(text)?.value) || Rational.decimal(String(value));
}
export function probeVector(text: string, n: 2 | 3) {
  const values = parseVector(text, n);
  const tokens = vectorTokens(text);
  return values?.map((v, i) => coordinate(v, tokens?.[i])) ?? null;
}
export function matrixObject(entries: Matrix) {
  return { kind: 'matrix' as const, entries };
}

/** Choose the representations from the object, independent of its input method. */
export function representations(object: MatrixObject) {
  const [rows, columns] = shape(object.entries);
  if (rows !== columns || (rows !== 2 && rows !== 3)) return null;
  const spaces = subspaces(
    object.entries.map((row, i) => row.map((x, j) => coordinate(x, object.notation?.[i][j]))),
  );
  const determinant = spaces.det.toNumber();
  if (rows === 3) {
    const matrix = asMat3(object.entries);
    const properties = describe3(matrix, { rank: spaces.rank, determinant });
    return {
      kind: 'space-map' as const,
      entries: matrix,
      properties,
      spaces,
      frame(progress: number) {
        const transform = interpolate3(matrix, progress);
        return {
          target: matrix,
          transform,
          basis: basis3(transform),
          cube: transformedCube(transform),
          properties: transform === matrix ? properties : describe3(transform),
        };
      },
    };
  }

  const matrix = object.entries as Mat2;
  const properties = describeMatrix(matrix, determinant);
  return {
    kind: 'plane-map' as const,
    entries: matrix,
    cells: matrix.map((row, i) => row.map((value, j) => ({ row: i, column: j, value }))),
    properties,
    spaces,
    frame(progress: number) {
      const transform = interpolateMatrix(matrix, progress);
      return {
        target: matrix,
        transform,
        basis: basisImages(transform),
        square: transformedSquare(transform),
        properties: transform === matrix ? properties : describeMatrix(transform),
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

export function matrixModel(entries: Matrix, notation?: Notation) {
  const model = representations({ ...matrixObject(entries), notation });
  if (!model) throw new RangeError('Expected a 2 × 2 or 3 × 3 matrix');
  return model;
}
export type MatrixModel = ReturnType<typeof matrixModel>;
