import type { Vector } from '../math/linear';
import { formatNumber } from '../math/linear2d';

export const colors = ['#75d8ca', '#b7a0ef', '#ef9183', '#edc17e'];
export type Arrow = { from: Vector; to: Vector; color: string; label: string };
export type Diagram = { arrows: Arrow[]; guides: Vector[][]; face?: Vector[]; arc?: Vector[] };
export const numberTex = (n: number) =>
  (Math.abs(n) >= 1e6 ? n.toExponential(3) : formatNumber(n)).replace(
    /e([+-]?\d+)/,
    '\\times10^{$1}',
  );
export const vectorTex = (v: Vector) => '\\left(' + v.map(numberTex).join(',\\,') + '\\right)';
export const colored = (i: number, s: string) => '\\textcolor{' + colors[i] + '}{' + s + '}';
