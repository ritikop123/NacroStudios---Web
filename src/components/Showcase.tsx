'use client';

import { useState } from 'react';
import type { Photo as Source, Shot } from '@/content/blocks';
import { Photo } from './Photo';
import { Video } from './Video';

/** The pictures above the description, one at a time, and the video after them. */
export function Showcase({ name, shots, video, poster }: { name: string; shots: Shot[]; video: string; poster: Source | null }) {
  const [at, setAt] = useState(0);
  const count = shots.length + (video ? 1 : 0);
  if (!count) return null;
  const now = Math.min(at, count - 1);
  const shot = shots[now];
  const step = (by: number) => setAt((now + by + count) % count);

  return (
    <section className="showcase" aria-label={`Pictures of ${name}`}>
      <div className="showcase-stage">
        {shot ? <div className="frame"><Photo key={shot.image.src} image={shot.image} alt={shot.alt} priority={now === 0} sizes="(max-width: 960px) 92vw, 820px" /></div>
          : <Video title={`${name} video`} link={video} poster={poster} />}
        {count > 1 && (
          <>
            <button type="button" className="step" aria-label="Previous" onClick={() => step(-1)}><i /></button>
            <button type="button" className="step" aria-label="Next" onClick={() => step(1)}><i /></button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="thumbs">
          {shots.map((one, i) => <button key={i} type="button" aria-label={`Picture ${i + 1}`} aria-current={i === now} onClick={() => setAt(i)}><Photo image={one.image} alt="" sizes="120px" /></button>)}
          {video && <button type="button" aria-label="Video" aria-current={now === shots.length} onClick={() => setAt(shots.length)}>{poster && <Photo image={poster} alt="" sizes="120px" />}<span className="play" /></button>}
        </div>
      )}
    </section>
  );
}
