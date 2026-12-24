'use strict';
// Real-size workshop: size, cloth shape, finishing, checks and files.
const workState = {
  tab: 'size',
  lock: true,
  paper: 'A4',
  rollW: 1000,
  rollH: 5000,
  overlap: 10,
  dpi: 150,
  finishing: true,
  marks: true,
  mode: 'inset',
};
const sizePresets = [
  [100, 150],
  [300, 450],
  [600, 900],
  [900, 1500],
  [1200, 1800],
  [1500, 2400],
];
const feetPresets = [
  [2, 3],
  [3, 5],
  [4, 6],
  [5, 8],
  [6, 10],
];
const workTabs = [
  ['size', 'Tamanho'],
  ['cloth', 'Formato'],
  ['finish', 'Acabamento'],
  ['check', 'Conferência'],
  ['files', 'Arquivos'],
];
// Dimensions and outline only, for instant previews.
function bareList(q = p) {
  const H = realOf(q).h,
    W = realWidth(q);
  return {
    W,
    H,
    layers: [],
    outline: polygons(clothSubs(q.cut, W, H), [1, 0, 0, 1, 0, 0], 'evenodd'),
    cloth: shaped(q) ? clothSubs(q.cut, W, H) : null,
  };
}
function workshop(tab = workState.tab) {
  if (tool === 'f') chooseTool('v');
  clearPolygon();
  workState.tab = tab;
  if (!modal.open || !$('#work'))
    show(
      T('Tamanho real'),
      '<div id="work"><div id="workView"><div id="workArt"></div><p id="workSize"></p><button class="border wide" onclick="openScene()">' +
        T('Ver em 3D, em escala') +
        '</button></div><div id="workSide"><div id="workTabs" role="tablist">' +
        workTabs
          .map(
            ([k, n]) =>
              '<button role="tab" data-tab="' + k + '" onclick="workshop(\'' + k + '\')">' + T(n) + '</button>',
          )
          .join('') +
        '</div><div id="workBody"></div></div></div>',
    );
  drawWorkshop();
}
function drawWorkshop() {
  if (!$('#work')) return;
  $('#workTabs')
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === workState.tab));
  drawWorkView();
  $('#workBody').innerHTML = { size: sizeTab, cloth: clothTab, finish: finishTab, check: checkTab, files: filesTab }[
    workState.tab
  ]();
  if (workState.tab === 'check') runCheck();
}
function drawWorkView() {
  const list = bareList(),
    r = realOf(),
    lay = layout(list, r),
    b = lay.box,
    pad = Math.max(b.w, b.h) * 0.16,
    u = Math.max(b.w, b.h) / 100;
  const art = render().replace(
    /^<svg [^>]*>/,
    '<svg x="0" y="0" width="' + list.W + '" height="' + list.H + '" viewBox="0 0 ' + round(width(p)) + ' 600" preserveAspectRatio="none">',
  );
  const label = (s, x, y, t = '') =>
    '<text x="' + x + '" y="' + y + '" font-size="' + 4.6 * u + '" text-anchor="middle" fill="currentColor" ' + t + '>' + s + '</text>';
  const top = b.y - 5 * u,
    left = b.x - 5 * u;
  $('#workArt').innerHTML =
    '<svg viewBox="' +
    [b.x - pad, b.y - pad, b.w + 1.25 * pad, b.h + 1.25 * pad].join(' ') +
    '"><path d="' +
    ringPath(lay.cut) +
    '" fill="#8886" fill-rule="evenodd" stroke="currentColor" stroke-width="' +
    0.3 * u +
    '"/>' +
    art +
    '<path d="' +
    ringPath(lay.finished) +
    '" fill="none" stroke="currentColor" stroke-width="' +
    0.35 * u +
    '" stroke-dasharray="' +
    1.6 * u +
    ' ' +
    u +
    '"/>' +
    lay.holes
      .map(([x, y]) => dot(x, y, Math.max(5, 1.1 * u), 'fill="#fff" stroke="#333" stroke-width="' + 0.4 * u + '"'))
      .join('') +
    '<g fill="none" stroke="currentColor" stroke-width="' +
    0.3 * u +
    '">' +
    seg(0, top, list.W, top) +
    seg(0, top - u, 0, top + u) +
    seg(list.W, top - u, list.W, top + u) +
    seg(left, 0, left, list.H) +
    seg(left - u, 0, left + u, 0) +
    seg(left - u, list.H, left + u, list.H) +
    '</g>' +
    label(measure(list.W), list.W / 2, top - 2 * u) +
    label(measure(list.H), left - 2 * u, list.H / 2, 'transform="rotate(-90 ' + (left - 2 * u) + ' ' + list.H / 2 + ')"') +
    '</svg>';
  $('#workSize').innerHTML =
    '<b>' + sizeText(list.W, list.H) + '</b><br>' + p.a + ':' + p.b + ' · ' + areaText(area2(list.outline) / 1e6);
}
function setWork(changes) {
  const next = { ...realOf(), ...changes };
  if (!validReal(next)) {
    notify(T('Medida fora dos limites.'));
    drawWorkshop();
    return;
  }
  record();
  p.real = next;
  refresh();
  drawWorkshop();
}
function setSize(h, w) {
  if (!(h >= 5 && h <= 100000 && w >= 5)) {
    notify(T('Medida fora dos limites.'));
    return drawWorkshop();
  }
  const [a, b] = ratioOf(h, w);
  if (!ratioOK(a, b)) {
    notify(T('Use largura entre 1/20 e 20 vezes a altura.'));
    return drawWorkshop();
  }
  record();
  clearArea();
  p.real = { ...realOf(), h };
  if (Math.abs(p.b / p.a - w / h) > 1e-6) {
    p.a = a;
    p.b = b;
  }
  refresh();
  drawWorkshop();
}
const lengthField = (label, value, call, attr = '') =>
  '<label>' +
  T(label) +
  ' (' +
  realOf().unit +
  ')<input type="number" min="0" step="any" value="' +
  +(value / units[realOf().unit]).toFixed(3) +
  '" ' +
  attr +
  ' onchange="' +
  call +
  '"></label>';
const toMM = 'this.value*units[realOf().unit]';
const choices = (list, value) =>
  list.map(([v, n]) => '<option value="' + v + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + n + '</option>').join('');
function sizeTab() {
  const r = realOf(),
    W = realWidth();
  const chip = (h, w, text) =>
    '<button class="border" onclick="setSize(' + h + ',' + (workState.lock ? h + '*p.b/p.a' : w) + ')">' + text + '</button>';
  return (
    '<div class="pairs">' +
    lengthField('Altura', r.h, 'setSize(' + toMM + ',workState.lock?' + toMM + '*p.b/p.a:realWidth())') +
    lengthField('Largura', W, 'setSize(workState.lock?' + toMM + '*p.a/p.b:realOf().h,' + toMM + ')') +
    '<label>' +
    T('Unidade') +
    '<select onchange="setWork({unit:this.value})">' +
    choices(Object.keys(units).map((k) => [k, k]), r.unit) +
    '</select></label></div><label class="check"><input type="checkbox" ' +
    (workState.lock ? 'checked' : '') +
    ' onchange="workState.lock=this.checked;drawWorkshop()">' +
    T('Manter a proporção do desenho') +
    ' (' +
    p.a +
    ':' +
    p.b +
    ')</label><h3>' +
    T('Tamanhos comuns') +
    '</h3><div class="chips">' +
    sizePresets.map(([h, w]) => chip(h, w, workState.lock ? '↕ ' + h / 10 + ' cm' : h / 10 + ' × ' + w / 10 + ' cm')).join('') +
    feetPresets
      .map(([h, w]) => chip(h * 304.8, w * 304.8, workState.lock ? '↕ ' + h + ' ft' : h + ' × ' + w + ' ft'))
      .join('') +
    '</div><h3>' +
    T('Brasil: panos de 45 cm de altura') +
    '</h3><div class="chips">' +
    [1, 2, 3, 4, 5, 6, 7].map((n) => chip(450 * n, (450 * n * p.b) / p.a, T('Tipo') + ' ' + n)).join('') +
    '</div><p><small>' +
    T('As medidas em centímetros do painel Propriedades, as réguas e o medidor (R) usam este tamanho.') +
    '</small></p>'
  );
}
function clothTab() {
  const kind = p.cut?.kind || 'rect',
    depth = p.cut?.depth ?? 25,
    ratio = clamp(p.b / p.a, 0.5, 2.4),
    W = ratio >= 1 ? 60 : 60 * ratio,
    H = ratio >= 1 ? 60 / ratio : 60;
  const usable = Object.entries(cloths).filter(([k]) => k !== 'custom' || kind === 'custom');
  return (
    '<div class="clothGrid">' +
    usable
      .map(
        ([k, [name]]) =>
          '<button aria-pressed="' +
          (k === kind) +
          '" onclick="setCloth(\'' +
          k +
          '\')"><svg viewBox="-3 -3 ' +
          (W + 6) +
          ' ' +
          (H + 6) +
          '"><path fill="currentColor" fill-rule="evenodd" d="' +
          curvePath(clothSubs(k === 'custom' ? p.cut : { kind: k, depth }, W, H)) +
          '"/></svg><span>' +
          T(name) +
          '</span></button>',
      )
      .join('') +
    '</div>' +
    (kind !== 'custom' && cloths[kind][1]?.length
      ? '<label>' +
        T('Profundidade do recorte') +
        ' <span style="float:inline-end">' +
        depth +
        '%</span><input type="range" min="2" max="90" value="' +
        depth +
        '" onchange="setCloth(\'' +
        kind +
        '\',+this.value)"></label>'
      : '') +
    (kind === 'rect'
      ? ''
      : '<button class="border wide" onclick="outlineToLayer()">' + T('Editar o contorno com a caneta') + '</button>') +
    '<p><small>' +
    T('Para um formato livre, desenhe uma forma fechada com a caneta (P) ou o lápis (N) e escolha “Usar como formato do pano” em Propriedades.') +
    '</small></p>'
  );
}
function setCloth(kind, depth = p.cut?.depth ?? 25) {
  if (kind === 'custom' && p.cut?.kind === 'custom') return;
  record();
  if (kind === 'rect') delete p.cut;
  else p.cut = { kind, depth };
  refresh();
  drawWorkshop();
}
// The selected closed curve becomes the edge of the cloth.
function clothFromLayer() {
  if (!isPath()) return;
  const W = width(p),
    subs = canvasSubs().map((s) => ({
      closed: true,
      nodes: s.nodes.map((n) => mapNode([1 / W, 0, 0, 1 / 600, 0, 0], n).map(precise)),
    }));
  const b = curveBox(subs);
  if (b.x > 0.999 || b.y > 0.999 || b.x + b.w < 0.001 || b.y + b.h < 0.001)
    return notify(T('O contorno precisa ficar sobre a bandeira.'));
  record();
  p.cut = { kind: 'custom', depth: 0, subs };
  p.layers.splice(sel, 1);
  sel = Math.min(sel, p.layers.length - 1);
  chooseTool('v');
  refresh();
  notify(T('Formato do pano atualizado.'));
}
function outlineToLayer() {
  if (!shaped(p)) return;
  record();
  const l = pathLayer(clothSubs(p.cut, width(p), 600), { color: '#8f7bff' });
  l.alpha = 45;
  delete p.cut;
  sel = p.layers.push(l) - 1;
  modal.close();
  refresh();
  chooseTool('a');
  notify(T('Ajuste os nós e use a curva como formato do pano.'));
}
function finishTab() {
  const r = realOf(),
    pick = (label, key, list) =>
      '<label>' + T(label) + '<select onchange="setWork({' + key + ':this.value})">' + choices(list.map(([v, n]) => [v, T(n)]), r[key]) + '</select></label>',
    size = (label, key) => lengthField(label, r[key], 'setWork({' + key + ':' + toMM + '})');
  return (
    '<div class="pairs">' +
    pick('Lado do mastro', 'side', [['left', 'Esquerda'], ['right', 'Direita']]) +
    pick('Fixação', 'hoist', Object.entries(hoistNames)) +
    (r.hoist === 'none'
      ? ''
      : size(r.hoist === 'sleeve' ? 'Largura da bainha do mastro' : 'Largura da tralha', 'band') +
        pick('Cor da faixa do mastro', 'bandArt', [['art', 'Continua o desenho'], ['white', 'Branca']])) +
    (r.hoist === 'header'
      ? '<label>' +
        T('Ilhoses') +
        '<input type="number" min="0" max="40" value="' +
        r.grommets +
        '" onchange="setWork({grommets:Math.round(+this.value)})"></label>'
      : '') +
    size('Bainha nas bordas', 'hem') +
    size('Sangria de impressão', 'bleed') +
    size('Margem de costura dos moldes', 'seam') +
    pick('Verso', 'back', [['none', 'Não imprimir'], ['mirror', 'Espelhado'], ['read', 'Legível']]) +
    '</div><p><small>' +
    T('A bainha e a sangria repetem o desenho espelhado além da borda, para não aparecer fio branco depois da costura.') +
    '</small></p>'
  );
}
// Geometry is kept while the project does not change.
let ready = null;
async function geometry(progress = () => {}) {
  const key = JSON.stringify([p, workState.mode, workState.dpi]);
  if (ready?.key === key) return ready;
  const q = structuredClone(p),
    list = await displayList(q, { dpi: Math.min(200, workState.dpi) });
  progress(0.1);
  const pieces = await fabricPieces(list, workState.mode, (v) => progress(0.1 + 0.9 * v));
  ready = { key, list, pieces };
  return ready;
}
function checkTab() {
  return '<div id="checkList"><p>' + T('Conferindo…') + ' <progress max="1"></progress></p></div>';
}
async function runCheck() {
  const box = $('#checkList');
  let g;
  try {
    g = await geometry((v) => {
      const bar = box?.querySelector('progress');
      if (bar) bar.value = v;
    });
  } catch (error) {
    console.error(error);
    if (box?.isConnected) box.innerHTML = '<p>' + T('Não foi possível analisar o desenho.') + '</p>';
    return;
  }
  if (!box?.isConnected) return;
  const r = realOf();
  box.innerHTML =
    '<ul class="checks">' +
    inspect(g.list, g.pieces, r)
      .map((n) => '<li data-level="' + n.level + '">' + esc(n.text) + '</li>')
      .join('') +
    '</ul>' +
    (g.pieces.length
      ? '<h3>' +
        T('Cores e tecido') +
        '</h3><div class="inks">' +
        g.pieces
          .map(
            (q) =>
              '<div><i style="background:' +
              q.color +
              '"></i><span><b>' +
              q.color.toUpperCase() +
              '</b> ' +
              areaText(q.mm2) +
              ' · ' +
              T('Peças') +
              ': ' +
              q.shapes.length +
              '</span><input maxlength="40" aria-label="' +
              T('Código do tecido ou da tinta') +
              '" placeholder="' +
              T('Código do tecido ou da tinta') +
              '" value="' +
              esc(r.codes[q.color] || '') +
              '" onchange="setCode(\'' +
              q.color +
              '\',this.value)"></div>',
          )
          .join('') +
        '</div>'
      : '');
}
function setCode(color, text) {
  const codes = { ...realOf().codes };
  if (text.trim()) codes[color] = text.trim();
  else delete codes[color];
  record();
  p.real = { ...realOf(), codes };
  remember();
}
const outputs = [
  ['sheet', 'PDF 1:1 para gráfica', 'Uma página no tamanho final, vetorial, com sangria e marcas de corte'],
  ['tiles', 'PDF em folhas para montar', 'Divide a bandeira em folhas numeradas, com sobreposição e mapa'],
  ['patterns', 'Moldes de costura', 'Um molde por cor, com linha de corte e linha de costura'],
  ['spec', 'Ficha técnica', 'Medidas, acabamento, cores e área de tecido em A4'],
  ['svg', 'SVG em milímetros', 'Vetor no tamanho real, com textos em contornos'],
  ['dxf', 'DXF para plotter ou laser', 'Contornos em milímetros, uma camada por cor'],
  ['png', 'PNG em alta resolução', 'Imagem com a densidade gravada para abrir no tamanho certo'],
];
function filesTab() {
  const s = workState,
    r = realOf(),
    box = s.finishing ? layout(bareList(), r).box : { w: realWidth(), h: r.h },
    limit = pngLimit(box.w, box.h),
    plan = tilePreview();
  return (
    '<div class="pairs"><label>' +
    T('Papel para folhas e moldes') +
    '<select onchange="workState.paper=this.value;drawWorkshop()">' +
    choices([...Object.keys(papers).map((k) => [k, k]), ['roll', T('Rolo ou medida própria')], ['full', T('Folha única (moldes)')]], s.paper) +
    '</select></label>' +
    (s.paper === 'roll'
      ? lengthField('Largura do papel', s.rollW, 'workState.rollW=Math.max(100,' + toMM + ');drawWorkshop()') +
        lengthField('Comprimento do papel', s.rollH, 'workState.rollH=Math.max(100,' + toMM + ');drawWorkshop()')
      : '') +
    lengthField('Sobreposição', s.overlap, 'workState.overlap=clamp(' + toMM + ',0,60);drawWorkshop()') +
    '<label>' +
    T('Resolução do PNG') +
    '<select onchange="workState.dpi=+this.value;drawWorkshop()">' +
    choices([72, 100, 150, 200, 300].map((d) => [d, d + ' dpi' + (d > limit ? ' → ' + limit : '')]), s.dpi) +
    '</select></label><label>' +
    T('Moldes') +
    '<select onchange="workState.mode=this.value;drawWorkshop()">' +
    choices([['inset', T('Encaixe: cores lado a lado')], ['stack', T('Aplique: formas sobrepostas')]], s.mode) +
    '</select></label></div><label class="check"><input type="checkbox" ' +
    (s.finishing ? 'checked' : '') +
    ' onchange="workState.finishing=this.checked;drawWorkshop()">' +
    T('Incluir bainha, tralha e sangria no SVG e no PNG') +
    '</label><label class="check"><input type="checkbox" ' +
    (s.marks ? 'checked' : '') +
    ' onchange="workState.marks=this.checked">' +
    T('Marcas de corte no PDF 1:1') +
    '</label><div class="outputs">' +
    outputs
      .map(
        ([k, n, d]) =>
          '<button class="border" data-out="' +
          k +
          '" onclick="produce(\'' +
          k +
          '\')"><b>' +
          T(n) +
          '</b><small>' +
          T(d) +
          (k === 'tiles' && plan ? ' · ' + T('Folhas') + ': ' + plan : '') +
          '</small></button>',
      )
      .join('') +
    '</div><button class="primary wide" data-out="all" onclick="produce(\'all\')">' +
    T('Baixar tudo (.zip)') +
    '</button><p id="workBusy" role="status"></p>'
  );
}
function paperOptions() {
  const s = workState;
  return {
    paper: s.paper === 'roll' ? [s.rollW, s.rollH] : s.paper,
    overlap: s.overlap,
    margin: 10,
  };
}
function tilePreview() {
  if (workState.paper === 'full') return 0;
  const r = realOf(),
    lay = layout(bareList(), r);
  if ((lay.box.w * lay.box.h) / 2e4 > 4000) return 0;
  return (tilePlan(lay.box, lay.bleed, paperOptions())?.count || 0) * (r.back === 'none' ? 1 : 2);
}
const TILE_LIMIT = 600;
async function build(kind, g, real) {
  const { list, pieces } = g,
    s = workState,
    name = filename(),
    sides = kind === 'svg' || kind === 'png' ? sideNames(real) : [false],
    out = [];
  const put = (blob, suffix, ext) => out.push([name + '_' + suffix + '.' + ext, blob]);
  const size = Math.round(list.H / 10) + 'x' + Math.round(list.W / 10) + 'cm';
  if (kind === 'sheet') put(makeSheet(list, real, { marks: s.marks }), size + '_1-1', 'pdf');
  if (kind === 'tiles') {
    const o = paperOptions();
    if (o.paper === 'full') o.paper = 'A4';
    const lay = layout(list, real),
      plan = tilePlan(lay.box, lay.bleed, o);
    if (!plan || plan.count > TILE_LIMIT) throw Error('tiles');
    put(makeTiles(list, real, o), size + '_' + (s.paper === 'roll' ? T('rolo') : o.paper), 'pdf');
  }
  if (kind === 'patterns') {
    if (!pieces.length) throw Error('pieces');
    const o = paperOptions();
    if (o.paper !== 'full') {
      let n = 0;
      for (const q of pieces) {
        const b = ringBox(grow(q.area, real.seam).flat());
        n += (b.w * b.h) / 4e4;
      }
      if (n > TILE_LIMIT * 2) throw Error('tiles');
    }
    put(makePatterns(list, pieces, real, o), T('Moldes') + '_' + size, 'pdf');
  }
  if (kind === 'spec') put(makeSpec(list, pieces, real), T('Ficha técnica').replace(/\s+/g, '_'), 'pdf');
  if (kind === 'dxf') put(makeDXF(list, pieces, layout(list, real)), size, 'dxf');
  for (const back of sides) {
    const tag = size + (back ? '_' + T('Verso') : '');
    if (kind === 'svg')
      put(new Blob([makeSVG(list, real, { finishing: s.finishing, back })], { type: 'image/svg+xml' }), tag, 'svg');
    if (kind === 'png')
      put(await makePNG(list, real, { dpi: s.dpi, finishing: s.finishing, back }), tag + '_' + s.dpi + 'dpi', 'png');
  }
  return out;
}
let producing = false;
async function produce(kind) {
  if (producing) return;
  producing = true;
  const busy = (t) => {
      const el = $('#workBusy');
      if (el) el.textContent = t;
    },
    lockUI = (v) => document.querySelectorAll('[data-out]').forEach((b) => (b.disabled = v)),
    failed = [];
  lockUI(true);
  busy(T('Preparando…'));
  await breathe();
  try {
    const g = await geometry((v) => busy(T('Preparando…') + ' ' + Math.round(100 * v) + '%')),
      real = realOf();
    const kinds = kind === 'all' ? outputs.map((o) => o[0]) : [kind],
      files = [];
    for (const k of kinds) {
      busy(T('Gerando arquivo') + ' · ' + T(outputs.find((o) => o[0] === k)[1]));
      await breathe();
      try {
        files.push(...(await build(k, g, real)));
      } catch (error) {
        console.error(error);
        failed.push([k, error.message]);
      }
    }
    if (files.length === 1) download(files[0][1], files[0][0]);
    else if (files.length) {
      const parts = [];
      for (const [n, b] of files) parts.push([n, new Uint8Array(await b.arrayBuffer())]);
      download(zip(parts), filename() + '_' + T('Tamanho real').replace(/\s+/g, '_') + '.zip');
    }
    const why = {
      tiles: 'Folhas demais. Escolha um papel maior ou reduza a bandeira.',
      paper: 'Papel pequeno demais para as margens.',
      pieces: 'Esta arte não tem áreas de cor para moldes.',
      canvas: 'Imagem grande demais para o navegador. Reduza a resolução.',
    };
    busy(
      failed.length
        ? failed
            .map(([k, m]) => T(outputs.find((o) => o[0] === k)[1]) + ': ' + T(why[m] || 'Falha ao gerar o arquivo.'))
            .join(' ')
        : '✓ ' + files.map((f) => f[0]).join(', '),
    );
  } catch (error) {
    console.error(error);
    busy(T('Falha ao gerar o arquivo.'));
  } finally {
    producing = false;
    lockUI(false);
  }
}

// Rulers around the canvas ---------------------------------------------------------
let rulers = true;
try {
  rulers = localStorage.vexRulers !== 'off';
} catch {}
function toggleRulers() {
  rulers = !rulers;
  try {
    localStorage.vexRulers = rulers ? 'on' : 'off';
  } catch {}
  syncRulers();
}
function syncRulers() {
  const r = realOf(),
    tag = $('#realTag');
  if (tag) tag.textContent = measure(r.h).replace(/ \D+$/, '') + ' × ' + measure(realWidth());
  $('#rulers')?.classList.toggle('active', rulers);
  for (const axis of ['x', 'y']) {
    let c = $('#ruler-' + axis);
    if (!rulers) {
      c?.remove();
      continue;
    }
    if (!c) {
      c = document.createElement('canvas');
      c.id = 'ruler-' + axis;
      c.className = 'ruler';
      stage.append(c);
    }
    const T0 = 20,
      len = axis === 'x' ? stage.clientWidth : stage.clientHeight,
      q = devicePixelRatio || 1;
    c.width = (axis === 'x' ? len : T0) * q;
    c.height = (axis === 'x' ? T0 : len) * q;
    const g = c.getContext('2d'),
      css = getComputedStyle(document.body);
    g.scale(q, q);
    g.fillStyle = css.getPropertyValue('--panel');
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = g.fillStyle = css.getPropertyValue('--muted');
    g.font = '10px "Segoe UI",Arial,sans-serif';
    g.lineWidth = 1;
    const a = board.getBoundingClientRect(),
      b = stage.getBoundingClientRect(),
      from = axis === 'x' ? a.left - b.left : a.top - b.top,
      size = axis === 'x' ? a.width : a.height,
      real = (axis === 'x' ? realWidth() : r.h) / units[r.unit],
      px = size / real;
    if (!Number.isFinite(px) || px <= 0) continue;
    let step = 10 ** Math.floor(Math.log10(56 / px));
    step *= [1, 2, 5, 10].find((k) => step * k * px >= 56) || 10;
    const parts = 10,
      small = step / parts;
    g.beginPath();
    for (let i = Math.floor((T0 - from) / px / small); from + i * small * px < len; i++) {
      const at = Math.round(from + i * small * px) + 0.5,
        big = i % parts === 0;
      if (at < T0) continue;
      const h = big ? T0 : i % 5 ? 4 : 8;
      if (axis === 'x') {
        g.moveTo(at, T0);
        g.lineTo(at, T0 - h);
      } else {
        g.moveTo(T0, at);
        g.lineTo(T0 - h, at);
      }
      if (big) {
        const s = String(+(i * small).toPrecision(6));
        if (axis === 'x') g.fillText(s, at + 3, 10);
        else {
          g.save();
          g.translate(9, at + 3);
          g.rotate(Math.PI / 2);
          g.fillText(s, 0, 0);
          g.restore();
        }
      }
    }
    g.stroke();
  }
}
