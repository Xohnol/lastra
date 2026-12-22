import { SourceError } from './net.js';
import { supplierOf, senderOf, accountOf } from './catalog.js';
import { dnsLink } from './dns.js';
import { rootOf } from './domain.js';

/** Reads the records that say who runs the domain: name servers, email, policies. */
export async function readRecords(ask, domain) {
  const soft = async (name, type) => {
    try {
      return await ask(name, type);
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      return null;
    }
  };

  const replies = await Promise.all([
    soft(domain, 'NS'),
    soft(domain, 'MX'),
    soft(domain, 'TXT'),
    soft(domain, 'CAA'),
    soft(domain, 'DS'),
    soft(`_dmarc.${domain}`, 'TXT'),
    soft(`*.${domain}`, 'A'),
  ]);
  if (replies.every((reply) => !reply)) throw new SourceError('unreachable');
  const [ns, mx, txt, caa, ds, dmarc, wildcard] = replies;

  const mail = (mx?.records ?? [])
    .map((r) => ({ priority: Number(r.split(' ')[0]), host: r.split(' ')[1] ?? '' }))
    .filter((m) => m.host && m.host !== '.')
    .sort((a, b) => a.priority - b.priority);

  return {
    ns: [...(ns?.records ?? [])].sort(),
    mx: mail,
    mailKnown: Boolean(mx),
    txt: txt?.records ?? [],
    spf: txt && (await readSpf(soft, txt.records)),
    dmarc: dmarc && readDmarc(dmarc.records),
    caa: caa && caa.records,
    signed: ds && ds.records.length > 0,
    wildcard: wildcard?.records ?? [],
    count: replies.reduce((sum, reply) => sum + (reply?.records.length ?? 0), 0),
  };
}

/** `all` is the verdict for servers that are not listed: '-', '~', '?', '+' or null when it is missing. */
async function readSpf(soft, records) {
  const found = records.filter((r) => /^v=spf1(\s|$)/i.test(r));
  if (!found.length) return { records: [], includes: [], all: null };
  const includes = [...found[0].matchAll(/(?:^|\s)[+?~-]?include:(\S+)/gi)].map((m) => m[1].toLowerCase());
  let all = verdict(found[0]);
  const redirect = found[0].match(/(?:^|\s)redirect=(\S+)/i)?.[1].toLowerCase();
  if (!all && redirect) {
    includes.push(redirect);
    const next = (await soft(redirect, 'TXT'))?.records.find((r) => /^v=spf1(\s|$)/i.test(r));
    all = next ? verdict(next) : null;
  }
  return { records: found, includes, all };
}

function verdict(spf) {
  const match = spf.match(/(?:^|\s)([+?~-]?)all(?:\s|$)/i);
  return match ? match[1] || '+' : null;
}

function readDmarc(records) {
  const found = records.filter((r) => /^v=DMARC1\s*(;|$)/i.test(r));
  // Two records count as none: receivers ignore both.
  if (found.length !== 1) return { record: found[0] ?? null, repeated: found.length > 1, policy: null, reports: false };
  const tags = Object.fromEntries(
    found[0].split(';').map((t) => t.split('=').map((s) => s.trim())).filter(([k, v]) => k && v).map(([k, ...v]) => [k.toLowerCase(), v.join('=')]),
  );
  const policy = tags.p?.toLowerCase();
  return {
    record: found[0],
    repeated: false,
    policy: ['none', 'quarantine', 'reject'].includes(policy) ? policy : null,
    reports: Boolean(tags.rua),
  };
}

/** The outside services a domain relies on, each with the record that gives it away. */
export function readServices(dns, names, domain) {
  const services = new Map();
  const add = (name, kind, record, type, host = null) => {
    const key = `${kind} ${name}`;
    if (!services.has(key)) services.set(key, { name, kind, evidence: [] });
    const { evidence } = services.get(key);
    if (!evidence.some((e) => e.record === record)) {
      evidence.push({ record, type, host, url: dnsLink(host ?? domain, type) });
    }
  };

  if (dns) {
    for (const { host } of dns.mx) add(supplierOf(host, ['mail'])?.name ?? ownerOf(host, domain), 'mail', host, 'MX');
    for (const host of dns.ns) add(supplierOf(host, ['dns'])?.name ?? ownerOf(host, domain), 'dns', host, 'NS');
    for (const include of dns.spf?.includes ?? []) {
      const sender = senderOf(include);
      if (sender) add(sender, 'sender', `include:${include}`, 'TXT');
    }
    for (const txt of dns.txt) {
      const account = accountOf(txt);
      if (account) add(account, 'account', txt, 'TXT');
    }
  }
  for (const n of names) {
    if (n.supplier) add(n.supplier.name, n.supplier.kind, `${n.name} → ${n.chain.at(-1)}`, 'CNAME', n.name);
  }
  return [...services.values()];
}

const ownerOf = (host, domain) => {
  const root = rootOf(host);
  return !root || root === domain ? domain : root;
};
