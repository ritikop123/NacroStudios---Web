'use client';

import { useId } from 'react';

type Props = { label: string; hint?: string; value: string; onChange: (value: string) => void; placeholder?: string; rows?: number; mono?: boolean; max?: number };

/** A labelled box; `rows` makes it a tall one. */
export function Field({ label, hint, value, onChange, placeholder, rows, mono, max }: Props) {
  const id = useId();
  const shared = {
    id, value, placeholder, maxLength: max, className: mono ? 'mono' : undefined, spellCheck: !mono, 'aria-describedby': hint ? `${id}-hint` : undefined,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {rows ? <textarea rows={rows} {...shared} /> : <input type="text" {...shared} />}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

/** Rows of two boxes, such as details or commands. An empty row is dropped when saving. */
export function Pairs({ rows, names, add, onChange }: { rows: [string, string][]; names: [string, string]; add: string; onChange: (rows: [string, string][]) => void }) {
  const set = (at: number, side: 0 | 1, value: string) => onChange(rows.map((row, i) => (i !== at ? row : side ? [row[0], value] : [value, row[1]])));
  return (
    <div className="pairs">
      {rows.map((row, i) => (
        <div key={i}>
          <input type="text" aria-label={`${names[0]} ${i + 1}`} placeholder={names[0]} value={row[0]} onChange={(event) => set(i, 0, event.target.value)} />
          <input type="text" aria-label={`${names[1]} ${i + 1}`} placeholder={names[1]} value={row[1]} onChange={(event) => set(i, 1, event.target.value)} />
          <button type="button" className="plain" aria-label={`Remove row ${i + 1}`} onClick={() => onChange(rows.filter((_, other) => other !== i))}>Remove</button>
        </div>
      ))}
      <button type="button" className="button quiet small" onClick={() => onChange([...rows, ['', '']])}>{add}</button>
    </div>
  );
}
