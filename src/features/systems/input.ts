import { Rational, ZERO, ONE, type Row } from '../../math/rational';
import { fractions, parseMatrixEntry } from '../transformations/input';

export type Dimension = 2 | 3;
type Scalar = { value: Rational; approximate: boolean };
const exact = (value: Rational): Scalar => ({ value, approximate: false });
const clean = (source: string) =>
  source.trim().replaceAll('−', '-').replaceAll('⁄', '/').replace(/pi/gi, 'π');

function atom(s: string): Scalar | null {
  if (s === 'e') return { value: Rational.decimal(String(Math.E)), approximate: true };
  const constant = s.match(/^(\d+(?:\.\d+)?)\*?(π|e|√.+)$/);
  if (constant) {
    const part = atom(constant[2]);
    return part
      ? { value: Rational.decimal(constant[1]).mul(part.value), approximate: part.approximate }
      : null;
  }
  const numeric = parseMatrixEntry(s, 1e100);
  if (numeric === null) return null;
  const mixed = s.match(/^(\d*)\s*([½⅓⅔¼¾⅛⅜⅝⅞])$/);
  if (mixed) {
    const [n, d] = fractions[mixed[2]].split('/');
    return exact(new Rational(BigInt(mixed[1] || '0')).add(new Rational(BigInt(n), BigInt(d))));
  }
  if (s.startsWith('√') || s === 'π') {
    const value = Rational.decimal(String(numeric));
    const square = s.startsWith('√') ? Rational.decimal(s.slice(1).replace(/[()\s]/g, '')) : null;
    return { value, approximate: !square || !value.mul(value).add(square.neg()).isZero };
  }
  return exact(Rational.decimal(s));
}

/** Share the scalar vocabulary with Matrices, retaining exact decimal digits. */
export function parseCoefficient(source: string): Scalar | null {
  if (!source.trim() || source.length > 128) return null;
  const token = clean(source).replace(/^\(([^()]+)\)$/, '$1');
  const parts = token
    .replace(/^[+-]/, '')
    .split('/')
    .map((p) => p.trim());
  if (parts.length > 2 || parts.some((x) => !x || /^[+-]/.test(x))) return null;
  try {
    const a = atom(parts[0]),
      b = parts.length === 1 ? exact(ONE) : atom(parts[1]);
    if (!a || !b || b.value.isZero) return null;
    const quotient = a.value.div(b.value);
    const magnitude = Math.abs(quotient.toNumber());
    if (!quotient.isZero && (!(magnitude >= 1e-100) || magnitude > 1e100)) return null;
    return {
      value: token.startsWith('-') ? quotient.neg() : quotient,
      approximate: a.approximate || b.approximate,
    };
  } catch {
    return null;
  }
}

export function parseEquation(text: string, n: Dimension) {
  if (text.length > 400) return null;
  const parts = clean(text).toLowerCase().split('=');
  if (parts.length !== 2) return null;
  const row = Array<Rational>(n + 1).fill(ZERO);
  let approximate = false;
  for (const [side, raw] of parts.entries()) {
    // Separate terms while preserving signs in scientific notation.
    const expr = raw.trim().replace(/\s*([*/·])\s*/g, '$1');
    if (!expr) return null;
    const terms = expr
      .replace(/\(\s*([+-])\s*(\d+(?:\/\d+)?)\s*\)(?=\s*[xyz])/g, '$1$2')
      .replace(/(\d(?:\.)?e)([+-])(?=\d)/g, (_, p, sign) => p + (sign === '-' ? '⁻' : '⁺'))
      .replace(/([+-])/g, '\n$1')
      .trim()
      .split('\n');
    for (let term of terms) {
      term = term.replaceAll('⁻', '-').replaceAll('⁺', '+').trim();
      const negative = term.startsWith('-');
      const body = term.replace(/^[+-]/, '').trim();
      const variable = body.match(/^([^xyz]*?)(?:\s*[*·])?\s*([xyz])(?:\/([^xyz]+))?$/);
      let column: number = n,
        scalar: Scalar | null;
      if (variable) {
        column = 'xyz'.indexOf(variable[2]);
        if (column >= n || /^[*·]/.test(body)) return null;
        const a = parseCoefficient(variable[1].trim() || '1'),
          b = parseCoefficient(variable[3] ?? '1');
        if (!a || !b || b.value.isZero) return null;
        scalar = { value: a.value.div(b.value), approximate: a.approximate || b.approximate };
      } else scalar = parseCoefficient(body);
      if (!scalar) return null;
      approximate ||= scalar.approximate;
      const negate = (side === 1) !== negative;
      const signed = negate ? scalar.value.neg() : scalar.value;
      row[column] = row[column].add(column === n ? signed.neg() : signed);
    }
  }
  return { row, approximate };
}

function scalarText(v: Rational) {
  const raw = String(v);
  if (raw.length < 14) return raw;
  const numeric = v.toNumber();
  for (const [name, value] of [
    ['π', Math.PI],
    ['e', Math.E],
    ['√2', Math.SQRT2],
    ['√3', Math.sqrt(3)],
  ] as const) {
    if (
      Math.abs(numeric) === value &&
      Rational.decimal(String(Math.abs(numeric))).add(v.negative ? v : v.neg()).isZero
    )
      return (v.negative ? '-' : '') + name;
  }
  return Number.isFinite(numeric) && Rational.decimal(String(numeric)).add(v.neg()).isZero
    ? String(numeric)
    : raw;
}
export function equationText(row: Row) {
  const terms: string[] = [];
  row.slice(0, -1).forEach((v, i) => {
    if (v.isZero) return;
    const abs = v.negative ? v.neg() : v;
    terms.push(
      (v.negative ? (terms.length ? ' − ' : '−') : terms.length ? ' + ' : '') +
        (abs.isOne ? '' : scalarText(abs)) +
        'xyz'[i],
    );
  });
  return (terms.join('') || '0') + ' = ' + scalarText(row[row.length - 1]);
}

export type SystemRow = {
  source: 'equation' | 'cells';
  equation: string;
  cells: string[];
  values: Row | null;
  approximate: boolean;
  invalid: number[];
};
export function fromEquation(equation: string, n: Dimension, previous?: SystemRow): SystemRow {
  const parsed = parseEquation(equation, n);
  return {
    source: 'equation',
    equation,
    values: parsed?.row ?? null,
    cells: parsed?.row.map(scalarText) ?? previous?.cells ?? Array(n + 1).fill(''),
    approximate: parsed?.approximate ?? false,
    invalid: parsed ? [] : [-1],
  };
}
export function fromCells(cells: string[], previous?: SystemRow): SystemRow {
  const parsed = cells.map(parseCoefficient);
  const invalid = parsed.flatMap((x, i) => (x ? [] : [i]));
  const values = invalid.length ? null : parsed.map((p) => p!.value);
  return {
    source: 'cells',
    values,
    cells,
    invalid,
    approximate: parsed.some((p) => p?.approximate),
    equation: values ? equationText(values) : (previous?.equation ?? ''),
  };
}
export function pasteSystem(text: string, n: Dimension) {
  const lines = text
    .trim()
    .replace(/\]\s*,?\s*\[/g, '\n')
    .replace(/[⎡⎤⎣⎦⎢⎥[\]{}]/g, '')
    .trim()
    .split(/\r?\n|;/);
  if (!lines.length || lines.length > 3) return null;
  const rows = lines.map((line) =>
    line.includes('=') ? fromEquation(line, n) : fromCells(line.trim().split(/[\s,|]+/)),
  );
  return rows.every((r) => r.values && r.cells.length === n + 1) ? rows : null;
}
