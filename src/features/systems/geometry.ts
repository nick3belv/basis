import type { Vector } from '../../math/linear';
import type { Row } from '../../math/rational';
import type { Reduction } from '../../math/systems';
import { add, subtract, scale, unit, cross, dot, magnitude } from '../../math/vectors';
import { colors } from '../../rendering/diagram';

export type Surface = {
  points: Vector[];
  color: string;
  label: string;
  solution: boolean;
  affected: boolean;
};
export type SystemGeometry = {
  surfaces: Surface[];
  point: Vector | null;
  focus: Vector;
  all: boolean;
  range: number;
};
function numbers(row: Row) {
  return row.map((x) => x.toNumber());
}
function normalForm(row: Row) {
  const coeff = row.slice(0, -1);
  const nonzero = coeff.filter((x) => !x.isZero);
  if (!nonzero.length) return null;
  // Form ratios before converting to floating point, even for very small pivots.
  const largest = nonzero.reduce((a, b) => (Math.abs(a.div(b).toNumber()) >= 1 ? a : b));
  const scaled = numbers(row.map((x) => x.div(largest)));
  const rhs = scaled.pop()!;
  if (!scaled.every(Number.isFinite) || !Number.isFinite(rhs))
    throw new RangeError('Outside display range');
  const normal = unit(scaled)!;
  return { normal, foot: scale(normal, rhs / magnitude(scaled)) };
}
function segment(center: Vector, direction: Vector, size: number) {
  const delta = scale(direction, size);
  return [subtract(center, delta), add(center, delta)];
}
export function patch(center: Vector, normal: Vector, size: number) {
  const edge = unit(cross(normal, Math.abs(normal[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1]))!;
  const [a, b] = segment(center, edge, size);
  const second = cross(normal, edge);
  return [...segment(a, second, size), ...segment(b, second, -size)];
}
export function systemGeometry(reduction: Reduction, index: number): SystemGeometry | null {
  const current = reduction.steps[index];
  const n = current.matrix[0].length - 1;
  const particular = reduction.particular && numbers(reduction.particular);
  if (particular?.some((v) => !Number.isFinite(v))) return null;
  const surfaces: Surface[] = [];
  try {
    const forms = reduction.steps.map((step) => step.matrix.map(normalForm));
    const scaleMax = particular
      ? magnitude(particular)
      : Math.max(...forms.flat().map((f) => (f ? magnitude(f.foot) : 0)));
    if (!Number.isFinite(scaleMax) || scaleMax > 1e140) return null;
    if (scaleMax > 0 && scaleMax < 1e-120) return null;
    const range = scaleMax === 0 ? 3 : scaleMax * 1.35;
    const focus = n === 3 && particular ? particular : [0, 0, 0];
    const op = current.operation;
    forms[index].forEach((form, i) => {
      if (!form) return;
      const { normal, foot } = form;
      const center = particular ?? foot;
      const points =
        n === 2
          ? segment(center, [-normal[1], normal[0]], range * 12)
          : patch(center, normal, range * 0.81);
      surfaces.push({
        points,
        color: colors[i],
        label: 'R' + (i + 1),
        solution: false,
        affected: !!op && (i === op.row || ('other' in op && op.other === i)),
      });
    });
    if (particular && reduction.directions.length === 1) {
      const dir = unit(numbers(reduction.directions[0]));
      if (!dir || dir.some((x) => !Number.isFinite(x))) return null;
      const center = n === 3 ? particular : subtract(particular, scale(dir, dot(particular, dir)));
      surfaces.push({
        points: segment(center, dir, range * (n === 2 ? 12 : 1.15)),
        color: colors[3],
        label: 'Solution line',
        solution: true,
        affected: false,
      });
    } else if (particular && n === 3 && reduction.rank === 1) {
      const form = forms[index].find((x) => x !== null)!;
      surfaces.push({
        points: patch(particular, form.normal, range * 0.81),
        color: colors[3],
        label: 'Solution plane',
        solution: true,
        affected: false,
      });
    }
    return {
      surfaces,
      focus,
      point: reduction.kind === 'unique' ? particular : null,
      all: reduction.rank === 0 && !!particular,
      range,
    };
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
