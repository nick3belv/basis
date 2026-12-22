import type { Vector } from '../../math/linear';
import {
  add,
  angle,
  cross,
  dot,
  magnitude,
  project,
  scale,
  subtract,
  unit,
} from '../../math/vectors';
import { colored, colors, numberTex, vectorTex } from '../../rendering/diagram';
import type { Diagram } from '../../rendering/diagram';
import { formatNumber } from '../../math/linear2d';

export const operations = [
  'Add',
  'Subtract',
  'Scalar multiplication',
  'Dot product',
  'Cross product',
  'Angle',
  'Magnitudes',
  'Projection',
] as const;
export type Operation = (typeof operations)[number];
export type VectorObject = { u: Vector; v: Vector; k: number; operation: Operation };
const U = colored(0, '\\mathbf u'),
  V = colored(1, '\\mathbf v');
function arc(u: Vector, v: Vector, radians: number) {
  const a = unit(u)!;
  const normal = cross(a, unit(v)!);
  // A straight angle has no unique plane. Pick a perpendicular in the input space.

  const b =
    u.length === 2
      ? [-a[1] * Math.sign(normal[2] || 1), a[0] * Math.sign(normal[2] || 1)]
      : (unit(cross(normal, a)) ??
        unit(Math.abs(a[0]) < 0.9 ? cross([0, 0, 1], a) : cross([0, 1, 0], a))!);
  const radius = 0.37 * Math.min(magnitude(u), magnitude(v));
  return Array.from({ length: 49 }, (_, i) => {
    const t = (radians * i) / 48;
    return add(scale(a, radius * Math.cos(t)), scale(b, radius * Math.sin(t)));
  });
}
export function vectorView({ u, v, k, operation }: VectorObject) {
  const o = u.map(() => 0),
    solo = operation === 'Scalar multiplication';
  const spatial = u.length === 3 || operation === 'Cross product';
  const diagram: Diagram = {
    arrows: [{ from: o, to: u, color: colors[0], label: 'u' }],
    guides: [],
  };
  if (!solo) diagram.arrows.push({ from: o, to: v, color: colors[1], label: 'v' });
  function result(to: Vector, label: string, from: Vector = to.map(() => 0)) {
    diagram.arrows.push({ from, to, color: colors[3], label });
    return colored(3, vectorTex(subtract(to, from)));
  }
  function view(formula: string, value: string, meaning: string) {
    return { diagram, spatial, formula, value, meaning };
  }
  const undefinedTex = '\\text{undefined}';
  switch (operation) {
    case 'Add': {
      const w = add(u, v);
      diagram.guides.push([u, w, v]);
      return view(
        U + '+' + V,
        result(w, 'u + v'),
        'Slide v to the tip of u. The diagonal from the origin to the opposite corner is the sum.',
      );
    }
    case 'Subtract':
      diagram.guides.push([o, subtract(u, v), u]);
      return view(
        U + '-' + V,
        result(u, 'u − v', v),
        'The gold arrow goes from the tip of v to the tip of u. Sliding it back to the origin gives the same difference.',
      );
    case 'Scalar multiplication':
      return view(
        numberTex(k) + U,
        result(scale(u, k), 'ku'),
        k === 0 || !magnitude(u)
          ? 'The result is the zero vector at the origin.'
          : 'Length is multiplied by ' +
              formatNumber(Math.abs(k)) +
              '. ' +
              (k < 0
                ? 'A negative scalar reverses direction.'
                : 'A positive scalar keeps the direction.'),
      );
    case 'Dot product':
    case 'Projection': {
      const p = project(u, v);
      if (p) {
        diagram.guides.push([u, p], [o, p]);
        const residual = subtract(u, p);
        const size = 0.09 * Math.min(magnitude(u), magnitude(v), 3 * magnitude(residual));
        const side = unit(residual);
        if (size && side) {
          const along = scale(unit(v)!, dot(u, v) > 0 ? -size : size);
          const across = scale(side, size);
          diagram.guides.push([add(p, along), add(add(p, along), across), add(p, across)]);
        }
      }
      if (operation === 'Projection')
        return view(
          '\\operatorname{proj}_{' + V + '}' + U,
          p ? result(p, 'proj') : undefinedTex,
          p
            ? 'The projection is the part of u along v. Subtract it from u and the remainder is perpendicular to v.'
            : 'The zero vector supplies no direction. Choose a nonzero v to project onto.',
        );
      const d = dot(u, v);
      if (p) result(p, 'proj');
      return view(
        U + '\\cdot ' + V,
        numberTex(d),
        !magnitude(u) || !magnitude(v)
          ? 'A zero vector makes the dot product zero. The angle is undefined.'
          : 'The signed length of the gold projection times the length of v gives this scalar. ' +
              (d === 0
                ? 'The vectors are perpendicular.'
                : d < 0
                  ? 'They point more than 90° apart.'
                  : 'They point less than 90° apart.'),
      );
    }
    case 'Cross product': {
      const w = cross(u, v);
      diagram.face = [o, u, add(u, v), v];
      return view(
        U + '\\times ' + V,
        result(w, 'u × v'),
        (u.length === 2 ? 'Both inputs lie in the xy-plane. ' : '') +
          (magnitude(w)
            ? 'The right-hand rule gives the normal direction. Its length equals the parallelogram’s area, ' +
              formatNumber(magnitude(w)) +
              '.'
            : 'The parallelogram has zero area, so the cross product is zero.'),
      );
    }
    case 'Angle': {
      const a = angle(u, v);
      if (a !== null) diagram.arc = arc(u, v, a);
      return view(
        '\\angle(' + U + ',' + V + ')',
        a === null ? undefinedTex : numberTex((a * 180) / Math.PI) + '^\\circ',
        a === null
          ? 'A zero vector has no direction. Enter two nonzero vectors to measure an angle.'
          : 'The smaller turn between the two directions is ' +
              formatNumber(a) +
              ' radians. Changing either length by a positive factor leaves this angle unchanged.',
      );
    }
    case 'Magnitudes':
      diagram.arrows[0].label = '|u| = ' + formatNumber(magnitude(u));
      diagram.arrows[1].label = '|v| = ' + formatNumber(magnitude(v));
      return view(
        '\\lVert ' + U + '\\rVert,\\;\\lVert ' + V + '\\rVert',
        numberTex(magnitude(u)) + ',\\;' + numberTex(magnitude(v)),
        'Each length is the distance from the origin to the tip. Square each coordinate, add the squares, then take the square root.',
      );
  }
}

export type VectorDraft = { u: string; v: string; k: string; operation: Operation };
export function initialVectors(d: 2 | 3): VectorDraft {
  return {
    u: d === 2 ? '(3, 1)' : '(2, 0, 1)',
    v: d === 2 ? '(1, 3)' : '(0, 2, 1)',
    k: '−1/2',
    operation: 'Add',
  };
}
