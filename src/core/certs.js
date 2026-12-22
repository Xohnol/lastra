import { supplierOf } from './catalog.js';
import { rootOf } from './domain.js';

const DAY = 86_400_000;

/** Returns a lookup from a hostname to the certificate that covers it for longest. */
export function certificateIndex(certs) {
  const latest = new Map();
  for (const cert of certs) {
    if (cert.revoked) continue;
    for (const name of cert.names) {
      const best = latest.get(name);
      if (!best || cert.to > best.to) latest.set(name, cert);
    }
  }
  return (name) => {
    const own = latest.get(name);
    const wild = latest.get(`*.${name.slice(name.indexOf('.') + 1)}`);
    if (!own || !wild) return own ?? wild ?? null;
    return own.to >= wild.to ? own : wild;
  };
}

/** 'expired', 'expiring' or 'valid'. Short-lived certificates get a proportionally shorter warning. */
export function certificateState(cert, now) {
  const left = new Date(cert.to) - now;
  const life = new Date(cert.to) - new Date(cert.from);
  if (left < 0) return 'expired';
  return left < Math.min(14 * DAY, life * 0.15) ? 'expiring' : 'valid';
}

/**
 * Other domains named in the same certificates, a common sign of the same owner.
 * Old certificates are skipped, because hosting networks used to put strangers
 * together in one, and so are certificates that name many domains.
 */
export function readRelated(certs, domain, now) {
  const related = new Map();
  for (const cert of certs) {
    if (certificateState(cert, now) === 'expired') continue;
    const others = new Set(cert.names.map((n) => rootOf(n.replace(/^\*\./, ''))).filter((r) => r && r !== domain && !supplierOf(r)));
    if (others.size > 10) continue;
    for (const other of others) {
      if (!related.has(other)) related.set(other, { domain: other, url: cert.url });
    }
  }
  return [...related.values()].sort((a, b) => a.domain.localeCompare(b.domain));
}
