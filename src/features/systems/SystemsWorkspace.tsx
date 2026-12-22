import { useMemo, useRef } from 'react';
import type { ClipboardEvent } from 'react';
import { MathText } from '../../components/Math';
import { Icon } from '../../components/Icon';
import { colors } from '../../rendering/diagram';
import { reduceSystem, type Reduction } from '../../math/systems';
import { DiagramCanvas } from '../space/DiagramCanvas';
import { fromCells, fromEquation, pasteSystem, type Dimension, type SystemRow } from './input';
import {
  classification,
  equationTex,
  explanation,
  operationTex,
  scalarTex,
  solutionTex,
} from './notation';
import { initialSystem, presets, type SystemState } from './examples';
import { systemGeometry } from './geometry';

type Props = { dimension: Dimension; state: SystemState; onChange: (state: SystemState) => void };
const names = (indices: readonly number[]) => indices.map((i) => 'xyz'[i]).join(', ') || 'none';
export function SystemsWorkspace({ dimension: n, state, onChange }: Props) {
  const { rows, step } = state;
  const plot = useRef<HTMLElement>(null);
  const solution = useMemo(
    () => (rows.every((r) => r.values) ? reduceSystem(rows.map((r) => r.values!)) : null),
    [rows],
  );
  const approximate = rows.some((r) => r.approximate);
  const update = (next: SystemRow[]) => onChange({ rows: next, step: 0, preset: -1 });
  const replace = (i: number, next: SystemRow) =>
    update(rows.map((row, j) => (j === i ? next : row)));
  function paste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    if (!/[\n;|]|\]\s*,?\s*\[/.test(text)) return;
    e.preventDefault();
    const next = pasteSystem(text, n);
    if (next) update(next);
    else
      e.currentTarget.setCustomValidity('Paste one to three complete equations or augmented rows.');
    if (!next) {
      e.currentTarget.reportValidity();
      e.currentTarget.setCustomValidity('');
    }
  }
  function select(i: number) {
    onChange(initialSystem(n, i));
    if (window.matchMedia('(max-width: 850px)').matches)
      plot.current?.scrollIntoView?.({ block: 'start' });
  }
  return (
    <>
      <aside className="inspector system-input" aria-label="System inputs">
        <section>
          <div className="section-title">
            <h2>Equations</h2>
            <button aria-label="Reset system" onClick={() => onChange(initialSystem(n))}>
              <Icon name="reset" size={16} />
              Reset
            </button>
          </div>
          {rows.map((r, i) => (
            <label key={i} className="system-field" style={{ color: colors[i] }}>
              <span>R{i + 1}</span>
              <input
                type="text"
                spellCheck={false}
                autoComplete="off"
                aria-label={'Equation ' + (i + 1)}
                value={r.equation}
                aria-invalid={r.invalid.includes(-1)}
                aria-describedby={
                  r.invalid.includes(-1) ? 'system-input-help row-error' : 'system-input-help'
                }
                onPaste={paste}
                onChange={(e) => replace(i, fromEquation(e.target.value, n, r))}
              />
            </label>
          ))}
          <div className="row-tools">
            <button
              aria-label="Add row"
              disabled={rows.length >= 3}
              onClick={() => update([...rows, fromEquation('0 = 0', n)])}
            >
              + Add row
            </button>
            <button
              aria-label="Remove row"
              disabled={rows.length === 1}
              onClick={() => update(rows.slice(0, -1))}
            >
              − Remove row
            </button>
          </div>
          <p id="system-input-help" className="input-hint">
            Use {n === 2 ? 'x and y' : 'x, y and z'}. Try ½x + y = 2 or paste the whole system.
          </p>
        </section>
        <section>
          <h2>Augmented matrix</h2>
          <div className="augmented-editor" role="group" aria-label="Original augmented matrix">
            {rows.map((row, i) => (
              <div key={i} style={{ color: colors[i] }}>
                {row.cells.map((cell, j) => (
                  <input
                    key={j}
                    value={cell}
                    spellCheck={false}
                    aria-label={
                      'Augmented row ' +
                      (i + 1) +
                      ' ' +
                      (j === n ? 'constant' : 'coefficient of ' + 'xyz'[j])
                    }
                    aria-invalid={row.invalid.includes(j)}
                    aria-describedby={row.invalid.includes(j) ? 'row-error' : undefined}
                    title={cell}
                    autoComplete="off"
                    onFocus={(e) => e.target.select()}
                    onPaste={paste}
                    onChange={(e) =>
                      replace(
                        i,
                        fromCells(
                          row.cells.map((v, k) => (k === j ? e.target.value : v)),
                          row,
                        ),
                      )
                    }
                  />
                ))}
              </div>
            ))}
          </div>
          {!solution ? (
            <p className="system-error" role="alert" id="row-error">
              Check row {rows.findIndex((r) => !r.values) + 1}. Use a linear equation or a number in
              each cell. Nonzero magnitudes range from 10⁻¹⁰⁰ to 10¹⁰⁰.
            </p>
          ) : (
            <p className="input-hint">
              {approximate
                ? 'Constants and roots are evaluated numerically. Results use these approximations.'
                : 'Edit either form to restart elimination. The last column holds the constants.'}
            </p>
          )}
        </section>
      </aside>
      <aside className="inspector system-presets" aria-label="System examples">
        <section>
          <h2>Examples</h2>
          <div className="preset-buttons">
            {presets.map(({ name }, i) => (
              <button
                key={name}
                aria-pressed={state.preset === i}
                className={state.preset === i ? 'selected' : ''}
                onClick={() => select(i)}
              >
                {name}
                {i === 1 && ' ' + (n === 2 ? 'lines' : 'planes')}
              </button>
            ))}
          </div>
        </section>
      </aside>
      <section ref={plot} className="visualizer system-view" aria-label="System visualizer">
        {solution ? (
          <Analysis
            n={n}
            reduction={solution}
            step={step}
            approximate={approximate}
            seek={(next) => onChange({ ...state, step: next })}
          />
        ) : (
          <div className="canvas-wrap empty-diagram">
            Complete the highlighted row to see the solution.
          </div>
        )}
      </section>
    </>
  );
}

function Analysis({
  n,
  reduction: r,
  step,
  approximate,
  seek,
}: {
  n: Dimension;
  reduction: Reduction;
  step: number;
  approximate: boolean;
  seek: (i: number) => void;
}) {
  const frame = r.steps[step],
    op = frame.operation;
  const geometry = systemGeometry(r, step);
  const last = r.steps.length - 1;
  const status = classification[r.kind];
  const meaning = explanation(r, n);
  const hiddenRows = frame.matrix.flatMap((row, i) =>
    row.slice(0, n).every((v) => v.isZero)
      ? ['R' + (i + 1) + (row[n].isZero ? ' holds everywhere' : ' has no points')]
      : [],
  );
  return (
    <>
      <div className="system-summary" aria-live="polite" aria-atomic="true">
        <div className="system-status">
          <h2 data-testid="system-kind">{status}</h2>
          <span data-testid="system-ranks">
            rank(A) = {r.rank} <span>·</span> rank([A | b]) = {r.augmentedRank}
          </span>
        </div>
        <div className="system-answer" tabIndex={0} data-testid="system-solution">
          <MathText tex={solutionTex(r, n, approximate)} />
        </div>
        <p>{meaning}</p>
        <div className="variable-info">
          Pivot variables <strong>{names(r.pivotVariables)}</strong>{' '}
          {r.kind !== 'inconsistent' && (
            <>
              {' '}
              <span>·</span> Free variables <strong>{names(r.freeVariables)}</strong>
            </>
          )}
        </div>
      </div>
      {geometry ? (
        <DiagramCanvas
          spatial={n === 3}
          diagram={{ arrows: [], guides: [] }}
          system={geometry}
          description={status + '. ' + meaning + ' ' + hiddenRows.join('. ')}
        />
      ) : (
        <div className="canvas-wrap empty-diagram">
          Coordinates exceed the plotting range. The algebraic result is shown above.
        </div>
      )}
      <section className="elimination" aria-label="Gaussian elimination">
        <div className="elim-head">
          <h2>Gaussian elimination</h2>
          <div className="step-tabs">
            {(
              [
                ['Original', 0],
                ['REF', r.refIndex],
                ['RREF', last],
              ] as const
            ).map(([label, i]) => (
              <button
                key={label}
                aria-pressed={step === i}
                title={
                  label === 'REF'
                    ? 'Row echelon form'
                    : label === 'RREF'
                      ? 'Reduced row echelon form'
                      : 'Starting matrix'
                }
                onClick={() => seek(i)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="step-data" tabIndex={0} role="region" aria-label="Row reduction table">
          <table aria-label="Current augmented matrix and equivalent equations">
            <tbody>
              {frame.matrix.map((row, i) => {
                const affected = op && (op.row === i || ('other' in op && op.other === i));
                return (
                  <tr key={i} style={{ color: colors[i] }} className={affected ? 'affected' : ''}>
                    <th scope="row">R{i + 1}</th>
                    {row.map((v, j) => (
                      <td key={j} className={j === n ? 'rhs' : ''}>
                        <span className={frame.pivots[i] === j ? 'pivot' : ''} title={String(v)}>
                          {frame.pivots[i] === j && <span className="sr-only">Pivot </span>}
                          <MathText tex={scalarTex(v, approximate)} />
                        </span>
                      </td>
                    ))}
                    <td className="row-equation">
                      <MathText tex={equationTex(row, approximate)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="step-controls">
          <button disabled={!step} onClick={() => seek(step - 1)} aria-label="Previous step">
            ← <span>Back</span>
          </button>
          <div className="step-caption" aria-live="polite" aria-atomic="true">
            <span>
              Step {step} of {last}
            </span>
            {op ? (
              <MathText tex={operationTex(op, approximate)} />
            ) : (
              <span>{last ? 'Original system' : 'Already in RREF'}</span>
            )}
          </div>
          <button disabled={step === last} onClick={() => seek(step + 1)} aria-label="Next step">
            <span>Next</span> →
          </button>
        </div>
        <p className="operation-hint">
          {hiddenRows.length ? hiddenRows.join(' · ') + '. ' : ''}
          {!op
            ? 'Each reversible row operation keeps the same solutions.'
            : op.type === 'add'
              ? 'Adding a multiple of one row to another preserves every common solution.'
              : op.type === 'scale'
                ? 'Scaling both sides by the same nonzero number leaves the equation equivalent.'
                : 'Exchanging rows changes their order and colours, preserving the intersection.'}
        </p>
      </section>
    </>
  );
}
