import { converted, levels } from '@/lib/converter/readme';
import type { Level, Report } from '@/lib/converter/types';

const shown = 200;

/** What was converted, skipped or missing. Everything from the pack is shown as plain text. */
export function ReportView({ report }: { report: Report }) {
  const groups = (Object.keys(levels) as Level[]).flatMap((level) => {
    const findings = report.findings.filter((finding) => finding.level === level);
    return findings.length ? [{ level, findings, count: findings.reduce((sum, { where }) => sum + Math.max(1, where.length), 0) }] : [];
  });
  return (
    <section className="report">
      <h2>Report</h2>
      <p>Converted {converted(report)}.{!groups.some(({ level }) => level === 'missing') && ' No files are missing.'}</p>
      {groups.map(({ level, findings, count }) => (
        <details key={level} className="change" data-level={level} open={level === 'error' || level === 'missing' || level === 'check'}>
          <summary><span>{levels[level]} <small>{count}</small></span></summary>
          {findings.map(({ text, where }) => (
            <div key={text}>
              {text !== levels[level] && <p>{text}</p>}
              <ul>
                {where.slice(0, shown).map((place) => <li key={place}>{place}</li>)}
                {where.length > shown && <li>And {where.length - shown} more, all listed in the README.txt.</li>}
              </ul>
            </div>
          ))}
        </details>
      ))}
    </section>
  );
}
