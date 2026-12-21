// Model IDs are stable across languages. Only bundled artwork can supply markup.
const modelMap = new Map();
flagDB.items.forEach((r, i) => {
  r.key = r.g + '-' + i;
  modelMap.set(r.key, r);
});
const countParts = (r) => (r.parts || r.masks).length;
const colorsRE = /(\b(?:fill|stroke|stop-color)=")(#[a-fA-F0-9]{6})"/g;
function makeModel(r, a, b) {
  const layers = Array.from({ length: countParts(r) }, (_, index) => {
    let c = r.masks?.[index][0] || white;
    return layer('part', c, 50, 50, 100, 100, {
      model: r.key,
      index,
      inks: {},
    });
  });
  return doc(r.title.slice(0, 60), layers, a, b);
}
function validPart(l) {
  const r = modelMap.get(l.model);
  return (
    r &&
    Number.isInteger(l.index) &&
    l.index >= 0 &&
    l.index < countParts(r) &&
    l.inks &&
    typeof l.inks === 'object' &&
    Object.entries(l.inks).every(
      ([k, v]) =>
        typeof v === 'string' &&
        /^#[\da-f]{6}$/i.test(k) &&
        /^#[\da-f]{6}$/i.test(v),
    )
  );
}
let serial = 0;
function vectorMarkup(r, index) {
  const fragment = r.parts[index];
  const defs = r.defs && /(?:href="|url\()#/.test(fragment) ? r.defs : '';
  let svg = fragment;
  if (defs) svg = svg.replace('>', '><defs>' + defs + '</defs>');
  return svg;
}
function partShape(l) {
  const r = modelMap.get(l.model),
    prefix = 'vx' + ++serial + '_';
  if (r.parts) {
    let svg = vectorMarkup(r, l.index);
    return svg
      .replace(colorsRE, (_, attr, c) => attr + (l.inks[c] || c) + '"')
      .replace(
        /(\bid="|href="#|url\(#)([\w.-]+)/g,
        (_, start, id) => start + prefix + id,
      )
      .replace('<svg ', '<svg style="width:100px;height:100px" ');
  }
  const [c, data] = r.masks[l.index];
  const changed = c !== l.color;
  let filter = changed
    ? '<filter id="' +
      prefix +
      '" color-interpolation-filters="sRGB"><feFlood flood-color="' +
      l.color +
      '"/><feComposite in2="SourceAlpha" operator="in"/></filter>'
    : '';
  return (
    filter +
    '<image preserveAspectRatio="none" x="-50" y="-50" width="100" height="100" style="image-rendering:pixelated" ' +
    (changed ? 'filter="url(#' + prefix + ')" ' : '') +
    'href="' +
    data +
    '"/>'
  );
}
function partTools(l) {
  const r = modelMap.get(l.model);
  let svg = vectorMarkup(r, l.index);
  let colors = [...new Set(Array.from(svg.matchAll(colorsRE), (m) => m[2]))];
  // Prefer visible paints over the inherited default black of the viewport.
  if (colors.length > 1 && colors[0] === '#000000') colors.push(colors.shift());
  return (
    '<small>' +
    T('Cores do vetor') +
    '</small><div class="vectorColors">' +
    colors
      .map(
        (c) =>
          '<input type="color" aria-label="' +
          T('Trocar') +
          ' ' +
          c +
          '" title="' +
          (l.inks[c] || c) +
          '" value="' +
          (l.inks[c] || c) +
          '" onchange="changeInk(\'' +
          c +
          '\',this.value)">',
      )
      .join('') +
    '</div>'
  );
}
function changeInk(key, value) {
  if (!/^#[\da-f]{6}$/i.test(value)) return;
  record();
  current().inks[key] = value;
  refresh();
}
function resetPart() {
  let l = current(),
    r = modelMap.get(l.model);
  if (l.locked) return;
  record();
  delete l.cuts;
  delete l.stencil;
  Object.assign(l, makeModel(r, p.a, p.b).layers[l.index]);
  refresh();
}
// An SVG image element catches hits in its transparent pixels too.
// Test masks in local coordinates so lower layers can still be selected.
const maskCache = new Map();
function maskAlpha(l, point) {
  const r = modelMap.get(l.model),
    key = l.model + '_' + l.index;
  if (!maskCache.has(key)) {
    let img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      if (maskCache.size > 30) maskCache.delete(maskCache.keys().next().value);
      maskCache.set(key, ctx);
    };
    img.src = r.masks[l.index][1];
    maskCache.set(key, null);
  }
  const ctx = maskCache.get(key);
  if (!ctx || !point) return true;
  return (
    ctx.getImageData(
      Math.floor((point.x + 0.5) * r.w),
      Math.floor((point.y + 0.5) * r.h),
      1,
      1,
    ).data[3] > 10
  );
}
function pickLayer(e) {
  const seen = new Set();
  for (const target of document.elementsFromPoint(e.clientX, e.clientY)) {
    const g = target.closest('[data-k]');
    if (!g || seen.has(g)) continue;
    seen.add(g);
    const l = p.layers[+g.dataset.k];
    if (!l || l.locked || !l.alpha) continue;
    if (l.type === 'part' && modelMap.get(l.model).masks) {
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        g.getScreenCTM().inverse(),
      );
      if (!maskAlpha(l, { x: pt.x / 100, y: pt.y / 100 })) continue;
    }
    return g;
  }
}
function pristineRaster(q) {
  let first = q.layers[0];
  if (first?.type !== 'part') return null;
  let r = modelMap.get(first.model);
  if (!r?.masks || q.layers.length !== r.masks.length) return null;
  return q.layers.every(
    (l, i) =>
      l.type === 'part' &&
      l.model === first.model &&
      l.index === i &&
      l.color === r.masks[i][0] &&
      !l.hidden &&
      !l.stencil &&
      !l.cuts?.length &&
      l.alpha === 100 &&
      l.x === 50 &&
      l.y === 50 &&
      l.w === 100 &&
      l.h === 100 &&
      l.angle === 0,
  )
    ? r
    : null;
}
function layerName(l) {
  return (
    l.nickname ||
    (modelMap.get(l.model)?.partLabels
      ? T(modelMap.get(l.model).partLabels[l.index])
      : T('Parte') + ' ' + (l.index + 1))
  );
}
function renamePart(input) {
  if (!current() || current().locked) return;
  const name = input.value.trim();
  if (name === (current().nickname || '')) return;
  record();
  current().nickname = name;
  $('.layer.selected span').textContent = layerName(current());
  remember();
}
function highlightPart(row, active) {
  const target = board.querySelector('g[data-k="' + row.dataset.layer + '"]');
  if (target) target.classList.toggle('highlightPart', active);
}

function shahadaCards() {
  return (
    '<h3>' +
    T('Shahada') +
    '</h3><div class="templates shahModels">' +
    flagDB.items
      .filter((r) => r.g === 'shah')
      .map(
        (r) =>
          '<button onclick="insertFlag(' +
          r.id +
          ',false)"><img src="' +
          r.d +
          '" alt="">' +
          esc(r.title) +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
function addShahada(asText) {
  const r = flagDB.items.find((r) => r.c === 'SH2');
  const ink = p.layers.some(
    (l) =>
      l.type === 'field' && l.color.toLowerCase() === '#ffffff' && !l.hidden,
  )
    ? '#075040'
    : '#ffffff';
  const ratio = p.b / p.a;
  let part;
  if (asText) {
    const text = 'لا إله إلا الله محمد رسول الله';
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = '100px Arial';
    const fontSize = Math.max(
      1,
      Math.min(16, (8000 * ratio) / ctx.measureText(text).width),
    );
    part = layer('text', ink, 50, 50, fontSize, fontSize, {
      font: 'Arial',
      text,
    });
  } else {
    part = makeModel(r, 2, 3).layers[1];
    part.w = round(Math.min(100, 150 / ratio));
    part.h = round((part.w * ratio) / 1.5);
    part.inks['#ffffff'] = ink;
  }
  record();
  sel = p.layers.push(part) - 1;
  panel('');
  panMode(false);
  refresh();
}
