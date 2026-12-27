'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { converter as say, crashed, packTypes, problems, supported } from '@/content/tools';
import { Converter, ConverterError } from '@/lib/converter/client';
import { idProblems, validMaterial, wornFindings } from '@/lib/converter/ids';
import { converted, installSteps } from '@/lib/converter/readme';
import type { Analysis, Emoji, Preview, Row, Shown } from '@/lib/converter/types';
import type { Built } from '@/lib/converter/worker';
import { DropZone } from './DropZone';
import { EmojiList } from './EmojiList';
import { ItemTable } from './ItemTable';
import { ReportView } from './ReportView';

type State =
  | { step: 'empty'; problem?: string }
  | { step: 'reading' }
  | { step: 'ready'; pack: Analysis };
type Download = Built & { url: string };

export function PackConverter() {
  const [state, setState] = useState<State>({ step: 'empty' });
  const [rows, setRows] = useState<Row[]>([]);
  const [emojis, setEmojis] = useState<Emoji[]>([]);
  const [name, setName] = useState('');
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<Download>();
  const worker = useRef<Converter>(undefined);
  const url = useRef<string>(undefined);
  const success = useRef<HTMLHeadingElement>(null);

  const forget = useCallback(() => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = undefined;
    setDone(undefined);
    setFailed(false);
  }, []);

  useEffect(() => {
    // A file that misses the box would otherwise open in the browser, and the work on this page would be gone.
    const stay = (event: DragEvent) => event.preventDefault();
    addEventListener('dragover', stay);
    addEventListener('drop', stay);
    return () => {
      removeEventListener('dragover', stay);
      removeEventListener('drop', stay);
      worker.current?.close();
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);
  useEffect(() => { if (done) success.current?.focus(); }, [done]);

  const open = async (file: File) => {
    worker.current?.close();
    const own = new Converter();
    worker.current = own;
    forget();
    setRights(false);
    setState({ step: 'reading' });
    try {
      const pack = await own.open(file);
      if (worker.current !== own) return;
      setRows(pack.rows);
      setEmojis(pack.emojis);
      setName(pack.name);
      setState({ step: 'ready', pack });
    } catch (error) {
      if (worker.current !== own) return;
      own.close();
      const { problem, detail } = error instanceof ConverterError ? error : { problem: 'crashed' as const, detail: '' };
      setState({ step: 'empty', problem: `${problem === 'crashed' ? crashed : problems[problem]}${detail ? ` (${detail})` : ''}` });
    }
  };
  const close = () => {
    worker.current?.close();
    worker.current = undefined;
    forget();
    setState({ step: 'empty' });
  };
  // What was downloaded no longer matches the table once something changes.
  const change = useCallback((next: (rows: Row[]) => Row[]) => { setRows(next); forget(); }, [forget]);
  const changeEmojis = useCallback((next: (emojis: Emoji[]) => Emoji[]) => { setEmojis(next); forget(); }, [forget]);
  const preview = useCallback((key: number, shown: Shown): Promise<Preview> => worker.current?.preview(key, shown).catch(() => ({ kind: 'none' as const })) ?? Promise.resolve({ kind: 'none' }), []);

  const wrong = useMemo(() => idProblems(rows).size + rows.filter((row) => row.keep && !validMaterial(row)).length, [rows]);
  const kept = [...rows, ...emojis].filter(({ keep }) => keep).length;

  const download = async () => {
    if (busy || !worker.current) return;
    setBusy(true);
    forget();
    try {
      const built = await worker.current.build(rows, emojis, name);
      url.current = URL.createObjectURL(built.blob);
      setDone({ ...built, url: url.current });
      const link = document.createElement('a');
      link.href = url.current;
      link.download = built.fileName;
      link.click();
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  if (state.step !== 'ready') {
    return (
      <>
        <section className="convert-top">
          <div className="wrap">
            <div>
              <h1>Pack Converter</h1>
              <p>{say.intro}</p>
              <p className="privacy">{say.privacy}</p>
            </div>
            <DropZone reading={state.step === 'reading'} problem={state.step === 'empty' ? state.problem : undefined} onFile={open} />
          </div>
        </section>
        <section className="listings">
          <div className="wrap supported">
            <h2>What you can convert</h2>
            <dl>
              {supported.map(({ title, text }) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
            </dl>
          </div>
        </section>
      </>
    );
  }

  const { pack } = state;
  const report = done?.report ?? { ...pack.report, findings: [...pack.report.findings, ...wornFindings(rows)] };
  const reason = !kept && !pack.report.converted.recipes && !pack.menu ? 'Keep at least one thing to download the pack.' : wrong ? `Fix the ${wrong === 1 ? 'item' : `${wrong} items`} marked in the table first.` : !rights ? 'Tick the box above to download the pack.' : '';
  return (
    <>
      <section className="convert-top opened">
        <div className="wrap">
          <div>
            <h1>{pack.name}</h1>
            <p role="status">{packTypes[pack.type]}: {converted(pack.report)}.</p>
          </div>
          <button type="button" className="button quiet" onClick={close}>Choose another pack</button>
        </div>
      </section>
      <div className="listings convert">
        <div className="wrap">
          {rows.length > 0 && <ItemTable rows={rows} pack={pack} preview={preview} onChange={change} />}
          {emojis.length > 0 && <EmojiList emojis={emojis} preview={preview} onChange={changeEmojis} />}
          <section className="finish">
            <h2>Download</h2>
            <label className="named">
              Pack name
              <input value={name} maxLength={60} spellCheck={false} onChange={(event) => { setName(event.target.value); forget(); }} />
            </label>
            <label className="tick">
              <input type="checkbox" checked={rights} onChange={(event) => setRights(event.target.checked)} />
              {say.rights}
            </label>
            <button type="button" className="button" disabled={Boolean(reason) || busy} aria-describedby="why-not" onClick={download}>{busy ? 'Building your zip…' : 'Download for NacroPacks'}</button>
            <p id="why-not" className="why">{reason}</p>
            {failed && <p className="field-error" role="alert">The zip couldn’t be made. One of the files in the pack may be damaged.</p>}
          </section>
          {done && (
            <section className="success">
              <h2 ref={success} tabIndex={-1}>Your pack is ready</h2>
              <p>The download has started. If it didn’t, <a href={done.url} download={done.fileName}>save {done.fileName}</a>.</p>
              <ol>{installSteps(done.first).map((step) => <li key={step}>{step}</li>)}</ol>
              <p>These steps and the report are also in the README.txt inside the zip.</p>
            </section>
          )}
          <ReportView report={report} />
        </div>
      </div>
    </>
  );
}
