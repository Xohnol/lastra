import { PORTS, kindOfName, softwareNames } from './catalog.js';
import { certificateIndex, certificateState } from './certs.js';
import { dnsLink } from './dns.js';
import { rootOf, shortName } from './domain.js';

const DAY = 86_400_000;
const ORDER = { high: 0, medium: 1, info: 2, ok: 3 };

/** Which group of open ports leads to which finding. */
const EXPOSURE = {
  database: ['open-database', 'high'],
  remote: ['open-remote', 'high'],
  files: ['open-files', 'high'],
  infra: ['open-infra', 'high'],
  ftp: ['open-ftp', 'medium'],
  panel: ['open-panel', 'medium'],
  ssh: ['open-ssh', 'info'],
};

/**
 * Reads a finished scan and lists what deserves attention. Pure: same scan, same
 * findings. Each item carries the source it comes from and `refs`, the parts of
 * the map it talks about.
 */
export function findings(scan, now = new Date(scan.date)) {
  const { domain, dns, registry, names, addresses } = scan;
  const list = [];
  const add = (id, level, items = [], params = {}) => list.push({ id, level, params: { n: items.length, domain, ...params }, items });
  const fromDns = (text, type, name = domain, refs = []) => ({ text, refs, source: 'dns', url: dnsLink(name, type) });

  // Servers run by someone else are judged by the supplier, not here.
  const namesOn = (ip) => names.filter((n) => n.addresses.includes(ip));
  const own = addresses.filter((a) => a.seen && !a.edge && !namesOn(a.ip).every((n) => n.supplier));
  // Many strangers on one address mean shared hosting. Domains named in the same certificates are not strangers.
  const family = new Set([domain, ...scan.relatedDomains.map((r) => r.domain)]);
  const isShared = (a) => new Set(a.seen.neighbours.map(rootOf).filter((r) => r && !family.has(r))).size >= 3;
  const fromShodan = (a, text) => ({
    text,
    refs: [`ip:${a.ip}`],
    names: namesOn(a.ip).map((n) => n.name),
    source: 'internetdb',
    url: `https://internetdb.shodan.io/${a.ip}`,
    shared: isShared(a),
  });
  // On shared hosting the owner of the domain cannot close a port: it is worth knowing, not urgent.
  const soften = (level, items) => (level === 'high' && items.every((i) => i.shared) ? 'medium' : level);
  const addServers = (id, level, items, params = {}) => {
    if (items.length) add(id, soften(level, items), items, { shared: items.every((i) => i.shared), ...params });
  };

  const alarms = ['compromised', 'malware', 'c2', 'doublepulsar'];
  addServers('compromised', 'high', own.filter((a) => a.seen.tags.some((t) => alarms.includes(t))).map((a) => fromShodan(a, a.ip)));

  const exploited = new Set(scan.exploited);
  addServers('exploited', 'high', own.flatMap((a) => {
    const hits = a.seen.cves.filter((c) => exploited.has(c));
    return hits.length ? [{ ...fromShodan(a, `${a.ip}: ${hits.join(', ')}`), cves: hits }] : [];
  }));

  for (const [risk, [id, level]] of Object.entries(EXPOSURE)) {
    addServers(id, level, own.flatMap((a) =>
      a.seen.ports.filter((p) => PORTS[p]?.risk === risk).map((p) => ({ ...fromShodan(a, `${a.ip}: ${PORTS[p].name} (${p})`), port: p })),
    ));
  }

  const dangling = names.filter((n) => n.state === 'dangling');
  const takeover = dangling.filter((n) => n.target.free || n.supplier);
  const describe = (n) => fromDns(`${n.name} → ${n.target.host}`, 'CNAME', n.name, [`name:${n.name}`]);
  if (takeover.length) add('dangling', 'high', takeover.map(describe), { free: takeover.some((n) => n.target.free) });
  if (dangling.length > takeover.length) add('broken-link', 'medium', dangling.filter((n) => !takeover.includes(n)).map(describe));

  addServers('vulnerable', 'medium', own.flatMap((a) => {
    const rest = a.seen.cves.filter((c) => !exploited.has(c));
    if (!rest.length) return [];
    const software = softwareNames(a.seen.software.filter((s) => /^cpe:(\/|2\.3:)a/.test(s)));
    return [{ ...fromShodan(a, `${a.ip}: ${rest.length} CVE${software.length ? ` (${software.slice(0, 3).join(', ')})` : ''}`), cves: rest }];
  }));
  addServers('end-of-life', 'medium', own.filter((a) => a.seen.tags.some((t) => t.startsWith('eol-'))).map((a) => {
    const software = softwareNames(a.seen.software);
    return fromShodan(a, software.length ? `${a.ip}: ${software.slice(0, 4).join(', ')}` : a.ip);
  }));

  // Certificates of names that still answer. Where Shodan sees no HTTPS port, nobody meets an old certificate.
  const live = names.filter((n) => n.state === 'live');
  const seenOn = new Map(addresses.map((a) => [a.ip, a]));
  const mayServe = (ip) => {
    const { seen, edge } = seenOn.get(ip) ?? {};
    return !seen || edge || seen.ports.some((p) => p === 443 || p === 8443);
  };
  const covering = certificateIndex(scan.certs);
  const byState = { expired: [], expiring: [], valid: [] };
  for (const n of live) {
    const cert = covering(n.name);
    if (!cert || !n.addresses.some(mayServe)) continue;
    byState[certificateState(cert, now)].push({ text: n.name, date: cert.to, refs: [`name:${n.name}`], source: cert.seenIn[0], url: cert.url });
  }
  // Last expired first: that is the renewal somebody has just missed.
  if (byState.expired.length) add('cert-expired', 'medium', byState.expired.sort((a, b) => (a.date < b.date ? 1 : -1)));
  if (byState.expiring.length) add('cert-expiring', 'medium', byState.expiring.sort((a, b) => (a.date > b.date ? 1 : -1)));

  if (dns?.mailKnown) readMail();

  if (registry?.expires) {
    const days = Math.floor((new Date(registry.expires) - now) / DAY);
    const item = { text: domain, date: registry.expires, refs: ['card:registry'], source: 'rdap', url: registry.url };
    if (days <= 45) add('domain-expiring', days <= 15 ? 'high' : 'medium', [item], { days });
  }
  // Country registries often do not publish the lock, so its absence says nothing there.
  if (registry && !registry.locked && domain.split('.').at(-1).length > 2 && registry.status.length) {
    add('domain-unlocked', 'medium', [{ text: registry.status.join(', '), refs: ['card:registry'], source: 'rdap', url: registry.url }]);
  }

  const named = (kind) => live.filter((n) => kindOfName(shortName(n.name, domain)) === kind).map((n) => fromDns(n.name, 'A', n.name, [`name:${n.name}`]));
  const tests = named('test');
  const entries = named('entry');
  if (tests.length) add('test-names', 'medium', tests);
  if (entries.length) add('entry-names', 'info', entries);

  const inside = names.filter((n) => n.state === 'private');
  if (inside.length) add('private-address', 'info', inside.map((n) => fromDns(`${n.name} → ${n.addresses.join(', ')}`, 'A', n.name, [`name:${n.name}`])));

  if (dns?.wildcard.length) add('wildcard', 'info', [fromDns(`*.${domain} → ${dns.wildcard.join(', ')}`, 'A', `*.${domain}`, ['card:dns'])]);
  if (dns?.signed != null) add(dns.signed ? 'ok-dnssec' : 'no-dnssec', dns.signed ? 'ok' : 'info', [fromDns(domain, 'DS', domain, ['card:dns'])]);
  if (dns?.caa) {
    if (dns.caa.length) add('ok-caa', 'ok', dns.caa.map((r) => fromDns(r, 'CAA', domain, ['card:certs'])));
    else add('no-caa', 'info', [fromDns(domain, 'CAA', domain, ['card:certs'])]);
  }

  const risky = Object.values(EXPOSURE).filter(([, level]) => level !== 'info').map(([id]) => id);
  const checked = own.filter((a) => a.seen.ports.length);
  if (checked.length && !list.some((f) => risky.includes(f.id))) add('ok-exposure', 'ok', checked.map((a) => fromShodan(a, a.ip)));
  if (byState.valid.length && !byState.expired.length && !byState.expiring.length) add('ok-certs', 'ok', byState.valid);

  return list.sort((a, b) => ORDER[a.level] - ORDER[b.level]);

  function readMail() {
    const { spf, dmarc, mx } = dns;
    const refs = ['card:mail'];
    const spfItem = (text) => fromDns(text, 'TXT', domain, refs);
    const dmarcItem = (text) => fromDns(text, 'TXT', `_dmarc.${domain}`, refs);
    const protects = dmarc?.policy === 'reject' || dmarc?.policy === 'quarantine';

    if (dmarc) {
      if (protects) add('ok-dmarc', 'ok', [dmarcItem(dmarc.record)], { policy: dmarc.policy });
      else if (dmarc.policy === 'none') add('dmarc-watching', 'medium', [dmarcItem(dmarc.record)]);
      else add('no-dmarc', 'medium', [dmarcItem(dmarc.record ?? `_dmarc.${domain}`)], { repeated: dmarc.repeated });
    }
    if (spf) {
      if (spf.records.length > 1) add('spf-repeated', 'medium', spf.records.map(spfItem));
      else if (!spf.records.length) add('no-spf', mx.length && !protects ? 'medium' : 'info', [spfItem(domain)]);
      else if (spf.all === '+') add('spf-open', 'high', [spfItem(spf.records[0])]);
      else if (spf.all === '-' || spf.all === '~') add('ok-spf', 'ok', [spfItem(spf.records[0])]);
      else add('spf-weak', 'info', [spfItem(spf.records[0])]);
    }
  }
}
