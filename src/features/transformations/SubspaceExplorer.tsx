import type { Explorer } from '../../workspace';
import type { MatrixModel } from './model';
import { probeVector } from './model';
import { type Row } from '../../math/rational';
import { exactImage, unitDirection } from '../../math/subspaces';
import { colors, numberTex } from '../../rendering/diagram';
import { DiagramCanvas } from '../space/DiagramCanvas';
import { scalarTex } from '../systems/notation';
import { MathText } from '../../components/Math';

const names = ['Origin', 'Line', 'Plane', 'All of ℝ³'];
const tuple = (row: Row) => '(' + row.join(', ') + ')';
function Coordinates({ row, lhs }: { row: Row; lhs?: string }) {
  const compact = row.some((x) => String(x).length > 10);
  const tex = row
    .map((x) =>
      compact && String(x).length > 10 && Number.isFinite(x.toNumber()) && x.toNumber() !== 0
        ? numberTex(x.toNumber())
        : scalarTex(x),
    )
    .join(',\\,');
  return (
    <span title={tuple(row)}>
      <MathText
        tex={(lhs ?? '') + (compact ? '\\approx ' : lhs ? '=' : '') + '\\left(' + tex + '\\right)'}
      />
    </span>
  );
}

type Props = { model: MatrixModel; state: Explorer; onChange: (state: Explorer) => void };
export function SubspaceExplorer({ model, state, onChange }: Props) {
  const { matrix, rank, nullity, columnBasis, nullBasis, pivotColumns } = model.spaces;
  const n = model.kind === 'space-map' ? 3 : 2;
  const probe = state.probes[n];
  const text = typeof probe === 'string' ? probe : tuple(nullBasis[probe] ?? []);
  const input = typeof probe === 'number' ? nullBasis[probe] : probeVector(text, n);
  const selected = nullBasis.findIndex((row) => tuple(row) === text);
  const compare = selected >= 0 && nullity === 1;
  function example() {
    if (compare) {
      // The image of this standard basis vector is a nonzero pivot column.
      setProbe('(' + matrix.map((_, i) => Number(i === pivotColumns[0])).join(', ') + ')');
      return;
    }
    const index = (selected + 1) % nullity;
    const value = tuple(nullBasis[index]);
    // Use a basis index only for directions outside typed scalar limits.
    const parsed = probeVector(value, n);
    const next = parsed && tuple(parsed) === value ? value : index;
    onChange({ ...state, kernel: true, probes: { ...state.probes, [n]: next } });
  }
  const output = input && exactImage(matrix, input);
  const killed = output?.every((x) => x.isZero);
  const zero = input?.every((x) => x.isZero);
  function setProbe(value: string | number) {
    onChange({ ...state, probes: { ...state.probes, [n]: value } });
  }
  const size = (v: Row | null) => (v ? Math.hypot(...v.map((x) => x.toNumber())) : 0);
  const common = Math.max(size(input), size(output)) || 1;
  function pane(side: 'kernel' | 'column') {
    const left = side === 'kernel';
    const title = left ? 'Input' : 'Output';
    const name = left ? 'Null space' : 'Column space';
    const basis = left ? nullBasis : columnBasis;
    const vector = left ? input : output;
    const color = colors[left ? 1 : 0];
    const label = left ? 'v' : 'Av';
    const shape = basis.length === n && n === 2 ? 'All of ℝ²' : names[basis.length];
    const direction = vector && unitDirection(vector);
    // Keep both panes on one scale when possible. Normalize extreme magnitudes
    // before projection, so a tiny nonzero vector never appears as the origin.
    const length = size(vector);
    const normalized =
      !Number.isFinite(common) || (!!direction && length < 1e-120) || common > 1e120;
    const rescale = !!direction && (normalized || length < common / 12);
    const range = normalized ? 1 : rescale ? length : common;
    const to = normalized && direction ? direction : vector?.map((x) => x.toNumber());
    return (
      <section className="space-pane" aria-label={title + ' space'}>
        <div className="space-title">
          <span className="caption">
            {title} · {label}
          </span>
          <label style={{ color }}>
            <input
              type="checkbox"
              checked={state[side]}
              onChange={(e) => onChange({ ...state, [side]: e.target.checked })}
            />
            {name}
          </label>
        </div>
        <DiagramCanvas
          spatial={n === 3}
          space={{ name, basis: state[side] ? basis : null, color, range }}
          diagram={{
            arrows: to ? [{ from: [0, 0, 0], to, label, color: colors[3] }] : [],
            guides: [],
          }}
          description={
            title +
            '. ' +
            name +
            ' is ' +
            shape +
            '. ' +
            (vector ? label + ' = ' + tuple(vector) : 'Enter a vector.')
          }
        />
        <div className="space-basis">
          <span className="caption">
            {shape} · {left ? 'Nullity' : 'Rank'} {basis.length}
            {rescale ? ' · Rescaled' : ''}
          </span>
          <div className="basis-list" style={{ color }}>
            <span className="basis-heading">{basis.length ? 'Basis' : 'Empty basis'}</span>
            {basis.length ? (
              basis.map((row, i) => (
                <span key={i}>
                  <Coordinates
                    row={row}
                    lhs={left ? undefined : 'c_{' + (pivotColumns[i] + 1) + '}'}
                  />
                </span>
              ))
            ) : (
              <MathText tex="\varnothing" />
            )}
          </div>
        </div>
      </section>
    );
  }
  return (
    <div className="space-explorer" id="subspaces">
      <div className="space-top">
        <div>
          <span className="caption">Target matrix · Rank–nullity theorem</span>
          <h2 data-testid="rank-nullity" aria-live="polite">
            Rank <b className="cyan">{rank}</b> + nullity <b className="purple">{nullity}</b> = {n}
          </h2>
          <p className="dimension-note">Image dimension + null space dimension = input dimension</p>
        </div>
        <button onClick={() => onChange({ ...state, open: false })}>← Transformation</button>
      </div>
      <div className="space-pair">
        {pane('kernel')}
        {pane('column')}
      </div>
      <div className="probe-controls">
        <div className="probe-line">
          <label className="vector-field gold">
            <span>v =</span>
            <input
              value={text}
              aria-label="Input vector v"
              spellCheck={false}
              autoComplete="off"
              aria-invalid={!input}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setProbe(e.target.value)}
            />
          </label>
          <div className="probe-result gold" data-testid="probe-result" aria-live="polite">
            {output ? (
              <Coordinates row={output} lhs="A\mathbf v" />
            ) : (
              <span role="alert">Enter {n} coordinates.</span>
            )}
          </div>
          {nullity > 0 && (
            <button className="null-example" onClick={example}>
              {compare
                ? 'Show nonzero image'
                : selected >= 0
                  ? 'Next null vector'
                  : 'Use null vector'}
            </button>
          )}
        </div>
        <p className="probe-note">
          {!input
            ? 'Use a tuple such as ' + (n === 2 ? '(2, 1).' : '(2, 1, 1).')
            : killed
              ? zero
                ? 'Zero always maps to zero.'
                : 'This nonzero input lies in the null space. Its image is the origin.'
              : 'The column space contains every possible output Av. The null space contains exactly the inputs that map to zero.'}
        </p>
        <p>
          {nullity === 0
            ? 'All columns are independent. The determinant is nonzero, so A is invertible and only the zero vector maps to zero.'
            : 'The columns are dependent, so det A = 0 and A has no inverse. ' +
              (rank === 0
                ? 'Every input maps to the origin.'
                : 'The image collapses to a ' + (rank === 1 ? 'line' : 'plane') + '.') +
              ' Each lost dimension adds one independent null direction.'}
        </p>
      </div>
    </div>
  );
}
