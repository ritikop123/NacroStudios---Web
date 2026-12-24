'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { partsOf, updates } from '@/content/files';

/** Gets one piece, trying again when the connection drops. */
async function piece(address: string): Promise<Blob> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const answer = await fetch(address);
      if (answer.ok) return await answer.blob();
      if (answer.status < 500) throw new Error('refused', { cause: 'refused' });
    } catch (error) {
      if (attempt === 4 || (error as Error).cause === 'refused') throw error;
    }
    if (attempt === 4) throw new Error('failed');
    await new Promise((done) => setTimeout(done, attempt * 1500));
  }
}

/** Downloads one version. The browser puts the pieces together and then saves the file. */
export function Download({ release, label, quiet }: { release: string; label: string; quiet?: boolean }) {
  const router = useRouter();
  const [percent, setPercent] = useState<number>();
  const [problem, setProblem] = useState<string>();
  const busy = percent !== undefined;

  const start = async () => {
    setProblem(undefined);
    setPercent(0);
    try {
      const about = await fetch(`/downloads/${release}`);
      const { name, size, problem } = await about.json() as { name: string; size: number; problem?: string };
      if (problem) return setProblem(problem);
      const parts = new Array<Blob>(partsOf(size));
      let next = 0;
      let done = 0;
      // A few at a time is a lot faster than one by one.
      await Promise.all(Array.from({ length: Math.min(3, parts.length) }, async () => {
        while (next < parts.length) {
          const part = next;
          next += 1;
          parts[part] = await piece(`/downloads/${release}/${part}`);
          done += 1;
          setPercent(Math.floor((done / parts.length) * 100));
        }
      }));
      const file = new Blob(parts, { type: 'application/octet-stream' });
      if (file.size !== size) throw new Error('incomplete');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      router.refresh();
    } catch {
      setProblem('The download stopped. Check your connection and try again.');
    } finally {
      setPercent(undefined);
    }
  };

  return (
    <div className="download">
      <button type="button" className={`button small${quiet ? ' quiet' : ''}`} disabled={busy} onClick={start}>{busy ? updates.busy(percent) : label}</button>
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </div>
  );
}
