'use client';

import { useEffect, useId, useState } from 'react';
import { publish, startFile } from '@/app/admin/products/[id]/updates/actions';
import { fileSize, PART, partsOf } from '@/content/files';
import { Field } from './fields';

/** Sends a file piece by piece and gives back its id. A piece that fails is tried again, so a short break in the connection doesn't matter. */
async function sendFile(product: string, file: File, progress: (percent: number) => void): Promise<string> {
  const started = await startFile(product, file.name, file.size);
  if ('problem' in started) throw new Error(started.problem);
  const parts = partsOf(file.size);
  let done = 0;
  const piece = async (part: number) => {
    for (let attempt = 1; ; attempt += 1) {
      const answer = await fetch(`/admin/files/${started.id}/${part}`, { method: 'PUT', body: file.slice(part * PART, (part + 1) * PART) }).catch(() => undefined);
      if (answer?.ok) break;
      if (attempt === 4 || (answer && answer.status < 500)) {
        const { problem } = await answer?.json().catch(() => ({})) as { problem?: string } ?? {};
        throw new Error(problem ?? 'The upload stopped. Check your connection and press the button again.');
      }
      await new Promise((again) => setTimeout(again, attempt * 1500));
    }
    done += 1;
    progress(Math.floor((done / parts) * 100));
  };
  // The first one shows whether it is a jar or zip at all. Then a few at a time, which is a lot faster than one by one.
  await piece(0);
  let next = 1;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < parts) {
      const part = next;
      next += 1;
      await piece(part);
    }
  }));
  return started.id;
}

/** A new version being filled in: its file, number and what changed. `latest` is the version it follows, if any. */
export function useRelease(latest?: string) {
  const [file, setFile] = useState<File>();
  const [words, setWords] = useState({ version: '', notes: '' });
  const [sent, setSent] = useState<{ file: File; id: string }>();
  const [percent, setPercent] = useState<number>();
  const busy = percent !== undefined;

  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [busy]);

  /** What still has to be filled in, if anything. */
  const missing = () => (!file ? 'Choose the jar or zip file first.'
    : !words.version.trim() ? 'Write the version number of the file, such as 1.0.0.'
    : latest && !words.notes.trim() ? 'Write what changed in the new file, so players can see it.' : undefined);

  /** Uploads the file and puts it online. Gives back a problem, or nothing when it worked. */
  const send = async (product: string): Promise<string | undefined> => {
    if (!file) return missing();
    setPercent(0);
    try {
      // Kept when only the words were refused, so the file isn't sent twice.
      const upload = sent?.file === file ? sent.id : await sendFile(product, file, setPercent);
      setSent({ file, id: upload });
      setPercent(100);
      const { problem } = await publish(product, upload, words);
      if (problem) return problem;
      setFile(undefined);
      setWords({ version: '', notes: '' });
    } catch (error) {
      // A thrown Error with our own words, or a request that never arrived.
      return error instanceof Error && !(error instanceof TypeError) && error.message ? error.message : 'That didn\'t work. Check your connection and try again.';
    } finally {
      setPercent(undefined);
    }
  };

  return { latest, file, setFile, words, setWords, percent, busy, missing, send };
}
export type NewRelease = ReturnType<typeof useRelease>;

export function ReleaseFields({ release: { latest, file, setFile, words, setWords, percent, busy }, onChange }: { release: NewRelease; onChange?: () => void }) {
  const id = useId();
  const set = (name: 'version' | 'notes') => (value: string) => { setWords((now) => ({ ...now, [name]: value })); onChange?.(); };
  return (
    <>
      <div className="photo-field file-field">
        <input id={id} type="file" accept=".jar,.zip" disabled={busy} onChange={(event) => { const chosen = event.target.files?.[0]; event.target.value = ''; if (chosen) { setFile(chosen); onChange?.(); } }} />
        <label className="button quiet small" htmlFor={id}>{file ? 'Choose another file' : 'Choose jar or zip'}</label>
        <span>{file ? `${file.name}, ${fileSize(file.size)}` : 'Up to 500 MB'}</span>
        {file && !busy && <button type="button" className="plain" onClick={() => { setFile(undefined); onChange?.(); }}>Remove</button>}
      </div>
      <Field label="File version" placeholder={latest ? `Newer than ${latest}` : '1.0.0'} value={words.version} onChange={set('version')} max={30} />
      <Field label={latest ? 'What changed' : 'What changed (optional for the first version)'} hint="One change per line. Players see this on the product page and in their client area." rows={latest ? 5 : 3} value={words.notes} onChange={set('notes')} max={5000} />
      {busy && <progress max={100} value={percent} aria-label="Upload" />}
    </>
  );
}
