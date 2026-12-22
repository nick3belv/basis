/** Reduced rational numbers. Keep the sign in the numerator and canonicalize zero. */
const zero = BigInt(0),
  one = BigInt(1);
function gcd(a: bigint, b: bigint) {
  while (b !== zero) [a, b] = [b, a % b];
  return a < zero ? -a : a;
}
export class Rational {
  readonly n: bigint;
  readonly d: bigint;
  constructor(n: bigint | number, d: bigint | number = 1) {
    const numerator = BigInt(n),
      denominator = BigInt(d);
    if (denominator === zero) throw new RangeError('Zero denominator');
    const factor = gcd(numerator, denominator) * (denominator < zero ? -one : one);
    this.n = numerator / factor;
    this.d = denominator / factor;
  }
  static decimal(source: string) {
    const match = /^([+-]?)(\d*\.?\d+|\d+\.)(?:e([+-]?\d+))?$/i.exec(source);
    if (!match || source.length > 128 || Math.abs(Number(match[3] ?? 0)) > 400)
      throw new RangeError('Invalid decimal');
    const power = Number(match[3] ?? 0) - (match[2].split('.')[1]?.length ?? 0);
    const n = BigInt(match[2].replace('.', '')) * (match[1] === '-' ? -one : one);
    const scale = BigInt(10) ** BigInt(Math.abs(power));
    return power >= 0 ? new Rational(n * scale) : new Rational(n, scale);
  }
  get isZero() {
    return this.n === zero;
  }
  get isOne() {
    return this.n === this.d;
  }
  get negative() {
    return this.n < zero;
  }
  neg() {
    return new Rational(-this.n, this.d);
  }
  add(b: Rational) {
    return new Rational(this.n * b.d + b.n * this.d, this.d * b.d);
  }
  mul(b: Rational) {
    return new Rational(this.n * b.n, this.d * b.d);
  }
  div(b: Rational) {
    return new Rational(this.n * b.d, this.d * b.n);
  }
  toString() {
    return this.d === one ? String(this.n) : this.n + '/' + this.d;
  }
  toNumber() {
    const n = Number(this.n),
      d = Number(this.d);
    if (Number.isFinite(n) && Number.isFinite(d)) return n / d;
    const a = String(this.n).replace('-', ''),
      b = String(this.d);
    const mantissa = (s: string) => Number(s[0] + '.' + s.slice(1, 17));
    return (
      (this.negative ? -1 : 1) * Number(mantissa(a) / mantissa(b) + 'e' + (a.length - b.length))
    );
  }
}
export const ZERO = new Rational(0),
  ONE = new Rational(1);
export type Row = readonly Rational[];
export type Augmented = readonly Row[];
