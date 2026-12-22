import { SourceError } from './net.js';

/**
 * The public sources Lastra reads. `page` is where the source explains itself.
 * Nothing here contacts the scanned site.
 */
export const SOURCES = {
  dns: { name: 'Google Public DNS', page: 'https://developers.google.com/speed/public-dns' },
  certspotter: { name: 'Cert Spotter', page: 'https://sslmate.com/ct_search_api/' },
  crtsh: { name: 'crt.sh', page: 'https://crt.sh/' },
  rdap: { name: 'RDAP', page: 'https://about.rdap.org/' },
  cymru: { name: 'Team Cymru', page: 'https://www.team-cymru.com/ip-asn-mapping' },
  internetdb: { name: 'Shodan InternetDB', page: 'https://internetdb.shodan.io/' },
  kev: { name: 'CISA KEV', page: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog' },
};

/** One page of the certificates that are valid today. `next` is where the following page starts, if there is one. */
export async function readCertSpotter(getJson, domain, after) {
  const url = new URL('https://api.certspotter.com/v1/issuances');
  url.searchParams.set('domain', domain);
  url.searchParams.set('include_subdomains', 'true');
  for (const field of ['dns_names', 'issuer', 'serial_number']) url.searchParams.append('expand', field);
  if (after) url.searchParams.set('after', after);

  const rows = await getJson(url.href, { timeout: 20_000 });
  if (!Array.isArray(rows)) throw new SourceError('format');
  return {
    next: rows.length >= CERT_SPOTTER_PAGE ? rows.at(-1).id : null,
    certs: rows.map((c) => ({
      serial: cleanSerial(c.serial_number),
      names: hostNames(c.dns_names ?? []),
      issuer: c.issuer?.friendly_name || organisationOf(c.issuer?.name),
      from: c.not_before,
      to: c.not_after,
      revoked: c.revoked === true,
      source: 'certspotter',
      url: `https://crt.sh/?q=${encodeURIComponent(c.cert_sha256 || domain)}`,
    })).filter((c) => c.names.length),
  };
}

const CERT_SPOTTER_PAGE = 100;

/** Certificates from crt.sh: the whole history, so names that were later abandoned show up too. */
export async function readCrtSh(getJson, domain, { retries } = {}) {
  const url = `https://crt.sh/?q=${encodeURIComponent(`%.${domain}`)}&output=json`;
  const rows = await getJson(url, { timeout: 45_000, retries });
  if (!Array.isArray(rows)) throw new SourceError('format');
  return rows.map((r) => ({
    serial: cleanSerial(r.serial_number),
    names: hostNames(`${r.name_value ?? ''}\n${r.common_name ?? ''}`.split('\n')),
    issuer: organisationOf(r.issuer_name),
    from: utc(r.not_before),
    to: utc(r.not_after),
    revoked: false,
    source: 'crtsh',
    url: `https://crt.sh/?id=${encodeURIComponent(r.id)}`,
  })).filter((c) => c.names.length);
}

const HOST = /^(\*\.)?([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z0-9-]{2,63}$/;

/** Certificates can also hold people's names and email addresses: only hostnames are kept. */
const hostNames = (names) => [...new Set(names.map((n) => n.trim().toLowerCase()))].filter((n) => HOST.test(n));

const cleanSerial = (s) => (s ? String(s).toLowerCase().replace(/[^0-9a-f]/g, '').replace(/^0+/, '') : '');
const utc = (date) => (date && !/(Z|[+-]\d\d:?\d\d)$/.test(date) ? `${date}Z` : date);

/** "C=US, O=Let's Encrypt, CN=R11" → "Let's Encrypt". The value may be quoted when it holds a comma. */
export function organisationOf(name = '') {
  const quoted = name.match(/(?:^|,\s*)O="((?:[^"\\]|\\.)*)"/);
  if (quoted) return quoted[1].replace(/\\(.)/g, '$1');
  const plain = name.match(/(?:^|,\s*)O=((?:[^,\\]|\\.)*)/);
  return plain ? plain[1].replace(/\\(.)/g, '$1').trim() : '';
}

/**
 * Registration data. Only the registrar, the dates and the name of an
 * organisation are kept: people's names, emails, phones and addresses are
 * dropped here and never reach the rest of the program.
 */
export async function readRdap(getJson, domain) {
  const url = `https://rdap.org/domain/${encodeURIComponent(domain)}`;
  const reply = await getJson(url, { timeout: 15_000, headers: { accept: 'application/rdap+json, application/json' }, missing: null });
  if (!reply || reply.objectClassName !== 'domain') return null;

  const date = (action) => reply.events?.find((e) => e.eventAction === action)?.eventDate ?? null;
  const holder = entity(reply, 'registrant');
  const status = (reply.status ?? []).map((s) => s.toLowerCase());
  return {
    registrar: vcard(entity(reply, 'registrar'), 'fn') || null,
    holder: organisationHolder(holder),
    created: date('registration'),
    expires: date('expiration') ?? date('registrar expiration'),
    locked: status.some((s) => /transfer ?prohibited/.test(s)),
    status,
    signed: reply.secureDNS?.delegationSigned ?? null,
    url: `https://client.rdap.org/?type=domain&object=${encodeURIComponent(domain)}`,
  };
}

function entity(reply, role) {
  return (reply.entities ?? []).find((e) => e.roles?.includes(role));
}

function vcard(e, field) {
  const value = e?.vcardArray?.[1]?.find((p) => p[0] === field)?.[3];
  return typeof value === 'string' ? value.trim() : Array.isArray(value) ? value.flat().join(' ').trim() : '';
}

function organisationHolder(e) {
  if (!e || vcard(e, 'kind') === 'individual') return null;
  const name = vcard(e, 'org') || (vcard(e, 'kind') === 'org' ? vcard(e, 'fn') : '');
  return name && !/redacted|privacy|withheld|not disclosed|data protected/i.test(name) ? name : null;
}

/** What Shodan last saw on an address. Its scans are its own: Lastra only reads the result. */
export async function readInternetDb(getJson, ip) {
  const reply = await getJson(`https://internetdb.shodan.io/${encodeURIComponent(ip)}`, { missing: null });
  if (!reply?.ip) return null;
  return {
    ports: [...(reply.ports ?? [])].sort((a, b) => a - b),
    software: reply.cpes ?? [],
    tags: reply.tags ?? [],
    cves: reply.vulns ?? [],
    neighbours: reply.hostnames ?? [],
  };
}

/** Vulnerabilities that CISA has seen used in real attacks. Read only when there is something to compare. */
export async function readKev(getJson) {
  const url = 'https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json';
  const reply = await getJson(url, { timeout: 30_000 });
  return new Set((reply.vulnerabilities ?? []).map((v) => v.cveID));
}

/** "23028 | 216.90.108.0/24 | US | arin | 1998-09-25" → network of an address. */
export function readOrigin(txt) {
  const [asns, prefix, country] = txt.split('|').map((s) => s.trim());
  const asn = Number(asns?.split(' ')[0]);
  return asn ? { asn, prefix, country: country || null } : null;
}

/** "23028 | US | arin | 2002-01-04 | TEAM-CYMRU - Team Cymru Inc., US" → "Team Cymru Inc." */
export function readAsName(txt) {
  const name = txt.split('|').slice(4).join('|').trim().replace(/,\s*[A-Z]{2}$/, '');
  const long = name.split(/\s+-\s+/).slice(1).join(' - ');
  return (long || name).trim();
}
