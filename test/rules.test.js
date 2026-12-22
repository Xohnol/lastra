import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findings } from '../src/core/rules.js';
import { certificateIndex, certificateState, readRelated } from '../src/core/certs.js';
import { kindOfName, softwareNames, supplierOf } from '../src/core/catalog.js';

const NOW = new Date('2026-06-15T12:00:00Z');
const inDays = (n) => new Date(NOW.getTime() + n * 86_400_000).toISOString();

const quiet = { mailKnown: false, mx: [], ns: [], txt: [], spf: null, dmarc: null, caa: null, signed: null, wildcard: [] };
const name = (host, ip, more) => ({ name: host, state: 'live', addresses: [ip], chain: [], supplier: null, seenIn: ['dns'], ...more });
const server = (ip, seen, more) => ({ ip, asn: 64496, edge: null, seen: { ports: [], software: [], tags: [], cves: [], neighbours: [], ...seen }, ...more });
const cert = (names, from, to, more) => ({ names, from: inDays(from), to: inDays(to), issuer: 'CA', revoked: false, seenIn: ['crtsh'], url: 'https://crt.sh/?id=1', ...more });

/** Findings of a small scan, as { id: finding }. */
function judge(parts) {
  const scan = {
    domain: 'example.com', date: NOW.toISOString(), dns: quiet, registry: null,
    names: [], addresses: [], certs: [], exploited: [], relatedDomains: [], ...parts,
  };
  return Object.fromEntries(findings(scan, NOW).map((f) => [f.id, f]));
}
const oneServer = (seen, more, nameMore) =>
  judge({ names: [name('example.com', '192.0.2.1', nameMore)], addresses: [server('192.0.2.1', seen, more)] });

test('open ports lead to the right finding', () => {
  const expected = {
    3306: ['open-database', 'high'], 3389: ['open-remote', 'high'], 445: ['open-files', 'high'], 2375: ['open-infra', 'high'],
    21: ['open-ftp', 'medium'], 2083: ['open-panel', 'medium'], 22: ['open-ssh', 'info'],
  };
  for (const [port, [id, level]] of Object.entries(expected)) {
    const found = oneServer({ ports: [443, Number(port)] });
    assert.equal(found[id]?.level, level, `port ${port}`);
    assert.equal(found[id].items[0].port, Number(port));
    assert.equal(found[id].items[0].url, 'https://internetdb.shodan.io/192.0.2.1');
  }
});

test('ordinary ports are good news', () => {
  const found = oneServer({ ports: [80, 443] });
  assert.deepEqual(Object.keys(found), ['ok-exposure']);
});

test('no data is not good news', () => {
  assert.deepEqual(oneServer({ ports: [] }), {});
});

test('ports of delivery networks and of other suppliers are not blamed on the domain', () => {
  assert.deepEqual(oneServer({ ports: [3306, 2083], cves: ['CVE-2021-41773'] }, { edge: 'Cloudflare' }), {});
  assert.deepEqual(oneServer({ ports: [3306] }, {}, { supplier: { name: 'Heroku', kind: 'site' } }), {});
});

test('a server used by one of our own names is judged even when a supplier uses it too', () => {
  const found = judge({
    names: [name('example.com', '192.0.2.1'), name('shop.example.com', '192.0.2.1', { supplier: { name: 'Shopify', kind: 'site' } })],
    addresses: [server('192.0.2.1', { ports: [3306] })],
  });
  assert.ok(found['open-database']);
});

test('on shared hosting an open port is less urgent, on a company server it is not', () => {
  const neighbours = ['a.example', 'www.b.example', 'c.example', 'www.example.com'];
  const shared = oneServer({ ports: [3306], neighbours });
  assert.equal(shared['open-database'].level, 'medium');
  assert.equal(shared['open-database'].params.shared, true);

  const own = judge({
    names: [name('example.com', '192.0.2.1')],
    addresses: [server('192.0.2.1', { ports: [3306], neighbours })],
    relatedDomains: [{ domain: 'a.example' }, { domain: 'b.example' }],
  });
  assert.equal(own['open-database'].level, 'high');
});

test('flaws used in real attacks are kept apart from the others', () => {
  const found = judge({
    names: [name('example.com', '192.0.2.1')],
    addresses: [server('192.0.2.1', { ports: [443], cves: ['CVE-2021-41773', 'CVE-2020-0001'], software: ['cpe:/a:apache:http_server:2.4.49', 'cpe:/o:debian:debian_linux'] })],
    exploited: ['CVE-2021-41773'],
  });
  assert.equal(found.exploited.level, 'high');
  assert.deepEqual(found.exploited.items[0].cves, ['CVE-2021-41773']);
  assert.equal(found.vulnerable.level, 'medium');
  assert.equal(found.vulnerable.items[0].text, '192.0.2.1: 1 CVE (Apache HTTP Server 2.4.49)');
});

test('signs of compromise and abandoned software', () => {
  assert.equal(oneServer({ tags: ['compromised'] }).compromised.level, 'high');
  assert.equal(oneServer({ tags: ['eol-product'], software: ['cpe:/a:php:php:5.6'] })['end-of-life'].items[0].text, '192.0.2.1: PHP 5.6');
});

test('a name that points to nothing is urgent when somebody could take it', () => {
  const lost = (target, supplier = null) => judge({
    names: [{ name: 'old.example.com', state: 'dangling', addresses: [], chain: [target.host], supplier, target, seenIn: ['crtsh'] }],
  });
  const free = lost({ host: 'app.expired.example', root: 'expired.example', free: true });
  assert.equal(free.dangling.level, 'high');
  assert.equal(free.dangling.params.free, true);
  assert.equal(lost({ host: 'x.herokuapp.com', root: 'herokuapp.com', free: false }, { name: 'Heroku', kind: 'site' }).dangling.level, 'high');
  const internal = lost({ host: 'x.partner.example', root: 'partner.example', free: false });
  assert.equal(internal.dangling, undefined);
  assert.equal(internal['broken-link'].level, 'medium');
});

test('certificates: expired, about to expire, and valid', () => {
  const withCert = (...certs) => judge({ names: [name('example.com', '192.0.2.1')], addresses: [server('192.0.2.1', { ports: [443] })], certs });
  assert.equal(withCert(cert(['example.com'], -100, -10))['cert-expired'].items[0].text, 'example.com');
  assert.ok(withCert(cert(['example.com'], -85, 5))['cert-expiring']);
  assert.ok(withCert(cert(['example.com'], -30, 60))['ok-certs']);
  assert.ok(withCert(cert(['example.com'], -400, -10), cert(['example.com'], -5, 85))['ok-certs'], 'the newest certificate counts');
  assert.ok(withCert(cert(['example.com'], -5, 85, { revoked: true }), cert(['example.com'], -400, -10))['cert-expired'], 'revoked ones do not');
});

test('an old certificate matters only where HTTPS may answer', () => {
  const certs = [cert(['example.com'], -1000, -900)];
  const names = [name('example.com', '192.0.2.1')];
  assert.equal(judge({ certs, names, addresses: [server('192.0.2.1', { ports: [22, 25] })] })['cert-expired'], undefined);
  assert.ok(judge({ certs, names, addresses: [server('192.0.2.1', { ports: [443] })] })['cert-expired']);
  assert.ok(judge({ certs, names, addresses: [{ ip: '192.0.2.1', edge: null, seen: null }] })['cert-expired'], 'unknown is not the same as closed');
});

test('expired certificates are listed from the most recent', () => {
  const found = judge({
    names: ['a', 'b', 'c'].map((x) => name(`${x}.example.com`, '192.0.2.1')),
    addresses: [server('192.0.2.1', { ports: [443] })],
    certs: [cert(['a.example.com'], -900, -500), cert(['b.example.com'], -100, -3), cert(['c.example.com'], -300, -100)],
  });
  assert.deepEqual(found['cert-expired'].items.map((i) => i.text), ['b.example.com', 'c.example.com', 'a.example.com']);
});

test('email: every combination of SPF and DMARC says something true', () => {
  const mail = (spf, dmarc, mx = [{ priority: 1, host: 'mail.example.com' }]) =>
    Object.fromEntries(Object.entries(judge({ dns: { ...quiet, mailKnown: true, mx, spf, dmarc } })).map(([id, f]) => [id, f.level]));
  const spf = (all, ...records) => ({ records: records.length ? records : ['v=spf1'], includes: [], all });
  const dmarc = (policy) => ({ record: 'v=DMARC1', repeated: false, policy });

  assert.deepEqual(mail(spf('-'), dmarc('reject')), { 'ok-dmarc': 'ok', 'ok-spf': 'ok' });
  assert.deepEqual(mail(spf('~'), dmarc('none')), { 'dmarc-watching': 'medium', 'ok-spf': 'ok' });
  assert.deepEqual(mail(spf('+'), dmarc(null)), { 'spf-open': 'high', 'no-dmarc': 'medium' });
  assert.deepEqual(mail(spf('?'), dmarc('quarantine')), { 'spf-weak': 'info', 'ok-dmarc': 'ok' });
  assert.deepEqual(mail(spf(null, 'v=spf1 -all', 'v=spf1 ~all'), dmarc('reject')), { 'spf-repeated': 'medium', 'ok-dmarc': 'ok' });
  assert.deepEqual(mail({ records: [], includes: [], all: null }, dmarc(null)), { 'no-dmarc': 'medium', 'no-spf': 'medium' });
  assert.deepEqual(mail({ records: [], includes: [], all: null }, dmarc('reject')), { 'no-spf': 'info', 'ok-dmarc': 'ok' });
  assert.deepEqual(mail(null, null), {}, 'nothing is said about records that could not be read');
});

test('registration: expiry and transfer lock', () => {
  const registry = (more, domain = 'example.com') => judge({
    domain, registry: { registrar: 'R', expires: inDays(300), locked: true, status: ['client transfer prohibited'], url: 'https://client.rdap.org/', ...more },
  });
  assert.deepEqual(registry({}), {});
  assert.equal(registry({ expires: inDays(40.5) })['domain-expiring'].level, 'medium');
  assert.equal(registry({ expires: inDays(3.5) })['domain-expiring'].level, 'high');
  assert.equal(registry({ expires: inDays(3.5) })['domain-expiring'].params.days, 3);
  assert.ok(registry({ expires: inDays(-2) })['domain-expiring'].params.days < 0);
  assert.equal(registry({ locked: false, status: ['active'] })['domain-unlocked'].level, 'medium');
  assert.deepEqual(registry({ locked: false, status: ['active'] }, 'example.fr'), {}, 'country registries often leave the lock out');
  assert.deepEqual(registry({ locked: false, status: [] }), {});
});

test('names that give something away', () => {
  const found = judge({
    names: [
      name('staging.example.com', '192.0.2.1'), name('vpn.example.com', '192.0.2.1'), name('www.example.com', '192.0.2.1'),
      name('nas.example.com', '192.168.1.20', { state: 'private' }),
    ],
  });
  assert.deepEqual(found['test-names'].items.map((i) => i.text), ['staging.example.com']);
  assert.deepEqual(found['entry-names'].items.map((i) => i.text), ['vpn.example.com']);
  assert.deepEqual(found['private-address'].items.map((i) => i.text), ['nas.example.com → 192.168.1.20']);
});

test('a wildcard record is worth knowing, because old names seem alive', () => {
  const found = judge({ dns: { ...quiet, wildcard: ['192.0.2.1'] } });
  assert.equal(found.wildcard.level, 'info');
  assert.equal(found.wildcard.items[0].text, '*.example.com → 192.0.2.1');
});

test('the most serious findings come first', () => {
  const found = findings({
    domain: 'example.com', date: NOW.toISOString(), registry: null, certs: [], exploited: [], relatedDomains: [],
    dns: { ...quiet, signed: true, caa: [] },
    names: [name('example.com', '192.0.2.1')],
    addresses: [server('192.0.2.1', { ports: [21, 22, 3306] })],
  }, NOW);
  assert.deepEqual(found.map((f) => f.level), ['high', 'medium', 'info', 'info', 'ok']);
});

test('words inside a name are matched whole', () => {
  assert.equal(kindOfName('dev'), 'test');
  assert.equal(kindOfName('api-test2'), 'test');
  assert.equal(kindOfName('old.shop'), 'test');
  assert.equal(kindOfName('vpn1'), 'entry');
  for (const plain of ['devices', 'contest', 'gold', 'protest', 'gitte', '']) assert.equal(kindOfName(plain), null, plain);
});

test('software names keep the version and drop the repetition', () => {
  assert.deepEqual(softwareNames(['cpe:/a:python:python', 'cpe:/a:openbsd:openssh:9.6', 'cpe:/a:python:python:3.12', 'cpe:/a:acme:small_tool']), [
    'OpenSSH 9.6', 'Python 3.12', 'Small Tool',
  ]);
  assert.deepEqual(softwareNames(['cpe:2.3:a:apache:http_server:2.4.49:*:*:*:*:*:*:*']), ['Apache HTTP Server 2.4.49']);
});

test('suppliers are recognised by the end of the name, not by a lookalike', () => {
  assert.deepEqual(supplierOf('someone.github.io'), { name: 'GitHub Pages', kind: 'site' });
  assert.equal(supplierOf('notgithub.io'), null);
  assert.deepEqual(supplierOf('files.s3.eu-south-1.amazonaws.com'), { name: 'Amazon S3', kind: 'site' });
  assert.deepEqual(supplierOf('ns-12.awsdns-34.co.uk', ['dns']), { name: 'Amazon Route 53', kind: 'dns' });
  assert.equal(supplierOf('someone.github.io', ['mail']), null);
});

test('a wildcard certificate covers one level of names', () => {
  const wild = cert(['*.example.com'], -10, 80);
  const own = cert(['www.example.com'], -10, 20);
  const covering = certificateIndex([wild, own]);
  assert.equal(covering('shop.example.com'), wild);
  assert.equal(covering('www.example.com'), wild, 'the one that lasts longer');
  assert.equal(covering('a.b.example.com'), null);
  assert.equal(covering('example.com'), null);
});

test('short certificates get a shorter warning', () => {
  assert.equal(certificateState(cert(['a'], -3, 3), NOW), 'valid');
  assert.equal(certificateState(cert(['a'], -80, 10), NOW), 'expiring');
  assert.equal(certificateState(cert(['a'], -350, 13), NOW), 'expiring');
  assert.equal(certificateState(cert(['a'], -350, 15), NOW), 'valid');
});

test('related domains come from certificates that are valid and belong to one owner', () => {
  const many = Array.from({ length: 11 }, (_, i) => `stranger${i}.example`);
  const related = readRelated([
    cert(['example.com', 'www.brand.example', '*.brand.example'], -10, 80),
    cert(['example.com', 'old-neighbour.example'], -900, -800),
    cert(['example.com', ...many], -10, 80),
    cert(['example.com', 'x.map.fastly.net'], -10, 80),
  ], 'example.com', NOW);
  assert.deepEqual(related.map((r) => r.domain), ['brand.example']);
});
