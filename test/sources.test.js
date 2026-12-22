import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  organisationOf, readAsName, readCertSpotter, readCrtSh, readInternetDb, readKev, readOrigin, readRdap,
} from '../src/core/sources.js';

const answer = (reply) => async () => reply;
const card = (...fields) => ['vcard', [['version', {}, 'text', '4.0'], ...fields.map(([name, value]) => [name, {}, 'text', value])]];

test('crt.sh: keeps hostnames only, never people or their email', async () => {
  const [cert, ...others] = await readCrtSh(answer([
    {
      id: 7, serial_number: '00AB12', issuer_name: "C=US, O=Let's Encrypt, CN=R11",
      common_name: 'example.com', name_value: 'Example.com\n*.example.com\nwww.example.com',
      not_before: '2026-10-01T00:00:00', not_after: '2026-12-30T00:00:00',
    },
    { id: 8, serial_number: '01', issuer_name: 'O=Mail CA', common_name: 'Jane Doe', name_value: 'jane.doe@example.com' },
  ]), 'example.com');
  assert.deepEqual(others, []);
  assert.deepEqual(cert, {
    serial: 'ab12', names: ['example.com', '*.example.com', 'www.example.com'], issuer: "Let's Encrypt",
    from: '2026-10-01T00:00:00Z', to: '2026-12-30T00:00:00Z', revoked: false, source: 'crtsh', url: 'https://crt.sh/?id=7',
  });
});

test('crt.sh: is asked again when it stumbles', async () => {
  let options;
  await readCrtSh(async (url, given) => { options = given; return []; }, 'example.com', { retries: [1, 2] });
  assert.deepEqual(options.retries, [1, 2]);
});

test('Cert Spotter: says where the next page starts only when the page is full', async () => {
  const rows = (n) => Array.from({ length: n }, (_, i) => ({
    id: String(i), serial_number: `${i}a`, dns_names: ['WWW.example.com'], issuer: { friendly_name: 'Sectigo' },
    not_before: '2026-10-01T00:00:00Z', not_after: '2026-12-30T00:00:00Z', cert_sha256: 'ff', revoked: false,
  }));
  const urls = [];
  const page = (n) => async (url) => { urls.push(new URL(url)); return rows(n); };

  const full = await readCertSpotter(page(100), 'example.com');
  assert.equal(full.next, '99');
  assert.deepEqual(full.certs[0].names, ['www.example.com']);
  assert.equal(full.certs[0].issuer, 'Sectigo');
  assert.equal(urls[0].searchParams.has('after'), false);

  const last = await readCertSpotter(page(3), 'example.com', full.next);
  assert.equal(last.next, null);
  assert.equal(urls[1].searchParams.get('after'), '99');
});

test('RDAP: keeps registrar and dates', async () => {
  const registry = await readRdap(answer({
    objectClassName: 'domain',
    status: ['client transfer prohibited', 'Active'],
    events: [{ eventAction: 'registration', eventDate: '2001-01-01T00:00:00Z' }, { eventAction: 'expiration', eventDate: '2027-01-01T00:00:00Z' }],
    secureDNS: { delegationSigned: true },
    entities: [{ roles: ['registrar'], vcardArray: card(['fn', 'Registrar Nord']) }],
  }), 'example.com');
  assert.equal(registry.registrar, 'Registrar Nord');
  assert.equal(registry.created, '2001-01-01T00:00:00Z');
  assert.equal(registry.expires, '2027-01-01T00:00:00Z');
  assert.equal(registry.locked, true);
  assert.equal(registry.signed, true);
});

test('RDAP: the holder is shown only when it is an organisation', async () => {
  const holder = async (...fields) =>
    (await readRdap(answer({ objectClassName: 'domain', entities: [{ roles: ['registrant'], vcardArray: card(...fields) }] }), 'example.com')).holder;
  assert.equal(await holder(['fn', 'Jane Doe'], ['org', 'Example Works Ltd']), 'Example Works Ltd');
  assert.equal(await holder(['kind', 'org'], ['fn', 'Example Works Ltd']), 'Example Works Ltd');
  assert.equal(await holder(['fn', 'Jane Doe'], ['email', 'jane@example.com'], ['tel', '+1 555 0100']), null);
  assert.equal(await holder(['kind', 'individual'], ['fn', 'Jane Doe'], ['org', 'Jane Doe']), null);
  assert.equal(await holder(['org', 'REDACTED FOR PRIVACY']), null);
  assert.equal(await holder(['org', 'Domains By Proxy, Privacy Service']), null);
});

test('RDAP: nothing personal survives in the result', async () => {
  const person = { vcardArray: card(['fn', 'Jane Doe'], ['email', 'jane@example.com'], ['tel', '+1 555 0100'], ['adr', '1 Private Road']) };
  const registry = await readRdap(answer({
    objectClassName: 'domain', status: [],
    entities: ['registrant', 'administrative', 'technical', 'abuse'].map((role) => ({ roles: [role], ...person })),
    remarks: [{ description: ['Call Jane Doe'] }],
  }), 'example.com');
  assert.doesNotMatch(JSON.stringify(registry), /jane|555|private road/i);
});

test('RDAP: some registries publish nothing', async () => {
  let options;
  assert.equal(await readRdap(async (url, given) => { options = given; return given.missing; }, 'example.it'), null);
  assert.equal(options.missing, null);
});

test('InternetDB: an address never seen is an answer, not an error', async () => {
  assert.equal(await readInternetDb(async (url, { missing }) => missing, '192.0.2.1'), null);
  assert.deepEqual(await readInternetDb(answer({ ip: '192.0.2.1', ports: [443, 80], hostnames: ['a.example'] }), '192.0.2.1'), {
    ports: [80, 443], software: [], tags: [], cves: [], neighbours: ['a.example'],
  });
});

test('KEV: gives the set of exploited flaws', async () => {
  assert.deepEqual(await readKev(answer({ vulnerabilities: [{ cveID: 'CVE-2021-41773' }] })), new Set(['CVE-2021-41773']));
});

test('reads the organisation inside a certificate issuer', () => {
  assert.equal(organisationOf("C=US, O=Let's Encrypt, CN=R11"), "Let's Encrypt");
  assert.equal(organisationOf('C=US, O="DigiCert, Inc.", CN=GeoTrust'), 'DigiCert, Inc.');
  assert.equal(organisationOf('CN=Only a name'), '');
  assert.equal(organisationOf(), '');
});

test('reads networks from Team Cymru', () => {
  assert.deepEqual(readOrigin('64496 | 192.0.2.0/24 | IT | ripencc | 2010-01-01'), { asn: 64496, prefix: '192.0.2.0/24', country: 'IT' });
  assert.deepEqual(readOrigin('64496 64500 | 192.0.2.0/24 |  | ripencc | '), { asn: 64496, prefix: '192.0.2.0/24', country: null });
  assert.equal(readOrigin('nonsense'), null);
  assert.equal(readAsName('64496 | IT | ripencc | 2010-01-01 | HOSTING-NORD - Hosting Nord S.r.l., IT'), 'Hosting Nord S.r.l.');
  assert.equal(readAsName('64500 | US | arin | 2000-01-01 | CLOUD-14618, US'), 'CLOUD-14618');
  assert.equal(readAsName('64510 | US | arin | 2010-07-14 | CLOUD - Cloud - West, Inc., US'), 'Cloud - West, Inc.');
});
