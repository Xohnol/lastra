/**
 * Builds elements without ever parsing HTML. Everything a scan returns was
 * written by strangers (DNS records, certificate names), so it only ever
 * becomes text.
 */
const SVG = 'http://www.w3.org/2000/svg';

function build(element, props, children) {
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key === 'data') Object.assign(element.dataset, value);
    else element.setAttribute(key, value === true ? '' : value);
  }
  element.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return element;
}

export const h = (tag, props, ...children) => build(document.createElement(tag), props, children);
export const s = (tag, props, ...children) => build(document.createElementNS(SVG, tag), props, children);

/** Text that must not be split between two lines, such as a date. */
export const whole = (text) => h('span', { class: 'whole' }, text);

/** A link to a public source. Only https addresses become links. */
export const link = (url, ...children) =>
  url?.startsWith('https://') ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, children) : h('span', null, children);
