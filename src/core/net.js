/** Raised when a public source does not answer as expected. `code` picks the message shown. */
export class SourceError extends Error {
  constructor(code, detail = '') {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'SourceError';
    this.code = code;
  }
}

/**
 * A small JSON client shared by every source: one timeout per request, one place
 * that turns failures into codes people can read. `retries` lists the pauses, in
 * milliseconds, before each new attempt after a quick failure.
 */
export function createHttp({ fetch = globalThis.fetch.bind(globalThis), signal } = {}) {
  return async function getJson(url, { retries = [], ...options } = {}) {
    for (const wait of retries) {
      try {
        return await attempt(url, options);
      } catch (error) {
        // Asking again would not help after a limit, and would double the wait after a timeout.
        if (!(error instanceof SourceError) || ['limit', 'timeout'].includes(error.code)) throw error;
        await pause(wait, signal);
      }
    }
    return attempt(url, options);
  };

  async function attempt(url, { timeout = 12_000, headers, missing }) {
    const limit = AbortSignal.timeout(timeout);
    let response;
    try {
      response = await fetch(url, {
        headers,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: signal ? AbortSignal.any([signal, limit]) : limit,
      });
    } catch (error) {
      throw failure(error, signal, limit);
    }
    if (response.status === 404 && missing !== undefined) return missing;
    if (response.status === 429) throw new SourceError('limit');
    if (response.status >= 500) throw new SourceError('down', String(response.status));
    if (!response.ok) throw new SourceError('refused', String(response.status));
    try {
      return await response.json();
    } catch (error) {
      if (signal?.aborted || limit.aborted) throw failure(error, signal, limit);
      throw new SourceError('format');
    }
  }
}

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

function failure(error, signal, limit) {
  if (signal?.aborted) return signal.reason ?? error;
  if (limit.aborted) return new SourceError('timeout');
  return new SourceError('unreachable', error?.message);
}

/** Runs tasks with at most `size` at the same time. */
export function createPool(size) {
  const waiting = [];
  let running = 0;
  const next = () => {
    if (running >= size || !waiting.length) return;
    running++;
    const { task, resolve, reject } = waiting.shift();
    task().then(resolve, reject).finally(() => {
      running--;
      next();
    });
  };
  return (task) =>
    new Promise((resolve, reject) => {
      waiting.push({ task, resolve, reject });
      next();
    });
}
