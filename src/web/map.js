import { h, s } from './dom.js';
import { drawBones, pencilCircle, pencilLine } from './bones.js';
import { PORTS } from '../core/catalog.js';
import { displayName, shortName } from '../core/domain.js';
import { isPrivate } from '../core/ip.js';
import { certificateState } from '../core/certs.js';
import { formatDate } from '../text/index.js';

const SHOWN = { networks: 7, servers: 4, ports: 7, names: 8, services: 8, others: 6 };

/**
 * The map: a spine with one rib per service on the left and one per network on
 * the right. The words are ordinary HTML; `draw` adds the bones behind them
 * once the browser has placed the words.
 */
export function renderMap(scan, t, { open, allNetworks, toggleNetworks }) {
  const marks = marksOf(scan);
  const tools = { scan, t, open, mark: (ref) => marks.get(ref) };
  const groups = networkGroups(scan);
  const shown = allNetworks ? groups : cut(groups, SHOWN.networks, (g) => g.servers.some((x) => isUrgent(x, tools)));
  const lost = scan.names.filter((n) => ['dangling', 'private', 'silent', 'gone'].includes(n.state));

  const bones = s('svg', { class: 'bones', 'aria-hidden': 'true' });
  const spine = h('div', { class: 'axis' });
  const cage = h('div', { class: 'cage' },
    bones,
    h('div', { class: 'side left' }, h('h2', null, t.map.left), leftCards(tools)),
    spine,
    h('div', { class: 'side right' },
      h('h2', null, t.map.right),
      shown.map((group) => networkCard(group, tools)),
      (allNetworks || shown.length < groups.length) &&
        h('button', { class: 'more', type: 'button', onclick: toggleNetworks }, allNetworks ? t.map.lessNetworks : t.map.moreNetworks(groups.length - shown.length)),
      scan.ready && !groups.length && h('p', { class: 'quiet' }, t.map.nothing),
      lost.length > 0 && lostCard(lost, tools),
    ),
  );
  cage.draw = () => draw(cage, spine, bones);
  return cage;
}

function draw(cage, axis, bones) {
  const frame = cage.getBoundingClientRect();
  if (!frame.width) return;
  const box = (element) => {
    const r = element.getBoundingClientRect();
    return { x: r.x - frame.x, y: r.y - frame.y, width: r.width, height: r.height };
  };
  const line = box(axis);
  const spine = line.x + line.width / 2;
  const size = Math.min(Math.max(line.width * 0.16, 24), 46);
  const targets = [...cage.querySelectorAll('[data-rib]')].map((label) => {
    const r = box(label);
    const left = r.x + r.width / 2 < spine;
    return { x: left ? r.x + r.width + 8 : r.x - 8, y: r.y + r.height / 2, dots: Number(label.dataset.rib), faint: label.dataset.faint === '' };
  });
  bones.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`);
  bones.replaceChildren(
    ...drawBones({ height: frame.height, spine, size, targets }),
    s('g', { class: 'marks' }, [...cage.querySelectorAll('[data-mark]')].map((word, i) => (word.dataset.mark === 'high' ? pencilCircle : pencilLine)(box(word), i))),
  );
}

/** The strongest finding on each part of the map: ref → 'high' or 'medium'. */
function marksOf(scan) {
  const marks = new Map();
  for (const { level, items } of scan.findings) {
    if (level !== 'high' && level !== 'medium') continue;
    for (const item of items) {
      for (const ref of item.port ? [`port:${item.refs[0]}:${item.port}`] : item.cves ? [`cves:${item.refs[0]}`] : item.refs) {
        if (!marks.has(ref)) marks.set(ref, level);
      }
    }
  }
  return marks;
}

/**
 * Names grouped by network, then by the addresses they share there. A name with
 * addresses in two networks appears in both.
 */
export function networkGroups(scan) {
  const known = new Map(scan.addresses.map((a) => [a.ip, a]));
  const networks = new Map(scan.networks.map((n) => [n.asn, n]));
  const groups = new Map();
  for (const name of scan.names) {
    if (name.state !== 'live') continue;
    const places = Map.groupBy(name.addresses.filter((ip) => !isPrivate(ip)), (ip) => known.get(ip)?.asn ?? null);
    for (const [asn, ips] of places) {
      if (!groups.has(asn)) groups.set(asn, { network: networks.get(asn) ?? null, servers: new Map(), names: 0 });
      const group = groups.get(asn);
      const key = [...ips].sort().join(' ');
      if (!group.servers.has(key)) group.servers.set(key, { ips, addresses: ips.map((ip) => known.get(ip)).filter(Boolean), names: [] });
      group.servers.get(key).names.push(name);
      group.names++;
    }
  }
  return [...groups.values()]
    .map((g) => ({ ...g, servers: [...g.servers.values()].sort((a, b) => b.names.length - a.names.length) }))
    .sort((a, b) => b.names - a.names);
}

// A red circle must never be hidden: whatever is cut from the map, the most serious marks stay.
const RANK = { high: 0, medium: 1 };
const byMark = (items, refOf, mark) => [...items].sort((a, b) => (RANK[mark(refOf(a))] ?? 2) - (RANK[mark(refOf(b))] ?? 2));
const cut = (items, limit, urgent) => items.filter((item, i) => i < limit || urgent(item));

/**
 * What one row says about a group of addresses: the address with the most
 * serious mark, the ports open on any of them, and where flaws are known.
 * Servers run by a supplier show nothing of this: they are not ours to judge.
 */
export function faceOf({ ips, addresses, names }, mark) {
  const supplier = names.every((n) => n.supplier) ? names[0].supplier : null;
  const [ip] = byMark(ips, (x) => `ip:${x}`, mark);
  const own = supplier ? [] : addresses.filter((a) => a.seen && !a.edge);
  const open = own.flatMap((a) => a.seen.ports.map((port) => ({ port, ref: `ip:${a.ip}`, level: mark(`port:ip:${a.ip}:${port}`) })));
  const ports = [...Map.groupBy(open, (x) => x.port).values()]
    .map((same) => same.find((x) => x.level) ?? same[0])
    .sort((a, b) => a.port - b.port);
  const [flawed] = byMark(own.filter((a) => mark(`cves:ip:${a.ip}`)), (a) => `cves:ip:${a.ip}`, mark);
  return { ip, supplier, ports, flaws: flawed ? { ref: `ip:${flawed.ip}`, level: mark(`cves:ip:${flawed.ip}`) } : null };
}

function isUrgent(server, { mark }) {
  const { ip, ports, flaws } = faceOf(server, mark);
  return [mark(`ip:${ip}`), flaws?.level, ...ports.map((p) => p.level), ...server.names.map((n) => mark(`name:${n.name}`))].includes('high');
}

const word = (label, ref, { open, mark }, props = {}) =>
  h('button', { type: 'button', class: 'word', 'data-mark': mark(ref), onclick: () => open(ref), ...props }, label);

const nameWord = (name, tools) =>
  word(displayName(shortName(name.name, tools.scan.domain) || name.name), `name:${name.name}`, tools, { title: displayName(name.name) });

/** A list that shows the first words and says how many are left. */
function words(items, limit, render, ref, { t, open }) {
  // Hiding a single word would save no room.
  const shown = items.length > limit + 1 ? limit : items.length;
  return h('p', { class: 'words' },
    items.slice(0, shown).map((item) => [render(item), ' ']),
    shown < items.length && h('button', { type: 'button', class: 'more', onclick: () => open(ref) }, t.map.more(items.length - shown)),
  );
}

function networkCard({ network, servers, names }, tools) {
  const { scan, t, open } = tools;
  const ref = `net:${network?.asn ?? ''}`;
  const shown = cut(servers, SHOWN.servers, (x) => isUrgent(x, tools));
  const rest = servers.length - shown.length;
  const edge = servers.every((x) => x.addresses[0]?.edge) && servers[0].addresses[0].edge;
  return h('section', { class: 'card' },
    h('h3', { 'data-rib': names },
      h('button', { type: 'button', class: 'word', onclick: () => open(ref) }, network?.name ?? (scan.ready ? t.map.unknownNetwork : t.map.readingNetwork))),
    edge && h('p', { class: 'quiet' }, t.map.behind(edge)),
    shown.map((server) => serverRow(server, tools)),
    rest > 0 && h('button', { type: 'button', class: 'more', onclick: () => open(ref) }, `${t.map.more(rest)} ${t.map.counts.servers(rest)}`),
  );
}

function serverRow(server, tools) {
  const { t, open, mark } = tools;
  const { ips, names } = server;
  const { ip, supplier, ports, flaws } = faceOf(server, mark);
  const ref = `ip:${ip}`;
  const shown = cut(ports, SHOWN.ports, (p) => p.level);
  return h('div', { class: 'server' },
    h('p', { class: 'address' },
      word(ip, ref, tools),
      ips.length > 1 && h('span', { class: 'quiet' }, ` +${ips.length - 1}`),
      supplier && h('span', { class: 'quiet' }, ` ${t.map.managed} ${supplier.name}`),
      shown.map((p) => [' ', word(PORTS[p.port]?.risk ? PORTS[p.port].name : String(p.port), p.ref, tools, { class: 'word port', 'data-mark': p.level })]),
      shown.length < ports.length && [' ', h('button', { type: 'button', class: 'more port', onclick: () => open(ref) }, `+${ports.length - shown.length}`)],
      flaws && [' ', word(t.marks.cves, flaws.ref, tools, { class: 'word port', 'data-mark': flaws.level })],
    ),
    words(byMark(names, (n) => `name:${n.name}`, mark), SHOWN.names, (n) => nameWord(n, tools), ref, tools),
  );
}

function lostCard(names, tools) {
  const { t, open, mark } = tools;
  const row = (state) => {
    const list = byMark(names.filter((n) => n.state === state), (n) => `name:${n.name}`, mark);
    return list.length > 0 && h('div', { class: 'server' }, h('p', { class: 'quiet' }, t.map.lost[state]), words(list, SHOWN.names, (n) => nameWord(n, tools), 'card:lost', tools));
  };
  return h('section', { class: 'card' },
    h('h3', { 'data-rib': names.length, 'data-faint': '' }, h('button', { type: 'button', class: 'word', onclick: () => open('card:lost') }, t.cards.lost)),
    ['dangling', 'private', 'silent', 'gone'].map(row),
  );
}

function leftCards(tools) {
  const { scan, t, open, mark } = tools;
  const { registry, dns, sources } = scan;
  const card = (id, dots, ...body) => {
    const ref = `card:${id}`;
    return h('section', { class: 'card' },
      h('h3', { 'data-rib': dots }, h('button', { type: 'button', class: 'word', onclick: () => open(ref) }, t.cards[id])),
      body);
  };
  const fact = (text, marked) => text && h('p', null, marked ? h('span', { 'data-mark': marked }, text) : text);
  const suppliers = (kind, own) => {
    const names = scan.services.filter((x) => x.kind === kind).map((x) => x.name);
    return [...(names.includes(scan.domain) ? [own] : []), ...names.filter((n) => n !== scan.domain)].join(', ');
  };

  const cards = [];
  if (registry) {
    cards.push(card('registry', 0,
      fact(registry.registrar),
      fact(registry.created && t.cards.since(formatDate(registry.created, t))),
      fact(registry.expires && t.cards.until(formatDate(registry.expires, t)), mark('card:registry')),
    ));
  } else if (['unavailable', 'failed'].includes(sources.rdap.state)) {
    cards.push(card('registry', 0, h('p', { class: 'quiet' }, sources.rdap.state === 'failed' ? t.cards.registryFailed : t.cards.noRegistry(scan.domain.split('.').at(-1)))));
  }
  if (dns) {
    cards.push(card('dns', dns.ns.length, fact(suppliers('dns', t.cards.ownDns)), dns.signed != null && fact(dns.signed ? t.cards.dnssecOn : t.cards.dnssecOff)));
    cards.push(card('mail', dns.mx.length,
      fact(suppliers('mail', t.cards.ownMail) || (dns.mailKnown ? t.cards.noMail : null)),
      (dns.spf || dns.dmarc) && h('p', null, h('span', { 'data-mark': mark('card:mail') }, [
        dns.spf && `${t.cards.spf} ${dns.spf.records.length ? t.cards.yes : t.cards.no}`,
        dns.dmarc && `${t.cards.dmarc} ${dns.dmarc.policy ? t.cards.dmarcState[dns.dmarc.policy] : t.cards.no}`,
      ].filter(Boolean).join(', '))),
    ));
  }
  const now = new Date(scan.date);
  const valid = scan.certs.filter((c) => !c.revoked && certificateState(c, now) !== 'expired');
  if (valid.length || scan.ready) {
    const issuers = [...new Set(valid.map((c) => c.issuer).filter(Boolean))];
    cards.push(card('certs', valid.length, valid.length
      ? [fact(issuers.slice(0, 3).join(', ')), fact(t.cards.nextExpiry(formatDate(valid.at(-1).to, t)))]
      : h('p', { class: 'quiet' }, t.cards.noCerts)));
  }
  const connected = [...new Set(scan.services.filter((x) => !['mail', 'dns'].includes(x.kind)).map((x) => x.name))];
  if (connected.length) cards.push(card('services', connected.length, words(connected, SHOWN.services, (x) => h('span', { class: 'item' }, x), 'card:services', tools)));
  if (scan.relatedDomains.length) {
    cards.push(card('related', scan.relatedDomains.length, words(scan.relatedDomains, SHOWN.others, (x) => h('span', { class: 'item' }, displayName(x.domain)), 'card:related', tools)));
  }
  return cards;
}
