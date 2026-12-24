'use client';

import { useState } from 'react';
import type { Photo as Source } from '@/content/blocks';
import { videoId } from '@/lib/video';
import { Photo } from './Photo';

/** Shows the product's picture until someone presses play, so YouTube loads nothing before that. */
export function Video({ title, link, poster }: { title: string; link?: string; poster: Source | null }) {
  const [playing, setPlaying] = useState(false);
  const id = videoId(link);
  const picture = poster && <Photo image={poster} alt="" sizes="(max-width: 960px) 92vw, 820px" />;

  return (
    <figure className="video">
      <div className="frame">
        {id && playing ? (
          // YouTube refuses to play without a referrer.
          <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`} title={title} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : id ? (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Play video: ${title}`}>{picture}<span className="play" /></button>
        ) : (
          <>{picture}<span className="play" /><p>Your YouTube video goes here</p></>
        )}
      </div>
      <figcaption>{title}</figcaption>
    </figure>
  );
}
