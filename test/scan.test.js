import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan, LIMITS } from '../src/core/scan.js';
import { InputError } from '../src/core/domain.js';
import { SourceError } from '../src/core/net.js';
import { DEMO_DOMAIN, demoFetch } from '../src/demo/index.js';

const now = new Date('2026-06-15T12:00:00Z');
const limits = { ...LIMITS, crtShRetries: [] };
const example = demoFetch(now);
const slow = demoFetch(now, { pause: 0.1 });

/** Scans the invented company. `change` can answer in place of a source: { 'crt.sh': () => Response }. */
const scanExample = (change = {}, options = {}) => scan(DEMO_DOMAIN, {
  now,
  limits,
  fetch: async (url, init) => (change[new URL(url).hostname] ?? example)(url, init),
  ...options,
});
const down = async () => new Response('Bad gateway', { status: 502 });
const levels = (result) => Object.fromEntries(result.findings.map((f) => [f.id, f.level]));
const byState = (result, state) => result.names.filter((n) => n.state === state).map((n) => n.name.split('.')[0]);

test('the invented company gives a complete picture', async () => {
  const result = await scanExample();
  assert.equal(result.done, true);
  assert.equal(byState(result, 'live').length, 13);
  assert.deepEqual(byState(result, 'dangling'), ['assistenza']);
  assert.deepEqual(byState(result, 'private'), ['nas']);
  assert.deepEqual(byState(result, 'gone').sort(), ['extranet', 'fiera', 'negozio2', 'promo2022']);
  assert.deepEqual(result.networks.map((n) => n.name).sort(), ['Cloudflare, Inc.', 'Fibra Uffici S.p.A.', 'Hosting Nord S.r.l.', 'Nuvola Uno GmbH']);
  assert.deepEqual(result.relatedDomains.map((r) => r.domain), ['aurora-ricambi.example']);
  assert.deepEqual(levels(result), {
    exploited: 'high', 'open-database': 'high', 'open-remote': 'high', dangling: 'high',
    vulnerable: 'medium', 'cert-expired': 'medium', 'cert-expiring': 'medium', 'dmarc-watching': 'medium', 'test-names': 'medium',
    'open-ssh': 'info', 'entry-names': 'info', 'private-address': 'info', 'no-dnssec': 'info', 'no-caa': 'info',
    'ok-spf': 'ok',
  });
});

test('every finding comes with its source and a link to check it', async () => {
  const { findings, sources } = await scanExample();
  for (const { id, items } of findings) {
    assert.ok(items.length, id);
    for (const item of items) {
      assert.ok(sources[item.source], id);
      assert.match(item.url, /^https:\/\//, id);
    }
  }
});

test('no person, email or phone number is kept, even when a source shows them', async () => {
  const everything = JSON.stringify(await scanExample());
  assert.doesNotMatch(everything, /persona/i);
  assert.doesNotMatch(everything, /[a-z0-9._%+-]+@[a-z0-9.-]+/i);
});

test('only the listed sources are contacted, never the scanned site', async () => {
  const hosts = new Set();
  await scanExample({}, { fetch: (url, init) => { hosts.add(new URL(url).hostname); return example(url, init); } });
  assert.deepEqual([...hosts].sort(), [
    'api.certspotter.com', 'crt.sh', 'dns.google', 'internetdb.shodan.io', 'raw.githubusercontent.com', 'rdap.org',
  ]);
});

test('a source that is down is reported and does not stop the others', async () => {
  const hosts = { certspotter: 'api.certspotter.com', crtsh: 'crt.sh', rdap: 'rdap.org', internetdb: 'internetdb.shodan.io' };
  for (const [id, host] of Object.entries(hosts)) {
    const result = await scanExample({ [host]: down });
    assert.equal(result.done, true, id);
    assert.deepEqual([result.sources[id].state, result.sources[id].error], ['failed', 'down'], id);
    assert.ok(byState(result, 'live').length >= 12, id);
  }
  const noFlaws = await scanExample({ 'raw.githubusercontent.com': down });
  assert.equal(noFlaws.sources.kev.state, 'failed');
  assert.equal(levels(noFlaws).exploited, undefined);
  assert.equal(levels(noFlaws).vulnerable, 'medium');
});

test('without any certificate source the domain itself is still read', async () => {
  const result = await scanExample({ 'crt.sh': down, 'api.certspotter.com': down });
  assert.deepEqual(byState(result, 'live'), [DEMO_DOMAIN.split('.')[0], 'www']);
  assert.equal(levels(result)['dmarc-watching'], 'medium');
});

test('a source that answers only some questions is marked as partial', async () => {
  let asked = 0;
  const result = await scanExample({
    'internetdb.shodan.io': (url, init) => (++asked > 2 ? new Response('{}', { status: 429 }) : example(url, init)),
  });
  assert.deepEqual(result.sources.internetdb, { state: 'partial', count: 2, error: 'limit' });
});

test('says so when the domain does not exist or nothing answers', async () => {
  await assert.rejects(scan('not-registered.example', { now, fetch: example }), (e) => e instanceof InputError && e.code === 'missing');
  await assert.rejects(scanExample({ 'dns.google': down, 'cloudflare-dns.com': down }), SourceError);
});

test('more pages of Cert Spotter are read only when crt.sh is missing', async () => {
  const pages = [];
  const certspotter = async (url) => {
    const after = new URL(url).searchParams.get('after');
    pages.push(after);
    const start = after ? Number(after) + 1 : 0;
    return new Response(JSON.stringify(Array.from({ length: 100 }, (_, i) => ({
      id: String(start + i), serial_number: (start + i + 1).toString(16), dns_names: [`www.${DEMO_DOMAIN}`],
      issuer: { friendly_name: 'CA' }, not_before: '2026-06-01T00:00:00Z', not_after: '2026-08-30T00:00:00Z',
    }))));
  };
  const alone = await scanExample({ 'api.certspotter.com': certspotter, 'crt.sh': down });
  assert.deepEqual(pages, [null, '99', '199']);
  assert.equal(alone.sources.certspotter.count, 300);
  assert.equal(alone.skipped.certs, true);

  pages.length = 0;
  const together = await scanExample({ 'api.certspotter.com': certspotter });
  assert.deepEqual(pages, [null]);
  assert.equal(together.skipped.certs, false);
});

test('when a later page fails the first ones are kept', async () => {
  let page = 0;
  const result = await scanExample({
    'crt.sh': down,
    'api.certspotter.com': async () => (++page > 1 ? new Response('{}', { status: 429 }) : new Response(JSON.stringify(
      Array.from({ length: 100 }, (_, i) => ({ id: String(i), serial_number: `${i}`, dns_names: [`api.${DEMO_DOMAIN}`], not_before: '2026-06-01T00:00:00Z', not_after: '2026-08-30T00:00:00Z' })),
    ))),
  });
  assert.equal(page, 2);
  assert.deepEqual(result.sources.certspotter, { state: 'partial', count: 100, error: 'limit' });
  assert.equal(result.skipped.certs, true);
  assert.ok(byState(result, 'live').includes('api'));
});

test('the report does not wait for crt.sh, and is completed when it arrives', async () => {
  let arrive;
  const late = new Promise((resolve) => { arrive = resolve; });
  const early = [];
  const result = await scanExample({
    'crt.sh': async (url, init) => {
      await late;
      return example(url, init);
    },
  }, {
    onUpdate: (r) => {
      if (!r.ready || r.done) return;
      if (!early.length) early.push(structuredClone(r));
      arrive();
    },
  });
  const [first] = early;
  assert.equal(first.sources.crtsh.state, 'running');
  assert.equal(levels(first).exploited, 'high');
  assert.ok(first.names.every((n) => n.state !== 'waiting'));
  assert.ok(first.names.length < result.names.length);

  // Whichever source is the last, the end is the same.
  const picture = ({ findings, names, sources, skipped }) => ({
    findings: findings.map((f) => [f.id, f.level, f.items.map((i) => i.text)]),
    names: names.map((n) => [n.name, n.state, [...n.seenIn].sort()]),
    sources,
    skipped,
  });
  assert.deepEqual(picture(result), picture(await scanExample()));
});

test('without other certificates there is no early report', async () => {
  let ready = 0;
  await scanExample({ 'api.certspotter.com': down, 'crt.sh': slow }, { onUpdate: (r) => { if (r.ready && !r.done) ready++; } });
  assert.equal(ready, 0);
});

test('what failed in the early report is asked again for the complete one', async () => {
  let asked = 0;
  const early = [];
  const result = await scanExample({
    'crt.sh': slow,
    'raw.githubusercontent.com': (url, init) => (++asked > 1 ? example : down)(url, init),
  }, { onUpdate: (r) => { if (r.ready && !r.done) early.push(levels(r).exploited); } });
  assert.equal(early[0], undefined);
  assert.equal(levels(result).exploited, 'high');
  assert.deepEqual([result.sources.kev.state, result.sources.kev.error], ['done', undefined]);
});

test('a source that was not needed is not shown as read', async () => {
  const result = await scanExample({ 'crt.sh': slow, 'internetdb.shodan.io': down });
  assert.equal(result.sources.kev.state, 'unneeded');
});

test('"www" is shown only when it answers or a source has seen it', async () => {
  const www = `www.${DEMO_DOMAIN}`;
  const noWww = async (url, init) => (new URL(url).searchParams.get('name') === www ? new Response('{"Status":3}') : example(url, init));
  const row = (serial, name) => ({ id: serial, serial_number: serial, name_value: name, issuer_name: 'O=CA', not_before: '2026-06-01T00:00:00', not_after: '2026-08-30T00:00:00' });
  const states = async (name) => {
    const result = await scanExample({ 'dns.google': noWww, 'api.certspotter.com': down, 'crt.sh': async () => new Response(JSON.stringify([row('0a', name)])) });
    return result.names.filter((n) => n.name === www).map((n) => n.state);
  };
  assert.deepEqual(await states(DEMO_DOMAIN), []);
  assert.deepEqual(await states(www), ['gone']);
});

test('the same certificate from two sources is counted once, with the name people know', async () => {
  const cert = { serial_number: '0A1F', not_before: '2026-06-01T00:00:00', not_after: '2026-08-30T00:00:00' };
  const other = { ...cert, serial_number: '0B2F' };
  const legal = 'C=GR, O=Hellenic Academic and Research Institutions CA, CN=HARICA TLS';
  const result = await scanExample({
    'api.certspotter.com': async () => new Response(JSON.stringify([{ ...cert, id: '1', dns_names: [DEMO_DOMAIN], issuer: { friendly_name: 'HARICA' } }])),
    'crt.sh': async () => new Response(JSON.stringify([cert, other].map((c, id) => ({ ...c, id, issuer_name: legal, name_value: DEMO_DOMAIN })))),
  });
  assert.equal(result.certs.length, 2);
  assert.deepEqual(result.certs.map((c) => c.issuer), ['HARICA', 'HARICA']);
  assert.deepEqual(result.certs.find((c) => c.id === 'a1f').seenIn.sort(), ['certspotter', 'crtsh']);
});

test('very large domains stop at the limits and say what was left out', async () => {
  const result = await scanExample({}, { limits: { ...limits, names: 6, addresses: 2 } });
  assert.equal(result.names.filter((n) => n.state !== 'skipped').length, 6);
  assert.equal(result.skipped.names, result.names.filter((n) => n.state === 'skipped').length);
  assert.ok(result.skipped.names > 0);
  assert.equal(result.addresses.length, 2);
  assert.ok(result.skipped.addresses > 0);
});

test('the picture grows while the scan runs', async () => {
  const seen = [];
  await scanExample({}, { onUpdate: (r) => seen.push([r.done, r.names.length]) });
  assert.ok(seen.length > 10);
  assert.deepEqual(seen.map(([done]) => done).lastIndexOf(false) < seen.findIndex(([done]) => done), true);
  assert.ok(seen[0][1] < seen.at(-1)[1]);
});

test('a cancelled scan ends and stops reporting', async () => {
  const moments = [() => true, (r) => r.sources.certspotter.state === 'running', (r) => r.ready];
  for (const isTime of moments) {
    const stop = new AbortController();
    let after = 0;
    const running = scanExample({ 'crt.sh': slow }, {
      signal: stop.signal,
      onUpdate: (r) => {
        if (stop.signal.aborted) after++;
        else if (isTime(r)) stop.abort(new Error('cancelled'));
      },
    });
    await assert.rejects(running, /cancelled/);
    assert.equal(after, 0);
  }
});

test('a mistake in the code is never hidden as a source that failed', async () => {
  let updates = 0;
  await assert.rejects(scanExample({}, { onUpdate: () => { if (++updates === 5) throw new RangeError('bug'); } }), RangeError);
});
