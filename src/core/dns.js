import { createPool, SourceError } from './net.js';

export const TYPE = { A: 1, NS: 2, CNAME: 5, SOA: 6, MX: 15, TXT: 16, AAAA: 28, DS: 43, CAA: 257 };

const RESOLVERS = [
  {
    id: 'google',
    url: (name, type) => `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
  },
  {
    id: 'cloudflare',
    url: (name, type) => `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
    headers: { accept: 'application/dns-json' },
  },
];

/** A page anyone can open to repeat the same DNS lookup. */
export const dnsLink = (name, type) =>
  `https://dns.google/query?name=${encodeURIComponent(name)}&rr_type=${type}`;

/**
 * DNS over HTTPS with a cache and a second resolver. The questions go to public
 * resolvers, never from this machine to the name servers of the scanned domain.
 */
export function createDns(getJson, { parallel = 12 } = {}) {
  const pool = createPool(parallel);
  const cache = new Map();
  let preferred = 0;

  async function query(name, type) {
    const order = [RESOLVERS[preferred], RESOLVERS[1 - preferred]];
    let last;
    for (const resolver of order) {
      try {
        const reply = await getJson(resolver.url(name, type), { headers: resolver.headers, timeout: 8000 });
        if (reply?.Status !== 0 && reply?.Status !== 3) throw new SourceError('down', `rcode ${reply?.Status}`);
        preferred = RESOLVERS.indexOf(resolver);
        return readReply(reply, type);
      } catch (error) {
        if (!(error instanceof SourceError)) throw error;
        last = error;
      }
    }
    throw last;
  }

  return function ask(name, type) {
    const key = `${type} ${name}`;
    if (!cache.has(key)) cache.set(key, pool(() => query(name, type)));
    return cache.get(key);
  };
}

/** `exists` is false when the name is not in the DNS at all; `chain` holds the CNAMEs that were followed. */
function readReply(reply, type) {
  const answers = reply.Answer ?? [];
  const of = (code) => answers.filter((a) => a.type === code).map((a) => a.data);
  const clean = type === 'TXT' || type === 'CAA' ? readText : (d) => d.replace(/\.$/, '').toLowerCase();
  return {
    exists: reply.Status === 0,
    signed: reply.AD === true,
    chain: of(TYPE.CNAME).map((d) => d.replace(/\.$/, '').toLowerCase()),
    records: of(TYPE[type]).map(clean),
  };
}

// Google returns the text bare, Cloudflare as one or more quoted strings.
function readText(data) {
  const parts = data.startsWith('"') ? data.match(/"(?:[^"\\]|\\.)*"/g) ?? [data] : null;
  return hideMailbox(parts ? parts.map((p) => p.slice(1, -1).replace(/\\(.)/g, '$1')).join('') : data);
}

/** Records such as DMARC can hold somebody's address: only the part after the @ is kept. */
const hideMailbox = (text) => text.replace(/[^\s"'<>=:;,]+(?=@[^\s@]+\.)/g, '…');
