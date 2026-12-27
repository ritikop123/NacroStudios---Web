'use client';

import { useEffect, useRef, useState } from 'react';
import type { Preview, Shown } from '@/lib/converter/types';

type Found = { preview: Preview; src?: string };

/** The small picture in the table. Items without one get an empty tile, and are converted all the same. */
export function ItemPreview({ id, shown, name, preview, onOpen }: { id: number; shown: Shown; name: string; preview: (key: number, shown: Shown) => Promise<Preview>; onOpen: (preview: Preview) => void }) {
  const [found, setFound] = useState<Found>();
  useEffect(() => {
    let gone = false;
    (async () => {
      const result = await preview(id, shown);
      // Without WebGL, or with a picture that cannot be read, there is no thumbnail.
      const src = result.kind === 'none' ? undefined : await import('./render').then(({ thumbnail }) => thumbnail(result.kind === 'model' ? { ...result, stands: undefined } : result)).catch(() => undefined);
      if (!gone) setFound({ preview: result, src });
    })();
    return () => { gone = true; };
  }, [id, shown, preview]);

  if (found && !found.src) return <span className="tile" data-none="true">No preview</span>;
  return (
    <button type="button" className="tile" disabled={!found} aria-label={`Look closer at ${name}`} onClick={() => { if (found) onOpen(found.preview); }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser a moment ago */}
      {found?.src && <img src={found.src} alt="" data-flat={found.preview.kind === 'flat'} />}
    </button>
  );
}

export function PreviewDialog({ name, preview, onClose }: { name: string; preview: Preview; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    dialog.current?.showModal();
    let gone = false;
    let stop: (() => void) | undefined;
    import('./render').then(async ({ show, thumbnail }) => {
      if (preview.kind === 'flat' || preview.kind === 'tooltip') {
        const picture = await thumbnail(preview, name);
        if (!gone) setSrc(picture);
      } else if (preview.kind === 'model' && canvas.current && !gone) {
        stop = await show(preview, canvas.current);
        if (gone) stop();
      }
    }).catch(() => {});
    return () => { gone = true; stop?.(); };
  }, [preview, name]);
  return (
    <dialog ref={dialog} className="closer" aria-label={name} data-lenis-prevent onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div>
        <h3>{name}</h3>
        <button type="button" className="button quiet" onClick={onClose}>Close</button>
        {preview.kind === 'model'
          ? <><canvas ref={canvas} aria-label={`3D model of ${name}`} role="img" /><p>{preview.worn && 'This is how it sits on a player. '}{preview.stands && 'This is how it stands next to a player. '}Drag to turn it, scroll or pinch to zoom.</p></>
          // eslint-disable-next-line @next/next/no-img-element -- drawn in the browser a moment ago
          : src && <img src={src} alt={name} data-tooltip={preview.kind === 'tooltip'} />}
        {preview.kind === 'tooltip' && <p>This is how it looks around a name and two lines of lore.</p>}
      </div>
    </dialog>
  );
}
