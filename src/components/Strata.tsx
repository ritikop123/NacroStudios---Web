import type { CSSProperties } from 'react';

const COLUMNS = 128;
const ROWS = 4;

const random = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/** A blocky edge where one layer of ground crumbles into the next. */
export function Strata({ from, to, seed }: { from: string; to: string; seed: number }) {
  let path = '';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      if (random(seed * 1000 + y * COLUMNS + x) < (y + 0.6) / ROWS) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return (
    <div className="strata" style={{ '--from': from, '--to': to } as CSSProperties} aria-hidden="true">
      <svg viewBox={`0 0 ${COLUMNS} ${ROWS}`} preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges">
        <path d={path} />
      </svg>
    </div>
  );
}
