const V4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export const isV4 = (ip) => V4.test(ip);

/** Addresses that only make sense inside a private network. */
export function isPrivate(ip) {
  const v4 = ip.match(V4);
  if (!v4) return /^(::1?$|f[cd]|fe[89ab])/i.test(ip);
  const [a, b] = v4.slice(1).map(Number);
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/** The name to ask Team Cymru which network announces an address. */
export function originQuery(ip) {
  if (isV4(ip)) return `${ip.split('.').reverse().join('.')}.origin.asn.cymru.com`;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = ip.includes('::')
    ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
    : left;
  const nibbles = groups.map((g) => g.padStart(4, '0')).join('');
  return `${[...nibbles].reverse().join('.')}.origin6.asn.cymru.com`;
}
