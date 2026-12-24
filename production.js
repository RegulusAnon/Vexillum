'use strict';
// Real-size output: print sheets, paper tiles, sewing patterns, DXF, SVG, PNG
// and the production sheet. Everything starts from displayList and layout.
const papers = {
  A4: [210, 297],
  A3: [297, 420],
  A2: [420, 594],
  A1: [594, 841],
  A0: [841, 1189],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
  Tabloid: [279.4, 431.8],
};
const MARK = 16;
const sizeText = (w, h) =>
  measure(h).replace(/ \D+$/, '') + ' × ' + measure(w) + ' (' + T('altura × largura') + ')';
const colorName = (hex, codes = realOf().codes) =>
  hex.toUpperCase() + (codes[hex] ? ' · ' + codes[hex] : '');

// Art, hem, hoist strip and bleed. Origin at the top-left of the finished flag.
function drawSheet(ink, list, lay, real, art) {
  const flip = lay.flipped && real.back === 'mirror' ? [-1, 0, 0, 1, list.W, 0] : null;
  ink.save().rings(lay.bleed).put('W n');
  for (const l of art.layers)
    for (const m of repeats(list, lay.box, l.slip)) {
      ink.save().move(m);
      if (flip) ink.move(flip);
      ink.draw(l.id).restore();
    }
  if (lay.strip && real.bandArt === 'white') {
    const s = lay.strip,
      far = 1e4;
    ink.color('#ffffff').box(s.right ? s.x : -far, -far, far, 3 * far + list.H).put('f');
  }
  return ink.restore();
}
function ruler100(ink, x, y, len = 100) {
  ink.pen('#1b1b24', 0.25).line(x, y, x + len, y);
  for (let i = 0; i <= len; i += 10) ink.line(x + i, y, x + i, y - (i % 50 ? 1.6 : 2.8));
  ink.write(len / 10 + ' cm', x + len + 1.5, y, 2.8);
}
// Cut marks and fold marks outside the bleed.
function drawMarks(ink, list, lay, real) {
  const c = lay.cut.map(ringBox),
    x0 = Math.min(...c.map((b) => b.x)),
    y0 = Math.min(...c.map((b) => b.y)),
    x1 = Math.max(...c.map((b) => b.x + b.w)),
    y1 = Math.max(...c.map((b) => b.y + b.h)),
    b = lay.box,
    g = 2,
    n = 7;
  const tick = (x, y, dash) => {
    ink.pen('#1b1b24', 0.2, dash ? [1, 0.8] : []);
    if (x !== null)
      ink.line(x, b.y - g, x, b.y - g - n).line(x, b.y + b.h + g, x, b.y + b.h + g + n);
    if (y !== null)
      ink.line(b.x - g, y, b.x - g - n, y).line(b.x + b.w + g, y, b.x + b.w + g + n, y);
  };
  for (const x of [x0, x1]) tick(x, null);
  for (const y of [y0, y1]) tick(null, y);
  for (const x of [0, list.W]) if (Math.abs(x - x0) > 0.1 && Math.abs(x - x1) > 0.1) tick(x, null, true);
  for (const y of [0, list.H]) if (Math.abs(y - y0) > 0.1 && Math.abs(y - y1) > 0.1) tick(null, y, true);
  if (list.cloth) ink.pen('#ff00aa', 0.2).rings(lay.cut).put('S');
  for (const [x, y] of lay.holes)
    ink
      .pen('#ff00aa', 0.2)
      .circle(x, y, 5)
      .put('S')
      .line(x - 7, y, x + 7, y)
      .line(x, y - 7, x, y + 7);
}
function sideNames(real) {
  return real.back === 'none' ? [false] : [false, true];
}
function makeSheet(list, real, { marks = true } = {}) {
  const pdf = new PDF(p.name),
    art = artForm(pdf, list);
  for (const back of sideNames(real)) {
    const lay = layout(list, real, back),
      m = marks ? MARK : 0,
      foot = marks ? 8 : 0,
      b = lay.box;
    const w = Math.max(b.w + 2 * m, marks ? 150 : 0),
      h = b.h + 2 * m + foot,
      ox = (w - b.w) / 2 - b.x,
      oy = m - b.y,
      ink = new Ink(pdf);
    ink.save().move([1, 0, 0, 1, ox, oy]);
    drawSheet(ink, list, lay, real, art);
    if (marks) drawMarks(ink, list, lay, real);
    ink.restore();
    if (marks) {
      ink.write(
        [
          p.name,
          back ? T('Verso') : T('Frente'),
          sizeText(list.W, list.H),
          '1:1',
        ].join('  ·  '),
        4,
        h - 9,
        3.2,
        { max: w - 8 },
      );
      ruler100(ink, 4, h - 3);
    }
    const c = lay.cut.map(ringBox),
      x = Math.min(...c.map((q) => q.x)),
      y = Math.min(...c.map((q) => q.y));
    pdf.page(w, h, ink, {
      BleedBox: { x: b.x + ox, y: b.y + oy, w: b.w, h: b.h },
      TrimBox: {
        x: x + ox,
        y: y + oy,
        w: Math.max(...c.map((q) => q.x + q.w)) - x,
        h: Math.max(...c.map((q) => q.y + q.h)) - y,
      },
    });
  }
  return pdf.save();
}

// Paper tiles --------------------------------------------------------------------
// Chooses the orientation that needs fewer sheets.
function tilePlan(box, region, { paper, margin = 10, overlap = 10 }) {
  const plan = (w, h) => {
    const uw = w - 2 * margin,
      uh = h - 2 * margin - 5,
      sx = uw - overlap,
      sy = uh - overlap;
    if (sx < 20 || sy < 20) return null;
    const nx = Math.max(1, Math.ceil((box.w - overlap - 0.01) / sx)),
      ny = Math.max(1, Math.ceil((box.h - overlap - 0.01) / sy)),
      tiles = [];
    // Centre the drawing on the grid.
    const x0 = box.x - (nx * sx + overlap - box.w) / 2,
      y0 = box.y - (ny * sy + overlap - box.h) / 2;
    const boxes = region.map(ringBox);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const t = { i, j, x: x0 + i * sx, y: y0 + j * sy, w: uw, h: uh };
        const near = boxes.some(
          (b) => b.x < t.x + uw && b.x + b.w > t.x && b.y < t.y + uh && b.y + b.h > t.y,
        );
        t.used =
          near &&
          area2(
            combine(
              region,
              [toInt([[t.x, t.y], [t.x + uw, t.y], [t.x + uw, t.y + uh], [t.x, t.y + uh]])],
              'ctIntersection',
            ),
          ) >
            0.5 * UM * UM;
        t.name = rowName(j) + (i + 1);
        tiles.push(t);
      }
    return { w, h, nx, ny, sx, sy, margin, overlap, x0, y0, uw, uh, tiles, count: tiles.filter((t) => t.used).length };
  };
  const [a, b] = papers[paper] || paper;
  return [plan(a, b), plan(b, a)].filter(Boolean).sort((q, r) => q.count - r.count)[0] || null;
}
const rowName = (j) =>
  (j >= 26 ? String.fromCharCode(64 + Math.floor(j / 26)) : '') + String.fromCharCode(65 + (j % 26));
function tilePages(pdf, plan, content, title) {
  const m = plan.margin;
  for (const t of plan.tiles) {
    if (!t.used) continue;
    const ink = new Ink(pdf);
    ink.save().box(m, m, t.w, t.h).put('W n').move([1, 0, 0, 1, m - t.x, m - t.y]).draw(content).restore();
    ink.pen('#8a8a99', 0.15).box(m, m, t.w, t.h).put('S');
    // Dashed lines show where the neighbouring sheets are glued.
    ink.pen('#1b1b24', 0.2, [2, 1.5]);
    const has = (i, j) => plan.tiles[j * plan.nx + i]?.used;
    if (t.i + 1 < plan.nx && has(t.i + 1, t.j)) {
      ink.line(m + plan.sx, m - 3, m + plan.sx, m + t.h + 3);
      ink.write(plan.tiles[t.j * plan.nx + t.i + 1].name + ' →', plan.w - m + 0.8, m + t.h / 2, 2.4, { max: m - 3 });
    }
    if (t.j + 1 < plan.ny && has(t.i, t.j + 1)) {
      ink.line(m - 3, m + plan.sy, m + t.w + 3, m + plan.sy);
      ink.write(plan.tiles[(t.j + 1) * plan.nx + t.i].name + ' ↓', 2.5, m + plan.sy + 4, 2.4, { max: m - 3 });
    }
    ink.write(t.name, m, plan.h - m - 0.2, 5, { bold: true });
    ink.write(title, m + 16, plan.h - m - 0.6, 2.8, { max: t.w - 136 > 20 ? t.w - 136 : 20 });
    if (t.w > 150) ruler100(ink, plan.w - m - 112, plan.h - m - 0.6);
    pdf.page(plan.w, plan.h, ink);
  }
}
function mapPage(pdf, plan, box, content, title, lines) {
  const ink = new Ink(pdf),
    { w, h } = plan,
    m = plan.margin + 4;
  let y = m + 6;
  ink.write(title, m, y, 6, { bold: true, max: w - 2 * m });
  for (const s of lines) ink.write(s, m, (y += 6), 3.4, { max: w - 2 * m });
  y += 8;
  ruler100(ink, m, y + 2);
  y += 9;
  const total = { w: plan.nx * plan.sx + plan.overlap, h: plan.ny * plan.sy + plan.overlap },
    k = Math.min((w - 2 * m) / total.w, (h - y - m) / total.h);
  ink.save().move([k, 0, 0, k, m - plan.x0 * k, y - plan.y0 * k]);
  ink.draw(content);
  ink.restore();
  for (const t of plan.tiles) {
    const X = m + t.i * plan.sx * k,
      Y = y + t.j * plan.sy * k,
      W = plan.sx * k,
      H = plan.sy * k;
    ink.pen(t.used ? '#1b1b24' : '#b9b9c6', 0.2).box(X, Y, W, H).put('S');
    if (!t.used) continue;
    const s = Math.min(5, H * 0.42, W * 0.42);
    ink.color('#ffffff').circle(X + W / 2, Y + H / 2, s).put('f');
    ink.write(t.name, X + W / 2, Y + H / 2 + s * 0.35, s, { align: 0.5, max: s * 1.7 });
  }
  pdf.page(w, h, ink);
}
function makeTiles(list, real, options) {
  const pdf = new PDF(p.name),
    art = artForm(pdf, list);
  for (const back of sideNames(real)) {
    const lay = layout(list, real, back),
      plan = tilePlan(lay.box, lay.bleed, options);
    if (!plan) throw Error('paper');
    const ink = new Ink(pdf);
    drawSheet(ink, list, lay, real, art);
    ink.pen('#ff00aa', 0.2).rings(lay.cut).put('S');
    if (real.hem || lay.strip) ink.pen('#ff00aa', 0.2, [3, 2]).rings(lay.finished).put('S');
    for (const [x, y] of lay.holes) ink.pen('#ff00aa', 0.2).circle(x, y, 5).put('S');
    const content = pdf.form(ink, lay.box),
      title = p.name + (real.back === 'none' ? '' : ' · ' + (back ? T('Verso') : T('Frente')));
    mapPage(pdf, plan, lay.box, content, title, [
      sizeText(list.W, list.H) + ' · ' + T('Folhas') + ': ' + plan.count,
      T('Imprima em 100%, sem ajustar à página. Confira a régua de 10 cm.'),
      T('Corte na linha tracejada e cole cada folha sobre a vizinha.'),
    ]);
    tilePages(pdf, plan, content, title);
  }
  return pdf.save();
}

// Sewing patterns ------------------------------------------------------------------
const tint = (hex, k = 0.82) =>
  '#' +
  [1, 3, 5]
    .map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * (1 - k)).toString(16).padStart(2, '0'))
    .join('');
const middle = (a, b) => [a, b].reduce((q, r) => q + r) / 2;
// A point well inside a piece, for its label.
function innerPoint({ rings, box }) {
  let best = { r: -1 };
  for (let j = 1; j < 14; j++) {
    const y = box.y + (box.h * j) / 14,
      xs = [];
    for (const r of rings)
      for (let i = 0; i < r.length; i++) {
        const a = r[i],
          b = r[(i + 1) % r.length],
          Y = y * UM;
        if (a.Y > Y !== b.Y > Y) xs.push((a.X + ((Y - a.Y) * (b.X - a.X)) / (b.Y - a.Y)) / UM);
      }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const r = Math.min(xs[i + 1] - xs[i], 2 * (y - box.y), 2 * (box.y + box.h - y));
      if (r > best.r) best = { r, x: middle(xs[i], xs[i + 1]), y, w: xs[i + 1] - xs[i] };
    }
  }
  return best;
}
function drawPattern(ink, piece, no, real) {
  const seam = grow(piece.area, real.seam);
  ink.color(tint(piece.color)).rings(piece.area).put('f*');
  if (real.seam) ink.pen('#1b1b24', 0.35).rings(seam).put('S');
  ink.pen('#1b1b24', real.seam ? 0.25 : 0.35, real.seam ? [3, 1.6] : []).rings(piece.area).put('S');
  piece.shapes.forEach((s, i) => {
    const at = innerPoint(s),
      size = Math.min(9, at.w / 5, s.box.h / 3);
    if (size < 1.6) return;
    const label = no + '.' + (i + 1),
      w = ink.write(label, at.x, at.y + size * 0.35, size, { align: 0.5, bold: true });
    if (size > 5 && at.w > w + 60 && s.box.h > 30)
      ink.write(piece.color.toUpperCase(), at.x, at.y + size * 0.35 + 6, 3.4, { align: 0.5 });
  });
  return seam;
}
function makePatterns(list, pieces, real, options) {
  const pdf = new PDF(p.name + ' · ' + T('Moldes')),
    whole = options.paper === 'full';
  const forms = pieces.map((piece, i) => {
    const ink = new Ink(pdf),
      seam = drawPattern(ink, piece, i + 1, real),
      b = seam.map(ringBox).reduce((a, c) => {
        const x = Math.min(a.x, c.x),
          y = Math.min(a.y, c.y);
        return { x, y, w: Math.max(a.x + a.w, c.x + c.w) - x, h: Math.max(a.y + a.h, c.y + c.h) - y };
      });
    const box = { x: b.x - 1, y: b.y - 1, w: b.w + 2, h: b.h + 2 };
    return { id: pdf.form(ink, box), box, seam, piece, no: i + 1 };
  });
  const head = (f) =>
    T('Cor') +
    ' ' +
    f.no +
    ' · ' +
    colorName(f.piece.color) +
    ' · ' +
    T('Peças') +
    ': ' +
    f.piece.shapes.length +
    ' · ' +
    T('margem de costura') +
    ' ' +
    measure(real.seam);
  for (const f of forms) {
    if (whole) {
      const w = Math.max(f.box.w + 20, 160),
        h = f.box.h + 34,
        ink = new Ink(pdf);
      ink.write(p.name + ' · ' + head(f), 10, 9, 4.2, { bold: true, max: w - 20 });
      ruler100(ink, 10, 18);
      ink.save().move([1, 0, 0, 1, 10 - f.box.x, 24 - f.box.y]).draw(f.id).restore();
      pdf.page(w, h, ink);
    } else {
      const plan = tilePlan(f.box, f.seam, options);
      if (!plan) throw Error('paper');
      mapPage(pdf, plan, f.box, f.id, p.name + ' · ' + T('Moldes'), [
        head(f) + ' · ' + T('Folhas') + ': ' + plan.count,
        T('Linha cheia: corte. Linha tracejada: costura.'),
        T('Imprima em 100%, sem ajustar à página. Confira a régua de 10 cm.'),
      ]);
      tilePages(pdf, plan, f.id, p.name + ' · ' + T('Cor') + ' ' + f.no);
    }
  }
  return pdf.save();
}

// Plotter and laser ----------------------------------------------------------------------
const aci = [
  ['#ff0000', 1],
  ['#ffff00', 2],
  ['#00ff00', 3],
  ['#00ffff', 4],
  ['#0000ff', 5],
  ['#ff00ff', 6],
  ['#ffffff', 7],
  ['#808080', 8],
  ['#ff7f00', 30],
  ['#007f00', 94],
  ['#00007f', 174],
  ['#7f0000', 14],
];
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function nearestInk(hex) {
  const a = rgbOf(hex),
    d = (h) => rgbOf(h).reduce((s, v, i) => s + (v - a[i]) ** 2, 0);
  return aci.reduce((m, c) => (d(c[0]) < d(m[0]) ? c : m))[1];
}
function makeDXF(list, pieces, lay) {
  const out = [],
    put = (...v) => {
      for (let i = 0; i < v.length; i += 2) out.push(v[i], v[i + 1]);
    },
    f = (v) => v.toFixed(3),
    b = lay.box,
    Y = (y) => list.H - y;
  const layers = [
    ['CUT', 1],
    ['FINISHED', 5],
    ['GROMMETS', 6],
    ...pieces.map((q, i) => ['COLOR_' + String(i + 1).padStart(2, '0') + '_' + q.color.slice(1).toUpperCase(), nearestInk(q.color)]),
  ];
  put(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 9, '$MEASUREMENT', 70, 1);
  put(9, '$EXTMIN', 10, f(b.x), 20, f(Y(b.y + b.h)), 9, '$EXTMAX', 10, f(b.x + b.w), 20, f(Y(b.y)));
  put(0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1);
  put(0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, '0.0', 0, 'ENDTAB');
  put(0, 'TABLE', 2, 'LAYER', 70, layers.length);
  for (const [n, c] of layers) put(0, 'LAYER', 2, n, 70, 0, 62, c, 6, 'CONTINUOUS');
  put(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  const rings = (paths, name) => {
    for (const r of paths) {
      put(0, 'POLYLINE', 8, name, 66, 1, 10, '0.0', 20, '0.0', 30, '0.0', 70, 1);
      for (const q of r) put(0, 'VERTEX', 8, name, 10, f(q.X / UM), 20, f(Y(q.Y / UM)), 30, '0.0');
      put(0, 'SEQEND', 8, name);
    }
  };
  rings(lay.cut, 'CUT');
  rings(lay.finished, 'FINISHED');
  for (const [x, y] of lay.holes) put(0, 'CIRCLE', 8, 'GROMMETS', 10, f(x), 20, f(Y(y)), 30, '0.0', 40, '5.000');
  pieces.forEach((q, i) => rings(q.area, layers[i + 3][0]));
  put(0, 'ENDSEC', 0, 'EOF');
  return new Blob([out.join('\r\n') + '\r\n'], { type: 'application/dxf' });
}

// SVG and PNG ----------------------------------------------------------------------------------
function svgItem(it, k) {
  const clip = it.clips.map((c, i) => [k + '-' + i, c]),
    wrap = (s) =>
      clip.reduce(
        (body, [id, c]) =>
          '<clipPath id="' +
          id +
          '"><path clip-rule="' +
          c.rule +
          '" d="' +
          curvePath(c.subs.map((s2) => ({ closed: true, nodes: s2.nodes.map((n) => mapNode(c.m, n)) }))) +
          '"/></clipPath><g clip-path="url(#' +
          id +
          ')">' +
          body +
          '</g>',
        s,
      );
  if (it.kind === 'image')
    return wrap(
      '<image width="1" height="1" preserveAspectRatio="none" transform="matrix(' +
        pm(it.m) +
        ')"' +
        (it.fa < 1 ? ' opacity="' + pn(it.fa) + '"' : '') +
        ' href="' +
        (it.flat ? it.img.toDataURL('image/png') : it.src) +
        '"/>',
    );
  return wrap(
    '<path transform="matrix(' +
      pm(it.m) +
      ')" d="' +
      curvePath(it.subs, 5) +
      '" fill="' +
      (it.fill || 'none') +
      '"' +
      (it.fill && it.fa < 1 ? ' fill-opacity="' + pn(it.fa) + '"' : '') +
      (it.rule === 'evenodd' ? ' fill-rule="evenodd"' : '') +
      (it.stroke
        ? ' stroke="' +
          it.stroke +
          '" stroke-width="' +
          pn(it.sw) +
          '" stroke-linecap="' +
          it.cap +
          '" stroke-linejoin="' +
          it.join +
          '" stroke-miterlimit="' +
          it.miter +
          '"' +
          (it.sa < 1 ? ' stroke-opacity="' + pn(it.sa) + '"' : '') +
          (it.dash?.length ? ' stroke-dasharray="' + it.dash.join(' ') + '"' : '')
        : '') +
      '/>',
  );
}
const ringPath = (paths) =>
  paths.map((r) => 'M' + r.map((q) => pn(q.X / UM) + ' ' + pn(q.Y / UM)).join('L') + 'Z').join('');
function makeSVG(list, real, { finishing = false, back = false, px = 0, bg = '' } = {}) {
  const lay = layout(list, real, back),
    box = finishing ? lay.box : { x: 0, y: 0, w: list.W, h: list.H };
  const flip = back && real.back === 'mirror' ? ' transform="matrix(-1 0 0 1 ' + pn(list.W) + ' 0)"' : '';
  const art = list.layers.map((e, i) => {
    let s = e.items.map((it, j) => svgItem(it, 'c' + i + '-' + j)).join('');
    e.clips.forEach((c, j) => (s = svgClip('s' + i + '-' + j, c, s)));
    if (e.holes?.length)
      s =
        '<clipPath id="h' +
        i +
        '"><path clip-rule="evenodd" d="M-90000-90000H90000V90000H-90000Z' +
        ringPath(e.holes) +
        '"/></clipPath><g clip-path="url(#h' +
        i +
        ')">' +
        s +
        '</g>';
    if (e.alpha < 1) s = '<g opacity="' + pn(e.alpha) + '">' + s + '</g>';
    s = '<g id="layer' + (i + 1) + '"' + flip + '>' + (finishing ? '<g clip-path="url(#page)">' + s + '</g>' : s) + '</g>';
    return finishing
      ? repeats(list, lay.box, slipOf(e))
          .slice(0, -1)
          .map((m) => '<use href="#layer' + (i + 1) + '" transform="matrix(' + pm(m) + ')"/>')
          .join('') + s
      : s;
  });
  const inner =
    '<g clip-path="url(#' +
    (finishing ? 'bleed' : 'edge') +
    ')">' +
    art.join('') +
    (finishing && lay.strip && real.bandArt === 'white'
      ? '<rect x="' +
        pn(lay.strip.right ? lay.strip.x : -1e4) +
        '" y="-10000" width="10000" height="' +
        pn(list.H + 2e4) +
        '" fill="#ffffff"/>'
      : '') +
    '</g>';
  const k = px ? px / box.w : 0;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    (px ? px : pn(box.w) + 'mm') +
    '" height="' +
    (px ? Math.round(box.h * k) : pn(box.h) + 'mm') +
    '" viewBox="' +
    [box.x, box.y, box.w, box.h].map(pn).join(' ') +
    '"><title>' +
    esc(p.name) +
    '</title><defs><clipPath id="page"><rect width="' +
    pn(list.W) +
    '" height="' +
    pn(list.H) +
    '"/></clipPath><clipPath id="edge"><path clip-rule="evenodd" d="' +
    (list.cloth
      ? curvePath(
          list.cloth.map((s) =>
            back ? { ...s, nodes: s.nodes.map((n) => mapNode([-1, 0, 0, 1, list.W, 0], n)) } : s,
          ),
        )
      : 'M0 0H' + pn(list.W) + 'V' + pn(list.H) + 'H0Z') +
    '"/></clipPath><clipPath id="bleed"><path clip-rule="evenodd" d="' +
    ringPath(lay.bleed) +
    '"/></clipPath></defs>' +
    (bg ? '<rect x="' + pn(box.x) + '" y="' + pn(box.y) + '" width="100%" height="100%" fill="' + bg + '"/>' : '') +
    inner +
    '</svg>'
  );
}
const svgClip = (id, c, s) =>
  '<clipPath id="' +
  id +
  '"><path clip-rule="' +
  c.rule +
  '" d="' +
  curvePath(c.subs.map((q) => ({ closed: true, nodes: q.nodes.map((n) => mapNode(c.m, n)) }))) +
  '"/></clipPath><g clip-path="url(#' +
  id +
  ')">' +
  s +
  '</g>';
const PNG_SIDE = 16000,
  PNG_AREA = 180e6;
function pngLimit(w, h) {
  return Math.floor(
    Math.min(PNG_SIDE / (Math.max(w, h) / 25.4), Math.sqrt(PNG_AREA / ((w / 25.4) * (h / 25.4)))),
  );
}
async function makePNG(list, real, { dpi, finishing, back = false, bg = '' }) {
  const lay = layout(list, real, back),
    b = finishing ? lay.box : { w: list.W, h: list.H };
  dpi = Math.min(dpi, pngLimit(b.w, b.h));
  const w = Math.round((b.w / 25.4) * dpi),
    h = Math.round((b.h / 25.4) * dpi);
  const url = URL.createObjectURL(
    new Blob([makeSVG(list, real, { finishing, back, px: w, bg })], { type: 'image/svg+xml' }),
  );
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  try {
    const img = await picture(url);
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
    if (!blob) throw Error('canvas');
    return withDensity(new Uint8Array(await blob.arrayBuffer()), dpi);
  } finally {
    canvas.width = 0;
    URL.revokeObjectURL(url);
  }
}
// Writes the resolution, so programs open the picture at its real size.
function withDensity(png, dpi) {
  const chunk = new Uint8Array(21),
    v = new DataView(chunk.buffer),
    ppm = Math.round(dpi / 0.0254);
  v.setUint32(0, 9);
  chunk.set(latin('pHYs'), 4);
  v.setUint32(8, ppm);
  v.setUint32(12, ppm);
  chunk[16] = 1;
  let crc = -1;
  for (const x of chunk.subarray(4, 17)) {
    crc ^= x;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  v.setUint32(17, ~crc >>> 0);
  // The chunk goes right after IHDR, which always ends at byte 33.
  return new Blob([png.subarray(0, 33), chunk, png.subarray(33)], { type: 'image/png' });
}

// Checks before production ---------------------------------------------------------------------------
function inspect(list, pieces, real) {
  const out = [],
    say = (level, text) => out.push({ level, text }),
    keys = new Set(list.notes.map((n) => n.key));
  if (keys.has('bitmap')) {
    const r = modelMap.get(p.layers[list.notes.find((n) => n.key === 'bitmap').layer].model);
    say(
      'warn',
      T('Modelo de origem em pixels') +
        ' (' +
        round(r.w) +
        ' × ' +
        round(r.h) +
        ' px). ' +
        T('Os contornos foram redesenhados e detalhes finos podem ficar aproximados.'),
    );
  }
  for (const n of list.notes)
    if (n.key === 'resolution' && n.dpi < 100)
      say(
        'warn',
        T('Imagem com pouca resolução') +
          ': ' +
          n.px +
          ' px = ' +
          Math.round(n.dpi) +
          ' dpi. ' +
          T('Prefira 100 dpi ou mais no tamanho final.'),
      );
  if (keys.has('raster') || keys.has('mask'))
    say('info', T('Camadas com efeitos especiais entram como imagem, sem moldes.'));
  if (keys.has('resolution')) say('info', T('Fotos servem para impressão, mas não geram moldes.'));
  if (keys.has('font')) say('info', T('Textos convertidos em contornos. A gráfica não precisa da fonte.'));
  if (keys.has('gradient') || list.layers.some((e) => e.alpha < 1 || e.items.some((i) => i.fa < 1 && i.fill)))
    say('info', T('Transparências e degradês viram cor sólida nos moldes.'));
  const small = pieces.flatMap((q) => q.shapes).filter((s) => Math.min(s.box.w, s.box.h) < 8).length;
  if (small)
    say(
      'info',
      T('Peças com menos de 8 mm') + ': ' + small + '. ' + T('Borde, aplique ou imprima em vez de costurar.'),
    );
  const total = pieces.reduce((s, q) => s + q.mm2, 0),
    cloth = area2(list.outline) / UM / UM;
  if (!keys.has('raster') && !keys.has('resolution') && !keys.has('mask') && total < cloth * 0.995)
    say('warn', T('Há áreas transparentes na bandeira. Acrescente um campo de fundo.'));
  if (Math.max(list.W, list.H) > 5000)
    say('info', T('Folha acima de 5 m: abra o PDF em um programa compatível com UserUnit ou use folhas menores.'));
  if (!out.some((n) => n.level === 'warn')) out.unshift({ level: 'ok', text: T('Pronta para produzir.') });
  return out;
}

// Production sheet ----------------------------------------------------------------------------------------
function cmykOf(hex) {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255),
    k = 1 - Math.max(r, g, b);
  return [r, g, b]
    .map((v) => (k === 1 ? 0 : Math.round((100 * (1 - v - k)) / (1 - k))))
    .concat(Math.round(100 * k))
    .join(' / ');
}
const areaText = (mm2) =>
  mm2 < 1e4
    ? (mm2 / 100).toLocaleString(locale, { maximumFractionDigits: 1, numberingSystem: 'latn' }) + ' cm²'
    : (mm2 / 1e6).toLocaleString(locale, { maximumFractionDigits: 3, minimumFractionDigits: 3, numberingSystem: 'latn' }) +
  ' m²';
const hoistNames = {
  header: 'Tralha com ilhoses',
  sleeve: 'Bainha para mastro',
  none: 'Sem reforço',
};
function finishRows(list, real) {
  const lay = layout(list, real),
    c = lay.cut.map(ringBox),
    x = Math.min(...c.map((q) => q.x)),
    y = Math.min(...c.map((q) => q.y));
  return [
    ['Tamanho acabado', sizeText(list.W, list.H)],
    ['Proporção', p.a + ':' + p.b],
    ['Formato do pano', T(cloths[p.cut?.kind || 'rect'][0])],
    [
      'Tamanho de corte',
      sizeText(Math.max(...c.map((q) => q.x + q.w)) - x, Math.max(...c.map((q) => q.y + q.h)) - y),
    ],
    ['Bainha', measure(real.hem)],
    [
      'Lado do mastro',
      T(hoistNames[real.hoist]) +
        (real.hoist === 'none' ? '' : ' · ' + measure(real.band)) +
        (real.hoist === 'header' ? ' · ' + T('ilhoses') + ': ' + lay.holes.length : '') +
        ' · ' +
        T(real.side === 'left' ? 'esquerda' : 'direita'),
    ],
    ['Sangria', measure(real.bleed)],
    ['Verso', T({ none: 'Não imprimir', mirror: 'Espelhado', read: 'Legível' }[real.back])],
    ['Mastro sugerido', '≈ ' + measure(Math.round((list.W * 4) / 100) * 100, real.unit === 'in' || real.unit === 'ft' ? 'ft' : 'm')],
  ];
}
function makeSpec(list, pieces, real) {
  const pdf = new PDF(p.name + ' · ' + T('Ficha técnica')),
    art = artForm(pdf, list),
    w = 210,
    h = 297,
    m = 16,
    rtl = language === 'ar';
  let ink = new Ink(pdf),
    y = 0;
  const X = (x) => (rtl ? w - x : x),
    say = (s, x, yy, size, o = {}) =>
      ink.write(s, X(x), yy, size, { ...o, align: rtl ? 1 - (o.align || 0) : o.align || 0 });
  const start = () => {
    say(p.name, m, 23, 7.5, { bold: true, max: 120 });
    say(T('Ficha técnica'), w - m, 23, 4.2, { align: 1, color: '#5f6072' });
    ink.pen('#1b1b24', 0.4).line(m, 28, w - m, 28);
    y = 36;
  };
  const need = (space) => {
    if (y + space < h - 18) return;
    pdf.page(w, h, ink);
    ink = new Ink(pdf);
    start();
  };
  const title = (s) => {
    need(20);
    y += 4;
    say(T(s), m, y, 4.4, { bold: true });
    y += 6;
  };
  start();
  // Dimensioned drawing with hem, hoist strip and grommets.
  const lay = layout(list, real),
    b = lay.box,
    k = Math.min(150 / b.w, 66 / b.h),
    ox = (w - b.w * k) / 2 - b.x * k,
    oy = y + 8 - b.y * k,
    ghost = grow(lay.cut, 0);
  ink.save().move([k, 0, 0, k, ox, oy]);
  ink.color('#ececf2').rings(ghost).put('f');
  ink.save();
  if (list.cloth) ink.curves(list.cloth).put('W* n');
  ink.draw(art.id).restore();
  ink.pen('#1b1b24', 0.25 / k).rings(lay.cut).put('S');
  ink.pen('#1b1b24', 0.2 / k, [1.2 / k, 0.9 / k]).rings(lay.finished).put('S');
  for (const [gx, gy] of lay.holes)
    ink.color('#ffffff').circle(gx, gy, Math.max(5, 0.9 / k)).put('f').pen('#1b1b24', 0.25 / k).circle(gx, gy, Math.max(5, 0.9 / k)).put('S');
  ink.restore();
  const L = ox,
    R = ox + list.W * k,
    U = oy,
    D = oy + list.H * k,
    dy = oy + (b.y + b.h) * k + 5,
    dx = ox + (b.x + b.w) * k + 5;
  ink.pen('#5f6072', 0.2).line(L, dy, R, dy).line(L, dy - 1.5, L, dy + 1.5).line(R, dy - 1.5, R, dy + 1.5);
  ink.line(dx, U, dx, D).line(dx - 1.5, U, dx + 1.5, U).line(dx - 1.5, D, dx + 1.5, D);
  ink.write(measure(list.W), (L + R) / 2, dy + 5, 3.6, { align: 0.5 });
  ink.write(measure(list.H), dx + 2, (U + D) / 2 + 1, 3.6);
  y = dy + 9;
  title('Medidas e acabamento');
  for (const [a, v] of finishRows(list, real)) {
    need(7);
    say(T(a), m, y, 3.5, { color: '#5f6072' });
    say(v, 72, y, 3.5, { max: w - m - 72 });
    y += 6;
  }
  title('Cores e tecido');
  const cols = [m + 10, 48, 92, 128, w - m];
  need(12);
  ['HEX', 'RGB', 'CMYK ≈', 'Peças', 'Área'].forEach((s, i) =>
    say(T(s), cols[i], y, 3.1, { color: '#5f6072', align: i === 4 ? 1 : 0 }),
  );
  y += 5.5;
  pieces.forEach((q, i) => {
    need(8);
    const sx = rtl ? w - m - 7 : m;
    ink.color(q.color).box(sx, y - 4, 7, 5).put('f').pen('#8a8a99', 0.15).box(sx, y - 4, 7, 5).put('S');
    say(q.color.toUpperCase(), cols[0], y, 3.5, { bold: true });
    say(rgbOf(q.color).join(' / '), cols[1], y, 3.5);
    say(cmykOf(q.color), cols[2], y, 3.5);
    say(String(q.shapes.length), cols[3], y, 3.5);
    say(areaText(q.mm2), cols[4], y, 3.5, { align: 1 });
    if (real.codes[q.color]) {
      y += 4.6;
      say(real.codes[q.color], cols[0], y, 3.1, { color: '#5f6072' });
    }
    y += 7;
  });
  if (!pieces.length) {
    say(T('Arte com fotos ou efeitos: sem separação de cores.'), m, y, 3.5);
    y += 7;
  }
  title('Conferência');
  for (const n of inspect(list, pieces, real)) {
    need(7);
    say((n.level === 'warn' ? '! ' : '• ') + n.text, m, y, 3.3, { max: w - 2 * m });
    y += 5.6;
  }
  need(16);
  y += 3;
  for (const s of [
    'Áreas sem margem de costura. CMYK é uma conversão simples: aprove uma amostra no tecido.',
    'Gerado pelo Vexillum 1.2',
  ]) {
    say(T(s), m, y, 2.9, { color: '#5f6072', max: w - 2 * m });
    y += 4.8;
  }
  pdf.page(w, h, ink);
  return pdf.save();
}
