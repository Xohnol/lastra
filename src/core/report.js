import { SOURCES } from './sources.js';
import { certificateState } from './certs.js';
import { displayName } from './domain.js';
import { formatDate } from '../text/index.js';

/** Counts shown at the top of the map and of the report. */
export function totals(scan) {
  const now = new Date(scan.date);
  return {
    names: scan.names.filter((n) => n.state === 'live').length,
    servers: scan.addresses.length,
    networks: scan.networks.length,
    certs: scan.certs.filter((c) => !c.revoked && certificateState(c, now) !== 'expired').length,
  };
}

/** The text of one item of a finding, with its date when it has one. */
export const itemText = (item, t) => (item.date ? `${displayName(item.text)} (${formatDate(item.date, t)})` : displayName(item.text));

const ITEMS_SHOWN = 20;

/** The report as Markdown, ready to paste in an email, a ticket or a chat. */
export function toMarkdown(scan, t) {
  const count = totals(scan);
  const level = (l) => scan.findings.filter((f) => f.level === l);
  const lines = [
    `# ${t.report.title}: ${displayName(scan.domain)}`,
    '',
    `${formatDate(scan.date, t)} · ${Object.entries(count).map(([k, n]) => `${n} ${t.map.counts[k](n)}`).join(' · ')}`,
    '',
    t.report.summary(level('high').length, level('medium').length),
  ];
  if (scan.demo) lines.push('', `_${t.map.example}_`);

  for (const l of ['high', 'medium', 'info']) {
    if (!level(l).length) continue;
    lines.push('', `## ${t.report.levels[l]}`);
    for (const finding of level(l)) {
      const text = t.findings[finding.id];
      lines.push('', `### ${text.title(finding.params)}`, '', text.why(finding.params), '', `**${t.report.fix}:** ${text.fix(finding.params)}`, '');
      for (const item of finding.items.slice(0, ITEMS_SHOWN)) {
        const { name } = SOURCES[item.source];
        // The invented example has no page to open.
        lines.push(`- ${code(itemText(item, t))} (${scan.demo ? name : `[${name}](${item.url})`})`);
      }
      const rest = finding.items.length - ITEMS_SHOWN;
      if (rest > 0) lines.push(`- ${t.report.rest(rest)}`);
    }
  }
  if (level('ok').length) {
    lines.push('', `## ${t.report.levels.ok}`, '', ...level('ok').map((f) => `- ${t.findings[f.id].title(f.params)}`));
  }
  lines.push('', `## ${t.tables.sources}`, '');
  for (const [id, source] of Object.entries(scan.sources)) {
    lines.push(`- [${SOURCES[id].name}](${SOURCES[id].page}): ${sourceOutcome(source, t)}`);
  }
  lines.push('', ...leftOut(scan, t), t.report.limits, '');
  return lines.join('\n');
}

/** What the limits left out: a cut must never look like a complete answer. */
export const leftOut = ({ skipped }, t) => [
  skipped.names && t.tables.skippedNames(skipped.names),
  skipped.addresses && t.tables.skippedAddresses(skipped.addresses),
  skipped.certs && t.tables.skippedCerts,
].filter(Boolean);

/** "Letta, 12 risultati" or "Non letta: è fuori servizio". */
export function sourceOutcome(source, t) {
  const state = t.sources.states[source.state];
  if (source.error) return `${state}: ${t.sources.errors[source.error]}`;
  return source.count ? `${state}, ${t.sources.count(source.count)}` : state;
}

// Records are written by strangers: inside code marks they cannot become links or formatting.
function code(text) {
  const flat = text.replace(/\s+/g, ' ');
  const longest = Math.max(0, ...(flat.match(/`+/g) ?? []).map((run) => run.length));
  const mark = '`'.repeat(longest + 1);
  const pad = flat.startsWith('`') || flat.endsWith('`') ? ' ' : '';
  return `${mark}${pad}${flat}${pad}${mark}`;
}
