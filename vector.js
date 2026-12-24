'use strict';
// Vexillum 1.2: editable curves, cloth outlines and the physical size of a flag.
// Loaded before studio.js, which validates stored projects while starting.

// Shapes measured against the flag width. All others use the flag height on both axes.
const WIDE = new Set([
  'field',
  'part',
  'rect',
  'h',
  'v',
  'triangle',
  'chevron',
  'd',
  'diamond',
]);
const precise = (v) => +v.toFixed(5);
// Placement of a layer on the 600-unit-high canvas. Local art spans 100 units.
function layerFrame(l, W) {
  return {
    x: (W * l.x) / 100,
    y: 6 * l.y,
    sx: ((l.w * (WIDE.has(l.type) ? W : 600)) / 10000) * (l.fx ? -1 : 1),
    sy: l.h * 0.06 * (l.fy ? -1 : 1),
  };
}
// Affine matrices use the SVG order [a, b, c, d, e, f].
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m, x, y) => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];
function invert(m) {
  const d = m[0] * m[3] - m[1] * m[2];
  return [
    m[3] / d,
    -m[1] / d,
    -m[2] / d,
    m[0] / d,
    (m[2] * m[5] - m[3] * m[4]) / d,
    (m[1] * m[4] - m[0] * m[5]) / d,
  ];
}
function layerMatrix(l, W) {
  const f = layerFrame(l, W),
    a = (l.angle * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return [c * f.sx, s * f.sx, -s * f.sy, c * f.sy, f.x, f.y];
}

// A node is [x, y, inX, inY, outX, outY]. Equal points mean a straight corner.
const corner = (x, y) => [x, y, x, y, x, y];
const mapNode = (m, n) => [
  ...apply(m, n[0], n[1]),
  ...apply(m, n[2], n[3]),
  ...apply(m, n[4], n[5]),
];
const straight = (a, b) =>
  a[4] === a[0] && a[5] === a[1] && b[2] === b[0] && b[3] === b[1];
function subPath(sub, digits = 4) {
  const n = sub.nodes,
    f = (v) => +v.toFixed(digits);
  if (!n.length) return '';
  let d = 'M' + f(n[0][0]) + ' ' + f(n[0][1]);
  const last = sub.closed ? n.length : n.length - 1;
  for (let i = 0; i < last; i++) {
    const a = n[i],
      b = n[(i + 1) % n.length];
    if (straight(a, b)) {
      if (i < n.length - 1) d += 'L' + f(b[0]) + ' ' + f(b[1]);
    } else
      d +=
        'C' + [a[4], a[5], b[2], b[3], b[0], b[1]].map(f).join(' ');
  }
  return d + (sub.closed ? 'Z' : '');
}
const curvePath = (subs, digits) =>
  subs.map((s) => subPath(s, digits)).join('');
function cubicAt(a, b, t) {
  const u = 1 - t,
    f = (p0, p1, p2, p3) =>
      u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  return [f(a[0], a[4], b[2], b[0]), f(a[1], a[5], b[3], b[1])];
}
// Exact extent of a set of curves, from the roots of each derivative.
function curveBox(subs) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  const put = ([x, y]) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  };
  for (const { nodes: n, closed } of subs) {
    n.forEach(put);
    for (let i = 0; i < (closed ? n.length : n.length - 1); i++) {
      const a = n[i],
        b = n[(i + 1) % n.length];
      if (straight(a, b)) continue;
      for (const k of [0, 1]) {
        const p0 = a[k],
          p1 = a[k + 4],
          p2 = b[k + 2],
          p3 = b[k];
        const A = p3 - 3 * p2 + 3 * p1 - p0,
          B = 2 * (p2 - 2 * p1 + p0),
          C = p1 - p0;
        const roots =
          Math.abs(A) < 1e-9
            ? [-C / B]
            : [1, -1].map(
                (s) => (-B + s * Math.sqrt(B * B - 4 * A * C)) / (2 * A),
              );
        for (const t of roots) if (t > 0 && t < 1) put(cubicAt(a, b, t));
      }
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
// Smooth nodes through a sequence of points (Catmull-Rom tangents).
function smoothNodes(pts, closed) {
  const n = pts.length;
  return pts.map((q, i) => {
    const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)],
      b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const da = Math.hypot(q[0] - a[0], q[1] - a[1]),
      db = Math.hypot(b[0] - q[0], b[1] - q[1]),
      len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ux = (b[0] - a[0]) / len,
      uy = (b[1] - a[1]) / len;
    // Sharp turns stay sharp.
    const cos =
      da && db
        ? ((q[0] - a[0]) * (b[0] - q[0]) + (q[1] - a[1]) * (b[1] - q[1])) /
          (da * db)
        : 1;
    if (cos < 0.1) return corner(...q);
    return [
      q[0],
      q[1],
      q[0] - (ux * da) / 3,
      q[1] - (uy * da) / 3,
      q[0] + (ux * db) / 3,
      q[1] + (uy * db) / 3,
    ];
  });
}
// Ramer-Douglas-Peucker, iterative so that long strokes are safe.
function thin(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length),
    stack = [[0, pts.length - 1]];
  keep[0] = keep[pts.length - 1] = 1;
  while (stack.length) {
    const [i, j] = stack.pop(),
      [ax, ay] = pts[i],
      dx = pts[j][0] - ax,
      dy = pts[j][1] - ay,
      len = Math.hypot(dx, dy);
    let far = 0,
      at = -1;
    for (let k = i + 1; k < j; k++) {
      const x = pts[k][0] - ax,
        y = pts[k][1] - ay,
        d = len ? Math.abs(x * dy - y * dx) / len : Math.hypot(x, y);
      if (d > far) {
        far = d;
        at = k;
      }
    }
    if (far > eps) {
      keep[at] = 1;
      stack.push([i, at], [at, j]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
function thinRing(pts, eps) {
  if (pts.length < 5) return pts.slice();
  let far = 0,
    at = 0;
  pts.forEach(([x, y], i) => {
    const d = Math.hypot(x - pts[0][0], y - pts[0][1]);
    if (d > far) {
      far = d;
      at = i;
    }
  });
  const a = thin(pts.slice(0, at + 1), eps),
    b = thin([...pts.slice(at), pts[0]], eps);
  return [...a, ...b.slice(1, -1)];
}

// Curves are stored in a centred 100-unit box, so width and height keep their
// meaning in Properties. Outline width uses canvas units and never distorts.
function pathArt(l) {
  const sx = Math.max(1e-6, l.w * 0.06),
    sy = Math.max(1e-6, l.h * 0.06),
    m = [sx, 0, 0, sy, 0, 0];
  return (
    '<path transform="scale(' +
    precise(1 / sx) +
    ' ' +
    precise(1 / sy) +
    ')" fill-rule="' +
    (l.rule || 'evenodd') +
    '" fill="' +
    (l.filled ? l.color : 'none') +
    '"' +
    (l.line
      ? ' stroke="' +
        l.line +
        '" stroke-width="' +
        l.weight +
        '" stroke-linejoin="' +
        l.join +
        '" stroke-linecap="' +
        (l.join === 'round' ? 'round' : 'butt') +
        '" stroke-miterlimit="8"'
      : '') +
    ' d="' +
    curvePath(
      l.subs.map((s) => ({ ...s, nodes: s.nodes.map((n) => mapNode(m, n)) })),
      3,
    ) +
    '"/>'
  );
}
// Build a layer from curves given in canvas units.
function pathLayer(subs, extra = {}) {
  const W = width(p),
    l = layer('path', '#ffffff', 50, 50, 100, 100, {
      subs,
      filled: true,
      line: '',
      weight: 4,
      join: 'miter',
      ...extra,
    });
  const inv = invert(layerMatrix(l, W));
  l.subs = subs.map((s) => ({
    closed: s.closed,
    nodes: s.nodes.map((n) => mapNode(inv, n)),
  }));
  return fitPath(l, W);
}
// Recentre a curve in its own box without moving it on the canvas.
function fitPath(l, W = width(p)) {
  const b = curveBox(l.subs),
    before = layerMatrix(l, W);
  const bw = Math.max(b.w, 0.1 / (l.w / 100)),
    bh = Math.max(b.h, 0.1 / (l.h / 100));
  const cx = b.x + b.w / 2,
    cy = b.y + b.h / 2,
    [x, y] = apply(before, cx, cy);
  const n = [100 / bw, 0, 0, 100 / bh, (-cx * 100) / bw, (-cy * 100) / bh];
  l.subs = l.subs.map((s) => ({
    closed: s.closed,
    nodes: s.nodes.map((q) => mapNode(n, q).map(precise)),
  }));
  l.x = precise((x * 100) / W);
  l.y = precise(y / 6);
  l.w = precise((l.w * bw) / 100);
  l.h = precise((l.h * bh) / 100);
  if (l.stencil) l.stencil = l.stencil.map((q) => apply(n, ...q));
  for (const c of l.cuts || []) c.matrix = mul(n, c.matrix);
  return l;
}
function validSubs(subs) {
  return (
    Array.isArray(subs) &&
    subs.length > 0 &&
    subs.every(
      (s) =>
        s &&
        typeof s.closed === 'boolean' &&
        Array.isArray(s.nodes) &&
        s.nodes.length >= 2 &&
        s.nodes.every(
          (n) =>
            Array.isArray(n) &&
            n.length === 6 &&
            n.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6),
        ),
    )
  );
}
function validPath(l) {
  return (
    validSubs(l.subs) &&
    typeof l.filled === 'boolean' &&
    (l.line === '' || /^#[a-f0-9]{6}$/i.test(l.line)) &&
    Number.isFinite(l.weight) &&
    l.weight > 0 &&
    l.weight <= 5000 &&
    ['round', 'miter'].includes(l.join) &&
    [undefined, 'evenodd', 'nonzero'].includes(l.rule)
  );
}

// Cloth outlines. Coordinates are fractions of width and height, hoist at x = 0.
const cloths = {
  rect: ['Retangular', () => [[0, 0], [1, 0], [1, 1], [0, 1]]],
  swallow: [
    'Rabo de andorinha',
    (d) => [[0, 0], [1, 0], [1 - d, 0.5], [1, 1], [0, 1]],
  ],
  tongue: [
    'Três pontas',
    (d) => [
      [0, 0],
      [1, 0],
      [1 - d, 0.36],
      [1, 0.5],
      [1 - d, 0.64],
      [1, 1],
      [0, 1],
    ],
  ],
  pennant: ['Flâmula triangular', () => [[0, 0], [1, 0.5], [0, 1]]],
  taper: [
    'Trapezoidal',
    (d) => [[0, 0], [1, d / 2], [1, 1 - d / 2], [0, 1]],
  ],
  burgee: [
    'Galhardete',
    (d) => [[0, 0], [1, 0.25], [1 - d, 0.5], [1, 0.75], [0, 1]],
  ],
  double: [
    'Dois galhardetes',
    (d) => [[0, 0], [1, 0.5], [d, 0.5], [1, 1], [0, 1]],
  ],
  gonfalon: [
    'Estandarte com pontas',
    (d) => [
      [0, 0],
      [1, 0],
      [1, 1],
      [5 / 6, 1 - d],
      [2 / 3, 1],
      [0.5, 1 - d],
      [1 / 3, 1],
      [1 / 6, 1 - d],
      [0, 1],
    ],
  ],
  shield: ['Estandarte em ponta', (d) => [[0, 0], [1, 0], [1, 1 - d], [0.5, 1], [0, 1 - d]]],
  oval: ['Oval', null],
  custom: ['Desenho próprio', null],
};
// Closed curves of the cloth on a canvas W × H.
function clothSubs(cut, W, H) {
  const m = [W, 0, 0, H, 0, 0];
  if (!cut || cut.kind === 'rect')
    return [{ closed: true, nodes: cloths.rect[1]().map((q) => corner(...apply(m, ...q))) }];
  if (cut.kind === 'custom')
    return cut.subs.map((s) => ({
      closed: true,
      nodes: s.nodes.map((n) => mapNode(m, n)),
    }));
  if (cut.kind === 'oval') return [ellipseSub(W / 2, H / 2, W / 2, H / 2)];
  return [
    {
      closed: true,
      nodes: cloths[cut.kind][1](cut.depth / 100).map((q) =>
        corner(...apply(m, ...q)),
      ),
    },
  ];
}
function ellipseSub(cx, cy, rx, ry) {
  const k = 0.5522847498,
    a = rx * k,
    b = ry * k;
  return {
    closed: true,
    nodes: [
      [cx, cy - ry, cx - a, cy - ry, cx + a, cy - ry],
      [cx + rx, cy, cx + rx, cy - b, cx + rx, cy + b],
      [cx, cy + ry, cx + a, cy + ry, cx - a, cy + ry],
      [cx - rx, cy, cx - rx, cy + b, cx - rx, cy - b],
    ],
  };
}
const shaped = (q) => q.cut && q.cut.kind !== 'rect';
function validCut(c) {
  return (
    c === undefined ||
    (c !== null &&
      typeof c === 'object' &&
      Object.hasOwn(cloths, c.kind) &&
      Number.isFinite(c.depth) &&
      c.depth >= 0 &&
      c.depth <= 95 &&
      (c.kind !== 'custom' || (validSubs(c.subs) && c.subs.every((s) => s.closed))))
  );
}

// Physical flag. Lengths are always millimetres and follow the flag height.
const realDefaults = {
  h: 900,
  unit: 'cm',
  side: 'left',
  hoist: 'header',
  band: 40,
  bandArt: 'art',
  hem: 15,
  grommets: 2,
  bleed: 5,
  back: 'none',
  seam: 10,
};
const units = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 };
const realOf = (q = p) => ({ ...realDefaults, codes: {}, ...q.real });
const realWidth = (q = p) => (realOf(q).h * q.b) / q.a;
function validReal(r) {
  if (r === undefined) return true;
  if (!r || typeof r !== 'object') return false;
  const f = { ...realDefaults, codes: {}, ...r },
    range = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
  return (
    range(f.h, 5, 100000) &&
    Object.hasOwn(units, f.unit) &&
    ['left', 'right'].includes(f.side) &&
    ['header', 'sleeve', 'none'].includes(f.hoist) &&
    ['art', 'white'].includes(f.bandArt) &&
    ['none', 'mirror', 'read'].includes(f.back) &&
    range(f.band, 0, 2000) &&
    range(f.hem, 0, 500) &&
    range(f.bleed, 0, 200) &&
    range(f.seam, 0, 100) &&
    Number.isInteger(f.grommets) &&
    range(f.grommets, 0, 40) &&
    typeof f.codes === 'object' &&
    f.codes !== null &&
    Object.entries(f.codes).every(
      ([k, v]) =>
        /^#[a-f0-9]{6}$/i.test(k) && typeof v === 'string' && v.length <= 40,
    )
  );
}
function measure(mm, unit = realOf().unit, digits = unit === 'm' ? 3 : unit === 'mm' ? 1 : 2) {
  return (
    (mm / units[unit]).toLocaleString(locale, {
      maximumFractionDigits: digits,
      useGrouping: false,
      numberingSystem: 'latn',
    }) +
    ' ' +
    unit
  );
}
// Height to width ratio in the smallest terms the project format accepts.
function ratioOf(h, w) {
  let a = Math.round(h * 10),
    b = Math.round(w * 10),
    x = a,
    y = b;
  while (y) [x, y] = [y, x % y];
  a /= x;
  b /= x;
  const top = Math.max(a, b);
  if (top > 10000) {
    a = round((a * 10000) / top);
    b = round((b * 10000) / top);
  }
  return [a, b];
}
const ratioOK = (a, b) =>
  [a, b].every((v) => Number.isFinite(v) && v >= 1 && v <= 10000) &&
  b / a >= 0.05 - 1e-9 &&
  b / a <= 20 + 1e-9;
