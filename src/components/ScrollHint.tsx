'use client';

import { useEffect, useState } from 'react';

// A pixel mouse, one letter per pixel: o outline, w shell, s shaded shell, d wheel slot.
const MOUSE = [
  '...ooooo...',
  '.oowwowsoo.',
  '.owwwowwso.',
  'owwwdddwwso',
  'owwwdddwwso',
  'owwwdddwwso',
  'owwwdddwwso',
  'owwwwwwwwso',
  'owwwwwwwwso',
  'owwwwwwwwso',
  'owwwwwwwsso',
  'owwwwwwwsso',
  '.owwwwwsso.',
  '.oosssssoo.',
  '...ooooo...',
];
const COLORS: Record<string, string> = { o: '#dbe8e4', w: '#24494b', s: '#1a383b', d: '#0a1618' };

/** Decoration above the heading: a mouse with a glowing wheel, gone once the visitor scrolls. Hidden on touch screens, which have no wheel. */
export function ScrollHint() {
  const [used, setUsed] = useState(false);
  useEffect(() => {
    const check = () => setUsed(scrollY > 24);
    check();
    addEventListener('scroll', check, { passive: true });
    return () => removeEventListener('scroll', check);
  }, []);

  return (
    <div className="scroll-hint" data-used={used} aria-hidden="true">
      <svg viewBox="0 0 11 15" shapeRendering="crispEdges">
        {MOUSE.flatMap((row, y) => [...row].map((key, x) => COLORS[key] && <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={COLORS[key]} />))}
        <rect className="wheel" x="4" y="3" width="3" height="2" />
      </svg>
      Scroll
    </div>
  );
}
