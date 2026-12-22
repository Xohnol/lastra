import { s } from './dom.js';

/** Points along a cubic curve, each with the direction square to it. */
function along([a, b, c, d], steps) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const at = (k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    const to = (k) => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
    const length = Math.hypot(to(0), to(1)) || 1;
    return { x: at(0), y: at(1), nx: -to(1) / length, ny: to(0) / length, t };
  });
}

const line = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** A rib leaves the spine upwards, then drops towards the label it belongs to. */
function rib(x0, y0, x1, y1, thick) {
  const w = x1 - x0;
  const lift = Math.min(Math.abs(w) * 0.2, 34);
  const points = along([[x0, y0], [x0 + w * 0.36, y0 - lift], [x0 + w * 0.82, y1 - lift * 0.7], [x1, y1]], 60);
  const edge = (side) => points.map((p) => {
    const r = (side * thick * (1 - 0.42 * p.t)) / 2;
    return [p.x + p.nx * r, p.y + p.ny * r];
  });
  const top = edge(-1);
  const bottom = edge(1);
  return { points, top: line(top), bottom: line(bottom), body: `${line([...top, ...bottom.reverse()])}Z` };
}

function vertebra(x, y, w) {
  const t = w * 0.62;
  return s('g', { class: 'vertebra', transform: `translate(${x} ${y})` },
    s('path', { d: `M${-w / 2} ${-t / 2}q${w / 2} ${-t * 0.16} ${w} 0q${-w * 0.09} ${t / 2} 0 ${t}q${-w / 2} ${t * 0.16} ${-w} 0q${w * 0.09} ${-t / 2} 0 ${-t}Z` }),
    s('ellipse', { cx: -w * 0.27, cy: -t * 0.08, rx: w * 0.09, ry: t * 0.2 }),
    s('ellipse', { cx: w * 0.27, cy: -t * 0.08, rx: w * 0.09, ry: t * 0.2 }),
    s('path', { class: 'process', d: `M0 ${-t * 0.12}q${w * 0.09} ${t * 0.36} 0 ${t * 0.72}q${-w * 0.09} ${-t * 0.36} 0 ${-t * 0.72}Z` }),
  );
}

/**
 * The spine and its ribs. `targets` are the points the ribs have to reach:
 * { x, y, dots, faint }. One dot per name, as many as fit without touching.
 */
export function drawBones({ height, spine, size, targets }) {
  const pitch = size * 0.82;
  const column = s('g', { class: 'spine' });
  for (let y = pitch * 0.7; y < height - pitch * 0.3; y += pitch) column.append(vertebra(spine, y, size));

  const ribs = targets.map(({ x, y, dots = 0, faint }) => {
    const start = spine + (x < spine ? -1 : 1) * size * 0.42;
    const reach = Math.abs(x - start);
    const shape = rib(start, Math.max(y - reach * 0.1, 10), x, y, Math.min(size * 0.4, 15));
    const step = 8 / reach;
    const shown = Math.min(dots, Math.floor(0.72 / step));
    return s('g', { class: faint ? 'rib faint' : 'rib' },
      s('path', { class: 'body', d: shape.body }),
      s('path', { class: 'edge', d: shape.top }),
      s('path', { class: 'edge', d: shape.bottom }),
      Array.from({ length: shown }, (_, i) => {
        const p = shape.points[Math.round((0.94 - i * step) * 60)];
        return s('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 2.2 });
      }),
    );
  });
  return [s('g', { class: 'ribs' }, ribs), column];
}

/** A circle drawn by hand around a box, the way a radiologist marks a film. */
export function pencilCircle({ x, y, width, height }, seed = 0) {
  const rx = width / 2 + 9;
  const ry = height / 2 + 3;
  const points = Array.from({ length: 18 }, (_, i) => {
    const angle = -2.2 + (i / 16) * Math.PI * 2;
    const grow = 1 + Math.sin(i * 2.3 + seed * 1.7) * 0.035 + i * 0.004;
    return [x + width / 2 + Math.cos(angle) * rx * grow, y + height / 2 + Math.sin(angle) * ry * grow];
  });
  return s('path', { class: 'pencil', d: smooth(points), pathLength: 1 });
}

/** The lighter mark: a line under the words. */
export function pencilLine({ x, y, width, height }, seed = 0) {
  const points = [0, 0.3, 0.65, 1].map((t, i) => [x - 2 + (width + 5) * t, y + height + 1 + Math.sin(i * 1.9 + seed) * 1.1]);
  return s('path', { class: 'pencil light', d: smooth(points), pathLength: 1 });
}

/** A curve through all the points (Catmull-Rom). */
function smooth(p) {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    const curve = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, ...c];
    d += `C${curve.map((n) => n.toFixed(1)).join(' ')}`;
  }
  return d;
}
