import type { MatrixTarget } from '../../workspace';
import type { MatrixModel } from './model';
import { memo } from 'react';
import { MathText } from '../../components/Math';
import { formatNumber } from '../../math/linear2d';
import type { Matrix } from '../../math/linear';
import { MatrixEditor } from './MatrixEditor';
import { SPACE_PRESETS, PRESETS } from './presets';
import type { Preset } from './presets';

export const MatrixPanel = memo(function MatrixPanel({
  model,
  presetId,
  notation,
  onChange,
  onPreset,
}: {
  model: MatrixModel;
  presetId: string | null;
  notation?: MatrixTarget['notation'];
  onChange: (matrix: Matrix, notation?: MatrixTarget['notation']) => void;
  onPreset: (preset: Preset<Matrix>) => void;
}) {
  const spatial = model.kind === 'space-map';
  const presets = spatial ? SPACE_PRESETS : PRESETS;
  const info = model.properties,
    preset = presets.find((item) => item.id === presetId);
  const meaning =
    'volumeScale' in info
      ? info.singular
        ? 'Space collapses to ' +
          ['a point', 'a line', 'a plane'][info.rank] +
          '. The image of the cube has zero volume.'
        : 'Volumes scale by ' +
          formatNumber(info.volumeScale) +
          '. Orientation is ' +
          info.orientation +
          '.' +
          (info.nearSingular ? ' This map is nearly singular.' : '')
      : info.singular
        ? `The plane collapses to ${info.rank === 0 ? 'a point' : 'a line'}. The transformed square has zero area.`
        : info.nearSingular
          ? 'The determinant is nonzero. Small changes can strongly affect this nearly singular transformation.'
          : `Areas scale by ${formatNumber(info.areaScale)}. Orientation is ${info.orientation}.`;
  return (
    <aside className="inspector" aria-label="Matrix controls">
      <section className="matrix-section">
        <h2>Target matrix</h2>
        <MatrixEditor matrix={model.entries} notation={notation} onChange={onChange} />
        <div className="basis-legend">
          <span className="cyan">{spatial ? 'x' : 'First column'} · e₁′</span>
          <span className="purple">{spatial ? 'y' : 'Second column'} · e₂′</span>
          {spatial && <span className="coral">z · e₃′</span>}
        </div>
        <p className="input-hint">
          Type a fraction like 1/2 or √2/2, or paste {spatial ? 'three' : 'two'} rows into any cell.
        </p>
      </section>
      <section className="determinant-section">
        <div className="section-title">
          <h2>Determinant</h2>
          <MathText tex={spatial ? 'c_1 \\cdot (c_2 \\times c_3)' : 'ad-bc'} />
        </div>
        <div className="determinant-value">
          <span className="math-label">det A =</span>
          <output data-testid="determinant">{formatNumber(info.determinant)}</output>
        </div>
        {spatial && (
          <div className="rank-line" data-testid="matrix-rank">
            Rank {info.rank} · {info.singular ? 'Not invertible' : 'Invertible'}
          </div>
        )}
        <p data-testid="matrix-meaning">{meaning}</p>
      </section>
      <section className="presets-section">
        <h2>Examples</h2>
        <div className="preset-buttons">
          {presets.map((item) => (
            <button
              key={item.id}
              aria-label={item.name}
              aria-description={item.detail}
              aria-pressed={presetId === item.id}
              className={presetId === item.id ? 'selected' : ''}
              onClick={() => onPreset(item)}
            >
              <span>{item.name}</span>
              <span className="preset-detail">
                {spatial
                  ? item.detail
                  : item.id === 'rotation'
                    ? '45°'
                    : item.id === 'reflection'
                      ? 'x-axis'
                      : item.id === 'scale'
                        ? '2 × 1.5'
                        : item.id === 'shear'
                          ? 'x + y'
                          : 'rank 1'}
              </span>
            </button>
          ))}
        </div>
        <p className="preset-explanation">
          {preset?.explanation ??
            (spatial
              ? 'Each column is the new position of one basis vector. Rank counts the independent directions that remain.'
              : 'A matrix is a rule for the whole plane. Its columns tell you where the two basis vectors land.')}
        </p>
      </section>
    </aside>
  );
});
