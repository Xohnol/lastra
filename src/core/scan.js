import { readDomain, isNameUnder, rootOf, InputError } from './domain.js';
import { createHttp, createPool, SourceError } from './net.js';
import { createDns } from './dns.js';
import { isPrivate, isV4, originQuery } from './ip.js';
import { EDGE_NETWORKS, supplierOf } from './catalog.js';
import { SOURCES, readAsName, readCertSpotter, readCrtSh, readInternetDb, readKev, readOrigin, readRdap } from './sources.js';
import { readRecords, readServices } from './records.js';
import { readRelated } from './certs.js';
import { findings } from './rules.js';

/** How much one scan may ask of the public sources. */
export const LIMITS = { names: 400, addresses: 120, certPages: 3, crtShRetries: [2_000, 5_000, 10_000] };

/**
 * Scans a domain and returns one plain object with everything that was found.
 * `onUpdate` is called every time something new arrives, so a page can draw the
 * result while it grows. A source that fails is recorded and never stops the others.
 *
 * crt.sh can take a minute when the others take a few seconds, so there may be two
 * reports: `ready` means that there is one to read, `done` that nothing is missing.
 */
export async function scan(input, { fetch, signal, onUpdate, now = new Date(), limits = LIMITS } = {}) {
  const { query, domain } = readDomain(input);
  const getJson = createHttp({ fetch, signal });
  const ask = createDns(getJson);
  const askShodan = createPool(6);

  const names = new Map();
  const addresses = new Map();
  const networks = new Map();
  const certs = new Map();
  const issuers = new Map();
  const sources = Object.fromEntries(Object.keys(SOURCES).map((id) => [id, { state: 'waiting', count: 0 }]));
  const result = {
    tool: 'lastra',
    query,
    domain,
    date: now.toISOString(),
    ready: false,
    done: false,
    sources,
    registry: null,
    dns: null,
    names: [],
    addresses: [],
    networks: [],
    certs: [],
    services: [],
    relatedDomains: [],
    exploited: [],
    skipped: { names: 0, addresses: 0, certs: false },
    findings: [],
  };

  const collect = () => {
    result.names = [...names.values()].sort(byDepth(domain));
    result.addresses = [...addresses.values()];
    result.networks = [...networks.values()];
    result.services = readServices(result.dns, result.names, domain);
  };
  const publish = () => {
    if (signal?.aborted) return;
    collect();
    onUpdate?.(result);
  };

  // Work started by other work: a certificate brings names, a name brings addresses.
  const jobs = new Set();
  let crash = null;
  const start = (promise) => {
    const job = promise.catch((error) => { crash ??= error; }).finally(() => jobs.delete(job));
    jobs.add(job);
  };
  const settle = async () => {
    while (jobs.size) await Promise.all(jobs);
    if (crash) throw crash;
  };

  /** Runs one source from start to end and records how it went. */
  async function track(id, work) {
    const source = sources[id];
    source.state = 'running';
    delete source.error;
    publish();
    try {
      await work(source);
      if (source.state === 'running') source.state = 'done';
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      source.state = source.count ? 'partial' : 'failed';
      source.error = error.code;
    }
    publish();
  }

  /** The same for a source asked many small questions: one failure leaves it partial. */
  async function step(id, work) {
    const source = sources[id];
    source.state = 'running';
    try {
      if (await work()) source.count++;
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      source.error = error.code;
    }
    publish();
  }

  function close(id) {
    const source = sources[id];
    if (source.state === 'waiting') source.state = 'unneeded';
    if (source.state !== 'running') return;
    if (source.error) source.state = source.count ? 'partial' : 'failed';
    else source.state = 'done';
  }

  function addName(name, source) {
    const known = names.get(name);
    if (known) {
      if (!known.seenIn.includes(source)) known.seenIn.push(source);
      return;
    }
    const entry = { name, state: 'waiting', addresses: [], chain: [], supplier: null, seenIn: [source] };
    names.set(name, entry);
    if (names.size > limits.names) {
      entry.state = 'skipped';
      result.skipped.names++;
    } else start(resolveName(entry));
  }

  async function resolveName(entry) {
    try {
      let reply = await ask(entry.name, 'A');
      if (reply.exists && !reply.records.length) {
        const v6 = await ask(entry.name, 'AAAA');
        if (v6.records.length) reply = v6;
      }
      const end = reply.chain.at(-1);
      entry.chain = reply.chain;
      entry.addresses = reply.records;
      entry.supplier = reply.chain.map((host) => supplierOf(host, ['site', 'cdn', 'app', 'sender'])).find(Boolean) ?? null;
      if (reply.records.length) entry.state = reply.records.every(isPrivate) ? 'private' : 'live';
      else if (reply.exists) entry.state = 'silent';
      else if (end && !isNameUnder(end, domain)) {
        // The name still points somewhere, but the other end is not there any more.
        const root = rootOf(end);
        entry.state = 'dangling';
        entry.target = { host: end, root, free: Boolean(root) && !(await ask(root, 'NS')).exists };
      } else entry.state = 'gone';
      reply.records.forEach(addAddress);
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      entry.state = 'unknown';
    }
    publish();
  }

  function addAddress(ip) {
    if (isPrivate(ip) || addresses.has(ip)) return;
    if (addresses.size >= limits.addresses) {
      result.skipped.addresses++;
      return;
    }
    const entry = { ip, asn: null, prefix: null, country: null, edge: null, seen: null };
    addresses.set(ip, entry);
    start(step('cymru', async () => {
      const origin = (await ask(originQuery(ip), 'TXT')).records.map(readOrigin).find(Boolean);
      if (!origin) return false;
      Object.assign(entry, origin, { edge: EDGE_NETWORKS.get(origin.asn) ?? null });
      if (!networks.has(origin.asn)) {
        const network = { asn: origin.asn, name: `AS${origin.asn}`, country: origin.country };
        networks.set(origin.asn, network);
        const about = (await ask(`AS${origin.asn}.asn.cymru.com`, 'TXT')).records[0];
        if (about) network.name = readAsName(about) || network.name;
      }
      return true;
    }));
    if (isV4(ip)) {
      start(step('internetdb', async () => {
        const seen = await askShodan(() => readInternetDb(getJson, ip));
        entry.seen = seen ?? { ports: [], software: [], tags: [], cves: [], neighbours: [] };
        if (entry.seen.tags.includes('cdn')) entry.edge ??= 'CDN';
        return Boolean(seen);
      }));
    }
  }

  function addCerts(found) {
    for (const { source, ...cert } of found) {
      const id = cert.serial || `${cert.from}|${cert.to}|${cert.names.join()}`;
      const known = certs.get(id);
      if (!known) certs.set(id, { id, ...cert, seenIn: [source] });
      else {
        known.names = [...new Set([...known.names, ...cert.names])];
        known.revoked ||= cert.revoked;
        // crt.sh has the legal name of an authority, Cert Spotter the one people know: "HARICA".
        const [friendly, legal] = source === 'certspotter' ? [cert.issuer, known.issuer] : [known.issuer, cert.issuer];
        if (friendly && (source === 'certspotter' || known.seenIn.includes('certspotter'))) issuers.set(legal, friendly);
        if (!known.seenIn.includes(source)) known.seenIn.push(source);
      }
    }
    for (const cert of certs.values()) cert.issuer = issuers.get(cert.issuer) ?? cert.issuer;
    result.certs = [...certs.values()].sort((a, b) => (a.to < b.to ? 1 : -1));
    // Recent certificates first: on very large domains the limit then cuts the oldest names.
    for (const cert of [...found].sort((a, b) => (a.to < b.to ? 1 : -1))) {
      for (const name of cert.names) if (isNameUnder(name, domain)) addName(name, cert.source);
    }
  }

  let catalogue = null;
  async function readExploited() {
    const cves = new Set([...addresses.values()].flatMap((a) => (a.edge ? [] : a.seen?.cves ?? [])));
    if (!cves.size) return close('kev');
    return track('kev', async (source) => {
      catalogue ??= await readKev(getJson);
      result.exploited = [...cves].filter((cve) => catalogue.has(cve));
      source.count = result.exploited.length;
    });
  }

  /** What can only be said once nothing is left to ask. */
  async function conclude() {
    await settle();
    close('cymru');
    close('internetdb');
    // "www" is only a guess: if nobody ever saw it and it does not answer, it is not worth showing.
    const guess = names.get(www);
    if (query !== www && guess?.state === 'gone' && guess.seenIn.every((source) => source === 'dns')) names.delete(www);
    await readExploited();
    collect();
    result.relatedDomains = readRelated(result.certs, domain, now);
    result.findings = findings(result, now);
  }

  const root = await ask(domain, 'NS');
  if (!root.exists) throw new InputError('missing', domain);

  const www = `www.${domain}`;
  for (const name of [domain, www, query]) addName(name, 'dns');

  const history = track('crtsh', async (source) => {
    const found = await readCrtSh(getJson, domain, { retries: limits.crtShRetries });
    source.count = found.length;
    addCerts(found);
  });
  history.catch(() => {}); // It is awaited further down: until then a failure would count as unhandled.

  let nextPage;
  const readPage = async (source) => {
    const reply = await readCertSpotter(getJson, domain, nextPage);
    source.count += reply.certs.length;
    addCerts(reply.certs);
    nextPage = reply.next;
    result.skipped.certs = Boolean(nextPage);
  };

  await Promise.all([
    track('dns', async (source) => {
      result.dns = await readRecords(ask, domain);
      source.count = result.dns.count;
      for (const host of [...result.dns.mx.map((m) => m.host), ...result.dns.ns]) {
        if (isNameUnder(host, domain)) addName(host, 'dns');
      }
    }),
    track('rdap', async (source) => {
      result.registry = await readRdap(getJson, domain);
      if (result.registry) source.count = 1;
      else source.state = 'unavailable';
    }),
    track('certspotter', readPage),
  ]);

  if (sources.crtsh.state === 'running' && certs.size) {
    await conclude();
    if (sources.crtsh.state === 'running') {
      result.ready = true;
      publish();
    }
  }

  await history;
  if (sources.crtsh.count) result.skipped.certs = false;
  // Only ten pages an hour are free: the others are read when crt.sh did not bring the same certificates.
  for (let page = 1; page < limits.certPages && nextPage && !sources.crtsh.count && !sources.certspotter.error; page++) {
    await track('certspotter', readPage);
  }
  await conclude();
  result.ready = true;
  result.done = true;
  publish();
  return result;
}

/** The domain first, then names close to it, then the rest in alphabetical order. */
const byDepth = (domain) => (a, b) => {
  if (a.name === domain || b.name === domain) return a.name === domain ? -1 : 1;
  return a.name.split('.').length - b.name.split('.').length || a.name.localeCompare(b.name);
};
