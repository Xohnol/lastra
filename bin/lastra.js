#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { scan, toMarkdown, TEXTS, textsFor, SOURCES, InputError } from '../src/core/index.js';

const HELP = `lastra <domain> [--json] [--lang ${Object.keys(TEXTS).join('|')}]

Prints a report on a domain, read from public sources only.

  --json       print everything that was found as JSON
  --lang       language of the report (default: the system language)
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    json: { type: 'boolean' },
    lang: { type: 'string', default: Intl.DateTimeFormat().resolvedOptions().locale },
    help: { type: 'boolean', short: 'h' },
  },
});

if (values.help || positionals.length !== 1) {
  process.stdout.write(HELP);
  process.exit(values.help ? 0 : 2);
}

const t = textsFor(values.lang);
const reported = new Set();

try {
  const result = await scan(positionals[0], {
    // Some sources turn away clients that do not say who they are.
    fetch: (url, options) => fetch(url, { ...options, headers: { 'user-agent': 'lastra', ...options.headers } }),
    // Progress goes to stderr, so the report can be redirected to a file.
    onUpdate: ({ sources }) => {
      for (const [id, { state }] of Object.entries(sources)) {
        if (['waiting', 'running'].includes(state) || reported.has(id)) continue;
        reported.add(id);
        process.stderr.write(`${SOURCES[id].name}: ${t.sources.states[state]}\n`);
      }
    },
  });
  process.stdout.write(values.json ? `${JSON.stringify(result, null, 2)}\n` : toMarkdown(result, t));
} catch (error) {
  const known = error instanceof InputError ? t.errors[error.code](error.input) : error.name === 'SourceError' ? t.errors.offline() : null;
  if (!known) throw error;
  process.stderr.write(`${known}\n`);
  process.exitCode = 1;
}
