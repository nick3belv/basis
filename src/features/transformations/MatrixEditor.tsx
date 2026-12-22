import { useEffect, useRef, useState } from 'react';

import type { MatrixTarget } from '../../workspace';
import { formatNumber } from '../../math/linear2d';
import type { Matrix } from '../../math/linear';
import { matrixTokens, parseMatrixEntry, parseMatrixRows } from './input';

// Keep typed precision when a shortened display would hide dependence.
function preciseDecimal(text: string, value: number) {
  return (
    text.length <= 128 &&
    /[.eE]/.test(text) &&
    (text.replace(/[^0-9]/g, '').length > 15 || Number(formatNumber(value, 5)) !== value)
  );
}

function Entry({
  value,
  text,
  row,
  column,
  onChange,
}: {
  value: number;
  text?: string | null;
  row: number;
  column: number;
  onChange: (value: number, text: string | null) => void;
}) {
  const [draft, setDraft] = useState(text ?? formatNumber(value, 5));
  const [editing, setEditing] = useState(false);
  const original = useRef({ value, text });
  useEffect(() => {
    if (!editing) setDraft(text ?? formatNumber(value, 5));
  }, [value, text, editing]);
  const valid = parseMatrixEntry(draft) !== null;
  const errorId = `entry-${row}-${column}-error`;
  return (
    <>
      <input
        data-column={column}
        aria-label={`Matrix row ${row + 1} column ${column + 1}`}
        aria-invalid={!valid}
        aria-describedby={!valid ? errorId : undefined}
        title="A finite number between −10 and 10"
        type="text"
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        value={draft}
        onFocus={(event) => {
          original.current = { value, text };
          setEditing(true);
          setDraft(text ?? String(value));
          event.currentTarget.select();
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          const next = parseMatrixEntry(event.target.value);
          if (next !== null) {
            const raw = event.target.value.trim();
            onChange(next, /[√π½⅓⅔¼¾⅛⅜⅝⅞⁄/]/.test(raw) || preciseDecimal(raw, next) ? raw : null);
          }
        }}
        onBlur={() => setEditing(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            onChange(original.current.value, original.current.text ?? null);
            event.currentTarget.blur();
          } else if (event.key === 'Enter') event.currentTarget.blur();
        }}
      />
      {!valid && (
        <span className="sr-only" id={errorId} role="alert">
          Enter a number or fraction between −10 and 10. The last valid value is retained.
        </span>
      )}
    </>
  );
}

export function MatrixEditor({
  matrix,
  notation,
  onChange,
}: {
  matrix: Matrix;
  notation?: MatrixTarget['notation'];
  onChange: (matrix: Matrix, notation?: MatrixTarget['notation']) => void;
}) {
  const dimension = matrix.length === 3 ? 3 : 2;
  return (
    <div
      onPaste={(event) => {
        const text = event.clipboardData.getData('text');
        const rows = parseMatrixRows(text, dimension);
        if (rows) {
          event.preventDefault();
          (event.target as HTMLInputElement).blur();
          onChange(
            rows,
            matrixTokens(text).map((row, i) =>
              row.map((t, j) => (/[⅓⅔⁄/√π]/.test(t) || preciseDecimal(t, rows[i][j]) ? t : null)),
            ),
          );
        }
      }}
      className="matrix-editor"
      role="group"
      aria-label="Target transformation matrix"
    >
      <span className="matrix-symbol">A =</span>
      <div className="matrix-brackets" data-dimension={dimension}>
        {matrix.map((cells, row) =>
          cells.map((value, column) => (
            <Entry
              key={`${row}${column}`}
              value={value}
              text={notation?.[row][column]}
              row={row}
              column={column}
              onChange={(value, text) => {
                const next = matrix.map((r) => [...r]);
                next[row][column] = value;
                const labels = matrix.map((r, i) => r.map((_, j) => notation?.[i][j] ?? null));
                labels[row][column] = text;
                onChange(next, labels);
              }}
            />
          )),
        )}
      </div>
    </div>
  );
}
