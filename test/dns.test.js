import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDns } from '../src/core/dns.js';
import { SourceError } from '../src/core/net.js';
import { isPrivate, originQuery } from '../src/core/ip.js';

/** A resolver that gives the same answer to everything and remembers what it was asked. */
function resolver(reply) {
  const urls = [];
  return { urls, ask: createDns(async (url) => { urls.push(url); return typeof reply === 'function' ? reply(url) : reply; }) };
}

test('separates the aliases that were followed from the final addresses', async () => {
  const { ask } = resolver({
    Status: 0,
    Answer: [
      { name: 'shop.example.com.', type: 5, data: 'Shops.Host.example.' },
      { name: 'shops.host.example.', type: 1, data: '192.0.2.1' },
      { name: 'shops.host.example.', type: 1, data: '192.0.2.2' },
    ],
  });
  assert.deepEqual(await ask('shop.example.com', 'A'), {
    exists: true, signed: false, chain: ['shops.host.example'], records: ['192.0.2.1', '192.0.2.2'],
  });
});

test('knows a name that does not exist from one without records', async () => {
  assert.equal((await resolver({ Status: 3 }).ask('gone.example.com', 'A')).exists, false);
  assert.deepEqual(await resolver({ Status: 0 }).ask('empty.example.com', 'A'), { exists: true, signed: false, chain: [], records: [] });
});

test('reads text the same way from both resolvers', async () => {
  const text = async (data) => (await resolver({ Status: 0, Answer: [{ type: 16, data }] }).ask('example.com', 'TXT')).records[0];
  assert.equal(await text('v=spf1 -all'), 'v=spf1 -all');
  assert.equal(await text('"v=spf1 -all"'), 'v=spf1 -all');
  assert.equal(await text('"v=spf1 include:a.example " "include:b.example -all"'), 'v=spf1 include:a.example include:b.example -all');
  assert.equal(await text('"say \\"hi\\""'), 'say "hi"');
});

test('never keeps the mailbox written in a record', async () => {
  const { ask } = resolver((url) => ({
    Status: 0,
    Answer: url.includes('CAA')
      ? [{ type: 257, data: '0 iodef "mailto:jane.doe@example.com"' }]
      : [{ type: 16, data: 'v=DMARC1; p=none; rua=mailto:jane.doe@example.com,mailto:reports@service.example' }],
  }));
  assert.deepEqual((await ask('_dmarc.example.com', 'TXT')).records, ['v=DMARC1; p=none; rua=mailto:…@example.com,mailto:…@service.example']);
  assert.deepEqual((await ask('example.com', 'CAA')).records, ['0 iodef "mailto:…@example.com"']);
});

test('asks each question once', async () => {
  const { ask, urls } = resolver({ Status: 0 });
  await Promise.all([ask('example.com', 'A'), ask('example.com', 'A'), ask('example.com', 'MX')]);
  assert.equal(urls.length, 2);
});

test('moves to the second resolver when the first fails, and stays there', async () => {
  const { ask, urls } = resolver((url) => {
    if (url.startsWith('https://dns.google/')) throw new SourceError('unreachable');
    return { Status: 0, Answer: [{ type: 1, data: '192.0.2.1' }] };
  });
  assert.deepEqual((await ask('a.example.com', 'A')).records, ['192.0.2.1']);
  await ask('b.example.com', 'A');
  assert.deepEqual(urls.map((u) => new URL(u).hostname), ['dns.google', 'cloudflare-dns.com', 'cloudflare-dns.com']);
});

test('a broken zone is a failure, not an empty answer', async () => {
  await assert.rejects(resolver({ Status: 2 }).ask('broken.example.com', 'A'), (e) => e instanceof SourceError && e.code === 'down');
});

test('recognises addresses that only work inside a private network', () => {
  for (const ip of ['10.0.0.1', '172.16.0.1', '172.31.255.1', '192.168.1.1', '127.0.0.1', '169.254.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1']) {
    assert.ok(isPrivate(ip), ip);
  }
  for (const ip of ['172.32.0.1', '192.167.1.1', '100.128.0.1', '8.8.8.8', '2001:db8::1']) assert.ok(!isPrivate(ip), ip);
});

test('builds the question that finds the network of an address', () => {
  assert.equal(originQuery('192.0.2.10'), '10.2.0.192.origin.asn.cymru.com');
  const v6 = '1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.8.b.d.0.1.0.0.2.origin6.asn.cymru.com';
  assert.equal(originQuery('2001:db8::1'), v6);
  assert.equal(originQuery('2001:0db8:0000:0000:0000:0000:0000:0001'), v6);
});
