import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readDomain, rootOf, isNameUnder, shortName, displayName, InputError } from '../src/core/domain.js';

const refused = (code) => (error) => error instanceof InputError && error.code === code;

test('reads the domain out of whatever people paste', () => {
  const cases = {
    'example.com': 'example.com',
    '  Example.COM. ': 'example.com',
    'https://www.example.com/a/b?c=d#e': 'example.com',
    'http://example.com:8080': 'example.com',
    'shop.example.co.uk': 'example.co.uk',
    'comune.roma.it': 'comune.roma.it',
    'città.example.com': 'example.com',
    'bücher.de': 'xn--bcher-kva.de',
  };
  for (const [typed, domain] of Object.entries(cases)) assert.equal(readDomain(typed).domain, domain, typed);
});

test('keeps the name that was typed next to the domain it belongs to', () => {
  assert.deepEqual(readDomain('blog.example.com'), { query: 'blog.example.com', domain: 'example.com' });
});

test('a site on a shared suffix is scanned alone, not with its neighbours', () => {
  assert.equal(readDomain('someone.github.io').domain, 'someone.github.io');
});

test('says why something cannot be scanned', () => {
  assert.throws(() => readDomain(''), refused('empty'));
  assert.throws(() => readDomain('   '), refused('empty'));
  assert.throws(() => readDomain('someone@example.com'), refused('email'));
  assert.throws(() => readDomain('https://user:secret@example.com/'), refused('email'));
  assert.throws(() => readDomain('192.0.2.1'), refused('ip'));
  assert.throws(() => readDomain('http://[2001:db8::1]/'), refused('ip'));
  assert.throws(() => readDomain('co.uk'), refused('suffix'));
  assert.throws(() => readDomain('localhost'), refused('invalid'));
  assert.throws(() => readDomain('two words'), refused('invalid'));
});

test('recognises the names that belong to a domain', () => {
  assert.ok(isNameUnder('example.com', 'example.com'));
  assert.ok(isNameUnder('_dmarc.a-b.example.com', 'example.com'));
  assert.ok(!isNameUnder('notexample.com', 'example.com'));
  assert.ok(!isNameUnder('example.com.evil.test', 'example.com'));
  assert.ok(!isNameUnder('*.example.com', 'example.com'));
  assert.ok(!isNameUnder('someone@mail.example.com', 'example.com'));
  assert.ok(!isNameUnder(`${'a.'.repeat(130)}example.com`, 'example.com'));
});

test('shortens names and finds their domain', () => {
  assert.equal(shortName('a.b.example.com', 'example.com'), 'a.b');
  assert.equal(shortName('example.com', 'example.com'), '');
  assert.equal(rootOf('a.b.example.co.uk'), 'example.co.uk');
  assert.equal(rootOf('com'), null);
});

test('shows names with accents and other alphabets as people write them', () => {
  for (const name of ['bücher.example', 'città.example', '例え.example', 'пример.example', 'mañana.example', '☃-⌘.example']) {
    const ascii = new URL(`http://${name}`).hostname;
    assert.match(ascii, /^xn--/);
    assert.equal(displayName(ascii), name);
  }
  for (const name of ['plain.example', 'xn--.example', 'xn--0.example', 'xn--\u00e9.example']) assert.equal(displayName(name), name);
});
