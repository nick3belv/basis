import { useRef } from 'react';
import { MathText } from '../../components/Math';
import { Icon } from '../../components/Icon';
import { parseMatrixEntry, parseVector } from '../transformations/input';
import { DiagramCanvas } from '../space/DiagramCanvas';
import { operations, vectorView } from './model';
import type { Operation } from './model';
export type VectorDraft = { u: string; v: string; k: string; operation: Operation };
export function initialVectors(d: 2 | 3): VectorDraft {
  return {
    u: d === 2 ? '(3, 1)' : '(2, 0, 1)',
    v: d === 2 ? '(1, 3)' : '(0, 2, 1)',
    k: '−1/2',
    operation: 'Add',
  };
}
const rules: Record<Operation, string> = {
  Add: '(u_i+v_i)_i',
  Subtract: '(u_i-v_i)_i',
  'Scalar multiplication': '(ku_i)_i',
  'Dot product': '\\sum_i u_i v_i',
  'Cross product': '\\lVert u\\times v\\rVert=\\lVert u\\rVert\\lVert v\\rVert\\sin\\theta',
  Angle: '\\cos\\theta=\\frac{u\\cdot v}{\\lVert u\\rVert\\lVert v\\rVert}',
  Magnitudes: '\\lVert u\\rVert=\\sqrt{\\sum_i u_i^2}',
  Projection: '\\frac{u\\cdot v}{v\\cdot v}\\,v',
};
export function VectorWorkspace({
  dimension,
  draft,
  onChange,
}: {
  dimension: 2 | 3;
  draft: VectorDraft;
  onChange: (d: VectorDraft) => void;
}) {
  const section = useRef<HTMLElement>(null);
  const { operation } = draft,
    solo = operation === 'Scalar multiplication';
  const u = parseVector(draft.u, dimension),
    v = solo ? u : parseVector(draft.v, dimension),
    k = solo ? parseMatrixEntry(draft.k, 1e100) : 1;
  const view = u && v && k !== null ? vectorView({ u, v, k, operation }) : null;
  const error =
    k === null ? 'Enter a finite scalar.' : 'Enter ' + dimension + ' coordinates in each vector.';
  const reset = () => onChange(initialVectors(dimension));
  return (
    <>
      <aside className="inspector vector-panel" aria-label="Vector controls">
        <section>
          <div className="section-title">
            <h2>Vectors</h2>
            <button onClick={reset} aria-label="Reset vectors">
              <Icon name="reset" size={16} />
              Reset
            </button>
          </div>
          {(['u', solo ? 'k' : 'v'] as const).map((key) => {
            const scalar = key === 'k';
            return (
              <label
                className={'vector-field ' + (scalar ? 'gold' : key === 'u' ? 'cyan' : 'purple')}
                key={key}
              >
                <span>{key} =</span>
                <input
                  aria-label={scalar ? 'Scalar k' : 'Vector ' + key}
                  aria-invalid={(key === 'u' ? u : scalar ? k : v) === null}
                  value={draft[key]}
                  spellCheck={false}
                  autoComplete="off"
                  onFocus={(e) => e.target.select()}
                  onPaste={(e) => {
                    const source = e.clipboardData.getData('text');
                    const parsed = parseVector(source, dimension);
                    if (!scalar && parsed) {
                      e.preventDefault();
                      onChange({ ...draft, [key]: '(' + parsed.join(', ') + ')' });
                    }
                  }}
                  onChange={(e) => onChange({ ...draft, [key]: e.target.value })}
                />
              </label>
            );
          })}
          {view ? (
            <p className="input-hint">
              Type {dimension === 2 ? '(½, √2)' : '(½, √2, −1)'} or paste a column vector.
            </p>
          ) : (
            <p role="alert">{error}</p>
          )}
        </section>
        <section>
          <h2>Operation</h2>
          <div className="preset-buttons operation-buttons">
            {operations.map((op) => (
              <button
                key={op}
                aria-pressed={operation === op}
                className={operation === op ? 'selected' : ''}
                onClick={() => {
                  onChange({ ...draft, operation: op });
                  if (window.matchMedia('(max-width: 850px)').matches)
                    section.current?.scrollIntoView?.({ block: 'start' });
                }}
              >
                {op}
              </button>
            ))}
          </div>
        </section>
      </aside>
      <section className="visualizer vector-view" ref={section} aria-label="Vector visualizer">
        <div className="frame-summary">
          <div className="frame-equation" data-testid="vector-result" aria-live="polite">
            <span className="caption">
              {operation}
              {dimension === 2 && operation === 'Cross product' ? ' · xy-plane in ℝ³' : ''}
            </span>
            {view ? <MathText tex={view.formula + '=' + view.value} /> : error}
          </div>
        </div>
        {view ? (
          <DiagramCanvas
            diagram={view.diagram}
            spatial={view.spatial}
            description={operation + '. ' + view.meaning}
          />
        ) : (
          <div className="canvas-wrap empty-diagram">{error}</div>
        )}
        <div className="vector-meaning">
          <MathText tex={rules[operation]} />
          <p>{view?.meaning ?? error}</p>
        </div>
      </section>
    </>
  );
}
