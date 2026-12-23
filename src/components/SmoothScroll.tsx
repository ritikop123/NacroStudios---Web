'use client';

import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useEffect } from 'react';

/** Eases mouse-wheel scrolling and glides to sections. Touch and reduced-motion visitors keep native scrolling. */
export function SmoothScroll() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.11 });

    const glide = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href]:not(.skip)');
      const href = link?.getAttribute('href') ?? '';
      const id = /^\/?#(.+)/.exec(href)?.[1];
      const section = id ? document.getElementById(id) : null;
      if (!section) return;
      event.preventDefault();
      history.pushState(null, '', `#${id}`);
      const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      // Long trips take a little longer, but never drag.
      const distance = Math.abs(section.getBoundingClientRect().top) / innerHeight;
      lenis.scrollTo(section.getBoundingClientRect().top + scrollY - margin, {
        duration: Math.min(2.4, 0.9 + distance * 0.14),
        easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
      });
    };
    // Capture, so this runs before the router's own jump.
    document.addEventListener('click', glide, true);
    return () => { document.removeEventListener('click', glide, true); lenis.destroy(); };
  }, []);
  return null;
}
