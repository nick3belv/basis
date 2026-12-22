import type { Rational, Row } from '../../math/rational';
import type { Operation, Reduction } from '../../math/systems';
import { numberTex } from '../../rendering/diagram';

export function scalarTex(v: Rational, approximate = false) {
  const s = String(v);
  if (approximate && s.length > 10 && Number.isFinite(v.toNumber()) && v.toNumber() !== 0)
    return numberTex(v.toNumber());
  if (!s.includes('/')) return s;
  const [a, b] = s.replace('-', '').split('/');
  return (v.negative ? '-' : '') + '\\frac{' + a + '}{' + b + '}';
}
export function equationTex(row: Row, approximate = false) {
  const terms: string[] = [];
  row.slice(0, -1).forEach((v, i) => {
    if (v.isZero) return;
    const abs = v.negative ? v.neg() : v;
    terms.push(
      (v.negative ? '-' : terms.length ? '+' : '') +
        (abs.isOne ? '' : scalarTex(abs, approximate)) +
        'xyz'[i],
    );
  });
  return (terms.join('') || '0') + '=' + scalarTex(row[row.length - 1], approximate);
}
function vector(v: Row, approx: boolean) {
  return '\\left(' + v.map((x) => scalarTex(x, approx)).join(',\\,') + '\\right)';
}
export function solutionTex(r: Reduction, dimension: number, approx: boolean) {
  if (!r.particular) return '\\mathcal S=\\varnothing';
  const lhs = dimension === 2 ? '(x,y)' : '(x,y,z)';
  const params = r.directions.map((d, i) => 'stu'[i] + vector(d, approx));
  return (
    lhs +
    (approx ? '\\approx' : '=') +
    vector(r.particular, approx) +
    (params.length
      ? '+' +
        params.join('+') +
        ',\\quad ' +
        ['s', 't', 'u'].slice(0, params.length).join(',') +
        '\\in\\mathbb R'
      : '')
  );
}
export function operationTex(op: Operation, approx: boolean) {
  const row = 'R_{' + (op.row + 1) + '}';
  if (op.type === 'scale') return row + '\\leftarrow ' + scalarTex(op.factor, approx) + row;
  const other = 'R_{' + (op.other + 1) + '}';
  if (op.type === 'swap') return row + '\\leftrightarrow ' + other;
  const a = op.factor.negative ? op.factor.neg() : op.factor;
  return (
    row +
    '\\leftarrow ' +
    row +
    (op.factor.negative ? '-' : '+') +
    (a.isOne ? '' : scalarTex(a, approx)) +
    other
  );
}
export const classification = {
  unique: 'Unique solution',
  infinite: 'Infinitely many solutions',
  inconsistent: 'No solution',
};
export function explanation(r: Reduction, n: number) {
  if (r.kind === 'inconsistent')
    return 'Inconsistent system. No point satisfies every equation. The augmented column has a pivot, giving the contradiction 0 = 1 in RREF.';
  if (!r.rank)
    return (
      'Every equation is an identity. Every point in ' +
      (n === 2 ? 'the plane' : 'space') +
      ' is a solution.'
    );
  if (r.kind === 'unique')
    return 'The equations meet at the gold point. Every variable has a pivot, so all coordinates are fixed.';
  const shape = r.directions.length === 1 ? 'line' : 'plane';
  return (
    'Every point on the gold ' +
    shape +
    ' satisfies all equations. Each free variable adds one independent direction.'
  );
}
