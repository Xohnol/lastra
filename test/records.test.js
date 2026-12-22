import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRecords, readServices } from '../src/core/records.js';
import { SourceError } from '../src/core/net.js';

/** Answers from a small zone written as { 'name TYPE': [records] }. */
const zone = (records) => async (name, type) => ({ exists: true, signed: false, chain: [], records: records[`${name} ${type}`] ?? [] });
const read = (records) => readRecords(zone(records), 'example.com');

test('reads mail servers in order and understands "no mail here"', async () => {
  const dns = await read({ 'example.com MX': ['20 b.example.net', '10 a.example.net'] });
  assert.deepEqual(dns.mx, [{ priority: 10, host: 'a.example.net' }, { priority: 20, host: 'b.example.net' }]);
  assert.deepEqual((await read({ 'example.com MX': ['0 .'] })).mx, []);
  assert.deepEqual((await read({ 'example.com MX': ['0 '] })).mx, []);
});

test('reads what SPF says about servers that are not listed', async () => {
  const all = async (record) => (await read({ 'example.com TXT': [record] })).spf.all;
  assert.equal(await all('v=spf1 include:a.example -all'), '-');
  assert.equal(await all('v=spf1 ~all'), '~');
  assert.equal(await all('v=spf1 ?all'), '?');
  assert.equal(await all('v=spf1 +all'), '+');
  assert.equal(await all('v=spf1 all'), '+');
  assert.equal(await all('v=spf1 include:small.example'), null);
  assert.equal((await read({ 'example.com TXT': ['v=spf10 -all', 'something else'] })).spf.records.length, 0);
});

test('notices when any name gets an answer', async () => {
  assert.deepEqual((await read({ '*.example.com A': ['192.0.2.1'] })).wildcard, ['192.0.2.1']);
  assert.deepEqual((await read({})).wildcard, []);
});

test('follows an SPF redirect', async () => {
  const { spf } = await read({ 'example.com TXT': ['v=spf1 redirect=_spf.example.net'], '_spf.example.net TXT': ['v=spf1 -all'] });
  assert.equal(spf.all, '-');
  assert.deepEqual(spf.includes, ['_spf.example.net']);
});

test('reads the DMARC policy, and treats two records as none', async () => {
  const dmarc = async (...records) => (await read({ '_dmarc.example.com TXT': records })).dmarc;
  assert.equal((await dmarc('v=DMARC1; p=reject; rua=mailto:…@example.com')).policy, 'reject');
  assert.equal((await dmarc('v=DMARC1;P=Quarantine')).policy, 'quarantine');
  assert.equal((await dmarc('v=DMARC1; p=sometimes')).policy, null);
  assert.deepEqual(await dmarc(), { record: null, repeated: false, policy: null, reports: false });
  const twice = await dmarc('v=DMARC1; p=reject', 'v=DMARC1; p=none');
  assert.equal(twice.policy, null);
  assert.equal(twice.repeated, true);
});

test('one failed question leaves a gap, not an error', async () => {
  const dns = await readRecords(async (name, type) => {
    if (type === 'CAA') throw new SourceError('timeout');
    return { exists: true, records: [] };
  }, 'example.com');
  assert.equal(dns.caa, null);
  assert.deepEqual(dns.mx, []);
  await assert.rejects(readRecords(async () => { throw new SourceError('timeout'); }, 'example.com'), SourceError);
});

test('recognises the services behind the records, each with its proof', async () => {
  const dns = await read({
    'example.com NS': ['kate.ns.cloudflare.com', 'ns1.example.com'],
    'example.com MX': ['10 example-com.mail.protection.outlook.com'],
    'example.com TXT': ['v=spf1 include:sendgrid.net -all', 'stripe-verification=0000'],
  });
  const names = [{ name: 'shop.example.com', supplier: { name: 'Shopify', kind: 'site' }, chain: ['shops.myshopify.com'] }];
  const services = readServices(dns, names, 'example.com');
  assert.deepEqual(services.map((s) => `${s.kind} ${s.name}`).sort(), [
    'account Stripe', 'dns Cloudflare', 'dns example.com', 'mail Microsoft 365', 'sender SendGrid', 'site Shopify',
  ]);
  for (const { evidence } of services) {
    assert.ok(evidence.length);
    for (const { record, url } of evidence) assert.ok(record && url.startsWith('https://dns.google/query?'));
  }
});
