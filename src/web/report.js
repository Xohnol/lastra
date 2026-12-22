import { h, s, link } from './dom.js';
import { pencilCircle, pencilLine } from './bones.js';
import { SOURCES } from '../core/sources.js';
import { dnsLink } from '../core/dns.js';
import { itemText } from '../core/report.js';

const EVIDENCE_SHOWN = 4;

/** Every fact is followed by its source. The invented example has no page to open. */
export const sourceTag = (item, scan) =>
  h('span', { class: 'source' }, scan.demo ? SOURCES[item.source].name : link(item.url, SOURCES[item.source].name));

/** Where a name was seen. Cert Spotter has no page for a single name. */
export function nameSources({ name, seenIn }, scan) {
  const page = { dns: dnsLink(name, 'A'), certspotter: null, crtsh: `https://crt.sh/?q=${encodeURIComponent(name)}` };
  return seenIn.map((id, i) => [i > 0 && ', ', scan.demo ? SOURCES[id].name : link(page[id], SOURCES[id].name)]);
}

const levelMark = (level) => {
  const box = { x: 9, y: 8, width: 14, height: 12 };
  const shapes = {
    high: () => pencilCircle(box, 2),
    medium: () => pencilLine({ x: 4, y: 6, width: 22, height: 12 }, 1),
    info: () => s('circle', { class: 'dot', cx: 16, cy: 14, r: 3.5 }),
    ok: () => s('path', { class: 'tick', d: 'M7 14.5l6 6L25 7.5' }),
  };
  return s('svg', { class: 'level', viewBox: '0 0 32 28', 'aria-hidden': 'true' }, shapes[level]());
};

export function renderReport(scan, t, { open, actions }) {
  const at = (level) => scan.findings.filter((f) => f.level === level);
  return h('section', { class: 'report wrap', id: 'report' },
    h('header', null,
      h('h2', null, t.report.title),
      h('p', { class: 'verdict' }, t.report.summary(at('high').length, at('medium').length)),
      h('div', { class: 'actions' }, actions),
    ),
    ['high', 'medium', 'info'].map((level) => at(level).length > 0 && h('section', { class: `group ${level}` },
      h('h3', null, levelMark(level), t.report.levels[level]),
      at(level).map((finding) => findingRow(finding, scan, t, open, level === 'info')),
    )),
    at('ok').length > 0 && h('section', { class: 'group ok' },
      h('h3', null, levelMark('ok'), t.report.levels.ok),
      h('ul', null, at('ok').map((f) => h('li', null, t.findings[f.id].title(f.params)))),
    ),
    h('p', { class: 'limits' }, t.report.limits),
  );
}

/** `folded` findings show only their title until someone wants to know more. */
function findingRow({ id, params, items }, scan, t, open, folded) {
  const text = t.findings[id];
  const evidence = (item) => h('li', null,
    item.refs.length ? h('button', { type: 'button', class: 'word', onclick: () => open(item.refs[0]) }, itemText(item, t)) : itemText(item, t),
    ' ', sourceTag(item, scan),
  );
  const list = h('ul', { class: 'evidence' }, items.slice(0, EVIDENCE_SHOWN).map(evidence));
  const rest = items.length - EVIDENCE_SHOWN;
  if (rest > 0) {
    const more = h('button', { type: 'button', class: 'more', onclick: () => list.replaceChildren(...items.map(evidence)) }, t.report.show(rest));
    list.append(h('li', null, more));
  }
  const title = h('h4', null, text.title(params));
  const body = h('div', null,
    !folded && title,
    h('p', null, text.why(params)),
    h('p', null, h('strong', null, `${t.report.fix}. `), text.fix(params)),
  );
  return folded
    ? h('details', { id: `about-${id}` }, h('summary', null, title), h('div', { class: 'finding' }, body, list))
    : h('article', { id: `about-${id}`, class: 'finding' }, body, list);
}
