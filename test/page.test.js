import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { promisify } from 'node:util';

const root = new URL('../', import.meta.url);
let page;

before(async () => {
  await promisify(execFile)(process.execPath, ['scripts/build.js'], { cwd: root });
  page = await readFile(new URL('dist/lastra.html', root), 'utf8');
});

const between = (tag) => page.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))[1];
const sha256 = (text) => createHash('sha256').update(text).digest('base64');

test('the page is one file that loads nothing else', () => {
  const outside = page.replace(/<script>[\s\S]*<\/script>/, '').match(/(?:src|href)="(?!#|data:)[^"]*"|url\((?!#|data:)[^)]*\)|@import[^;]*/g);
  assert.equal(outside, null);
  assert.equal(page.match(/<script/g).length, 1);
});

test('the page carries the licences of what it contains', () => {
  const notes = page.slice(page.lastIndexOf('<!--'), page.lastIndexOf('-->'));
  for (const owner of ['Xohnol', 'Rémi Berson', 'Mozilla Public License 2.0', 'The Barlow Project Authors', 'SIL OPEN FONT LICENSE']) {
    assert.ok(notes.includes(owner), owner);
  }
});

test('the page can run only its own code', () => {
  const policy = page.match(/Content-Security-Policy" content="([^"]*)"/)[1];
  assert.ok(policy.startsWith("default-src 'none'"));
  assert.ok(policy.includes(`script-src 'sha256-${sha256(between('script'))}'`));
  assert.ok(policy.includes(`style-src 'sha256-${sha256(between('style'))}'`));
  assert.doesNotMatch(policy, /unsafe|\*/);
  assert.ok(page.indexOf('Content-Security-Policy') < page.indexOf('<style>'));
});

test('no part of the page turns data into HTML or code', async () => {
  const folder = new URL('src/web/', root);
  for (const file of (await readdir(folder)).filter((f) => f.endsWith('.js'))) {
    const code = await readFile(new URL(file, folder), 'utf8');
    assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, file);
  }
});
