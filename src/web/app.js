import { h, s } from './dom.js';
import { drawBones, pencilCircle } from './bones.js';
import { renderMap } from './map.js';
import { renderReport } from './report.js';
import { renderNames, renderCerts, renderSources } from './tables.js';
import { renderDetails } from './details.js';
import { scan as runScan } from '../core/scan.js';
import { InputError, displayName, readDomain } from '../core/domain.js';
import { SourceError } from '../core/net.js';
import { SOURCES } from '../core/sources.js';
import { toMarkdown, totals } from '../core/report.js';
import { TEXTS, textsFor, formatDate } from '../text/index.js';
import { demoFetch, DEMO_DOMAIN } from '../demo/index.js';

const EXAMPLE = 'example';
const main = document.getElementById('main');
const panel = document.getElementById('details');
const language = document.getElementById('language');
const state = { t: textsFor(remembered() ?? navigator.language), scan: null, stop: null, error: null, allNetworks: false, asked: '' };
let cage = null;

// ---- Scanning ----

/** The address bar holds the domain, so a scan can be bookmarked or sent to someone. */
function follow() {
  const asked = readHash();
  state.stop?.abort();
  closeDetails();
  Object.assign(state, { scan: null, error: null, allNetworks: false, asked });
  if (asked) start(asked);
  else render();
}

function readHash() {
  const text = location.hash.slice(1);
  try {
    return decodeURIComponent(text);
  } catch {
    return text; // A link that was cut in the middle of a character.
  }
}

async function start(asked) {
  const example = asked === EXAMPLE;
  let readable = false;
  const stop = new AbortController();
  state.stop = stop;
  const now = new Date();
  try {
    await runScan(example ? DEMO_DOMAIN : asked, {
      now,
      signal: stop.signal,
      fetch: example ? demoFetch(now, { pause: 1 }) : undefined,
      onUpdate: (scan) => {
        // Once there is a report to read, the page changes only one more time: when nothing is missing.
        if (readable && !scan.done) return;
        readable = scan.ready;
        scan.demo = example;
        state.scan = scan;
        renderSoon();
      },
    });
  } catch (error) {
    if (!stop.signal.aborted) refuse(asked, error);
  }
}

/** Back to the first page, with the reason and the text still in the field. */
function refuse(asked, error) {
  state.stop?.abort();
  Object.assign(state, { scan: null, asked, error: ['crash'] });
  if (error instanceof InputError) state.error = [error.code, displayName(error.input)];
  else if (error instanceof SourceError) state.error = ['offline'];
  else console.error(error);
  render();
}

function submit(event) {
  event.preventDefault();
  const asked = event.target.elements.domain.value.trim();
  try {
    readDomain(asked);
  } catch (error) {
    // Checked here so that an email address typed by mistake never reaches the browser history.
    refuse(asked, error);
    return;
  }
  if (location.hash.slice(1) === encodeURIComponent(asked)) follow();
  else location.hash = encodeURIComponent(asked);
}

// ---- Drawing ----

let queued = false;
function renderSoon() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    render();
  });
}

function render() {
  const { t, scan } = state;
  document.documentElement.lang = t.code;
  document.title = scan ? `${displayName(scan.domain)} · Lastra` : 'Lastra';
  language.value = t.code;
  language.setAttribute('aria-label', t.language);
  document.getElementById('note').textContent = t.footer;

  const slot = document.getElementById('top-search');
  slot.replaceChildren(...(scan ? [searchForm(state.asked === EXAMPLE ? '' : state.asked)] : []));
  keepPlace(() => {
    main.replaceChildren(...(scan ? resultView(scan, t) : [startView(t)]));
    redraw();
  });
  if (state.error) document.getElementById('domain')?.focus();
}

const redraw = () => cage?.draw();

/** Changes the page without moving the part that is being read, or closing what was opened. */
function keepPlace(change) {
  const top = (id) => document.getElementById(id)?.getBoundingClientRect().top;
  const opened = [...main.querySelectorAll('details[open]')].map((d) => d.id);
  const reading = [...main.querySelectorAll('#report, #report [id], #report ~ [id]')].map((x) => x.id).findLast((id) => top(id) < innerHeight / 2);
  const before = top(reading);
  change();
  for (const id of opened) document.getElementById(id)?.setAttribute('open', '');
  const after = top(reading);
  if (before !== undefined && after !== undefined) scrollBy({ top: after - before, behavior: 'instant' });
}

function searchForm(value = '') {
  const { t, error } = state;
  return h('form', { class: 'search', role: 'search', onsubmit: submit },
    h('label', { for: 'domain' }, t.start.field),
    h('input', {
      id: 'domain', name: 'domain', type: 'text', inputmode: 'url', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false',
      placeholder: t.start.placeholder, value, 'aria-describedby': error ? 'error' : null, 'aria-invalid': error ? 'true' : null,
    }),
    h('button', { type: 'submit' }, t.start.go),
  );
}

function startView(t) {
  cage = null;
  const { error, asked } = state;
  return h('div', { class: 'start' },
    h('section', { class: 'hero wrap' },
      h('div', null,
        h('h1', null, t.start.title),
        h('p', null, t.start.intro),
        searchForm(asked === EXAMPLE ? '' : asked),
        error && h('p', { id: 'error', role: 'alert' }, t.errors[error[0]](error[1])),
        h('p', { class: 'try' }, h('a', { href: `#${EXAMPLE}` }, t.start.example)),
      ),
      plate(),
    ),
    h('ul', { class: 'promises wrap' }, t.start.promises.map(([title, text]) => h('li', null, h('h2', null, title), h('p', null, text)))),
  );
}

/** The picture on the first page: the map in miniature, with names any domain could have. */
function plate() {
  const words = [['www', 72, 1], ['shop', 128, 4], ['api', 186, 2], ['vpn', 246, 1], ['blog', 304, 3], ['cdn', 360, 5]];
  const services = [['dns', 92, 2], ['mail', 150, 3], ['tls', 212, 6], ['spf', 272, 1], ['mx', 332, 2]];
  const reach = 92;
  const target = (side) => ([, y, dots]) => ({ x: 200 + side * reach, y, dots });
  const label = (side) => ([text, y]) => s('text', { x: 200 + side * (reach + 9), y: y + 6, 'text-anchor': side < 0 ? 'end' : 'start' }, text);
  return s('svg', { class: 'plate', viewBox: '0 0 400 410', 'aria-hidden': 'true' },
    s('radialGradient', { id: 'light', r: 0.62 }, s('stop', { offset: 0 }), s('stop', { offset: 1, 'stop-opacity': 0 })),
    s('rect', { class: 'film-sheet', x: 14, y: 12, width: 372, height: 390, rx: 9 }),
    s('rect', { class: 'light', x: 14, y: 12, width: 372, height: 390, rx: 9 }),
    drawBones({ height: 402, spine: 200, size: 40, targets: [...words.map(target(1)), ...services.map(target(-1))] }),
    words.map(label(1)), services.map(label(-1)),
    s('g', { class: 'marks' }, pencilCircle({ x: 301, y: 236, width: 28, height: 18 }, 3)),
    s('path', { class: 'clip', d: 'M168 4h64a6 6 0 0 1 6 6v12h-76V10a6 6 0 0 1 6-6Z' }),
  );
}

function resultView(scan, t) {
  const count = totals(scan);
  const context = { open: openDetails };
  cage = renderMap(scan, t, {
    ...context,
    allNetworks: state.allNetworks,
    toggleNetworks: () => {
      state.allNetworks = !state.allNetworks;
      render();
    },
  });
  const sources = Object.entries(scan.sources);
  const failed = sources.filter(([, x]) => ['failed', 'partial'].includes(x.state));
  const noCerts = ['certspotter', 'crtsh'].every((id) => scan.sources[id].state === 'failed');

  return [
    h('section', { class: 'film', 'aria-busy': scan.ready ? null : 'true' },
      h('div', { class: 'wrap' },
        h('header', null,
          h('div', null,
            h('h1', null, displayName(scan.domain)),
            scan.ready && h('button', { type: 'button', class: 'verdict', onclick: () => document.getElementById('report').scrollIntoView({ behavior: 'smooth' }) }, verdict(scan, t)),
            h('p', null, scan.demo ? t.map.example : `${formatDate(scan.date, t)}, ${t.map.public.toLowerCase()}`),
            // Letters of other alphabets can imitate a known name: the form used in the DNS does not lie.
            scan.domain.includes('xn--') && h('p', null, scan.domain),
            scan.query !== scan.domain && scan.query !== `www.${scan.domain}` && h('p', null, t.map.searched(displayName(scan.query), displayName(scan.domain))),
          ),
          h('ul', { class: 'counts' }, Object.entries(count).map(([key, n]) => h('li', null, h('strong', null, n.toLocaleString(t.code)), ' ', t.map.counts[key](n)))),
        ),
        !scan.done && h('div', { class: 'feed', role: 'status' },
          h('p', null, scan.ready ? t.map.slow : t.map.developing),
          !scan.ready && h('ul', null, sources.filter(([id]) => id !== 'kev').map(([id, x]) => h('li', { class: x.state }, SOURCES[id].name))),
        ),
        scan.ready && failed.length > 0 && h('div', { class: 'gaps' },
          noCerts && h('p', null, t.tables.certsFailed),
          failed.map(([id, x]) => h('p', null, t.sources.gap(SOURCES[id].name, t.sources.errors[x.error], t.sources.gives[id], x.state === 'partial'))),
        ),
        cage,
        h('p', { class: 'legend' }, t.map.legend),
      ),
    ),
    ...(scan.ready ? [
      // Only a complete report is worth keeping.
      renderReport(scan, t, { ...context, actions: scan.done && reportActions(scan, t) }),
      renderNames(scan, t, context),
      renderCerts(scan, t),
      renderSources(scan, t),
    ].filter(Boolean) : []),
  ];
}

const verdict = (scan, t) => {
  const count = (level) => scan.findings.filter((f) => f.level === level).length;
  return t.report.summary(count('high'), count('medium'));
};

function reportActions(scan, t) {
  const copy = h('button', {
    type: 'button',
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(toMarkdown(scan, t));
        copy.textContent = t.report.copied;
      } catch {
        copy.textContent = t.report.copyFailed;
      }
      setTimeout(() => { copy.textContent = t.report.copy; }, 2500);
    },
  }, t.report.copy);
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(scan, null, 2)], { type: 'application/json' }));
    h('a', { href: url, download: `lastra-${scan.domain}-${scan.date.slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return [
    copy,
    h('button', { type: 'button', onclick: () => print() }, t.report.print),
    h('button', { type: 'button', onclick: save }, t.report.json),
  ];
}

// ---- Details panel ----

let opener = null;
function openDetails(ref) {
  const content = renderDetails(ref, state.scan, state.t, openDetails);
  if (!content) return;
  if (panel.hidden) {
    opener = document.activeElement;
    // The panel opens on the far side, so the word that was chosen stays in view.
    panel.classList.toggle('left', opener.getBoundingClientRect().x > innerWidth / 2);
  }
  panel.replaceChildren(h('button', { type: 'button', class: 'close', onclick: closeDetails }, state.t.details.close), ...content.filter(Boolean));
  panel.hidden = false;
  panel.scrollTop = 0;
  panel.querySelector('h2').focus();
}

function closeDetails() {
  if (panel.hidden) return;
  panel.hidden = true;
  if (opener?.isConnected) opener.focus();
}

// ---- Page ----

function remembered(code) {
  try {
    if (code) localStorage.setItem('lastra-language', code);
    return localStorage.getItem('lastra-language');
  } catch {
    return null; // Private windows may refuse storage: the browser language is used instead.
  }
}

language.append(...Object.values(TEXTS).map((t) => h('option', { value: t.code, lang: t.code }, t.label)));
language.addEventListener('change', () => {
  state.t = TEXTS[language.value];
  remembered(state.t.code);
  closeDetails();
  render();
});
addEventListener('hashchange', follow);
addEventListener('beforeprint', () => {
  // Paper cannot be clicked, so what matters is opened. The rest stays short: some domains have thousands of certificates.
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  document.querySelectorAll('.group:not(.info) .evidence .more, #names .paged > .more').forEach((button) => button.click());
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDetails(); });
new ResizeObserver(redraw).observe(main);
document.fonts?.ready.then(redraw);
follow();
