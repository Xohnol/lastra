/**
 * Puts everything in one file, dist/lastra.html: it opens with a double click,
 * needs no server and asks nothing of the network except the public sources.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url));
const FONTS = [
  ['Barlow', 'barlow', [400, 500, 600]],
  ['Barlow Semi Condensed', 'barlow-semi-condensed', [500, 600]],
];

const faces = await Promise.all(FONTS.flatMap(([family, id, weights]) => weights.map(async (weight) => {
  const file = await read(`node_modules/@fontsource/${id}/files/${id}-latin-${weight}-normal.woff2`);
  return `@font-face{font-family:'${family}';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${file.toString('base64')}) format('woff2')}`;
})));

const { outputFiles } = await build({
  entryPoints: [new URL('../src/web/app.js', import.meta.url).pathname],
  bundle: true,
  format: 'iife',
  target: 'es2023',
  charset: 'utf8',
  legalComments: 'inline',
  write: false,
});

const script = `\n${outputFiles[0].text.replaceAll('</script', '<\\/script')}`;
const style = `\n${await read('src/web/style.css')}\n${faces.join('\n')}\n`;
const hash = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

// The page can only run its own code and only talk over https.
const policy = [
  "default-src 'none'",
  `script-src ${hash(script)}`,
  `style-src ${hash(style)}`,
  'font-src data:',
  'img-src data:',
  'connect-src https:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

// The page travels on its own, so the licences of what it contains travel inside it.
const licences = [
  ['Lastra', await read('LICENSE')],
  ['tldts', await read('node_modules/tldts/LICENSE')],
  ['Public Suffix List, used by tldts', 'https://publicsuffix.org, Mozilla Public License 2.0, https://mozilla.org/MPL/2.0/'],
  ['Barlow and Barlow Semi Condensed', await read('node_modules/@fontsource/barlow/LICENSE')],
].map(([name, text]) => `${name}\n\n${String(text).trim().replace(/-{2,}\n?/g, '')}`).join('\n\n\n');

const parts = {
  policy: `<meta http-equiv="Content-Security-Policy" content="${policy}">`,
  style: `<style>${style}</style>`,
  script: `<script>${script}</script>`,
  licences: `<!--\n${licences}\n-->`,
};
const page = (await read('src/web/index.html')).toString().replace(/<!-- (policy|style|script|licences) -->/g, (_, part) => parts[part]);

await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
await writeFile(new URL('../dist/lastra.html', import.meta.url), page);
console.log(`dist/lastra.html, ${Math.round(page.length / 1024)} KB`);
