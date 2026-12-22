/**
 * An invented company, used by the "see an example" link and by the tests.
 *
 * Nothing here is real: `.example` names (RFC 2606), documentation addresses
 * (RFC 5737) and documentation network numbers (RFC 5398) cannot belong to
 * anyone. The one exception is the address of Shopify's public front end.
 * Replies have the same shape as the real sources, so the example goes through
 * exactly the same code as a real scan.
 */
export const DEMO_DOMAIN = 'officine-aurora.example';

const D = DEMO_DOMAIN;
const DAY = 86_400_000;

const zone = {
  [`${D} NS`]: ['ns1.hosting-nord.example.', 'ns2.hosting-nord.example.'],
  [`${D} MX`]: ['1 aspmx.l.google.com.', '5 alt1.aspmx.l.google.com.', '5 alt2.aspmx.l.google.com.'],
  [`${D} TXT`]: [
    'v=spf1 include:_spf.google.com include:servers.mcsv.net ~all',
    'google-site-verification=demo-0000-example',
    'facebook-domain-verification=demo0000example',
    'atlassian-domain-verification=demo/0000/example',
  ],
  [`_dmarc.${D} TXT`]: [`v=DMARC1; p=none; rua=mailto:dmarc@${D}`],

  [`${D} A`]: ['192.0.2.10'],
  [`www.${D} A`]: ['192.0.2.10'],
  [`catalogo.${D} A`]: ['192.0.2.10'],
  [`ricambi.${D} A`]: ['192.0.2.10'],
  [`dev.${D} A`]: ['192.0.2.24'],
  [`test-negozio.${D} A`]: ['192.0.2.24'],
  [`api.${D} A`]: ['198.51.100.7'],
  [`ordini.${D} A`]: ['198.51.100.7'],
  [`blog.${D} A`]: ['198.51.100.21'],
  [`media.${D} A`]: ['198.51.100.21'],
  [`vpn.${D} A`]: ['203.0.113.5'],
  [`gestionale.${D} A`]: ['203.0.113.5'],
  [`nas.${D} A`]: ['192.168.1.20'],
  [`negozio.${D} A`]: { cname: ['shops.myshopify.com.'], a: ['23.227.38.74'] },
  [`assistenza.${D} A`]: { cname: ['officine-aurora.sportello-clienti.example.'], gone: true },

  '10.2.0.192.origin.asn.cymru.com TXT': ['64496 | 192.0.2.0/24 | IT | ripencc | 2010-01-01'],
  '24.2.0.192.origin.asn.cymru.com TXT': ['64496 | 192.0.2.0/24 | IT | ripencc | 2010-01-01'],
  '7.100.51.198.origin.asn.cymru.com TXT': ['64500 | 198.51.100.0/24 | DE | ripencc | 2012-01-01'],
  '21.100.51.198.origin.asn.cymru.com TXT': ['64500 | 198.51.100.0/24 | DE | ripencc | 2012-01-01'],
  '5.113.0.203.origin.asn.cymru.com TXT': ['64510 | 203.0.113.0/24 | IT | ripencc | 2015-01-01'],
  '74.38.227.23.origin.asn.cymru.com TXT': ['13335 | 23.227.38.0/23 | CA | arin | 2013-09-12'],
  'AS64496.asn.cymru.com TXT': ['64496 | IT | ripencc | 2010-01-01 | HOSTING-NORD - Hosting Nord S.r.l., IT'],
  'AS64500.asn.cymru.com TXT': ['64500 | DE | ripencc | 2012-01-01 | NUVOLA-UNO - Nuvola Uno GmbH, DE'],
  'AS64510.asn.cymru.com TXT': ['64510 | IT | ripencc | 2015-01-01 | FIBRA-UFFICI - Fibra Uffici S.p.A., IT'],
  'AS13335.asn.cymru.com TXT': ['13335 | US | arin | 2010-07-14 | CLOUDFLARENET - Cloudflare, Inc., US'],
};

const servers = {
  '192.0.2.10': { ports: [80, 443], cpes: ['cpe:/a:f5:nginx'], tags: [], vulns: [] },
  '192.0.2.24': {
    ports: [22, 80, 443, 3306],
    cpes: ['cpe:/a:apache:http_server:2.4.49', 'cpe:/a:mysql:mysql', 'cpe:/a:openbsd:openssh'],
    tags: [],
    vulns: ['CVE-2021-41773', 'CVE-2021-42013', 'CVE-2021-44790', 'CVE-2021-44224', 'CVE-2022-22720', 'CVE-2022-31813', 'CVE-2023-25690'],
  },
  '198.51.100.7': { ports: [22, 443], cpes: ['cpe:/a:openbsd:openssh'], tags: ['cloud'], vulns: [] },
  '198.51.100.21': { ports: [80, 443], cpes: ['cpe:/a:apache:http_server'], tags: ['cloud'], vulns: [] },
  '203.0.113.5': { ports: [443, 3389], cpes: ['cpe:/o:microsoft:windows'], tags: ['vpn'], vulns: [] },
  '23.227.38.74': { ports: [80, 443, 2082, 2083, 8080, 8443], cpes: [], tags: ['cdn'], vulns: [] },
};

// [names, issuer, days since issued, days left, seen only in crt.sh]
const certificates = [
  [[D, `www.${D}`, `ricambi.${D}`], "Let's Encrypt", 40, 50],
  [[`api.${D}`, `ordini.${D}`], "Let's Encrypt", 21, 69],
  [[`vpn.${D}`], 'Sectigo', 150, 48],
  [[`gestionale.${D}`], "Let's Encrypt", 12, 78],
  [[`negozio.${D}`], 'Google Trust Services', 33, 57],
  [[`dev.${D}`, `test-negozio.${D}`], "Let's Encrypt", 64, 26],
  [[`blog.${D}`, `media.${D}`], "Let's Encrypt", 84, 6],
  [[D, 'aurora-ricambi.example', 'www.aurora-ricambi.example'], 'DigiCert', 60, 138],
  [[`catalogo.${D}`], "Let's Encrypt", 210, -120, true],
  [[`assistenza.${D}`], "Let's Encrypt", 700, -610, true],
  [[`promo2022.${D}`, `fiera.${D}`], "Let's Encrypt", 1500, -1410, true],
  [[`extranet.${D}`, `nas.${D}`], 'Sectigo', 1300, -935, true],
  [[`negozio2.${D}`], "Let's Encrypt", 900, -810, true],
];

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const TYPES = { A: 1, NS: 2, CNAME: 5, MX: 15, TXT: 16, AAAA: 28, DS: 43, CAA: 257 };

function resolve(name, type) {
  const found = zone[`${name} ${type}`];
  const exists = Object.keys(zone).some((key) => key.split(' ')[0] === name);
  const records = Array.isArray(found) ? found : found?.a ?? [];
  const answer = [
    ...(found?.cname ?? []).map((data) => ({ name, type: TYPES.CNAME, TTL: 300, data })),
    ...records.map((data) => ({ name, type: TYPES[type], TTL: 300, data })),
  ];
  return reply({ Status: !exists || found?.gone ? 3 : 0, AD: false, Answer: answer.length ? answer : undefined });
}

/** A stand-in for `fetch`. `pause` makes the example arrive bit by bit, like a real scan. */
export function demoFetch(now = new Date(), { pause = 0 } = {}) {
  const at = (days) => new Date(now.getTime() + days * DAY).toISOString().slice(0, 19);
  const wait = (ms, signal) => new Promise((done, fail) => {
    const timer = setTimeout(done, ms * pause);
    signal?.addEventListener('abort', () => { clearTimeout(timer); fail(signal.reason); }, { once: true });
  });

  const routes = {
    'dns.google': async (url, signal) => {
      const name = url.searchParams.get('name');
      await wait(60 + (name.length * 37) % 240, signal);
      return resolve(name, url.searchParams.get('type'));
    },
    'api.certspotter.com': async (url, signal) => {
      await wait(500, signal);
      if (url.searchParams.has('after')) return reply([]);
      return reply(certificates.filter(([, , , , old]) => !old).map(([names, issuer, age, left], i) => ({
        id: String(1000 + i),
        cert_sha256: String(i).padStart(64, '0'),
        serial_number: `0a${i}f`,
        dns_names: names,
        issuer: { friendly_name: issuer },
        not_before: `${at(-age)}Z`,
        not_after: `${at(left)}Z`,
        revoked: false,
      })));
    },
    'crt.sh': async (url, signal) => {
      await wait(900, signal);
      return reply(certificates.map(([names, issuer, age, left], i) => ({
        id: 5000 + i,
        issuer_name: `C=US, O=${issuer}, CN=Demo`,
        name_value: names.filter((n) => n.endsWith(D)).join('\n'),
        serial_number: `0a${i}f`,
        not_before: at(-age),
        not_after: at(left),
      })));
    },
    'rdap.org': async (url, signal) => {
      await wait(700, signal);
      return reply({
        objectClassName: 'domain',
        ldhName: D,
        status: ['client transfer prohibited'],
        events: [
          { eventAction: 'registration', eventDate: '2009-03-14T09:00:00Z' },
          { eventAction: 'expiration', eventDate: `${at(214)}Z` },
        ],
        secureDNS: { delegationSigned: false },
        entities: [
          { roles: ['registrar'], vcardArray: ['vcard', [['version', {}, 'text', '4.0'], ['fn', {}, 'text', 'Registrar Nord S.r.l.']]] },
          // A person on purpose: the tests check that none of this survives.
          { roles: ['registrant'], vcardArray: ['vcard', [['version', {}, 'text', '4.0'], ['kind', {}, 'text', 'individual'], ['fn', {}, 'text', 'Persona Inventata'], ['email', {}, 'text', `persona@${D}`]]] },
        ],
      });
    },
    'internetdb.shodan.io': async (url, signal) => {
      await wait(350, signal);
      const ip = url.pathname.slice(1);
      return servers[ip] ? reply({ ip, hostnames: [], ...servers[ip] }) : reply({ detail: 'No information available' }, 404);
    },
    'raw.githubusercontent.com': async (url, signal) => {
      await wait(400, signal);
      return reply({ vulnerabilities: [{ cveID: 'CVE-2021-41773' }, { cveID: 'CVE-2021-42013' }] });
    },
  };

  return async (input, { signal } = {}) => {
    const url = new URL(input);
    const route = routes[url.hostname];
    if (!route) throw new TypeError(`No example data for ${url.hostname}`);
    return route(url, signal);
  };
}
