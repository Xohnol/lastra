import { parse } from 'tldts';

/** Raised when the text typed in the search bar cannot be scanned. `code` picks the message shown. */
export class InputError extends Error {
  constructor(code, input = '') {
    super(`${code}: ${input}`);
    this.name = 'InputError';
    this.code = code;
    this.input = input;
  }
}

/**
 * Turns whatever people paste (a URL, a hostname, a name with accents) into the
 * domain to scan. Names on shared hosting suffixes, such as foo.github.io, are
 * scanned on their own: the rest of github.io belongs to other people.
 */
export function readDomain(input) {
  let text = String(input ?? '').trim().toLowerCase();
  if (!text) throw new InputError('empty');
  if (text.includes('@')) throw new InputError('email', text);

  text = text
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .split(/[/?#\\]/)[0]
    .replace(/:\d+$/, '')
    .replace(/\.+$/, '');

  let host;
  try {
    host = new URL(`http://${text}/`).hostname;
  } catch {
    throw new InputError('invalid', text);
  }

  const info = parse(host, { allowPrivateDomains: true });
  if (info.isIp || host.startsWith('[')) throw new InputError('ip', host);
  if (!info.domain) throw new InputError(host.includes('.') ? 'suffix' : 'invalid', host);
  return { query: host, domain: info.domain };
}

/** The registrable domain of any hostname, or null. */
export function rootOf(host) {
  return parse(host, { allowPrivateDomains: true }).domain;
}

const LABEL = /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/;

/** True for a hostname that is `domain` or sits below it. Rejects emails and other certificate noise. */
export function isNameUnder(name, domain) {
  if (name.length > 253) return false;
  if (name !== domain && !name.endsWith(`.${domain}`)) return false;
  return name.split('.').every((label) => LABEL.test(label));
}

/** `www.example.com` → `www`; the domain itself → ''. */
export function shortName(name, domain) {
  return name === domain ? '' : name.slice(0, -(domain.length + 1));
}

/** Readable form of an internationalised name: xn--citt-0na.example → città.example. */
export function displayName(name) {
  if (!name.includes('xn--')) return name;
  return name
    .split('.')
    .map((label) => (label.startsWith('xn--') ? decodePunycode(label.slice(4)) || label : label))
    .join('.');
}

// RFC 3492. Browsers and Node expose encoding through URL, but not decoding.
function decodePunycode(text) {
  const out = [];
  const cut = text.lastIndexOf('-');
  for (const ch of cut > 0 ? text.slice(0, cut) : '') out.push(ch.codePointAt(0));
  let n = 128;
  let bias = 72;
  let i = 0;
  let pos = cut > 0 ? cut + 1 : 0;
  while (pos < text.length) {
    const start = i;
    for (let weight = 1, k = 36; ; k += 36) {
      const code = text.charCodeAt(pos++);
      const digit = code >= 97 && code <= 122 ? code - 97 : code >= 48 && code <= 57 ? code - 22 : -1;
      if (digit < 0) return null;
      i += digit * weight;
      const t = Math.min(Math.max(k - bias, 1), 26);
      if (digit < t) break;
      weight *= 36 - t;
    }
    const size = out.length + 1;
    let delta = start === 0 ? Math.floor((i - start) / 700) : Math.floor((i - start) / 2);
    delta += Math.floor(delta / size);
    let k = 0;
    while (delta > 455) {
      delta = Math.floor(delta / 35);
      k += 36;
    }
    bias = k + Math.floor((36 * delta) / (delta + 38));
    n += Math.floor(i / size);
    i %= size;
    if (n > 0x10ffff) return null;
    out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
}
