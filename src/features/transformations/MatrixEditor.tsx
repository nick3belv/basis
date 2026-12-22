import { useEffect, useRef, useState } from 'react';

import { formatNumber } from '../../math/linear2d';
import type { Matrix } from '../../math/linear';
import { parseMatrixEntry, parseMatrixRows } from './input';

function Entry({
  value,
  row,
  column,
  onChange,
}: {
  value: number;
  row: number;
  column: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(formatNumber(value, 5));
  const [editing, setEditing] = useState(false);
  const original = useRef(value);
  const notation = useRef<string | null>(null);
  const display = (number: number) =>
    notation.current && parseMatrixEntry(notation.current) === number
      ? notation.current
      : formatNumber(number, 5);
  const cancelled = useRef<number | null>(null);
  useEffect(() => {
    if (!editing) {
      if (notation.current && parseMatrixEntry(notation.current) !== value) notation.current = null;
      setDraft(display(value));
    }
  }, [value, editing]);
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
          original.current = value;
          cancelled.current = null;
          setEditing(true);
          setDraft(notation.current ?? String(value));
          event.currentTarget.select();
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          const next = parseMatrixEntry(event.target.value);
          if (next !== null) onChange(next);
        }}
        onBlur={() => {
          setEditing(false);
          if (cancelled.current === null && valid && /[√π½⅓⅔¼¾⅛⅜⅝⅞⁄/]/.test(draft))
            notation.current = draft.trim();
          setDraft(display(cancelled.current ?? value));
          cancelled.current = null;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            cancelled.current = original.current;
            onChange(original.current);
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
  onChange,
}: {
  matrix: Matrix;
  onChange: (matrix: Matrix) => void;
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
          onChange(rows);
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
              row={row}
              column={column}
              onChange={(value) => {
                const next = matrix.map((r) => [...r]);
                next[row][column] = value;
                onChange(next);
              }}
            />
          )),
        )}
      </div>
    </div>
  );
}
