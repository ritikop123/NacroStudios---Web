import type { Level, Report } from './types';

export const levels: Record<Level, string> = {
  error: 'Files with mistakes',
  missing: 'Missing',
  check: 'Check this one',
  warning: 'Good to know',
  skipped: 'Skipped',
};

const many = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
export const converted = ({ converted: { items, glyphs, recipes, models, textures } }: Report) =>
  [many(items, 'item'), glyphs && many(glyphs, 'glyph'), recipes && many(recipes, 'recipe'), many(models, 'model'), many(textures, 'texture')].filter(Boolean).join(', ');

/** The same steps as on the page. */
export const installSteps = (item: string) => [
  'Unzip this into plugins/NacroPacks.',
  'Restart the server. Java players are ready.',
  'For Bedrock players (Geyser), wait until the console says the Bedrock pack is compiled, then restart once more.',
  `Test with /nacropacks give ${item} 1`,
  'To see every item, use /nacropacks inv',
];

export function readme(pack: string, item: string, report: Report) {
  const lines = [`${pack} for NacroPacks`, '', 'HOW TO INSTALL', ...installSteps(item).map((step, i) => `${i + 1}. ${step}`), '', 'REPORT', `Converted: ${converted(report)}`];
  for (const level of Object.keys(levels) as Level[]) {
    const findings = report.findings.filter((finding) => finding.level === level);
    if (!findings.length) continue;
    lines.push('', levels[level].toUpperCase());
    for (const { text, where } of findings) lines.push(...text === levels[level] ? [] : [`${text}:`], ...where.map((place) => `  - ${place}`));
  }
  // Windows opens this in Notepad.
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`.replaceAll('\n', '\r\n');
}
