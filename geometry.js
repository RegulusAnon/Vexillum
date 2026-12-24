'use strict';
// Turns a project into real geometry. Lengths are millimetres from the top-left
// corner of the finished flag. Polygons for Clipper use integer micrometres.
const C = ClipperLib,
  UM = 1000;
const breathe = () => new Promise((ok) => setTimeout(ok));

// SVG reader ------------------------------------------------------------------
// Covers the markup of the bundled catalogue and ordinary imported files. It
// reads an inert document, so nothing from an imported file reaches the page.
class Unsupported extends Error {}
const inherited = [
  'fill',
  'fill-opacity',
  'fill-rule',
  'clip-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'color',
  'visibility',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-anchor',
  'dominant-baseline',
  'direction',
  'letter-spacing',
];
const paintCtx = document.createElement('canvas').getContext('2d');
function readColor(value) {
  paintCtx.fillStyle = '#010203';
  paintCtx.fillStyle = value;
  let c = paintCtx.fillStyle;
  if (c === '#010203' && !/^#010203$/i.test(value)) return null;
  if (c[0] === '#') return { c, a: 1 };
  const v = c.match(/[\d.]+/g).map(Number);
  return {
    c: '#' + v.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, '0')).join(''),
    a: v[3] ?? 1,
  };
}
function readLength(v, ref = 100, em = 16) {
  if (v === null || v === undefined || v === '') return null;
  const m = String(v).trim().match(/^([-+]?[\d.]+(?:e[-+]?\d+)?)([a-z%]*)$/i);
  if (!m) throw new Unsupported('length');
  const k = { '': 1, px: 1, '%': ref / 100, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, pt: 4 / 3, pc: 16, em, rem: 16 }[
    m[2].toLowerCase()
  ];
  if (!k) throw new Unsupported('unit');
  return +m[1] * k;
}
const numbers = (s) =>
  (String(s || '').match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number);
function readTransform(text) {
  let m = [1, 0, 0, 1, 0, 0];
  for (const [, name, args] of String(text || '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const v = numbers(args),
      r = ((v[0] || 0) * Math.PI) / 180;
    const n = {
      matrix: () => v,
      translate: () => [1, 0, 0, 1, v[0], v[1] || 0],
      scale: () => [v[0], 0, 0, v[1] ?? v[0], 0, 0],
      skewX: () => [1, 0, Math.tan(r), 1, 0, 0],
      skewY: () => [1, Math.tan(r), 0, 1, 0, 0],
      rotate: () => {
        const c = Math.cos(r),
          s = Math.sin(r),
          x = v[1] || 0,
          y = v[2] || 0;
        return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
      },
    }[name];
    if (!n) throw new Unsupported('transform');
    m = mul(m, n());
  }
  return m;
}
// Path data to nodes. Quadratic segments and arcs become cubic.
function readPath(d) {
  const tokens = [];
  const re = /([MLHVCSQTAZ])|([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi;
  // Arc flags may be written without separators, so arcs are split first.
  d = d.replace(/([Aa])([^MLHVCSQTAZmlhvcsqtaz]*)/g, (_, c, body) => {
    const n = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?',
      s = '[\\s,]*';
    return (
      c +
      body.replace(
        new RegExp(`(${n})${s}(${n})${s}(${n})${s}([01])${s}([01])${s}(${n})${s}(${n})`, 'gi'),
        ' $1 $2 $3 $4 $5 $6 $7 ',
      )
    );
  });
  for (const m of d.matchAll(re)) tokens.push(m[1] || +m[2]);
  const subs = [];
  let sub = null,
    x = 0,
    y = 0,
    sx = 0,
    sy = 0,
    cx = 0,
    cy = 0,
    cmd = '',
    prev = '',
    i = 0;
  const start = () => {
    if (!sub) {
      sub = { closed: false, nodes: [corner(x, y)] };
      subs.push(sub);
    }
  };
  const line = (X, Y) => {
    start();
    sub.nodes.push(corner(X, Y));
    x = X;
    y = Y;
  };
  const curve = (a, b, c, e, X, Y) => {
    start();
    const last = sub.nodes.at(-1);
    last[4] = a;
    last[5] = b;
    sub.nodes.push([X, Y, c, e, X, Y]);
    x = X;
    y = Y;
  };
  while (i < tokens.length) {
    if (typeof tokens[i] === 'string') cmd = tokens[i++];
    else if (!cmd || /z/i.test(cmd)) throw new Unsupported('path');
    const rel = cmd === cmd.toLowerCase(),
      k = cmd.toUpperCase(),
      ox = rel ? x : 0,
      oy = rel ? y : 0;
    const count = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }[k];
    const v = tokens.slice(i, i + count);
    if (v.length < count || v.some((q) => typeof q !== 'number')) break;
    i += count;
    if (k === 'Z') {
      if (sub) sub.closed = true;
      sub = null;
      x = sx;
      y = sy;
    } else if (k === 'M') {
      sub = null;
      x = sx = ox + v[0];
      y = sy = oy + v[1];
      cmd = rel ? 'l' : 'L';
    } else if (k === 'L') line(ox + v[0], oy + v[1]);
    else if (k === 'H') line(ox + v[0], y);
    else if (k === 'V') line(x, oy + v[0]);
    else if (k === 'C' || k === 'S') {
      const smooth = k === 'S',
        a = smooth ? (/[CS]/.test(prev) ? 2 * x - cx : x) : ox + v[0],
        b = smooth ? (/[CS]/.test(prev) ? 2 * y - cy : y) : oy + v[1],
        [c, e, X, Y] = smooth ? v : v.slice(2);
      cx = ox + c;
      cy = oy + e;
      curve(a, b, cx, cy, ox + X, oy + Y);
    } else if (k === 'Q' || k === 'T') {
      const qx = k === 'T' ? (/[QT]/.test(prev) ? 2 * x - cx : x) : ox + v[0],
        qy = k === 'T' ? (/[QT]/.test(prev) ? 2 * y - cy : y) : oy + v[1],
        [X, Y] = k === 'T' ? v : v.slice(2),
        ex = ox + X,
        ey = oy + Y;
      curve(
        x + ((qx - x) * 2) / 3,
        y + ((qy - y) * 2) / 3,
        ex + ((qx - ex) * 2) / 3,
        ey + ((qy - ey) * 2) / 3,
        ex,
        ey,
      );
      cx = qx;
      cy = qy;
    } else if (k === 'A') arc(v, ox, oy);
    prev = k;
  }
  function arc([rx, ry, rot, large, sweep, X, Y], ox, oy) {
    const ex = ox + X,
      ey = oy + Y;
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    if (!rx || !ry || (ex === x && ey === y)) return line(ex, ey);
    const a = (rot * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a),
      hx = (x - ex) / 2,
      hy = (y - ey) / 2,
      px = c * hx + s * hy,
      py = c * hy - s * hx;
    const grow = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2);
    if (grow > 1) {
      rx *= grow;
      ry *= grow;
    }
    const q =
      (large === sweep ? -1 : 1) *
      Math.sqrt(
        Math.max(
          0,
          (rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px) /
            (rx * rx * py * py + ry * ry * px * px),
        ),
      );
    const ux = (q * rx * py) / ry,
      uy = (-q * ry * px) / rx,
      mx = c * ux - s * uy + (x + ex) / 2,
      my = s * ux + c * uy + (y + ey) / 2;
    let t = Math.atan2((py - uy) / ry, (px - ux) / rx),
      dt = Math.atan2((-py - uy) / ry, (-px - ux) / rx) - t;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9)),
      step = dt / n,
      k = (4 / 3) * Math.tan(step / 4);
    const at = (u, v) => [mx + c * rx * u - s * ry * v, my + s * rx * u + c * ry * v];
    for (let j = 0; j < n; j++, t += step) {
      const c0 = Math.cos(t),
        s0 = Math.sin(t),
        c1 = Math.cos(t + step),
        s1 = Math.sin(t + step);
      const end = j === n - 1 ? [ex, ey] : at(c1, s1);
      curve(...at(c0 - k * s0, s0 + k * c0), ...at(c1 + k * s1, s1 - k * c1), ...end);
    }
  }
  // Drop a duplicate closing node.
  for (const s of subs) {
    const n = s.nodes,
      a = n[0],
      b = n.at(-1);
    if (s.closed && n.length > 2 && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-9) {
      a[2] = b[2];
      a[3] = b[3];
      n.pop();
    }
  }
  return subs.filter((s) => s.nodes.length > 1);
}
function readShape(el, view) {
  const len = (k, axis = 'w') => readLength(el.getAttribute(k), view[axis]) || 0,
    poly = (closed) => {
      const v = numbers(el.getAttribute('points')),
        nodes = [];
      for (let i = 0; i + 1 < v.length; i += 2) nodes.push(corner(v[i], v[i + 1]));
      return nodes.length > 1 ? [{ closed, nodes }] : [];
    };
  switch (el.localName) {
    case 'path':
      return readPath(el.getAttribute('d') || '');
    case 'polygon':
      return poly(true);
    case 'polyline':
      return poly(false);
    case 'line':
      return [
        {
          closed: false,
          nodes: [corner(len('x1'), len('y1', 'h')), corner(len('x2'), len('y2', 'h'))],
        },
      ];
    case 'circle': {
      const r = len('r');
      return r > 0 ? [ellipseSub(len('cx'), len('cy', 'h'), r, r)] : [];
    }
    case 'ellipse': {
      const rx = len('rx'),
        ry = len('ry', 'h');
      return rx > 0 && ry > 0 ? [ellipseSub(len('cx'), len('cy', 'h'), rx, ry)] : [];
    }
    case 'rect': {
      const x = len('x'),
        y = len('y', 'h'),
        w = len('width'),
        h = len('height', 'h');
      if (w <= 0 || h <= 0) return [];
      let rx = readLength(el.getAttribute('rx'), view.w),
        ry = readLength(el.getAttribute('ry'), view.h);
      rx = Math.min(rx ?? ry ?? 0, w / 2);
      ry = Math.min(ry ?? rx, h / 2);
      if (!rx || !ry)
        return [
          {
            closed: true,
            nodes: [corner(x, y), corner(x + w, y), corner(x + w, y + h), corner(x, y + h)],
          },
        ];
      return readPath(
        `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`,
      );
    }
  }
  return null;
}
function viewBoxMatrix(el, box) {
  const vb = numbers(el.getAttribute('viewBox'));
  if (vb.length !== 4 || !vb[2] || !vb[3])
    return { m: [1, 0, 0, 1, box.x, box.y], view: { w: box.w, h: box.h } };
  let kx = box.w / vb[2],
    ky = box.h / vb[3],
    tx = 0,
    ty = 0;
  const par = box.par ?? el.getAttribute('preserveAspectRatio') ?? 'xMidYMid meet';
  if (!/none/.test(par)) {
    const k = /slice/.test(par) ? Math.max(kx, ky) : Math.min(kx, ky),
      f = (s) => (/Min/.test(s) ? 0 : /Max/.test(s) ? 1 : 0.5),
      [, px, py] = par.match(/x(M\w\w)Y(M\w\w)/) || [0, 'Mid', 'Mid'];
    tx = (box.w - vb[2] * k) * f(px);
    ty = (box.h - vb[3] * k) * f(py);
    kx = ky = k;
  }
  return {
    m: [kx, 0, 0, ky, box.x + tx - vb[0] * kx, box.y + ty - vb[1] * ky],
    view: { w: vb[2], h: vb[3] },
  };
}
const rectSub = (x, y, w, h) => ({
  closed: true,
  nodes: [corner(x, y), corner(x + w, y), corner(x + w, y + h), corner(x, y + h)],
});
// Collects drawable items from SVG markup. Text comes back as a request to trace.
function collect(markup, base, look = {}, out = { items: [], issues: new Set() }, box = null) {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  if (doc.querySelector('parsererror')) throw new Unsupported('xml');
  if (doc.querySelector('style,foreignObject,switch')) throw new Unsupported('css');
  const get = (id) => doc.getElementById(id);
  const refId = (v) => String(v || '').match(/#([^)"']+)/)?.[1];
  function props(el) {
    const v = {};
    for (const a of el.attributes) v[a.name] = a.value;
    for (const s of (el.getAttribute('style') || '').split(';')) {
      const k = s.indexOf(':');
      if (k > 0) v[s.slice(0, k).trim()] = s.slice(k + 1).replace('!important', '').trim();
    }
    return v;
  }
  function paint(v, st, kind) {
    const value = st[kind] ?? (kind === 'fill' ? '#000000' : 'none');
    if (value === 'none' || value === 'transparent') return null;
    if (/^url/.test(value)) {
      out.issues.add('gradient');
      let g = get(refId(value)),
        stops = [];
      for (let i = 0; g && i < 5 && !stops.length; i++) {
        stops = [...g.querySelectorAll('stop')];
        g = get(refId(g.getAttribute('href') || g.getAttribute('xlink:href')));
      }
      const mid = stops.map((s) => readColor(props(s)['stop-color'] || '#000')).filter(Boolean);
      if (!mid.length) return null;
      const mean = [1, 3, 5].map((i) =>
        Math.round(mid.reduce((n, q) => n + parseInt(q.c.slice(i, i + 2), 16), 0) / mid.length)
          .toString(16)
          .padStart(2, '0'),
      );
      return { c: '#' + mean.join(''), a: 1 };
    }
    const c = readColor(/^currentcolor$/i.test(value) ? st.color || '#000000' : value);
    return c && { c: c.c, a: c.a * +(st[kind + '-opacity'] ?? 1) };
  }
  function clipOf(id, m, view) {
    const el = get(id);
    if (!el) return null;
    const v = props(el);
    if (v.clipPathUnits === 'objectBoundingBox') throw new Unsupported('clip');
    const cm = mul(m, readTransform(v.transform)),
      subs = [];
    let rule = 'nonzero';
    const add = (node, nm, depth = 0) => {
      if (depth > 8) return;
      const w = props(node),
        t = mul(nm, readTransform(w.transform));
      if (node.localName === 'use') {
        const target = get(refId(w.href || w['xlink:href']));
        if (target) add(target, mul(t, [1, 0, 0, 1, +(w.x || 0), +(w.y || 0)]), depth + 1);
        return;
      }
      const s = readShape(node, view);
      if (!s) {
        if (node.localName === 'text') throw new Unsupported('clip');
        return;
      }
      if ((w['clip-rule'] ?? v['clip-rule']) === 'evenodd') rule = 'evenodd';
      for (const q of s) subs.push({ closed: true, nodes: q.nodes.map((n) => mapNode(t, n)) });
    };
    for (const node of el.children) add(node, [1, 0, 0, 1, 0, 0]);
    return { subs, m: cm, rule };
  }
  // Marker symbols repeated along a path, as in the stars of the US canton.
  function markers(v, subs, m, sw, clips, alpha, depth) {
    for (const [i, name] of ['marker-start', 'marker-mid', 'marker-end'].entries()) {
      const el = get(refId(v[name] ?? v.marker));
      if (!el) continue;
      const w = props(el);
      if (/auto/.test(w.orient || '')) throw new Unsupported('marker');
      const spots = subs.flatMap((s) => (s.closed ? [...s.nodes, s.nodes[0]] : s.nodes)),
        k = w.markerUnits === 'userSpaceOnUse' ? 1 : sw,
        box = { x: 0, y: 0, w: readLength(w.markerWidth ?? 3), h: readLength(w.markerHeight ?? 3) },
        f = viewBoxMatrix(el, box),
        ref = apply(f.m, +(w.refX || 0), +(w.refY || 0)),
        a = readTransform('rotate(' + (parseFloat(w.orient) || 0) + ')');
      for (const [x, y] of [spots.slice(0, 1), spots.slice(1, -1), spots.slice(-1)][i]) {
        const at = mul(mul(mul(m, [k, 0, 0, k, x, y]), a), [1, 0, 0, 1, -ref[0], -ref[1]]),
          crop =
            w.overflow === 'visible'
              ? clips
              : [...clips, { subs: [rectSub(0, 0, box.w, box.h)], m: at, rule: 'nonzero' }];
        for (const child of el.children) walk(child, mul(at, f.m), {}, crop, alpha, f.view, depth + 1);
      }
    }
  }
  function walk(el, m, parent, clips, alpha, view, depth) {
    if (depth > 24) throw new Unsupported('depth');
    const tag = el.localName;
    if (
      ['defs', 'clipPath', 'mask', 'linearGradient', 'radialGradient', 'title', 'desc', 'metadata', 'symbol', 'marker', 'pattern', 'script', 'filter', 'namedview'].includes(tag) &&
      !(tag === 'symbol' && el === walk.symbol)
    )
      return;
    const v = props(el);
    if (v.display === 'none') return;
    const st = { ...parent };
    for (const k of inherited) if (v[k] !== undefined && v[k] !== 'inherit') st[k] = v[k];
    if (v.filter && v.filter !== 'none') throw new Unsupported('filter');
    if (v.mask && v.mask !== 'none') out.issues.add('mask');
    m = mul(m, readTransform(v.transform));
    alpha *= Math.min(1, Math.max(0, +(v.opacity ?? 1)));
    if (v['clip-path'] && v['clip-path'] !== 'none') {
      const c = clipOf(refId(v['clip-path']), m, view);
      if (c) clips = [...clips, c];
    }
    if (tag === 'svg' || tag === 'symbol') {
      const root = depth === 0,
        place =
          root && box
            ? box
            : {
                x: readLength(v.x, view.w) || 0,
                y: readLength(v.y, view.h) || 0,
                w: readLength(el.getAttribute('width') ?? '100%', view.w),
                h: readLength(el.getAttribute('height') ?? '100%', view.h),
              };
      const f = viewBoxMatrix(el, place);
      if ((!root || box) && v.overflow !== 'visible')
        clips = [
          ...clips,
          { subs: [rectSub(place.x, place.y, place.w, place.h)], m, rule: 'nonzero' },
        ];
      m = mul(m, f.m);
      view = f.view;
    }
    if (tag === 'use') {
      const target = get(refId(v.href || v['xlink:href']));
      if (!target) return;
      const old = walk.symbol;
      walk.symbol = target;
      walk(
        target,
        mul(m, [1, 0, 0, 1, readLength(v.x, view.w) || 0, readLength(v.y, view.h) || 0]),
        st,
        clips,
        alpha,
        view,
        depth + 1,
      );
      walk.symbol = old;
      return;
    }
    if (['svg', 'g', 'a', 'symbol'].includes(tag)) {
      for (const child of el.children) walk(child, m, st, clips, alpha, view, depth + 1);
      return;
    }
    if (st.visibility === 'hidden') return;
    const fill = paint(v, st, 'fill');
    if (tag === 'text') {
      if (!fill || !el.textContent.trim()) return;
      if (
        el.querySelector('tspan,textPath') ||
        st['letter-spacing'] ||
        /\p{Emoji_Presentation}/u.test(el.textContent)
      )
        out.issues.add('text');
      out.items.push({ kind: 'text', el, st, m, clips, fill: fill.c, fa: fill.a * alpha });
      return;
    }
    if (tag === 'image') {
      out.items.push({
        kind: 'image',
        src: v.href || v['xlink:href'],
        fit: v.preserveAspectRatio || '',
        box: {
          x: readLength(v.x, view.w) || 0,
          y: readLength(v.y, view.h) || 0,
          w: readLength(v.width, view.w),
          h: readLength(v.height, view.h),
        },
        m,
        clips,
        fa: alpha,
      });
      return;
    }
    const subs = readShape(el, view);
    if (!subs) {
      if (el.namespaceURI === 'http://www.w3.org/2000/svg') out.issues.add('element');
      return;
    }
    if (!subs.length) return;
    markers(v, subs, m, readLength(st['stroke-width'] ?? 1), clips, alpha, depth);
    const stroke = paint(v, st, 'stroke'),
      sw = readLength(st['stroke-width'] ?? 1, Math.hypot(view.w, view.h) / Math.SQRT2);
    const item = {
      kind: 'path',
      subs,
      m,
      rule: st['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero',
      fill: fill && fill.a * alpha > 0 ? fill.c : null,
      fa: fill ? fill.a * alpha : 0,
      stroke: stroke && sw > 0 && stroke.a * alpha > 0 ? stroke.c : null,
      sa: stroke ? stroke.a * alpha : 0,
      sw,
      cap: st['stroke-linecap'] || 'butt',
      join: st['stroke-linejoin'] || 'miter',
      miter: +(st['stroke-miterlimit'] || 4),
      dash: /none/.test(st['stroke-dasharray'] || 'none') ? [] : numbers(st['stroke-dasharray']),
      clips: [],
    };
    if (!item.fill && !item.stroke) return;
    // A rectangular viewport that already contains the item needs no clip.
    const pad = item.stroke ? (sw / 2) * (item.join === 'miter' ? Math.min(item.miter, 4) : 1.5) : 0,
      own = curveBox(subs),
      ring = [
        [own.x - pad, own.y - pad],
        [own.x + own.w + pad, own.y - pad],
        [own.x + own.w + pad, own.y + own.h + pad],
        [own.x - pad, own.y + own.h + pad],
      ];
    item.clips = clips.filter((c) => {
      const n = c.subs.length === 1 && c.subs[0].nodes;
      if (!n || n.length !== 4 || !n.every((q) => q[0] === q[2] && q[1] === q[5])) return true;
      const b = curveBox(c.subs),
        t = mul(invert(c.m), m),
        e = 1e-3 * Math.max(b.w, b.h);
      if (n.some((q) => (q[0] !== b.x && q[0] !== b.x + b.w) || (q[1] !== b.y && q[1] !== b.y + b.h)))
        return true;
      return !ring.every(([x, y]) => {
        const [X, Y] = apply(t, x, y);
        return X >= b.x - e && X <= b.x + b.w + e && Y >= b.y - e && Y <= b.y + b.h + e;
      });
    });
    out.items.push(item);
  }
  const root = doc.documentElement;
  const view = box || { w: 100, h: 100 };
  walk(root, base, look, [], 1, view, 0);
  return out;
}

// Outlines from pixels ----------------------------------------------------------
// Marching squares with interpolation. Returns closed rings in pixel units.
function traceAlpha(alpha, w, h, level = 128) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[y * w + x]),
    W = w + 2,
    next = new Map(),
    spots = new Map();
  const table = {
    1: [3, 0],
    2: [0, 1],
    3: [3, 1],
    4: [1, 2],
    5: [3, 0, 1, 2],
    6: [0, 2],
    7: [3, 2],
    8: [2, 3],
    9: [2, 0],
    10: [0, 1, 2, 3],
    11: [2, 1],
    12: [1, 3],
    13: [1, 0],
    14: [0, 3],
  };
  for (let y = -1; y < h; y++)
    for (let x = -1; x < w; x++) {
      const a = at(x, y),
        b = at(x + 1, y),
        c = at(x + 1, y + 1),
        d = at(x, y + 1);
      const code = (a >= level) + 2 * (b >= level) + 4 * (c >= level) + 8 * (d >= level);
      const s = table[code];
      if (!s) continue;
      const base = 2 * ((y + 1) * W + x + 1),
        f = (p, q) => (level - 0.5 - p) / (q - p);
      const edge = (e) => {
        const id = [base, base + 3, base + 2 * W, base + 1][e];
        if (!spots.has(id))
          spots.set(
            id,
            [
              () => [x + f(a, b), y],
              () => [x + 1, y + f(b, c)],
              () => [x + f(d, c), y + 1],
              () => [x, y + f(a, d)],
            ][e]().map((v) => v + 0.5),
          );
        return id;
      };
      for (let i = 0; i < s.length; i += 2) next.set(edge(s[i]), edge(s[i + 1]));
    }
  const rings = [];
  while (next.size) {
    const first = next.keys().next().value,
      ring = [];
    let id = first;
    do {
      ring.push(spots.get(id));
      const to = next.get(id);
      next.delete(id);
      id = to;
    } while (id !== first && id !== undefined);
    if (ring.length > 3) rings.push(ring);
  }
  return rings;
}
async function picture(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c.getContext('2d', { willReadFrequently: true });
}
function alphaOf(ctx) {
  const { data, width: w, height: h } = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height),
    a = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = data[4 * i + 3];
  return { a, w, h };
}
// Text becomes outlines, so the print shop does not need the font.
async function traceText(item) {
  const st = item.st,
    size = readLength(st['font-size'] ?? 16),
    rtl = /[֐-ࣿ]/.test(item.el.textContent);
  const attrs = ['font-family', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing']
    .filter((k) => st[k])
    .map((k) => k + '="' + esc(st[k]) + '"')
    .join(' ');
  const text =
    '<text x="' +
    esc(item.el.getAttribute('x') || 0) +
    '" y="' +
    esc(item.el.getAttribute('y') || 0) +
    '" font-size="' +
    size +
    '" direction="' +
    (rtl ? 'rtl' : 'ltr') +
    '" ' +
    attrs +
    '>' +
    esc(item.el.textContent.replace(/\s+/g, ' ').trim()) +
    '</text>';
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:hidden';
  probe.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg">' + text + '</svg>';
  document.body.append(probe);
  const b = probe.querySelector('text').getBBox();
  probe.remove();
  if (!b.width || !b.height) return [];
  const pad = size * 0.4,
    x = b.x - pad,
    y = b.y - pad,
    w = b.width + 2 * pad,
    h = b.height + 2 * pad;
  const k = Math.min(600 / size, 8000 / w, 8000 / h);
  const url = URL.createObjectURL(
    new Blob(
      [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${h * k}" viewBox="${x} ${y} ${w} ${h}">${text}</svg>`,
      ],
      { type: 'image/svg+xml' },
    ),
  );
  try {
    const img = await picture(url),
      ctx = sheet(w * k, h * k);
    ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
    const { a, w: pw, h: ph } = alphaOf(ctx);
    return traceAlpha(a, pw, ph)
      .map((r) => thinRing(r, 0.22))
      .filter((r) => r.length > 2)
      .map((r) => ({
        closed: true,
        nodes: r.map(([u, v]) => corner(x + (u * w) / pw, y + (v * h) / ph)),
      }));
  } finally {
    URL.revokeObjectURL(url);
  }
}
// Bitmap templates are redrawn from all colour masks at once. Every point goes to
// the strongest colour nearby, so neighbours share the same edge without gaps.
const tracedModels = new Map();
async function traceModel(r) {
  if (tracedModels.has(r.key)) return tracedModels.get(r.key);
  const { w, h } = r,
    K = clamp(Math.round(Math.sqrt(4e5 / (w * h))), 1, 6),
    W = w * K + 2,
    H = h * K + 2,
    n = r.masks.length,
    layers = [];
  for (const [, src] of r.masks) {
    const ctx = sheet(w, h);
    ctx.drawImage(await picture(src), 0, 0, w, h);
    layers.push(Float32Array.from(alphaOf(ctx).a, (v) => v / 255));
  }
  // A light blur rounds pixel steps but keeps single-pixel details.
  const blur = (a) => {
    const side = 0.11,
      pass = (src, dx, dy) => {
        const out = new Float32Array(src.length);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++)
            out[y * w + x] =
              src[y * w + x] * (1 - 2 * side) +
              side *
                (src[Math.max(0, y - dy) * w + Math.max(0, x - dx)] +
                  src[Math.min(h - 1, y + dy) * w + Math.min(w - 1, x + dx)]);
        return out;
      };
    return pass(pass(a, 1, 0), 0, 1);
  };
  const soft = layers.map(blur),
    fields = soft.map(() => new Uint8Array(W * H)),
    v = new Float32Array(n);
  for (let Y = 0; Y < H; Y++) {
    const fy = clamp((Y - 0.5) / K - 0.5, 0, h - 1),
      y0 = Math.min(h - 2, Math.floor(fy)),
      ty = fy - y0;
    for (let X = 0; X < W; X++) {
      const fx = clamp((X - 0.5) / K - 0.5, 0, w - 1),
        x0 = Math.min(w - 2, Math.floor(fx)),
        tx = fx - x0,
        i = y0 * w + x0;
      let first = 0,
        second = 0,
        sum = 0;
      for (let k = 0; k < n; k++) {
        const a = soft[k];
        v[k] =
          (a[i] * (1 - tx) + a[i + 1] * tx) * (1 - ty) + (a[i + w] * (1 - tx) + a[i + w + 1] * tx) * ty;
        sum += v[k];
        if (v[k] > first) {
          second = first;
          first = v[k];
        } else if (v[k] > second) second = v[k];
      }
      const none = 1 - sum;
      for (let k = 0; k < n; k++) {
        const rival = Math.max(none, v[k] === first ? second : first);
        fields[k][Y * W + X] = clamp(Math.round(128 + 120 * (v[k] - rival)), 0, 255);
      }
    }
    if (Y % 90 === 0) await breathe();
  }
  const result = fields.map((f) => {
    const trap = new C.ClipperOffset(3, 25),
      grown = new C.Paths();
    for (const ring of traceAlpha(f, W, H)) {
      const slim = thinRing(ring, 0.5);
      if (slim.length > 2)
        trap.AddPath(toInt(slim), C.JoinType.jtMiter, C.EndType.etClosedPolygon);
    }
    // An overlap of 0.02 px hides hairlines between colours.
    trap.Execute(grown, 0.12 * UM);
    return grown.map((q) => ({
      closed: true,
      nodes: q.map(({ X, Y }) =>
        corner(clamp((X / UM - 1) / K, 0, w), clamp((Y / UM - 1) / K, 0, h)),
      ),
    }));
  });
  tracedModels.set(r.key, result);
  return result;
}

// Display list --------------------------------------------------------------------
const svgBytes = (src) =>
  new TextDecoder().decode(Uint8Array.from(atob(src.split(',')[1]), (v) => v.charCodeAt(0)));
// Items of one layer. `base` maps layer coordinates to the output unit.
async function layerItems(l, base) {
  const out = { items: [], issues: new Set() };
  if (l.type === 'part' && modelMap.get(l.model).masks) {
    const r = modelMap.get(l.model),
      subs = (await traceModel(r))[l.index];
    out.issues.add('bitmap');
    out.items.push({
      kind: 'path',
      subs,
      m: mul(base, [100 / r.w, 0, 0, 100 / r.h, -50, -50]),
      rule: 'nonzero',
      fill: l.color,
      fa: 1,
      stroke: null,
      clips: [],
    });
    return out;
  }
  if (l.type === 'image' && l.src.startsWith('data:image/svg')) {
    const text = svgBytes(l.src),
      root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    let vb = numbers(root.getAttribute('viewBox'));
    const w = /%$/.test(root.getAttribute('width') || '%') ? vb[2] : readLength(root.getAttribute('width')),
      h = /%$/.test(root.getAttribute('height') || '%') ? vb[3] : readLength(root.getAttribute('height'));
    if (!w || !h) throw new Unsupported('size');
    const box = { x: -50, y: -50, w: 100, h: 100 };
    if (l.flagName) box.par = 'none';
    else {
      const k = Math.min(100 / w, 100 / h);
      Object.assign(box, { x: (-w * k) / 2, y: (-h * k) / 2, w: w * k, h: h * k });
    }
    if (vb.length !== 4) {
      box.par = 'none';
      root.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }
    collect(new XMLSerializer().serializeToString(root), base, {}, out, box);
  } else
    collect(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
        shape(l) +
        '</svg>',
      base,
      { fill: l.color },
      out,
    );
  const items = [];
  for (const it of out.items) {
    if (it.kind === 'text') {
      const subs = await traceText(it);
      if (subs.length)
        items.push({
          kind: 'path',
          subs,
          m: it.m,
          rule: 'evenodd',
          fill: it.fill,
          fa: it.fa,
          stroke: null,
          clips: it.clips,
        });
      out.issues.add('font');
    } else if (it.kind === 'image') {
      if (!/^data:image\/(png|jpeg|webp|gif)/.test(it.src || '')) throw new Unsupported('image');
      const img = await picture(it.src),
        b = it.box,
        w = img.naturalWidth,
        h = img.naturalHeight;
      let W = b.w,
        H = b.h;
      if (!/none/.test(it.fit)) {
        const k = Math.min(b.w / w, b.h / h);
        W = w * k;
        H = h * k;
      }
      items.push({
        ...it,
        img,
        w,
        h,
        m: mul(it.m, [W, 0, 0, H, b.x + (b.w - W) / 2, b.y + (b.h - H) / 2]),
      });
    } else items.push(it);
  }
  out.items = items;
  return out;
}
// The whole flag in millimetres. Layers that cannot stay vector become pixels.
async function displayList(q = p, { dpi = 150, flatten = true } = {}) {
  const real = realOf(q),
    H = real.h,
    W = realWidth(q),
    k = H / 600,
    units600 = width(q),
    list = { W, H, layers: [], notes: [] };
  const note = (key, i, extra) => list.notes.push({ key, layer: i, ...extra });
  for (const [i, l] of q.layers.entries()) {
    if (l.hidden || !l.alpha || l.empty) continue;
    const base = mul([k, 0, 0, k, 0, 0], layerMatrix(l, units600)),
      entry = { index: i, alpha: l.alpha / 100, items: [], clips: [], soft: false };
    try {
      const { items, issues } = await layerItems(l, base);
      entry.items = items;
      for (const key of issues) note(key, i);
      entry.soft = ['gradient', 'mask', 'text', 'element'].some((x) => issues.has(x));
    } catch (error) {
      if (!(error instanceof Unsupported)) console.warn(error);
      entry.soft = entry.opaque = true;
      note('raster', i);
    }
    if (l.stencil)
      entry.clips.push({
        subs: [{ closed: true, nodes: l.stencil.map((n) => corner(...n)) }],
        m: base,
        rule: 'nonzero',
      });
    if (l.cuts?.length) entry.holes = cutPolygons(l, base);
    if (entry.soft && flatten) {
      // Patterns still use the outlines, with one average colour per gradient.
      if (!entry.opaque && !list.notes.some((n) => n.layer === i && n.key === 'mask'))
        entry.solid = { items: entry.items, clips: entry.clips, holes: entry.holes };
      entry.items = [await layerPicture(q, l, W, H, dpi)];
      entry.clips = [];
      delete entry.holes;
      entry.alpha = 1;
    }
    for (const it of entry.items)
      if (it.kind === 'image' && !it.flat) {
        const res = it.w / (Math.hypot(it.m[0], it.m[1]) / 25.4);
        note('resolution', i, { dpi: res, px: it.w + ' × ' + it.h });
      }
    if (entry.items.length) list.layers.push(entry);
    await breathe();
  }
  list.outline = polygons(clothSubs(q.cut, W, H), [1, 0, 0, 1, 0, 0], shaped(q) ? 'evenodd' : 'nonzero');
  list.cloth = shaped(q) ? clothSubs(q.cut, W, H) : null;
  return list;
}
async function layerPicture(q, l, W, H, dpi) {
  let w = (W / 25.4) * dpi,
    h = (H / 25.4) * dpi;
  const k = Math.min(1, Math.sqrt(30e6 / (w * h)), 12000 / Math.max(w, h));
  w *= k;
  h *= k;
  const url = URL.createObjectURL(
    new Blob([render({ ...q, cut: undefined, layers: [l] })], { type: 'image/svg+xml' }),
  );
  try {
    const img = await picture(url),
      ctx = sheet(w, h);
    ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
    return {
      kind: 'image',
      flat: true,
      img: ctx.canvas,
      w: ctx.canvas.width,
      h: ctx.canvas.height,
      m: [W, 0, 0, H, 0, 0],
      fa: 1,
      clips: [],
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Polygons --------------------------------------------------------------------------
function flattenSub(sub, m, tol = 0.02) {
  const n = sub.nodes.map((q) => mapNode(m, q)),
    out = [[n[0][0], n[0][1]]];
  for (let i = 0; i < (sub.closed ? n.length : n.length - 1); i++) {
    const a = n[i],
      b = n[(i + 1) % n.length];
    if (!straight(a, b)) {
      const d = Math.max(
          Math.hypot(a[0] - 2 * a[4] + b[2], a[1] - 2 * a[5] + b[3]),
          Math.hypot(a[4] - 2 * b[2] + b[0], a[5] - 2 * b[3] + b[1]),
        ),
        steps = clamp(Math.ceil(Math.sqrt((0.75 * d) / tol)), 1, 200);
      for (let j = 1; j < steps; j++) out.push(cubicAt(a, b, j / steps));
    }
    if (i < n.length - 1) out.push([b[0], b[1]]);
  }
  return out;
}
const toInt = (pts, k = UM) => pts.map(([x, y]) => ({ X: Math.round(x * k), Y: Math.round(y * k) }));
const fillType = (rule) =>
  rule === 'evenodd' ? C.PolyFillType.pftEvenOdd : C.PolyFillType.pftNonZero;
const area2 = (paths) => paths.reduce((s, q) => s + C.Clipper.Area(q), 0);
function polygons(subs, m, rule = 'nonzero', tol) {
  return C.Clipper.SimplifyPolygons(
    subs.map((s) => toInt(flattenSub(s, m, tol))).filter((q) => q.length > 2),
    fillType(rule),
  );
}
function combine(a, b, type) {
  if (!b.length) return type === 'ctIntersection' ? [] : a;
  if (!a.length) return type === 'ctUnion' ? b : [];
  const c = new C.Clipper(),
    out = new C.Paths();
  c.AddPaths(a, C.PolyType.ptSubject, true);
  c.AddPaths(b, C.PolyType.ptClip, true);
  c.Execute(C.ClipType[type], out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
  return out;
}
function unite(list) {
  if (!list.length) return [];
  const c = new C.Clipper(),
    out = new C.Paths();
  c.AddPaths(list, C.PolyType.ptSubject, true);
  c.Execute(C.ClipType.ctUnion, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
  return out;
}
function grow(paths, mm, round = false) {
  if (!mm || !paths.length) return paths;
  const o = new C.ClipperOffset(round ? 2 : 6, 0.05 * UM),
    out = new C.Paths();
  o.AddPaths(paths, round ? C.JoinType.jtRound : C.JoinType.jtMiter, C.EndType.etClosedPolygon);
  o.Execute(out, mm * UM);
  return out;
}
function strokePolygons(it) {
  const k = UM * Math.sqrt(Math.abs(it.m[0] * it.m[3] - it.m[1] * it.m[2]) || 1e-9),
    o = new C.ClipperOffset(it.miter || 4, 0.05 * UM),
    out = new C.Paths();
  const join = { round: C.JoinType.jtRound, bevel: C.JoinType.jtSquare }[it.join] ?? C.JoinType.jtMiter;
  for (const s of it.subs) {
    const pts = toInt(flattenSub(s, [1, 0, 0, 1, 0, 0], (0.02 * UM) / k), k);
    o.AddPath(
      pts,
      join,
      s.closed
        ? C.EndType.etClosedLine
        : { round: C.EndType.etOpenRound, square: C.EndType.etOpenSquare }[it.cap] ??
            C.EndType.etOpenButt,
    );
  }
  o.Execute(out, (it.sw / 2) * k);
  const m = it.m;
  return C.Clipper.SimplifyPolygons(
    out.map((r) => toInt(r.map((q) => apply(m, q.X / k, q.Y / k)))),
    C.PolyFillType.pftNonZero,
  );
}
// Areas removed by the eraser, in millimetres.
function cutPolygons(l, base) {
  const all = [];
  for (const c of l.cuts) {
    const m = mul(base, c.matrix),
      subs = [{ closed: !!c.solid, nodes: c.nodes.map((n) => corner(...n)) }];
    let area = c.solid
      ? polygons(subs, m, 'evenodd')
      : strokePolygons({ subs, m, sw: c.weight, cap: 'round', join: 'round' });
    if (c.stencil)
      area = combine(
        area,
        polygons([{ closed: true, nodes: c.stencil.map((n) => corner(...n)) }], base),
        'ctIntersection',
      );
    all.push(...area);
  }
  return unite(all);
}
function clipAll(area, clips) {
  for (const c of clips)
    if (area.length) area = combine(area, polygons(c.subs, c.m, c.rule), 'ctIntersection');
  return area;
}
// Solid areas of one layer, bottom to top: [{ color, area }].
function layerAreas(entry) {
  const out = [];
  for (const it of entry.items) {
    if (it.kind !== 'path') continue;
    for (const kind of ['fill', 'stroke']) {
      if (!it[kind]) continue;
      let area = clipAll(
        kind === 'fill' ? polygons(it.subs, it.m, it.rule) : strokePolygons(it),
        [...it.clips, ...entry.clips],
      );
      if (entry.holes) area = combine(area, entry.holes, 'ctDifference');
      if (!area.length) continue;
      const color = it[kind].toLowerCase(),
        last = out.at(-1);
      if (last?.color === color) last.area = unite([...last.area, ...area]);
      else out.push({ color, area });
    }
  }
  return out;
}
// Cloth pieces by colour. "inset" removes what upper layers hide. "stack" keeps
// every shape whole, for appliqué.
async function fabricPieces(list, mode = 'inset', progress = () => {}) {
  const steps = [];
  for (const entry of list.layers)
    if (entry.solid || !entry.items.some((i) => i.flat))
      steps.push(...layerAreas(entry.solid || entry));
  const map = new Map(),
    put = (color, area) => {
      if (!map.has(color)) map.set(color, []);
      map.get(color).push(area);
    };
  if (mode === 'stack') {
    for (const s of steps) put(s.color, combine(s.area, list.outline, 'ctIntersection'));
  } else {
    let covered = [],
      batch = [];
    const total = area2(list.outline);
    for (let i = steps.length - 1; i >= 0; i--) {
      if (batch.length > 24) {
        covered = unite([...covered, ...batch.flat()]);
        batch = [];
      }
      let seen = combine(steps[i].area, list.outline, 'ctIntersection');
      if (covered.length) seen = combine(seen, covered, 'ctDifference');
      if (batch.length) seen = combine(seen, unite(batch.flat()), 'ctDifference');
      if (seen.length) {
        put(steps[i].color, seen);
        batch.push(seen);
      }
      if (i % 12 === 0) {
        progress(1 - i / steps.length);
        await breathe();
      }
      if (covered.length && area2(covered) > total * 0.99999) break;
    }
  }
  const out = [];
  for (const [color, areas] of map) {
    // Closing by 0.02 mm and dropping specks removes rounding slivers.
    let area = unite(areas.flat());
    area = C.Clipper.CleanPolygons(area, 0.02 * UM).filter(
      (q) => q.length > 2 && Math.abs(C.Clipper.Area(q)) > 0.25 * UM * UM,
    );
    if (!area.length) continue;
    out.push({ color, area, mm2: area2(area) / UM / UM, shapes: splitPieces(area) });
  }
  return out.sort((a, b) => b.mm2 - a.mm2);
}
function ringBox(r) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const { X, Y } of r) {
    if (X < x0) x0 = X;
    if (X > x1) x1 = X;
    if (Y < y0) y0 = Y;
    if (Y > y1) y1 = Y;
  }
  return { x: x0 / UM, y: y0 / UM, w: (x1 - x0) / UM, h: (y1 - y0) / UM };
}
function splitPieces(area) {
  const c = new C.Clipper(),
    tree = new C.PolyTree();
  c.AddPaths(area, C.PolyType.ptSubject, true);
  c.Execute(C.ClipType.ctUnion, tree, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
  return C.JS.PolyTreeToExPolygons(tree)
    .map((e) => ({
      rings: [e.outer, ...e.holes],
      box: ringBox(e.outer),
      mm2: (Math.abs(C.Clipper.Area(e.outer)) - e.holes.reduce((s, q) => s + Math.abs(C.Clipper.Area(q)), 0)) / UM / UM,
    }))
    .sort((a, b) => b.mm2 - a.mm2);
}

// Finishing ---------------------------------------------------------------------------
// Finished outline, cutting line with hem and hoist strip, and bleed.
function layout(list, real = realOf(), flipped = false) {
  const { W, H } = list,
    right = (real.side === 'right') !== flipped,
    band = real.hoist === 'none' ? 0 : real.band,
    extra = Math.max(real.hem, band);
  let finished = list.outline;
  if (flipped) finished = finished.map((r) => r.map((q) => ({ X: Math.round(W * UM) - q.X, Y: q.Y })).reverse());
  let cut = grow(finished, real.hem),
    strip = null;
  if (extra > 0) {
    // The hoist edge is the part of the outline within 1 mm of the pole side.
    const edge = right ? W : 0;
    const slab = combine(
      finished,
      [toInt([[edge - 1, -9], [edge + 1, -9], [edge + 1, H + 9], [edge - 1, H + 9]])],
      'ctIntersection',
    );
    if (slab.length) {
      const b = slab.map(ringBox).reduce((a, c) => ({
        y: Math.min(a.y, c.y),
        h: Math.max(a.y + a.h, c.y + c.h) - Math.min(a.y, c.y),
      }));
      if (b.h > 1.5) {
        strip = { x: right ? W : -band, y: b.y, w: band, h: b.h, right };
        const x0 = right ? W - 0.5 : -extra,
          x1 = right ? W + extra : 0.5;
        cut = unite([
          ...cut,
          toInt([
            [x0, b.y - real.hem],
            [x1, b.y - real.hem],
            [x1, b.y + b.h + real.hem],
            [x0, b.y + b.h + real.hem],
          ]),
        ]);
      }
    }
  }
  const bleed = grow(cut, real.bleed),
    boxes = bleed.map(ringBox);
  const x = Math.min(...boxes.map((b) => b.x)),
    y = Math.min(...boxes.map((b) => b.y));
  const box = {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
  const holes = [];
  if (strip && real.hoist === 'header' && real.grommets && band >= 8) {
    const inset = Math.min(band / 2, strip.h / 4);
    for (let i = 0; i < real.grommets; i++)
      holes.push([
        strip.x + band / 2,
        strip.y +
          (real.grommets === 1
            ? strip.h / 2
            : inset + ((strip.h - 2 * inset) * i) / (real.grommets - 1)),
      ]);
  }
  return { finished, cut, bleed, box, strip, holes, flipped };
}
// Mirrored copies that extend the art into hem, hoist strip and bleed. Opaque
// layers slip under the original, so no light line appears at the fold.
const slipOf = (e) =>
  e.alpha < 1 || e.items.some(
    (i) => i.kind === 'image' || (i.fill && i.fa < 1) || (i.stroke && i.sa < 1),
  ) ? 0 : 0.5;
function repeats(list, box, slip = 0) {
  const { W, H } = list,
    out = [];
  const span = (from, to, size) => {
    const a = Math.floor(from / size),
      b = Math.ceil(to / size) - 1;
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  };
  for (const j of span(box.y + 1e-6, box.y + box.h - 1e-6, H))
    for (const i of span(box.x + 1e-6, box.x + box.w - 1e-6, W))
      out.push([
        i % 2 ? -1 : 1,
        0,
        0,
        j % 2 ? -1 : 1,
        (i % 2 ? (i + 1) * W : i * W) - slip * Math.sign(i),
        (j % 2 ? (j + 1) * H : j * H) - slip * Math.sign(j),
      ]);
  // The original goes last.
  const own = (a) => a[0] === 1 && a[3] === 1 && !a[4] && !a[5];
  return [...out.filter((a) => !own(a)), ...out.filter(own)];
}

// Conversion to editable curves ----------------------------------------------------------
async function convertLayer() {
  const l = current();
  if (!editable() || l.type === 'path') return;
  const at = sel,
    W = width(p),
    old = layerMatrix(l, W);
  let found;
  try {
    found = await layerItems(l, old);
  } catch {
    return notify(T('Esta camada não pode virar curvas.'));
  }
  if (found.items.some((i) => i.kind !== 'path') || found.issues.has('text') || !found.items.length)
    return notify(T('Fotos e imagens não viram curvas.'));
  const nodes = found.items.reduce((n, i) => n + i.subs.reduce((s, q) => s + q.nodes.length, 0), 0);
  if (found.items.length > 400 || nodes > 20000)
    return notify(T('Desenho complexo demais para converter.'));
  if (current() !== l) return;
  record();
  const made = [];
  for (const it of found.items) {
    let subs = it.subs.map((s) => ({ closed: s.closed, nodes: s.nodes.map((n) => mapNode(it.m, n)) }));
    const fill = it.fill,
      line = it.stroke;
    const k = Math.sqrt(Math.abs(it.m[0] * it.m[3] - it.m[1] * it.m[2]));
    if (it.clips.length) {
      // Clipped shapes are resolved into plain outlines.
      for (const kind of ['fill', 'stroke']) {
        if (!it[kind]) continue;
        const rings = clipAll(
          kind === 'fill' ? polygons(it.subs, it.m, it.rule) : strokePolygons(it),
          it.clips,
        ).map((r) => ({
          closed: true,
          nodes: thinRing(r.map((q) => [q.X / UM, q.Y / UM]), 0.05).map((q) => corner(...q)),
        }));
        if (rings.length)
          made.push([pathLayer(rings, { color: it[kind] }), kind === 'fill' ? it.fa : it.sa]);
      }
      continue;
    }
    const open = subs.every((s) => !s.closed) && !fill;
    if (!open && fill) subs = subs.map((s) => ({ ...s, closed: true }));
    made.push([
      pathLayer(subs, {
        color: fill || line,
        rule: it.rule,
        filled: !!fill,
        line: line || '',
        weight: clamp(precise((it.sw || 1) * k), 0.0001, 5000),
        join: it.join === 'round' || it.cap === 'round' ? 'round' : 'miter',
      }),
      fill ? it.fa : it.sa,
    ]);
  }
  for (const [n, a] of made) {
    n.alpha = Math.round(l.alpha * a);
    const map = mul(invert(layerMatrix(n, W)), old),
      move = (pts) => pts.map((q) => apply(map, ...q));
    if (l.stencil) n.stencil = move(l.stencil);
    if (l.cuts)
      n.cuts = l.cuts.map((c) => ({
        ...structuredClone(c),
        matrix: mul(map, c.matrix),
        ...(c.stencil ? { stencil: move(c.stencil) } : {}),
      }));
  }
  if (!made.length) return;
  p.layers.splice(at, 1, ...made.map(([n]) => n));
  sel = at + made.length - 1;
  nodeSel.clear();
  refresh();
  chooseTool('a');
}
