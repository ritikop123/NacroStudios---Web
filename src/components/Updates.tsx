import type { ReactNode } from 'react';
import { type Release, updates } from '@/content/files';

const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

/** What changed: one line per change, with or without a dash in front. */
export function Notes({ text }: { text: string }) {
  const lines = text.split('\n').map((line) => line.replace(/^\s*[-*•]\s+/, '').trim()).filter(Boolean);
  return lines.length ? <ul className="notes">{lines.map((line, i) => <li key={i}>{line}</li>)}</ul> : <p className="notes">{updates.first}</p>;
}

/** One version with its date and what changed. */
export function Version({ release, latest, children }: { release: Release; latest?: boolean; children?: ReactNode }) {
  return (
    <div className="version">
      <h3>{release.version} {latest && <span className="tag" data-tone="paid">{updates.latest}</span>}</h3>
      <time dateTime={release.at.toISOString()}>{day.format(release.at)}</time>
      <Notes text={release.notes} />
      {children}
    </div>
  );
}

/** Every version on a product's page. The older ones stay folded away. */
export function Updates({ releases }: { releases: Release[] }) {
  const [latest, ...older] = releases;
  return latest && (
    <section className="updates" aria-labelledby="updates">
      <h2 id="updates">{updates.title}</h2>
      <Version release={latest} latest />
      {older.length > 0 && (
        <details className="change">
          <summary>{updates.older} ({older.length})</summary>
          {older.map((release) => <Version key={release.id} release={release} />)}
        </details>
      )}
    </section>
  );
}
