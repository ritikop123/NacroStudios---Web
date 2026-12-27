'use client';

import { memo, useCallback, useMemo, useState } from 'react';
import { kinds } from '@/content/tools';
import { cleanId, fixIds, idProblems, prefixIds, validMaterial, withKind, withMaterial, wornNote } from '@/lib/converter/ids';
import { type Analysis, choosable, type Kind, kindsFor, type Preview, type Row, type Shown } from '@/lib/converter/types';
import { ItemPreview, PreviewDialog } from './ItemPreview';

const page = 50;
type Change = (next: (rows: Row[]) => Row[]) => void;

export function ItemTable({ rows, pack, preview, onChange }: { rows: Row[]; pack: Analysis; preview: (key: number, shown: Shown) => Promise<Preview>; onChange: Change }) {
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(page);
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [prefix, setPrefix] = useState(() => `${cleanId(pack.name)}_`);
  const [material, setMaterial] = useState('');
  const [open, setOpen] = useState<{ row: Row; preview: Preview }>();

  const problems = useMemo(() => idProblems(rows), [rows]);
  const materials = useMemo(() => new Set(pack.materials), [pack]);
  const query = search.trim().toLowerCase();
  const found = useMemo(() => rows.filter((row) => !query || [row.id, row.name, row.material, kinds[row.kind]].some((text) => text.toLowerCase().includes(query))), [rows, query]);
  const all = found.length > 0 && found.every(({ key }) => chosen.has(key));
  const change = useCallback((key: number, next: (row: Row) => Row) => onChange((now) => now.map((row) => row.key === key ? next(row) : row)), [onChange]);
  const changeChosen = (next: (row: Row) => Row) => onChange((now) => now.map((row) => chosen.has(row.key) ? next(row) : row));
  const choose = useCallback((key: number) => setChosen((now) => {
    const next = new Set(now);
    if (!next.delete(key)) next.add(key);
    return next;
  }), []);
  const prefixed = prefixIds(rows, prefix).every((row, i) => row === rows[i]);
  const allKept = rows.filter(({ key }) => chosen.has(key)).every(({ keep }) => keep);

  return (
    <section className="items">
      <h2>Items</h2>
      <div className="item-tools">
        <label>Search<input type="search" value={search} placeholder="ID, name, base item or type" onChange={(event) => { setSearch(event.target.value); setLimit(page); }} /></label>
        <form onSubmit={(event) => { event.preventDefault(); onChange((now) => prefixIds(now, prefix)); }}>
          <label>ID prefix<input value={prefix} spellCheck={false} autoCapitalize="none" onChange={(event) => setPrefix(event.target.value)} /></label>
          <button className="button quiet" disabled={!prefix.trim() || prefixed}>{prefixed && prefix.trim() ? 'All IDs have it' : 'Add to all IDs'}</button>
        </form>
      </div>
      {problems.size > 0 && (
        <div className="id-problems" role="alert">
          <p>{problems.size === 1 ? 'One ID needs' : `${problems.size} IDs need`} fixing. IDs can only use a-z, 0-9 and _, and each one can be used once.</p>
          <button type="button" className="button" onClick={() => onChange(fixIds)}>Fix {problems.size === 1 ? 'it' : 'them'} for me</button>
        </div>
      )}

      <div className="bulk" data-on={chosen.size > 0}>
        <label className="tick"><input type="checkbox" checked={all} onChange={() => setChosen(all ? new Set() : new Set(found.map(({ key }) => key)))} />{chosen.size ? `${chosen.size} selected` : `Select all ${found.length}`}</label>
        {chosen.size > 0 && (
          <>
            <select aria-label="Type for the selected items" value="" onChange={(event) => { const kind = event.target.value as Kind; changeChosen((row) => kindsFor(row).includes(row.kind) ? withKind(row, kind) : row); }}>
              <option value="" disabled>Set type</option>
              {choosable.map((kind) => <option key={kind} value={kind}>{kinds[kind]}</option>)}
            </select>
            <form onSubmit={(event) => { event.preventDefault(); if (material.trim()) changeChosen((row) => withMaterial(row, material)); }}>
              <input aria-label="Base item for the selected items" list="materials" value={material} placeholder="Base item" spellCheck={false} onChange={(event) => setMaterial(event.target.value)} />
              <button className="button quiet" disabled={!material.trim()}>Set base item</button>
            </form>
            {pack.tooltips.length > 0 && (
              <select aria-label="Tooltip for the selected items" value="" onChange={(event) => { const style = event.target.value; changeChosen((row) => ({ ...row, tooltip: style === 'none' ? undefined : style })); }}>
                <option value="" disabled>Set tooltip</option>
                <option value="none">No tooltip</option>
                {pack.tooltips.map((style) => <option key={style} value={style}>{style}</option>)}
              </select>
            )}
            <button type="button" className="button quiet" onClick={() => changeChosen((row) => ({ ...row, keep: !allKept }))}>{allKept ? 'Leave out' : 'Put back'}</button>
          </>
        )}
      </div>

      <datalist id="materials">{pack.materials.map((name) => <option key={name} value={name} />)}</datalist>
      <div className="item-head" aria-hidden="true"><span>Preview</span><span>ID</span><span>Name</span><span>Base item</span><span>Type</span></div>
      <ul className="item-list">
        {found.slice(0, limit).map((row) => (
          <Item
            key={row.key} row={row} problem={problems.get(row.key)} unknown={Boolean(row.material) && validMaterial(row) && !materials.has(row.material)}
            tooltips={pack.tooltips} chosen={chosen.has(row.key)} onChoose={choose} onChange={change} preview={preview} onOpen={setOpen}
          />
        ))}
      </ul>
      {!found.length && <p className="nothing">No items match “{search}”.</p>}
      {found.length > limit && <button type="button" className="button quiet more" onClick={() => setLimit(limit + page)}>Show {Math.min(page, found.length - limit)} more of {found.length}</button>}
      {open && <PreviewDialog name={open.row.name} preview={open.preview} onClose={() => setOpen(undefined)} />}
    </section>
  );
}

const Item = memo(function Item({ row, problem, unknown, tooltips, chosen, onChoose, onChange, preview, onOpen }: {
  row: Row; problem?: 'invalid' | 'twice'; unknown: boolean; tooltips: string[]; chosen: boolean; onChoose: (key: number) => void;
  onChange: (key: number, next: (row: Row) => Row) => void; preview: (key: number, shown: Shown) => Promise<Preview>; onOpen: (open: { row: Row; preview: Preview }) => void;
}) {
  // Written as typed, and only tidied up when the visitor moves on.
  const [typed, setTyped] = useState<string>();
  const worn = wornNote(row);
  const found = worn ? [...row.notes, worn] : row.notes;
  const notes = [
    problem === 'invalid' && 'This ID can only use a-z, 0-9 and _',
    problem === 'twice' && 'Another item has this ID',
    row.keep && !validMaterial(row) && 'Fill in a base item, such as PAPER',
    unknown && `Check the base item: we don’t know ${row.material}`,
  ].filter((note) => note !== false);
  const label = row.name || row.id;
  const materialDone = () => { if (typed !== undefined) onChange(row.key, (now) => withMaterial(now, typed)); setTyped(undefined); };
  return (
    <li data-out={!row.keep}>
      <input type="checkbox" checked={chosen} aria-label={`Select ${label}`} onChange={() => onChoose(row.key)} />
      <ItemPreview id={row.key} shown={row.bare && row.tooltip ? `tooltip:${row.tooltip}` : row.kind === 'back' ? row.size ?? 1 : row.kind === 'furniture' ? 'placed' : 'item'} name={label} preview={preview} onOpen={(opened) => onOpen({ row, preview: opened })} />
      <label><span>ID</span><input value={row.id} spellCheck={false} autoCapitalize="none" aria-invalid={Boolean(problem)} onChange={(event) => { const id = event.target.value; onChange(row.key, (now) => ({ ...now, id })); }} /></label>
      <label><span>Name</span><input value={row.name} spellCheck={false} onChange={(event) => { const name = event.target.value; onChange(row.key, (now) => ({ ...now, name })); }} /></label>
      <label>
        <span>Base item</span>
        <input
          list="materials" value={typed ?? row.material} placeholder={row.kind === 'template' ? 'None' : 'From its template'} spellCheck={false} aria-invalid={row.keep && !validMaterial(row)}
          onChange={(event) => setTyped(event.target.value)} onBlur={materialDone} onKeyDown={(event) => { if (event.key === 'Enter') materialDone(); }}
        />
      </label>
      <label>
        <span>Type</span>
        {kindsFor(row).includes(row.kind)
          ? <select value={row.kind} onChange={(event) => { const kind = event.target.value as Kind; onChange(row.key, (now) => withKind(now, kind)); }}>{kindsFor(row).map((kind) => <option key={kind} value={kind}>{kinds[kind]}</option>)}</select>
          : <output>{kinds[row.kind]}</output>}
      </label>
      <button type="button" className="keep" aria-label={`${row.keep ? 'Leave out' : 'Put back'} ${label}`} onClick={() => onChange(row.key, (now) => ({ ...now, keep: !now.keep }))}>{row.keep ? 'Leave out' : 'Put back'}</button>
      {row.keep && (notes.length > 0 || found.length > 0 || tooltips.length > 0) && (
        <p>{notes.map((note) => <strong key={note}>{note}</strong>)}{found.map((note) => <span key={note}>{note}</span>)}
          {row.kind === 'back' && (
            <select aria-label={`Size of ${label} on the back`} value={row.size ?? 1} onChange={(event) => { const size = Number(event.target.value); onChange(row.key, (now) => ({ ...now, size })); }}>
              {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5].map((size) => <option key={size} value={size}>Size {size * 100}%</option>)}
            </select>
          )}
          {tooltips.length > 0 && (
            <select aria-label={`Tooltip of ${label}`} value={row.tooltip ?? ''} onChange={(event) => { const tooltip = event.target.value || undefined; onChange(row.key, (now) => ({ ...now, tooltip })); }}>
              <option value="">No tooltip</option>
              {[...new Set([...tooltips, ...row.tooltip ? [row.tooltip] : []])].map((style) => <option key={style} value={style}>Tooltip {style}</option>)}
            </select>
          )}
          {row.tooltip && !row.bare && tooltips.includes(row.tooltip) && (
            <button type="button" className="see" onClick={async () => { const opened = await preview(row.key, `tooltip:${row.tooltip!}`); if (opened.kind !== 'none') onOpen({ row, preview: opened }); }}>See the tooltip</button>
          )}
        </p>
      )}
    </li>
  );
});
