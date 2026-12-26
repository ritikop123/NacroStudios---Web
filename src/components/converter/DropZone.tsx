'use client';

import { type DragEvent, useState } from 'react';
import { converter as say } from '@/content/tools';

export function DropZone({ reading, problem, onFile }: { reading: boolean; problem?: string; onFile: (file: File) => void }) {
  const [over, setOver] = useState(false);
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const file = event.dataTransfer.files[0];
    if (file && !reading) onFile(file);
  };
  return (
    <div>
      <label className="drop" data-over={over} data-busy={reading} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <input
          type="file" accept=".zip,.rar" disabled={reading} aria-describedby="drop-limits"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // So the same file can be chosen again.
            event.target.value = '';
            if (file) onFile(file);
          }}
        />
        <strong role="status">{reading ? say.reading : over ? say.over : say.drop}</strong>
        <span className="button">{say.choose}</span>
        <small id="drop-limits">{say.limits}</small>
      </label>
      {problem && <p className="drop-problem" role="alert">{problem}</p>}
    </div>
  );
}
