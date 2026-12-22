import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHttp, createPool, SourceError } from '../src/core/net.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const failsWith = (code) => (error) => error instanceof SourceError && error.code === code;

test('returns the JSON of an answer and never sends credentials or the page address', async () => {
  let sent;
  const getJson = createHttp({ fetch: async (url, options) => { sent = options; return json({ ok: 1 }); } });
  assert.deepEqual(await getJson('https://source.example/'), { ok: 1 });
  assert.equal(sent.credentials, 'omit');
  assert.equal(sent.referrerPolicy, 'no-referrer');
});

test('turns every failure into a code people can read', async () => {
  const answer = (make) => createHttp({ fetch: async () => make() })('https://source.example/');
  await assert.rejects(answer(() => json({}, 429)), failsWith('limit'));
  await assert.rejects(answer(() => json({}, 502)), failsWith('down'));
  await assert.rejects(answer(() => json({}, 403)), failsWith('refused'));
  await assert.rejects(answer(() => json({}, 404)), failsWith('refused'));
  await assert.rejects(answer(() => new Response('<html>')), failsWith('format'));
  await assert.rejects(answer(() => { throw new TypeError('Failed to fetch'); }), failsWith('unreachable'));
});

test('a missing page can be an answer', async () => {
  const getJson = createHttp({ fetch: async () => json({ detail: 'nothing' }, 404) });
  assert.equal(await getJson('https://source.example/', { missing: null }), null);
});

test('stops waiting for a slow source', async () => {
  const slow = (url, { signal }) => new Promise((resolve, reject) => {
    const answer = setTimeout(resolve, 5_000);
    signal.addEventListener('abort', () => {
      clearTimeout(answer);
      reject(signal.reason);
    });
  });
  await assert.rejects(createHttp({ fetch: slow })('https://source.example/', { timeout: 20 }), failsWith('timeout'));
});

test('tries again after a quick failure, not after a limit', async () => {
  let calls = 0;
  const flaky = createHttp({ fetch: async () => (++calls < 3 ? json({}, 502) : json(['ok'])) });
  assert.deepEqual(await flaky('https://source.example/', { retries: [1, 1] }), ['ok']);
  assert.equal(calls, 3);

  calls = 0;
  const down = createHttp({ fetch: async () => { calls++; return json({}, 502); } });
  await assert.rejects(down('https://source.example/', { retries: [1, 1] }), failsWith('down'));
  assert.equal(calls, 3);

  calls = 0;
  const limited = createHttp({ fetch: async () => { calls++; return json({}, 429); } });
  await assert.rejects(limited('https://source.example/', { retries: [1, 1] }), failsWith('limit'));
  assert.equal(calls, 1);
});

test('a cancelled scan stops at once, even while it waits to try again', async () => {
  const stop = new AbortController();
  const getJson = createHttp({ signal: stop.signal, fetch: async () => json({}, 502) });
  const asked = getJson('https://source.example/', { retries: [60_000] });
  setTimeout(() => stop.abort(new Error('cancelled')), 10);
  await assert.rejects(asked, /cancelled/);
});

test('a pool never runs more tasks than allowed', async () => {
  const pool = createPool(3);
  let running = 0;
  let most = 0;
  const task = (i) => async () => {
    most = Math.max(most, ++running);
    await new Promise((resolve) => setTimeout(resolve, 2));
    running--;
    if (i === 4) throw new Error('one fails');
    return i;
  };
  const results = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => pool(task(i))));
  assert.equal(most, 3);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 9);
});
