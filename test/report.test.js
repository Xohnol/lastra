import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../src/core/scan.js';
import { sourceOutcome, toMarkdown, totals } from '../src/core/report.js';
import { TEXTS } from '../src/text/index.js';
import { DEMO_DOMAIN, demoFetch } from '../src/demo/index.js';

const now = new Date('2026-06-15T12:00:00Z');
const result = await scan(DEMO_DOMAIN, { now, fetch: demoFetch(now) });
const { it, en } = TEXTS;

/** A scan that found one thing, to look closely at how it is written. */
const single = (item, more = {}) => ({
  ...result,
  findings: [{ id: 'no-caa', level: 'info', params: { n: 1 }, items: [{ text: 'x', source: 'dns', url: 'https://dns.google/', refs: [], ...item }] }],
  ...more,
});

test('counts what the map shows', () => {
  assert.deepEqual(totals(result), { names: 13, servers: 6, networks: 4, certs: 8 });
});

test('the report has the verdict, every finding with its advice, and the sources', () => {
  for (const t of [it, en]) {
    const text = toMarkdown(result, t);
    assert.match(text, new RegExp(`^# ${t.report.title}: ${DEMO_DOMAIN}\n`));
    assert.ok(text.includes(t.report.summary(4, 5)));
    for (const { id, level, params } of result.findings) {
      assert.ok(text.includes(t.findings[id].title(params)), id);
      if (level !== 'ok') assert.ok(text.includes(t.findings[id].fix(params)), id);
    }
    assert.ok(text.includes('[crt.sh](https://crt.sh/)'));
    assert.ok(text.trimEnd().endsWith(t.report.limits));
    assert.doesNotMatch(text, /undefined|\[object|NaN/);
  }
});

test('records written by strangers cannot become links or formatting', () => {
  const lines = (text) => toMarkdown(single({ text }), en).split('\n').filter((l) => l.startsWith('- ') && l.includes('Google Public DNS]'));
  assert.equal(lines('v=spf1 [click](https://evil.example) **now**')[0], '- `v=spf1 [click](https://evil.example) **now**` ([Google Public DNS](https://dns.google/))');
  assert.equal(lines('a`b')[0], '- ``a`b`` ([Google Public DNS](https://dns.google/))');
  assert.equal(lines('``x``')[0], '- ``` ``x`` ``` ([Google Public DNS](https://dns.google/))');
  assert.equal(lines('one\n# two')[0], '- `one # two` ([Google Public DNS](https://dns.google/))');
});

test('the invented example links to no evidence', () => {
  assert.ok(toMarkdown(single({}, { demo: true }), en).includes('- `x` (Google Public DNS)'));
});

test('long lists are cut, and the report says so', () => {
  const items = Array.from({ length: 25 }, (_, i) => ({ text: `n${i}.example.com`, source: 'dns', url: 'https://dns.google/', refs: [] }));
  const text = toMarkdown({ ...result, findings: [{ id: 'test-names', level: 'medium', params: { n: 25 }, items }] }, en);
  assert.ok(text.includes('`n19.example.com`') && !text.includes('`n20.example.com`'));
  assert.ok(text.includes('- and 5 more, in the JSON data'));
});

test('what the limits left out is written in the report', () => {
  const text = toMarkdown({ ...result, skipped: { names: 12, addresses: 1, certs: true } }, en);
  for (const note of ['12 names were not checked', 'One address was not checked', 'Cert Spotter has more certificates']) assert.ok(text.includes(note), note);
  assert.doesNotMatch(toMarkdown(result, en), /not checked|more certificates/);
});

test('says how each source went', () => {
  assert.equal(sourceOutcome({ state: 'done', count: 12 }, it), 'Letta, 12 risultati');
  assert.equal(sourceOutcome({ state: 'done', count: 1 }, en), 'Read, one result');
  assert.equal(sourceOutcome({ state: 'failed', count: 0, error: 'limit' }, en), 'Not read: has reached its free request limit, try again in an hour');
  assert.equal(sourceOutcome({ state: 'unavailable', count: 0 }, it), 'Non pubblica dati su questo dominio');
});
