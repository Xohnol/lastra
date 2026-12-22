import { h, link, whole } from './dom.js';
import { nameSources, sourceTag } from './report.js';
import { SOURCES } from '../core/sources.js';
import { certificateIndex } from '../core/certs.js';
import { displayName } from '../core/domain.js';
import { isV4 } from '../core/ip.js';
import { sourceOutcome } from '../core/report.js';
import { formatDate } from '../text/index.js';

const PAGE = { names: 30, certs: 10 };
const PHONE = matchMedia('(max-width: 640px)');

/** A table whose cells carry their column name, so on a phone each row can become a list. */
const table = (columns, rows) => h('table', null,
  h('thead', null, h('tr', null, columns.map((c) => h('th', { scope: 'col' }, c)))),
  h('tbody', null, rows.map((cells) => h('tr', null, cells.map((cell, i) => h('td', { data: { label: columns[i] } }, cell))))),
);

/** Shows a page of rows at a time: some domains have thousands. */
function paged(columns, rows, size, t) {
  const box = h('div', { class: 'paged' });
  const page = PHONE.matches ? Math.ceil(size / 3) : size;
  let shown = rows.length <= page * 1.5 ? rows.length : page;
  const draw = () => box.replaceChildren(
    table(columns, rows.slice(0, shown).map((make) => make())),
    ...(rows.length > shown ? [h('button', { type: 'button', class: 'more', onclick: () => { shown += page * 5; draw(); } }, `${t.tables.more} (${rows.length - shown})`)] : []),
  );
  draw();
  return box;
}

export function renderNames(scan, t, { open }) {
  const T = t.tables;
  const covering = certificateIndex(scan.certs);
  const networkOf = new Map(scan.addresses.map((a) => [a.ip, scan.networks.find((n) => n.asn === a.asn)?.name]));

  const row = (n) => () => {
    const cert = covering(n.name);
    return [
      h('button', { type: 'button', class: 'word', onclick: () => open(`name:${n.name}`) }, displayName(n.name)),
      h('span', { class: `state ${n.state}` }, t.nameStates[n.state]),
      n.addresses.map((ip, i) => [i > 0 && ', ', isV4(ip) ? whole(ip) : ip]),
      networkOf.get(n.addresses[0]) ?? '',
      cert && whole(formatDate(cert.to, t)),
      nameSources(n, scan),
    ];
  };
  const columns = [T.name, T.state, T.address, T.network, T.certificate, T.source];
  const list = h('div');
  const show = (filter = '') => {
    const text = filter.trim().toLowerCase();
    const rows = scan.names.filter((n) => !text || n.name.includes(text) || displayName(n.name).includes(text) || t.nameStates[n.state].includes(text));
    list.replaceChildren(rows.length ? paged(columns, rows.map(row), PAGE.names, t) : h('p', { class: 'quiet' }, T.noMatch));
  };
  show();
  return h('section', { class: 'wrap block', id: 'names' },
    h('header', null,
      h('h2', null, T.names),
      scan.names.length > 8 && h('input', { type: 'search', id: 'filter', 'aria-label': T.filter, placeholder: T.filter, oninput: (e) => show(e.target.value) }),
    ),
    scan.skipped.names > 0 && h('p', { class: 'quiet' }, T.skippedNames(scan.skipped.names)),
    scan.skipped.addresses > 0 && h('p', { class: 'quiet' }, T.skippedAddresses(scan.skipped.addresses)),
    list,
  );
}

export function renderCerts(scan, t) {
  const T = t.tables;
  if (!scan.certs.length) return null;
  const rows = scan.certs.map((c) => () => [
    c.issuer,
    c.names.slice(0, 4).map(displayName).join(', ') + (c.names.length > 4 ? `, ${t.map.more(c.names.length - 4)}` : ''),
    whole(formatDate(c.from, t)),
    whole(formatDate(c.to, t)),
    sourceTag({ source: c.seenIn[0], url: c.url }, scan),
  ]);
  return h('section', { class: 'wrap block', id: 'certificates' },
    h('header', null, h('h2', null, T.certs)),
    scan.skipped.certs && h('p', { class: 'quiet' }, T.skippedCerts),
    paged([T.issuer, T.covers, T.from, T.to, T.source], rows, PAGE.certs, t),
  );
}

export function renderSources(scan, t) {
  const T = t.tables;
  return h('section', { class: 'wrap block', id: 'sources' },
    h('header', null, h('h2', null, T.sources)),
    table([T.source, T.gives, T.outcome], Object.entries(SOURCES).map(([id, { name, page }]) => [
      link(page, name), [t.sources.gives[id], t.sources.terms[id]].filter(Boolean).join('. '), sourceOutcome(scan.sources[id], t),
    ])),
  );
}
