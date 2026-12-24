'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useId, useState, useTransition } from 'react';
import { deleteRelease, publish, saveRelease, startFile } from '@/app/admin/products/[id]/updates/actions';
import { Download } from '@/components/Download';
import { Notes } from '@/components/Updates';
import { fileSize, PART, partsOf } from '@/content/files';
import type { AdminRelease } from '@/lib/releases';
import { Field } from './fields';
import { When } from './When';

const FAILED = 'That didn\'t work. Check your connection and try again.';

/** Sends a file piece by piece and gives back its id. A piece that fails is tried again, so a short break in the connection doesn't matter. */
async function send(product: string, file: File, progress: (percent: number) => void): Promise<string> {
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

/** Uploads a jar or zip as a new version, with what changed. */
export function ReleaseForm({ product, latest, free }: { product: string; latest?: string; free: boolean }) {
  const router = useRouter();
  const id = useId();
  const [file, setFile] = useState<File>();
  const [words, setWords] = useState({ version: '', notes: '' });
  const [sent, setSent] = useState<{ file: File; id: string }>();
  const [percent, setPercent] = useState<number>();
  const [problem, setProblem] = useState<string>();
  const busy = percent !== undefined;

  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [busy]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) return setProblem('Choose the jar or zip file first.');
    if (!words.version.trim()) return setProblem('Write the version number, such as 1.0.0.');
    if (latest && !words.notes.trim()) return setProblem('Write what changed, so players can see it.');
    setProblem(undefined);
    setPercent(0);
    try {
      // Kept when only the words were refused, so the file isn't sent twice.
      const upload = sent?.file === file ? sent.id : await send(product, file, setPercent);
      setSent({ file, id: upload });
      setPercent(100);
      const { problem } = await publish(product, upload, words);
      if (problem) setProblem(problem);
      else router.refresh();
    } catch (error) {
      // A thrown Error with our own words, or a request that never arrived.
      setProblem(error instanceof Error && !(error instanceof TypeError) && error.message ? error.message : FAILED);
    }
    setPercent(undefined);
  };

  return (
    <form className="editor" onSubmit={submit} noValidate>
      <section>
        <h2>{latest ? 'Publish an update' : 'Add the file'}</h2>
        <p>{latest ? `The latest version is ${latest}. ` : ''}{free ? 'This product is free, so anyone with an account can download it.' : 'Only customers who bought it can download it.'}</p>
        <div className="file-field photo-field">
          <input id={id} type="file" accept=".jar,.zip" disabled={busy} onChange={(event) => { setFile(event.target.files?.[0]); setProblem(undefined); }} />
          <label className="button quiet small" htmlFor={id}>{file ? 'Choose another file' : 'Choose jar or zip'}</label>
          <span>{file ? `${file.name}, ${fileSize(file.size)}` : 'Up to 500 MB'}</span>
        </div>
        <Field label="Version" placeholder={latest ? `Newer than ${latest}` : '1.0.0'} value={words.version} onChange={(version) => setWords((now) => ({ ...now, version }))} max={30} />
        <Field label={latest ? 'What changed' : 'What changed (optional for the first version)'} hint="One change per line. Players see this on the product page and in their client area." rows={5} value={words.notes} onChange={(notes) => setWords((now) => ({ ...now, notes }))} max={5000} />
        {busy && <progress max={100} value={percent} aria-label="Upload" />}
        {problem && <p className="field-error" role="alert">{problem}</p>}
        <button className="button" type="submit" disabled={busy}>{busy ? (percent < 100 ? `Uploading ${percent}%` : 'Publishing…') : latest ? 'Publish update' : 'Publish file'}</button>
      </section>
    </form>
  );
}

/** One version in the dashboard: correct its words, try its file, or delete it. */
export function ReleaseRow({ release, latest }: { release: AdminRelease; latest: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<'edit' | 'delete'>();
  const [words, setWords] = useState({ version: release.version, notes: release.notes });
  const [problem, setProblem] = useState<string>();
  const [busy, run] = useTransition();
  const act = (work: () => Promise<{ problem?: string }>) => run(async () => {
    const { problem } = await work().catch(() => ({ problem: FAILED }));
    setProblem(problem);
    if (problem) return;
    setMode(undefined);
    router.refresh();
  });
  const close = () => { setMode(undefined); setProblem(undefined); setWords({ version: release.version, notes: release.notes }); };

  return (
    <li>
      <div className="heading">
        <h3>{release.version} {latest && <span className="tag" data-tone="published">Latest</span>}</h3>
        <When at={release.at} />
      </div>
      <p className="release-file">{release.file}, {fileSize(release.size)}. Downloaded by {release.downloads} {release.downloads === 1 ? 'account' : 'accounts'}.</p>
      {mode === 'edit' ? (
        <form onSubmit={(event) => { event.preventDefault(); act(() => saveRelease(release.id, words)); }}>
          <Field label="Version" value={words.version} onChange={(version) => setWords((now) => ({ ...now, version }))} max={30} />
          <Field label="What changed" hint="One change per line." rows={5} value={words.notes} onChange={(notes) => setWords((now) => ({ ...now, notes }))} max={5000} />
          <div className="danger">
            <button className="button small" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
            <button className="button quiet small" type="button" disabled={busy} onClick={close}>Cancel</button>
          </div>
        </form>
      ) : <Notes text={release.notes} />}
      {mode === 'delete' && (
        <div className="danger">
          <p>Delete version {release.version} and its file for good? {latest ? 'Customers get the version before it again.' : 'Customers can no longer download it.'}</p>
          <button type="button" className="button small" disabled={busy} onClick={() => act(() => deleteRelease(release.id))}>Delete for good</button>
          <button type="button" className="button quiet small" disabled={busy} onClick={close}>Keep it</button>
        </div>
      )}
      {!mode && (
        <div className="danger">
          <Download release={release.id} label="Download" quiet />
          <button type="button" className="plain" onClick={() => setMode('edit')}>Edit text</button>
          <button type="button" className="plain" onClick={() => setMode('delete')}>Delete</button>
        </div>
      )}
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </li>
  );
}
