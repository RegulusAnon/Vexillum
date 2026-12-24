'use strict';
// Small PDF writer for real-size sheets. Coordinates are millimetres, y down.
// Text is drawn as outlines, so the files carry no fonts in any language.
const PT = 72 / 25.4;
const pn = (v) => {
  const s = (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4);
  return s.replace(/\.?0+$/, '');
};
const pm = (m) => m.map((v) => (Math.abs(v) < 5e-9 ? '0' : v.toFixed(8).replace(/\.?0+$/, ''))).join(' ');
const latin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
class PDF {
  constructor(title) {
    this.objects = [];
    this.pages = [];
    this.alphas = new Map();
    this.catalog = this.reserve();
    this.tree = this.reserve();
    const hex =
      'FEFF' +
      Array.from(title, (c) =>
        [...Array(c.length)].map((_, i) => c.charCodeAt(i).toString(16).padStart(4, '0')).join(''),
      ).join('');
    this.info = this.add('<</Title<' + hex + '>/Producer(Vexillum 1.2)/Creator(Vexillum)>>');
  }
  reserve() {
    this.objects.push(null);
    return this.objects.length;
  }
  set(id, dict, data) {
    if (data === undefined) this.objects[id - 1] = [latin(dict)];
    else {
      const raw = typeof data === 'string' ? latin(data) : data,
        z = fflate.zlibSync(raw, { level: raw.length > 4e6 ? 3 : 6 });
      this.objects[id - 1] = [
        latin(dict.replace(/>>$/, '/Filter/FlateDecode/Length ' + z.length + '>>') + '\nstream\n'),
        z,
        latin('\nendstream'),
      ];
    }
    return id;
  }
  add(dict, data) {
    return this.set(this.reserve(), dict, data);
  }
  alpha(a) {
    const k = pn(a);
    if (!this.alphas.has(k))
      this.alphas.set(k, this.add('<</Type/ExtGState/ca ' + k + '/CA ' + k + '>>'));
    return this.alphas.get(k);
  }
  image(source, w, h) {
    const ctx = sheet(w, h);
    ctx.drawImage(source, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h),
      rgb = new Uint8Array(w * h * 3),
      a = new Uint8Array(w * h);
    let clear = false;
    for (let i = 0, j = 0, k = 0; k < a.length; i += 4, k++) {
      rgb[j++] = data[i];
      rgb[j++] = data[i + 1];
      rgb[j++] = data[i + 2];
      a[k] = data[i + 3];
      if (a[k] < 255) clear = true;
    }
    ctx.canvas.width = 0;
    const base = '<</Type/XObject/Subtype/Image/Width ' + w + '/Height ' + h + '/BitsPerComponent 8';
    const mask = clear ? this.add(base + '/ColorSpace/DeviceGray>>', a) : 0;
    return this.add(
      base + '/ColorSpace/DeviceRGB' + (mask ? '/SMask ' + mask + ' 0 R' : '') + '>>',
      rgb,
    );
  }
  form(ink, box, group = false) {
    return this.add(
      '<</Type/XObject/Subtype/Form/BBox[' +
        [box.x, box.y, box.x + box.w, box.y + box.h].map(pn).join(' ') +
        ']' +
        (group ? '/Group<</S/Transparency/CS/DeviceRGB/I true>>' : '') +
        '/Resources' +
        ink.resources() +
        '>>',
      ink.text(),
    );
  }
  // Pages above 200 inches use UserUnit, so the printed size stays exact.
  page(w, h, ink, boxes = {}) {
    const unit = Math.max(1, Math.ceil((Math.max(w, h) * PT) / 14400)),
      k = PT / unit,
      box = (b) =>
        '[' + [b.x * k, (h - b.y - b.h) * k, (b.x + b.w) * k, (h - b.y) * k].map(pn).join(' ') + ']';
    const body = this.add('<<>>', pm([k, 0, 0, -k, 0, h * k]) + ' cm\n' + ink.text());
    this.pages.push(
      this.add(
        '<</Type/Page/Parent ' +
          this.tree +
          ' 0 R/MediaBox[0 0 ' +
          pn(w * k) +
          ' ' +
          pn(h * k) +
          ']' +
          (unit > 1 ? '/UserUnit ' + unit : '') +
          Object.entries(boxes)
            .map(([n, b]) => '/' + n + box(b))
            .join('') +
          '/Resources' +
          ink.resources() +
          '/Contents ' +
          body +
          ' 0 R>>',
      ),
    );
  }
  save() {
    this.set(
      this.tree,
      '<</Type/Pages/Count ' +
        this.pages.length +
        '/Kids[' +
        this.pages.map((i) => i + ' 0 R').join(' ') +
        ']>>',
    );
    // Viewers are asked not to rescale the page when printing.
    this.set(
      this.catalog,
      '<</Type/Catalog/Pages ' + this.tree + ' 0 R/ViewerPreferences<</PrintScaling/None>>>>',
    );
    const parts = [latin('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n')],
      at = [];
    let size = parts[0].length;
    const push = (b) => {
      parts.push(b);
      size += b.length;
    };
    this.objects.forEach((o, i) => {
      at.push(size);
      push(latin(i + 1 + ' 0 obj\n'));
      o.forEach(push);
      push(latin('\nendobj\n'));
    });
    const start = size,
      n = this.objects.length + 1;
    push(
      latin(
        'xref\n0 ' +
          n +
          '\n0000000000 65535 f \n' +
          at.map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join('') +
          'trailer\n<</Size ' +
          n +
          '/Root ' +
          this.catalog +
          ' 0 R/Info ' +
          this.info +
          ' 0 R>>\nstartxref\n' +
          start +
          '\n%%EOF\n',
      ),
    );
    return new Blob(parts, { type: 'application/pdf' });
  }
}
// Content stream with its own resources.
class Ink {
  constructor(pdf) {
    this.pdf = pdf;
    this.out = [];
    this.x = new Map();
    this.g = new Map();
  }
  text() {
    return this.out.join('\n');
  }
  resources() {
    const dict = (m) => [...m].map(([id, n]) => '/' + n + ' ' + id + ' 0 R').join('');
    return (
      '<<' +
      (this.x.size ? '/XObject<<' + dict(this.x) + '>>' : '') +
      (this.g.size ? '/ExtGState<<' + dict(this.g) + '>>' : '') +
      '>>'
    );
  }
  put(s) {
    this.out.push(s);
    return this;
  }
  save() {
    return this.put('q');
  }
  restore() {
    return this.put('Q');
  }
  move(m) {
    return this.put(pm(m) + ' cm');
  }
  color(hex, stroke = false) {
    return this.put(
      [1, 3, 5].map((i) => pn(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ') +
        (stroke ? ' RG' : ' rg'),
    );
  }
  opacity(a) {
    if (a >= 0.9995) return this;
    const id = this.pdf.alpha(a);
    this.g.set(id, 'G' + id);
    return this.put('/G' + id + ' gs');
  }
  draw(id) {
    this.x.set(id, 'X' + id);
    return this.put('/X' + id + ' Do');
  }
  curves(subs, m = null) {
    const s = [];
    for (const sub of subs) {
      const n = m ? sub.nodes.map((q) => mapNode(m, q)) : sub.nodes;
      s.push(pn(n[0][0]) + ' ' + pn(n[0][1]) + ' m');
      for (let i = 0; i < (sub.closed ? n.length : n.length - 1); i++) {
        const a = n[i],
          b = n[(i + 1) % n.length];
        if (straight(a, b)) {
          if (i < n.length - 1) s.push(pn(b[0]) + ' ' + pn(b[1]) + ' l');
        } else s.push([a[4], a[5], b[2], b[3], b[0], b[1]].map(pn).join(' ') + ' c');
      }
      if (sub.closed) s.push('h');
    }
    return this.put(s.join('\n'));
  }
  rings(paths) {
    const s = [];
    for (const r of paths)
      s.push(
        r.map((q, i) => pn(q.X / UM) + ' ' + pn(q.Y / UM) + (i ? ' l' : ' m')).join('\n') + '\nh',
      );
    return this.put(s.join('\n'));
  }
  box(x, y, w, h) {
    return this.put([x, y, w, h].map(pn).join(' ') + ' re');
  }
  line(x, y, X, Y) {
    return this.put(pn(x) + ' ' + pn(y) + ' m ' + pn(X) + ' ' + pn(Y) + ' l S');
  }
  pen(hex, w, dash = []) {
    return this.color(hex, true).put(pn(w) + ' w [' + dash.map(pn).join(' ') + '] 0 d');
  }
  circle(x, y, r) {
    return this.curves([ellipseSub(x, y, r, r)]);
  }
  // align: 0 left, 0.5 centre, 1 right. Returns the width drawn.
  write(str, x, y, size, { align = 0, color = '#1b1b24', bold = false, max = 0 } = {}) {
    const t = letters(String(str), bold);
    if (max && t.width * size > max) size *= max / (t.width * size);
    const w = t.width * size;
    if (t.subs.length)
      this.save()
        .color(color)
        .curves(t.subs, [size, 0, 0, size, x - w * align, y])
        .put('f*')
        .restore();
    return w;
  }
  item(it) {
    this.save();
    for (const c of it.clips)
      this.curves(c.subs, c.m).put(c.rule === 'evenodd' ? 'W* n' : 'W n');
    if (it.kind === 'image') {
      it.ref ??= this.pdf.image(it.img, it.w, it.h);
      this.opacity(it.fa)
        .move(mul(it.m, [1, 0, 0, -1, 0, 1]))
        .draw(it.ref);
    } else {
      if (it.fill)
        this.save()
          .opacity(it.fa)
          .color(it.fill)
          .curves(it.subs, it.m)
          .put(it.rule === 'evenodd' ? 'f*' : 'f')
          .restore();
      if (it.stroke) {
        this.save()
          .opacity(it.sa)
          .move(it.m)
          .pen(it.stroke, it.sw, it.dash)
          .put(
            { round: 1, square: 2 }[it.cap] !== undefined
              ? { round: 1, square: 2 }[it.cap] + ' J'
              : '0 J',
          )
          .put(({ round: 1, bevel: 2 }[it.join] || 0) + ' j ' + pn(Math.max(1, it.miter)) + ' M')
          .curves(it.subs)
          .put('S')
          .restore();
      }
    }
    return this.restore();
  }
}
const letterCache = new Map();
// Outlines of a line of text for a font size of 1.
function letters(text, bold) {
  const key = (bold ? 'b' : 'n') + text;
  if (letterCache.has(key)) return letterCache.get(key);
  const S = 96,
    font = (bold ? '700 ' : '400 ') + S + 'px "Segoe UI", Arial, "Noto Sans", "Noto Sans Arabic", sans-serif';
  let ctx = sheet(4, 4);
  ctx.font = font;
  const w = ctx.measureText(text).width;
  ctx = sheet(Math.min(16000, w + S), 2 * S);
  ctx.font = font;
  ctx.direction = /[֐-ࣿ]/.test(text) ? 'rtl' : 'ltr';
  ctx.textAlign = 'left';
  ctx.fillText(text, S / 2, S * 1.4);
  const { a, w: pw, h } = alphaOf(ctx);
  const subs = traceAlpha(a, pw, h)
    .map((r) => thinRing(r, 0.12))
    .filter((r) => r.length > 2)
    .map((r) => ({
      closed: true,
      nodes: r.map(([x, y]) => corner((x - S / 2) / S, (y - S * 1.4) / S)),
    }));
  const t = { subs, width: w / S };
  if (letterCache.size > 600) letterCache.clear();
  letterCache.set(key, t);
  return t;
}
// One form per layer, and one with the whole art.
function artForm(pdf, list) {
  const page = { x: 0, y: 0, w: list.W, h: list.H },
    layers = [],
    all = new Ink(pdf);
  for (const e of list.layers) {
    const ink = new Ink(pdf);
    for (const c of e.clips) ink.curves(c.subs, c.m).put(c.rule === 'evenodd' ? 'W* n' : 'W n');
    if (e.holes?.length)
      ink.box(-9e4, -9e4, 1.8e5, 1.8e5).rings(e.holes).put('W* n');
    if (e.alpha < 1) {
      const inner = new Ink(pdf);
      for (const it of e.items) inner.item(it);
      ink.opacity(e.alpha).draw(pdf.form(inner, page, true));
    } else for (const it of e.items) ink.item(it);
    const id = pdf.form(ink, page);
    layers.push({ id, slip: slipOf(e) });
    all.draw(id);
  }
  return { id: pdf.form(all, page), layers };
}
