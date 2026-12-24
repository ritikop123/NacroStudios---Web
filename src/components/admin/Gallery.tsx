'use client';

import { useId, useState } from 'react';
import { Photo } from '@/components/Photo';
import type { Shot } from '@/content/blocks';
import { MOST_SHOTS } from '@/lib/product-form';
import { upload } from './upload';

/** The pictures above the description: add several at once, order, describe and remove them. */
export function Gallery({ shots, onChange }: { shots: Shot[]; onChange: (shots: (now: Shot[]) => Shot[]) => void }) {
  const id = useId();
  const [state, setState] = useState<{ busy?: boolean; problem?: string }>({});
  const add = async (files: File[]) => {
    if (!files.length) return;
    if (shots.length + files.length > MOST_SHOTS) return setState({ problem: `There is room for ${MOST_SHOTS} pictures in all.` });
    setState({ busy: true });
    try {
      const done = await Promise.all(files.map(upload));
      onChange((now) => [...now, ...done.map((image) => ({ image, alt: '' }))]);
      setState({});
    } catch (error) {
      setState({ problem: (error as Error).message });
    }
  };
  const move = (from: number, to: number) => onChange((now) => { const next = [...now]; next.splice(to, 0, ...next.splice(from, 1)); return next; });

  return (
    <div className="gallery">
      {shots.length > 0 && (
        <ol>
          {shots.map(({ image, alt }, i) => (
            <li key={image.src + i}>
              <div className="photo-frame"><Photo image={image} alt="" sizes="260px" /></div>
              <input type="text" aria-label={`What picture ${i + 1} shows`} placeholder="What it shows" maxLength={300} value={alt} onChange={({ target: { value } }) => onChange((now) => now.map((shot, other) => (other === i ? { ...shot, alt: value } : shot)))} />
              <div>
                <button type="button" className="plain" disabled={i === 0} aria-label={`Move picture ${i + 1} earlier`} onClick={() => move(i, i - 1)}>Earlier</button>
                <button type="button" className="plain" disabled={i === shots.length - 1} aria-label={`Move picture ${i + 1} later`} onClick={() => move(i, i + 1)}>Later</button>
                <button type="button" className="plain" aria-label={`Remove picture ${i + 1}`} onClick={() => onChange((now) => now.filter((_, other) => other !== i))}>Remove</button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className="photo-field">
        <input id={id} type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={state.busy} onChange={(event) => { void add([...event.target.files ?? []]); event.target.value = ''; }} />
        <label className="button quiet small" htmlFor={id}>{state.busy ? 'Uploading…' : 'Add pictures'}</label>
        <small>{shots.length} of {MOST_SHOTS}. The first one shows first.</small>
      </div>
      {state.problem && <p className="field-error" role="alert">{state.problem}</p>}
    </div>
  );
}
