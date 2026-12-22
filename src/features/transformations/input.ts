import type { Mat2 } from '../../math/linear2d';
import type { Mat3 } from '../../math/linear3d';

export const fractions: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
};
function scalar(part: string): number {
  const token = part.trim();
  const root = token.match(/^√\s*(?:\((\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?))$/);
  if (root) return Math.sqrt(Number(root[1] ?? root[2]));
  if (token === 'π') return Math.PI;
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(token)) return NaN;
  return Number(token);
}

/** Parse a single textbook entry without evaluating code or rounding its value. */
export function parseMatrixEntry(text: string, limit = 10): number | null {
  const mixed = text
    .trim()
    .replaceAll('−', '-')
    .match(/^([+-]?)(\d*)\s*([½⅓⅔¼¾⅛⅜⅝⅞])$/);
  if (mixed) {
    const [a, b] = fractions[mixed[3]].split('/').map(Number);
    const magnitude = Number(mixed[2]) + a / b;
    return magnitude <= limit ? (mixed[1] === '-' ? -magnitude : magnitude) : null;
  }
  const source = text.trim().replaceAll('−', '-').replaceAll('⁄', '/');
  const sign = source.startsWith('-') ? -1 : 1;
  const parts = source.replace(/^[+-]/, '').split('/');
  if (parts.length > 2) return null;
  const numerator = scalar(parts[0]),
    denominator = parts.length === 1 ? 1 : scalar(parts[1]);
  if (!Number.isFinite(denominator) || denominator === 0) return null;
  const n = (sign * numerator) / denominator;
  if (!Number.isFinite(n) || Math.abs(n) > limit || (n !== 0 && Math.abs(n) < 1e-100)) return null;
  if (n === 0 && /[1-9]/.test(parts[0].split(/e/i)[0])) return null;
  return n === 0 ? 0 : n;
}

/** Accept ordinary rows copied from notes, including Unicode matrix brackets. */
export function matrixTokens(text: string) {
  const rows = text
    .trim()
    .replace(/\]\s*,?\s*\[/g, '\n')
    .replace(/[⎡⎤⎣⎦⎢⎥[\]]/g, '')
    .trim()
    .split(/\r?\n|;/);
  return rows.map((row) => row.trim().split(/[\s,]+/));
}
export function parseMatrixRows(text: string, dimension: 2 | 3 = 2): Mat2 | Mat3 | null {
  const rows = matrixTokens(text);
  if (rows.length !== dimension) return null;
  const parsed = rows.map((row) => row.map((token) => parseMatrixEntry(token)));
  if (parsed.some((row) => row.length !== dimension || row.includes(null))) return null;
  return parsed as unknown as Mat2 | Mat3;
}

export function vectorTokens(text: string) {
  const source = text
    .trim()
    .replaceAll('⎡', '')
    .replaceAll('⎤', '')
    .replaceAll('⎣', '')
    .replaceAll('⎦', '')
    .replaceAll('⎢', '')
    .replaceAll('⎥', '');
  const brackets: Record<string, string> = { '(': ')', '[': ']', '⟨': '⟩', '<': '>' };
  const close = brackets[source[0]];
  if (close && !source.endsWith(close)) return null;
  const body = (close ? source.slice(1, -1) : source).trim();
  return body.split(body.includes(',') ? ',' : /\s+/).map((x) => x.trim());
}
export function parseVector(text: string, dimension: 2 | 3) {
  const values = vectorTokens(text)?.map((token) => parseMatrixEntry(token, 1e100));
  if (!values) return null;
  if (values.length !== dimension || values.includes(null)) return null;
  return values as number[];
}
