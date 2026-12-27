'use client';

import { memo, useCallback, useState } from 'react';
import type { Emoji, Preview, Shown } from '@/lib/converter/types';
import { ItemPreview, PreviewDialog } from './ItemPreview';

const page = 60;

/** The emojis and other small pictures of a pack that go into chat and menus. */
export function EmojiList({ emojis, preview, onChange }: { emojis: Emoji[]; preview: (key: number, shown: Shown) => Promise<Preview>; onChange: (next: (emojis: Emoji[]) => Emoji[]) => void }) {
  const [limit, setLimit] = useState(page);
  const [open, setOpen] = useState<{ name: string; preview: Preview }>();
  const change = useCallback((key: number, next: (emoji: Emoji) => Emoji) => onChange((now) => now.map((emoji) => emoji.key === key ? next(emoji) : emoji)), [onChange]);
  const typed = emojis.filter(({ chat }) => chat);
  const everyone = typed.every(({ permission }) => permission === '');
  return (
    <section className="emojis">
      <h2>{typed.length === emojis.length ? 'Emojis' : 'Emojis and images'}</h2>
      {typed.length > 0 && (
        <label className="tick">
          <input type="checkbox" checked={everyone} onChange={() => onChange((now) => now.map((emoji) => emoji.chat ? { ...emoji, permission: everyone ? emoji.before || undefined : '' } : emoji))} />
          Every player can use the emojis. Without this, each one needs its own permission.
        </label>
      )}
      <ul className="emoji-list">
        {emojis.slice(0, limit).map((emoji) => <One key={emoji.key} emoji={emoji} preview={preview} onChange={change} onOpen={setOpen} />)}
      </ul>
      {emojis.length > limit && <button type="button" className="button quiet more" onClick={() => setLimit(limit + page)}>Show {Math.min(page, emojis.length - limit)} more of {emojis.length}</button>}
      {open && <PreviewDialog name={open.name} preview={open.preview} onClose={() => setOpen(undefined)} />}
    </section>
  );
}

const One = memo(function One({ emoji, preview, onChange, onOpen }: {
  emoji: Emoji; preview: (key: number, shown: Shown) => Promise<Preview>; onChange: (key: number, next: (emoji: Emoji) => Emoji) => void; onOpen: (open: { name: string; preview: Preview }) => void;
}) {
  const { key, id, typed, keep } = emoji;
  return (
    <li data-out={!keep}>
      <ItemPreview id={key} shown="glyph" name={id} preview={preview} onOpen={(opened) => onOpen({ name: id, preview: opened })} />
      <label>{id}<input value={typed} aria-label={`What players type for ${id}`} placeholder="Not typed in chat" spellCheck={false} autoCapitalize="none" onChange={(event) => { const text = event.target.value; onChange(key, (now) => ({ ...now, typed: text })); }} /></label>
      <button type="button" className="keep" aria-label={`${keep ? 'Leave out' : 'Put back'} ${id}`} onClick={() => onChange(key, (now) => ({ ...now, keep: !now.keep }))}>{keep ? 'Leave out' : 'Put back'}</button>
    </li>
  );
});
