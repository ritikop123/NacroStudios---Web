'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { chapters } from '@/content/site';

/** The opening of the home page: a 3D world that builds itself as the visitor scrolls. */
export function Story() {
  const story = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // "live" shows the 3D world, "still" a picture for each chapter.
  const [mode, setMode] = useState<'loading' | 'live' | 'still'>('loading');

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    const start = async () => {
      const { startWorld } = await import('./scene');
      if (cancelled || !canvas.current || !story.current) return;
      const cleanup = await startWorld({
        canvas: canvas.current,
        chapters: [...story.current.querySelectorAll<HTMLElement>('.chapter')],
        shots: chapters.map((chapter) => chapter.shot),
        covered: chapters.map((chapter) => Boolean(chapter.cutout)),
        still: matchMedia('(prefers-reduced-motion: reduce)').matches,
        base: '/world/',
        onReady: () => !cancelled && setMode('live'),
      });
      if (cancelled) cleanup(); else stop = cleanup;
    };
    start().catch(() => !cancelled && setMode('still'));
    return () => { cancelled = true; stop?.(); };
  }, []);

  return (
    <section className="story" ref={story} data-mode={mode} id="products">
      <div className="stage" aria-hidden="true">
        <canvas ref={canvas} />
      </div>
      <div className="chapters">
        {chapters.map((chapter, i) => (
          <article className="chapter" key={chapter.id} id={chapter.id} data-tone={chapter.id}>
            {chapter.picture && <Image className="chapter-picture" src={chapter.picture} alt="" sizes="100vw" />}
            <div className="chapter-text">
              {i === 0 ? <h1>{chapter.title}</h1> : <h2>{chapter.title}</h2>}
              <p>{chapter.text}</p>
              {i === 0 && (
                <div className="actions">
                  <a className="button" href="#server-setups">See what we build</a>
                  <Link className="button quiet" href="/register" prefetch={false}>Create account</Link>
                </div>
              )}
              {chapter.cutout && (
                <div className="cutout">
                  {chapter.cutout.floating && <Image className="floating" src={chapter.cutout.floating} alt="" sizes="(max-width: 900px) 40vw, 20vw" />}
                  <Image src={chapter.cutout.image} alt={chapter.cutout.alt} priority={i === 0} sizes="(max-width: 900px) 92vw, 46vw" />
                </div>
              )}
              {chapter.points && <ul>{chapter.points.map((point) => <li key={point}>{point}</li>)}</ul>}
              {chapter.software && (
                <div className="software">
                  <p>Runs on</p>
                  {chapter.software.map(({ name, href, logo }) => (
                    <a key={name} href={href} target="_blank" rel="noreferrer">
                      <Image src={logo} alt="" width={56} height={56} unoptimized />
                      {name}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
