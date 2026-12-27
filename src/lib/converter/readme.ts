import type { First, Level, Report } from './types';

export const levels: Record<Level, string> = {
  error: 'Files with mistakes',
  missing: 'Missing',
  check: 'Check this one',
  warning: 'Good to know',
  skipped: 'Skipped',
};

const many = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
export const converted = ({ converted: { items, glyphs, recipes, models, textures } }: Report) =>
  [(items > 0 || !glyphs && models > 0) && many(items, 'item'), glyphs && many(glyphs, 'glyph'), recipes && many(recipes, 'recipe'), models > 0 && many(models, 'model'), many(textures, 'texture')].filter(Boolean).join(', ');

/** The same steps as on the page. */
export const installSteps = ({ item, tooltip, emoji, menu }: First) => [
  'Unzip this into plugins/NacroPacks.',
  'Restart the server. Java players are ready.',
  'For Bedrock players (Geyser), wait until the console says the Bedrock pack is compiled, then restart once more.',
  ...item ? [`Test with /nacropacks give ${item} 1`, 'To see every item, use /nacropacks inv'] : [],
  ...emoji ? [`Type ${emoji.typed} in chat to test the emojis`] : [],
  ...emoji?.permission ? [`Players need a permission for each emoji. For ${emoji.typed} it is ${emoji.permission}`] : [],
  ...menu ? ['Press Esc in the game to see the menu'] : [],
  ...tooltip ? [`To use the tooltip on another item, add this under Components in its config: tooltip_style: ${tooltip}`] : [],
];

export function readme(pack: string, first: First, report: Report) {
  const lines = [`${pack} for NacroPacks`, '', 'HOW TO INSTALL', ...installSteps(first).map((step, i) => `${i + 1}. ${step}`), '', 'REPORT', `Converted: ${converted(report)}`];
  for (const level of Object.keys(levels) as Level[]) {
    const findings = report.findings.filter((finding) => finding.level === level);
    if (!findings.length) continue;
    lines.push('', levels[level].toUpperCase());
    for (const { text, where } of findings) lines.push(...text === levels[level] ? [] : [`${text}:`], ...where.map((place) => `  - ${place}`));
  }
  // Windows opens this in Notepad.
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`.replaceAll('\n', '\r\n');
}
