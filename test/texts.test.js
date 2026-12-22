import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TEXTS, textsFor, formatDate } from '../src/text/index.js';
import { SOURCES } from '../src/core/sources.js';

/** Every text of a language file with its place: ['map.left', 'Chi lo fa funzionare']. */
const flat = (value, place = '') => (value && typeof value === 'object'
  ? Object.entries(value).flatMap(([key, child]) => flat(child, place ? `${place}.${key}` : key))
  : [[place, value]]);

test('every language says the same things', () => {
  const { it, ...others } = TEXTS;
  // The values that a text puts in the sentence: a translation must not lose a number, a name or a date.
  const values = ['#1', '#2', '#3', '#4'];
  const shown = (text, place) => {
    const calls = place.startsWith('findings.') ? [[{ n: '#1', days: '#2', domain: '#3' }]] : [values, values.slice(0, 3)];
    return calls.map((given) => values.filter((x) => text(...given).includes(x)).join()).join(' ');
  };
  for (const [code, texts] of Object.entries(others)) {
    const found = new Map(flat(texts));
    const problems = [...found.keys()].filter((place) => !flat(it).some(([x]) => x === place)).map((place) => `${place} is not needed`);
    for (const [place, text] of flat(it)) {
      const other = found.get(place);
      if (typeof other !== typeof text) problems.push(`${place} is missing`);
      else if (typeof text === 'function' && shown(other, place) !== shown(text, place)) problems.push(`${place} has lost a value such as {n} or \${date}`);
    }
    assert.equal(problems.map((x) => `src/text/${code}.js: ${x}`).join('\n'), '');
    assert.equal(texts.code, code);
  }
});

test('every finding and every source has its words', async () => {
  const rules = await readFile(new URL('../src/core/rules.js', import.meta.url), 'utf8');
  // Findings are written as add('id', …), add(test ? 'id' : 'id', …) or ['id', 'level'] in the table of ports.
  const written = /(?:add|addServers)\((?:[\w.]+ \? )?'([a-z-]+)'(?: : '([a-z-]+)')?|\['([a-z-]+)', '(?:high|medium|info)'\]/g;
  const ids = new Set([...rules.matchAll(written)].flatMap((m) => m.slice(1)).filter(Boolean));
  for (const t of Object.values(TEXTS)) {
    assert.deepEqual([...ids].filter((id) => !t.findings[id]), []);
    assert.deepEqual(Object.keys(t.findings).filter((id) => !ids.has(id)), []);
    assert.deepEqual(Object.keys(t.sources.gives).sort(), Object.keys(SOURCES).sort());
  }
});

test('findings explain why they matter and what to do', () => {
  for (const t of Object.values(TEXTS)) {
    for (const [id, text] of Object.entries(t.findings)) {
      for (const given of [{ n: 1, days: 1 }, { n: 3, days: 10, shared: true, free: true, repeated: true }, { n: 2, days: 0 }, { n: 2, days: -4 }]) {
        const params = { domain: 'example.com', ...given };
        const parts = id.startsWith('ok-') ? [text.title(params)] : [text.title(params), text.why(params), text.fix(params)];
        for (const part of parts) {
          assert.ok(part.length > 5, id);
          assert.doesNotMatch(part, /undefined|NaN|\{n\}/, id);
        }
      }
    }
  }
});

test('picks the language of the browser, English when it is missing', () => {
  assert.equal(textsFor('it-IT').code, 'it');
  assert.equal(textsFor('en-GB').code, 'en');
  assert.equal(textsFor('xx').code, 'en');
  assert.equal(textsFor().code, 'en');
});

test('writes dates the way each language does', () => {
  assert.equal(formatDate('2026-06-15T12:00:00Z', TEXTS.it), '15 giu 2026');
  assert.equal(formatDate('2026-06-15T12:00:00Z', TEXTS.en), 'Jun 15, 2026');
  assert.equal(formatDate(null, TEXTS.it), '');
});
