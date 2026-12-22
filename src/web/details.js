import { h, link } from './dom.js';
import { nameSources, sourceTag } from './report.js';
import { networkGroups } from './map.js';
import { PORTS, registryPage, softwareNames } from '../core/catalog.js';
import { certificateIndex, certificateState } from '../core/certs.js';
import { dnsLink } from '../core/dns.js';
import { isPrivate, originQuery } from '../core/ip.js';
import { displayName } from '../core/domain.js';
import { formatDate } from '../text/index.js';

/** The panel that opens when a word on the map is chosen: every fact, each with its source. */
export function renderDetails(ref, scan, t, open) {
  const [kind, ...rest] = ref.split(':');
  const id = rest.join(':');
  const view = { name: nameView, ip: serverView, net: networkView, card: cardView }[kind]?.(id, { scan, t, open });
  if (!view) return null;
  const related = scan.findings.filter((f) => f.level !== 'ok' && f.items.some((i) => i.refs.includes(ref)));
  return [
    h('h2', { tabindex: '-1' }, view.title),
    related.length > 0 && h('div', { class: 'warnings' }, related.map((f) => h('p', { class: f.level }, h('strong', null, `${t.report.levels[f.level]}. `), t.findings[f.id].title(f.params)))),
    h('dl', null, view.facts.filter(Boolean)),
  ];
}

const fact = (label, value, source) => {
  const empty = value == null || value === '' || (Array.isArray(value) && !value.length);
  return empty ? null : [h('dt', null, label), h('dd', null, value, source && [' ', source])];
};
const lines = (items) => h('ul', null, items.map((i) => h('li', null, i)));
const validity = (cert, scan, t) => t.details.validity(formatDate(cert.to, t), certificateState(cert, new Date(scan.date)) === 'expired');
const countryName = (code, t) => (/^[A-Z]{2}$/.test(code) ? new Intl.DisplayNames(t.code, { type: 'region' }).of(code) : null);
const go = (label, ref, open) => h('button', { type: 'button', class: 'word', onclick: () => open(ref) }, label);

function nameView(name, { scan, t, open }) {
  const entry = scan.names.find((n) => n.name === name);
  if (!entry) return null;
  const D = t.details;
  const dns = sourceTag({ source: 'dns', url: dnsLink(name, 'A') }, scan);
  const cert = certificateIndex(scan.certs)(name);
  return {
    title: displayName(name),
    facts: [
      fact(D.status, t.nameStates[entry.state], dns),
      fact(D.target, entry.chain.length ? lines(entry.chain) : null),
      fact(D.servers, entry.addresses.length ? lines(entry.addresses.map((ip) => (isPrivate(ip) ? ip : go(ip, `ip:${ip}`, open)))) : null),
      cert && fact(D.certificate, `${cert.issuer}, ${validity(cert, scan, t)}`, sourceTag({ source: cert.seenIn[0], url: cert.url }, scan)),
      name.includes('xn--') && fact('DNS', name),
      fact(D.seen, nameSources(entry, scan)),
    ],
  };
}

function serverView(ip, { scan, t, open }) {
  const known = scan.addresses.find((a) => a.ip === ip);
  const server = known ?? { edge: null, asn: null, country: null, seen: null };
  const D = t.details;
  const { seen } = server;
  const shodan = sourceTag({ source: 'internetdb', url: `https://internetdb.shodan.io/${ip}` }, scan);
  const cymru = (name) => sourceTag({ source: 'cymru', url: dnsLink(name, 'TXT') }, scan);
  const network = scan.networks.find((n) => n.asn === server.asn);
  const exploited = new Set(scan.exploited);
  const cves = [...(seen?.cves ?? [])].sort((a, b) => exploited.has(b) - exploited.has(a) || b.localeCompare(a, 'en', { numeric: true }));
  const names = scan.names.filter((n) => n.addresses.includes(ip));
  const siblings = [...new Set(names.flatMap((n) => n.addresses))].filter((x) => x !== ip && !isPrivate(x));
  return {
    title: ip,
    facts: [
      server.edge && fact(D.status, t.map.behind(server.edge)),
      !known && fact(D.status, t.nameStates.skipped),
      network && fact(D.network, go(network.name, `net:${network.asn}`, open), cymru(`AS${network.asn}.asn.cymru.com`)),
      fact(D.country, countryName(server.country, t), cymru(originQuery(ip))),
      fact(D.names, lines(names.map((n) => go(displayName(n.name), `name:${n.name}`, open)))),
      fact(D.siblings, siblings.length ? lines(siblings.map((x) => go(x, `ip:${x}`, open))) : null),
      seen && fact(D.ports, seen.ports.length ? lines(seen.ports.map((p) => (PORTS[p] ? `${p}, ${PORTS[p].name}` : String(p)))) : D.noPorts, shodan),
      fact(D.software, seen?.software.length ? lines(softwareNames(seen.software)) : null, shodan),
      fact(D.cves, cves.length ? lines(cves.map((c) => [
        scan.demo ? c : link(`https://nvd.nist.gov/vuln/detail/${encodeURIComponent(c)}`, c),
        exploited.has(c) && [' ', h('strong', null, D.exploited)],
      ])) : null, shodan),
    ],
  };
}

function networkView(id, { scan, t, open }) {
  const group = networkGroups(scan).find((g) => String(g.network?.asn ?? '') === id);
  if (!group) return null;
  const D = t.details;
  const { network } = group;
  const source = network && sourceTag({ source: 'cymru', url: dnsLink(`AS${network.asn}.asn.cymru.com`, 'TXT') }, scan);
  const prefixes = [...new Set(group.servers.flatMap((s) => s.addresses.map((a) => a.prefix)).filter(Boolean))];
  return {
    title: network?.name ?? t.map.unknownNetwork,
    facts: [
      network && fact(D.network, `AS${network.asn}`, source),
      fact(D.prefix, prefixes.length ? lines(prefixes) : null),
      fact(D.servers, lines(group.servers.map((s) => [
        s.ips.map((ip, i) => [i > 0 && ', ', go(ip, `ip:${ip}`, open)]), ': ',
        s.names.map((n, i) => [i > 0 && ', ', go(displayName(n.name), `name:${n.name}`, open)]),
      ]))),
    ],
  };
}

function cardView(id, context) {
  const { scan, t, open } = context;
  const D = t.details;
  const { registry, dns } = scan;
  const fromDns = (type, name = scan.domain) => sourceTag({ source: 'dns', url: dnsLink(name, type) }, scan);
  const facts = {
    registry: () => {
      if (!registry) {
        const tld = scan.domain.split('.').at(-1);
        const reason = scan.sources.rdap.state === 'failed' ? t.cards.registryFailed : t.cards.noRegistry(tld);
        return [fact(D.status, [reason, '. ', link(registryPage(tld), D.lookUp)])];
      }
      const rdap = sourceTag({ source: 'rdap', url: registry.url }, scan);
      return [
        fact(D.registrar, registry.registrar, rdap),
        fact(D.holder, registry.holder, rdap),
        fact(t.tables.from, formatDate(registry.created, t), rdap),
        fact(t.tables.to, formatDate(registry.expires, t), rdap),
        fact(D.status, registry.status.length ? lines(registry.status) : null, rdap),
      ];
    },
    dns: () => [
      fact(D.nameServers, lines(dns.ns), fromDns('NS')),
      dns.signed != null && fact('DNSSEC', dns.signed ? t.cards.dnssecOn : t.cards.dnssecOff, fromDns('DS')),
    ],
    mail: () => [
      fact('MX', dns.mx.length ? lines(dns.mx.map((m) => `${m.priority} ${m.host}`)) : t.cards.noMail, fromDns('MX')),
      dns.spf && fact('SPF', dns.spf.records.length ? lines(dns.spf.records) : t.cards.no, fromDns('TXT')),
      dns.dmarc && fact('DMARC', dns.dmarc.record ?? t.cards.no, fromDns('TXT', `_dmarc.${scan.domain}`)),
    ],
    certs: () => {
      const now = new Date(scan.date);
      const valid = scan.certs.filter((c) => !c.revoked && certificateState(c, now) !== 'expired');
      const issuers = Map.groupBy(valid, (c) => c.issuer);
      return [
        ...[...issuers].map(([issuer, certs]) => fact(issuer, lines([
          ...certs.slice(0, 12).map((c) => [
            `${c.names.slice(0, 3).map(displayName).join(', ')}, ${validity(c, scan, t)} `, sourceTag({ source: c.seenIn[0], url: c.url }, scan),
          ]),
          ...(certs.length > 12 ? [t.map.more(certs.length - 12)] : []),
        ]))),
        dns?.caa && fact('CAA', dns.caa.length ? lines(dns.caa) : t.cards.no, fromDns('CAA')),
      ];
    },
    services: () => scan.services.filter((x) => !['mail', 'dns'].includes(x.kind)).map((x) =>
      fact(`${x.name}, ${t.kinds[x.kind]}`, lines(x.evidence.map((e) => [e.record, ' ', sourceTag({ source: 'dns', url: e.url }, scan)])))),
    related: () => [fact(t.cards.relatedHint, lines(scan.relatedDomains.map((r) => [displayName(r.domain), ' ', sourceTag({ source: 'crtsh', url: r.url }, scan)])))],
    lost: () => ['dangling', 'private', 'silent', 'gone'].map((state) => {
      const names = scan.names.filter((n) => n.state === state);
      return fact(t.map.lost[state], names.length ? lines(names.map((n) => go(displayName(n.name), `name:${n.name}`, open))) : null);
    }),
  };
  return facts[id] ? { title: t.cards[id], facts: facts[id]() } : null;
}
