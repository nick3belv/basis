import { useMemo } from 'react';
import { Icon } from '../../components/Icon';
import { MathText } from '../../components/Math';
import type { useTransformation } from '../../hooks/useTransformation';
import { eigensystem, type Eigenpair } from '../../math/eigen';
import type { Rational } from '../../math/rational';
import { scale } from '../../math/vectors';
import { colors } from '../../rendering/diagram';
import type { EigenView } from '../../workspace';
import { DiagramCanvas } from '../space/DiagramCanvas';
import { scalarTex } from '../systems/notation';
import type { MatrixModel } from './model';

type Props = {
  model: MatrixModel;
  state: EigenView;
  motion: ReturnType<typeof useTransformation>;
  onChange: (next: EigenView) => void;
};

const short = (x: Rational) => String(x).length <= 9;
function scalar(x: Rational) {
  if (short(x)) return scalarTex(x);
  const f = x.toNumber();
  if (!Number.isFinite(f) || !f) return scalarTex(x);
  return String(+f.toPrecision(6)).replace(/e([+-]?\d+)/, '\\times10^{$1}');
}
function complex(a: Rational, b: Rational) {
  if (b.isZero) return scalar(a);
  const mag = b.negative ? b.neg() : b;
  const sign = b.negative ? '-' : a.isZero ? '' : '+';
  return (a.isZero ? '' : scalar(a)) + sign + (mag.isOne ? '' : scalar(mag)) + 'i';
}
const lambda = (i: number) => '\\lambda_{' + (i + 1) + '}';
function value(pair: Eigenpair, i: number, precise: boolean) {
  const { real, imaginary, exact } = pair;
  const approx = !exact || !short(real) || !short(imaginary);
  const text =
    precise && imaginary.isZero
      ? String(real.toNumber()).replace(/e([+-]?\d+)/, '\\times10^{$1}')
      : complex(real, imaginary);
  return lambda(i) + (approx ? '\\approx ' : '=') + text;
}

function explanation(pair: Eigenpair, n: number) {
  const { real, imaginary, multiplicity, basis } = pair;
  if (!imaginary.isZero)
    return (
      (n === 2
        ? 'This matrix has no real eigenvectors. '
        : 'This pair has no real eigendirections. ') +
      'The two points are complex conjugates. Each has a one-dimensional eigenspace over ℂ.'
    );
  const size = real.negative ? real.neg() : real;
  const action = real.isZero
    ? 'A sends every vector in this eigenspace to the origin. This is the null space.'
    : real.isOne
      ? 'A leaves every vector in this eigenspace unchanged.'
      : size.isOne
        ? 'A reverses each vector here without changing its length.'
        : 'A ' +
          (size.n > size.d ? 'stretches' : 'shortens') +
          ' vectors along this space' +
          (real.negative ? ' and reverses their direction.' : ', keeping their direction.');
  if (multiplicity > basis.length)
    return (
      action +
      ' This root occurs ' +
      multiplicity +
      ' times but has only ' +
      (basis.length === 1 ? 'one independent eigenvector' : 'two independent eigenvectors') +
      '. The matrix is defective.'
    );
  if (basis.length === n) return action + ' Every nonzero vector is an eigenvector.';
  if (basis.length > 1)
    return action + ' Any nonzero combination of the basis vectors is an eigenvector.';
  return action + ' Every nonzero vector on the highlighted line is an eigenvector.';
}

function RealDiagram({
  pair,
  vector,
  motion,
  n,
}: {
  pair: Eigenpair;
  vector: number;
  motion: Props['motion'];
  n: number;
}) {
  const v = pair.basis[vector].real.map((x) => x.toNumber());
  const length = Math.hypot(...v);
  const factor = pair.real.toNumber();
  const t = motion.progress;
  const image = scale(v, 1 - t + t * factor);
  const label = t === 1 ? 'Av' : 'A(t)v';
  const equal = t === 0 || pair.real.isOne;
  const arrows = equal
    ? [{ from: [0, 0, 0], to: v, color: colors[3], label: t === 0 ? 'v' : 'v = Av' }]
    : [
        { from: [0, 0, 0], to: v, color: colors[0], label: 'v' },
        { from: [0, 0, 0], to: image, color: colors[3], label },
      ];
  return (
    <DiagramCanvas
      spatial={n === 3}
      space={{
        name: 'Eigenspace',
        basis: pair.basis.map((b) => b.real),
        color: colors[1],
        range: length * Math.max(1, Math.abs(factor)),
      }}
      diagram={{ arrows, guides: [] }}
      description={
        'Eigenspace of dimension ' +
        pair.basis.length +
        '. Input (' +
        v.join(', ') +
        '). Current image (' +
        image.join(', ') +
        ').'
      }
    />
  );
}

export function EigenExplorer({ model, state, motion, onChange }: Props) {
  const n = model.entries.length;
  const pairs = useMemo(() => eigensystem(model.spaces.matrix), [model]);
  const { index, vector } = state;
  const pair = pairs[index];
  const isReal = pair.imaginary.isZero;
  const dimension = pair.basis.length;
  const shape =
    dimension === n ? (n === 2 ? 'All of ℝ²' : 'All of ℝ³') : dimension === 1 ? 'Line' : 'Plane';
  const choose = (i: number, j = 0) => {
    motion.seek(1);
    onChange({ ...state, index: i, vector: j });
  };
  const repeatedLabel = (p: Eigenpair) =>
    pairs.some(
      (other) =>
        other !== p && complex(other.real, other.imaginary) === complex(p.real, p.imaginary),
    );
  const result = isReal ? pair.basis[vector].real.map((x) => pair.real.mul(x)) : [];
  const points = pairs.map((p, i) => ({
    x: p.real.toNumber(),
    y: p.imaginary.toNumber(),
    label: ['λ₁', 'λ₂', 'λ₃'][i],
    selected: i === index,
  }));
  return (
    <div className="space-explorer eigen-explorer">
      <div className="space-top">
        <div>
          <span className="caption">Target matrix · Eigenvalues</span>
          <h2>
            <MathText tex="A\mathbf v=\lambda\mathbf v,\quad\mathbf v\ne\mathbf 0" />
          </h2>
        </div>
        <button
          onClick={() => {
            motion.pause();
            onChange({ ...state, open: false });
          }}
        >
          ← Transformation
        </button>
      </div>
      <div className="eigen-options" role="group" aria-label="Eigenvalues">
        {pairs.map((p, i) => (
          <button
            key={i}
            aria-label={
              'Eigenvalue ' +
              (i + 1) +
              ', ' +
              p.real.toNumber() +
              (p.imaginary.isZero
                ? ''
                : (p.imaginary.negative ? ' minus ' : ' plus ') +
                  Math.abs(p.imaginary.toNumber()) +
                  ' i')
            }
            aria-pressed={i === index}
            onClick={() => choose(i)}
          >
            <MathText tex={value(p, i, repeatedLabel(p))} />
          </button>
        ))}
      </div>
      {isReal ? (
        <RealDiagram pair={pair} vector={vector} motion={motion} n={n} />
      ) : (
        <DiagramCanvas
          spatial={false}
          spectrum={points}
          diagram={{ arrows: [], guides: [] }}
          space={{
            name: 'Complex plane',
            basis: null,
            color: colors[0],
            range: Math.max(...points.map((p) => Math.hypot(p.x, p.y))) || 1,
          }}
          description={
            'Eigenvalues on the complex plane. Real axis horizontal, imaginary axis vertical. Selected ' +
            pair.real.toNumber() +
            ' + ' +
            pair.imaginary.toNumber() +
            'i.'
          }
        />
      )}
      {isReal && (
        <div className="eigen-motion">
          <button
            className="play-button"
            aria-label={motion.playing ? 'Pause eigenvector' : 'Animate eigenvector'}
            onClick={motion.playing ? motion.pause : motion.play}
          >
            <Icon name={motion.playing ? 'pause' : 'play'} size={16} />
            <span>{motion.playing ? 'Pause' : 'Animate'}</span>
          </button>
          <span className="cyan">v</span>
          <input
            type="range"
            aria-label="Eigenvector transformation progress"
            min={0}
            max={1}
            step={0.001}
            value={motion.progress}
            onChange={(e) => motion.seek(Number(e.target.value))}
          />
          <span className="gold">Av</span>
        </div>
      )}
      <div className="eigen-data">
        <div className="eigen-stats" aria-live="polite">
          <h2>{isReal ? shape + ' · Real eigenspace' : 'Complex eigenspace'}</h2>
          <span>
            Algebraic multiplicity <b>{pair.multiplicity}</b>
          </span>
          <span title="The geometric multiplicity is the dimension of this eigenspace.">
            Dimension <b>{dimension}</b>
          </span>
        </div>
        <div className="eigen-basis" role="group" aria-label="Eigenspace basis">
          <span className="caption">
            {dimension > 1 ? 'Choose a basis vector' : 'Basis vector'}
          </span>
          {pair.basis.map(({ real, imaginary }, j) => {
            const approximate = !pair.exact || [...real, ...imaginary].some((x) => !short(x));
            const tex =
              '\\mathbf v' +
              (dimension > 1 ? '_{' + (j + 1) + '}' : '') +
              (approximate ? '\\approx ' : '=') +
              '\\left(' +
              real.map((x, k) => complex(x, imaginary[k])).join(',\\,') +
              '\\right)';
            return dimension === 1 ? (
              <MathText key={j} tex={tex} />
            ) : (
              <button
                key={j}
                aria-label={
                  'Basis vector ' + (j + 1) + ', ' + real.map((x) => x.toNumber()).join(', ')
                }
                aria-pressed={vector === j}
                onClick={() => choose(index, j)}
              >
                <MathText tex={tex} />
              </button>
            );
          })}
          {isReal && (
            <MathText
              className="gold"
              tex={
                'A\\mathbf v' +
                (dimension > 1 ? '_{' + (vector + 1) + '}' : '') +
                (!pair.exact || result.some((x) => !short(x)) ? '\\approx ' : '=') +
                '\\left(' +
                result.map(scalar).join(',\\,') +
                '\\right)'
              }
            />
          )}
        </div>
        <p>{explanation(pair, n)}</p>
      </div>
    </div>
  );
}
