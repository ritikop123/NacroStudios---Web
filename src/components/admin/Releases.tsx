'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState, useTransition } from 'react';
import { deleteRelease, saveRelease } from '@/app/admin/products/[id]/updates/actions';
import { Download } from '@/components/Download';
import { Notes } from '@/components/Updates';
import { fileSize } from '@/content/files';
import type { AdminRelease } from '@/lib/releases';
import { Field } from './fields';
import { ReleaseFields, useRelease } from './NewRelease';
import { When } from './When';

const FAILED = 'That didn\'t work. Check your connection and try again.';

/** Uploads a jar or zip as a new version, with what changed. */
export function ReleaseForm({ product, latest, free }: { product: string; latest?: string; free: boolean }) {
  const router = useRouter();
  const release = useRelease(latest);
  const { busy, percent = 0 } = release;
  const [problem, setProblem] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const missing = release.missing();
    setProblem(missing);
    if (missing) return;
    const problem = await release.send(product);
    if (problem) setProblem(problem);
    else router.refresh();
  };

  return (
    <form className="editor" onSubmit={submit} noValidate>
      <section>
        <h2>{latest ? 'Publish an update' : 'Add the file'}</h2>
        <p>{latest ? `The latest version is ${latest}. ` : ''}{free ? 'This product is free, so anyone with an account can download it.' : 'Only customers who bought it can download it.'}</p>
        <ReleaseFields release={release} />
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
