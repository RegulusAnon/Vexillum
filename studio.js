'use strict';
const $ = (s) => document.querySelector(s),
  modal = $('dialog'),
  board = $('#board'),
  stage = $('#stage');
const paths = {
  down: 'M6 9l6 6 6-6',
  edit: 'M4 16L16 4l4 4L8 20l-5 1zM13 7l4 4',
  moon: 'M21 14A9 9 0 0110 3a8 8 0 0011 11Z',
  save: 'M4 3h13l4 4v14H3V3ZM8 3v6h8V3M7 21v-8h10v8',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  undo: 'M9 5L3 11l6 6M4 11h10q7 0 7 8',
  redo: 'M15 5l6 6-6 6m5-6H10q-7 0-7 8',
  wiki: 'M2 5l5 14 5-11 5 11 5-14M9 5h6',
  eye: 'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 11-6 0 3 3 0 116 0',
  hide: 'M3 3l18 18M3 10l-1 2q5 9 14 7M8 6q9-3 14 6l-2 3',
  pointer: 'M4 3l16 9-7 1-4 7Z',
  hand: 'M6 12V6a2 2 0 014 0v5-7a2 2 0 014 0v7-5a2 2 0 014 0v6-3a2 2 0 014 0v5q0 8-8 8H9L2 13q0-4 4-1Z',
  grid: 'M3 3h18v18H3ZM9 3v18m6 0V3M3 9h18M3 15h18',
  fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  layers: 'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  copy: 'M9 9h12v12H9ZM5 15H3V3h12v2',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 018 0v3',
  unlock: 'M5 10h14v11H5ZM8 10V7a4 4 0 018 0',
  up: 'M6 15l6-6 6 6',
  upload: 'M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6',
  ruler: 'M2 16 16 2l6 6L8 22zM6 12l2 2m1-5 3 3m0-6 2 2m1-5 3 3',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7ZM13 15h4v4h-4Z',
};
function icon(k) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
document
  .querySelectorAll('i')
  .forEach((i) => (i.innerHTML = icon(i.dataset.i)));
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  round = (v) => +v.toFixed(3);
function show(title, html) {
  $('#heading').textContent = title;
  $('article').innerHTML = html;
  modal.showModal();
}
let timer;
function notify(msg) {
  let o = $('output');
  (modal.open ? modal : document.body).append(o);
  o.textContent = msg;
  o.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (o.hidden = true), 2400);
}
function panel(id) {
  for (let k of ['left', 'right'])
    $('#' + k).classList.toggle('show', k === id);
}
function theme() {
  document.body.classList.toggle('light');
  try {
    localStorage.vexTheme = document.body.className;
  } catch {}
}
try {
  if (localStorage.vexTheme === 'light') theme();
} catch {}
const navy = '#102957',
  gold = '#ffcb59',
  teal = '#10aeaa',
  white = '#ffffff',
  red = '#e84153';
$('#symbolTotal').textContent = symbols.size;
const labels = {
  ...symbolLabels,
  field: 'Campo',
  h: 'Horizontal',
  v: 'Vertical',
  d: 'Diagonal',
  triangle: 'Triângulo',
  chevron: 'Chevron',
  diamond: 'Losango',
  circle: 'Círculo',
  rect: 'Retângulo',
  star: 'Estrela',
  cross: 'Cruz',
  moon: 'Lua',
  sun: 'Sol',
  rose: 'Rosa dos ventos',
  text: 'Texto',
  image: 'Imagem',
  ink: 'Pincel',
  poly: 'Polígono',
  part: 'Parte',
  path: 'Curva',
};
const fonts = [
  'Arial',
  'Georgia',
  'Verdana',
  'Courier New',
  'Times New Roman',
  'Impact',
  'serif',
  'sans-serif',
];
// Qualquer fonte instalada pode ser usada pelo nome.
const fontName = /^[\p{L}\p{N} ._-]{1,60}$/u;
// Posição em porcentagem da prancheta. Símbolos usam a altura como unidade nos dois eixos.
function layer(type, color = gold, x = 50, y = 50, w = 30, h = w, extra = {}) {
  return {
    type,
    color,
    x,
    y,
    w,
    h,
    angle: 0,
    alpha: 100,
    points: 5,
    inner: 42,
    text: 'Vexillum',
    font: 'Georgia',
    locked: false,
    hidden: false,
    ...extra,
  };
}
const field = (c) => layer('field', c, 50, 50, 100, 100),
  stripe = (c, y, h) => layer('h', c, 50, y, 100, h);
function doc(name, layers, a = 2, b = 3) {
  return { name, a, b, layers };
}
const templates = [
  doc('Aurora Boreal', [
    field(navy),
    stripe(teal, 90, 20),
    stripe(white, 78, 4),
    layer('rose', gold, 50, 38, 61),
  ]),
  doc('Em branco', [field(white)]),
  doc('Transparente', []),
  doc('França', [
    field(white),
    layer('v', '#002654', 100 / 6, 50, 100 / 3, 100),
    layer('v', '#ed2939', 500 / 6, 50, 100 / 3, 100),
  ]),
  doc(
    'Alemanha',
    [
      field('#dd0000'),
      stripe('#000000', 100 / 6, 100 / 3),
      stripe('#ffce00', 500 / 6, 100 / 3),
    ],
    3,
    5,
  ),
  doc('Japão', [field(white), layer('circle', '#bc002d', 50, 50, 60)]),
  doc('Suíça', [field('#ff0000'), layer('cross', white, 50, 50, 62.5)], 1, 1),
  doc('Ucrânia', [field('#0057b7'), stripe('#ffdd00', 75, 50)]),
  doc(
    'Mar Austral',
    [
      field(teal),
      stripe(navy, 75, 50),
      layer('triangle', white, 25, 50, 50, 100),
      layer('star', red, 17, 50, 30),
    ],
    1,
    2,
  ),
  doc('Sol nascente', [field('#902448'), layer('sun', gold, 50, 50, 65)], 3, 5),
];
const imagePattern =
  /^data:image\/(svg\+xml|png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
let p = { ...structuredClone(templates[0]), name: T(templates[0].name) },
  sel = 3,
  zoom = 1,
  dx = 0,
  dy = 0,
  pan = false,
  grid = false,
  back = [],
  forward = [],
  historyList = [];
try {
  historyList = JSON.parse(localStorage.vexHistory || '[]').flatMap((item) => {
    try {
      return [validate(item)];
    } catch {
      return [];
    }
  });
  if (historyList.length) {
    p = structuredClone(historyList[0]);
    sel = p.layers.length - 1;
  }
} catch {
  historyList = [];
}
const current = () => p.layers[sel],
  width = (q) => (600 * q.b) / q.a;
function polygon(n, r) {
  return Array.from({ length: n * 2 }, (_, i) => {
    let a = (Math.PI * i) / n,
      b = i % 2 ? r : 50;
    return round(Math.sin(a) * b) + ',' + round(-Math.cos(a) * b);
  }).join(' ');
}
function pathData(nodes) {
  return 'M' + nodes.map((x) => x.join(' ')).join('L');
}
function shape(l) {
  if (symbols.has(l.type)) return symbolArt(l.type, l.color);
  switch (l.type) {
    case 'path':
      return pathArt(l);
    case 'ink':
      return l.empty
        ? ''
        : '<path fill="none" stroke="' +
            l.color +
            '" stroke-width="' +
            l.weight +
            '" stroke-linecap="round" stroke-linejoin="round" d="' +
            pathData(l.nodes) +
            '"/>';
    case 'poly':
      return '<path d="' + pathData(l.nodes) + 'Z"/>';
    case 'triangle':
      return '<path d="M-50-50L50 0-50 50Z"/>';
    case 'chevron':
      return '<path d="M-50-50H-15L50 0-15 50H-50L15 0Z"/>';
    case 'diamond':
      return '<path d="M0-50L50 0 0 50-50 0Z"/>';
    case 'circle':
      return '<circle r="50"/>';
    case 'star':
      return '<polygon points="' + polygon(l.points, l.inner / 2) + '"/>';
    case 'cross':
      return '<path d="M-15-50H15V-15H50V15H15V50H-15V15H-50V-15H-15Z"/>';
    case 'moon':
      return '<path d="M25-43.3A50 50 0 1 0 25 43.3A45 45 0 0 1 25-43.3"/>';
    case 'sun':
      return (
        '<polygon points="' +
        polygon(16, 33) +
        '"/><circle r="27" fill="none" stroke="#fff" stroke-width="2"/>'
      );
    case 'rose':
      return (
        '<circle r="32" fill="none" stroke="' +
        l.color +
        '" stroke-width="1.4"/>' +
        Array.from(
          { length: 16 },
          (_, i) =>
            '<g transform="rotate(' +
            i * 22.5 +
            ') scale(' +
            (i % 2 ? 0.49 : i % 4 ? 0.76 : 1) +
            ')"><path d="M0-50L-9-9 0 0 9-9Z"/><path fill="#fff" d="M0-50V0L-9-9Z"/></g>',
        ).join('') +
        '<circle r="7" fill="' +
        navy +
        '"/><circle r="4"/>'
      );
    case 'text':
      return (
        '<text font-family="' +
        esc(l.font) +
        '" font-size="100" text-anchor="middle" direction="' +
        (/[֐-ࣿ]/.test(l.text) ? 'rtl' : 'ltr') +
        '" dominant-baseline="central">' +
        esc(l.text) +
        '</text>'
      );
    case 'part':
      return partShape(l);
    case 'image':
      return (
        '<image x="-50" y="-50" width="100" height="100" ' +
        (l.flagName ? 'preserveAspectRatio="none" ' : '') +
        'href="' +
        esc(l.src) +
        '"/>'
      );
    default:
      return '<path d="M-50-50H50V50H-50Z"/>';
  }
}
function clippedArt(markup, points) {
  if (!points) return markup;
  const id = 'area' + ++serial;
  return (
    '<defs><clipPath id="' +
    id +
    '"><path d="' +
    pathData(points) +
    'Z"/></clipPath></defs><g clip-path="url(#' +
    id +
    ')">' +
    markup +
    '</g>'
  );
}
function maskedArt(l) {
  const art = clippedArt(shape(l), l.stencil);
  if (!l.cuts?.length) return art;
  const id = 'cut' + ++serial;
  const holes = l.cuts
    .map((c) => {
      const path =
        '<path transform="matrix(' +
        c.matrix.join(' ') +
        ')" fill-rule="evenodd" stroke="black" stroke-width="' +
        c.weight +
        '" stroke-linecap="round" stroke-linejoin="round" fill="' +
        (c.solid ? 'black' : 'none') +
        '" d="' +
        pathData(c.nodes) +
        (c.solid ? 'Z' : '') +
        '"/>';
      return clippedArt(path, c.stencil);
    })
    .join('');
  return (
    '<defs><mask id="' +
    id +
    '" maskUnits="userSpaceOnUse" x="-10000" y="-10000" width="20000" height="20000"><rect x="-10000" y="-10000" width="20000" height="20000" fill="white"/>' +
    holes +
    '</mask></defs><g mask="url(#' +
    id +
    ')">' +
    art +
    '</g>'
  );
}
function render(q = p, edit = false, bg = '') {
  let W = round(width(q));
  const original = !edit && !shaped(q) && pristineRaster(q);
  if (original)
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      W +
      '" height="600" viewBox="0 0 ' +
      W +
      ' 600">' +
      (bg ? '<rect width="100%" height="100%" fill="' + bg + '"/>' : '') +
      '<image width="100%" height="100%" preserveAspectRatio="none" href="' +
      original.d +
      '"/></svg>'
    );
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    W +
    '" height="600" viewBox="0 0 ' +
    W +
    ' 600">' +
    (bg ? '<rect width="100%" height="100%" fill="' + bg + '"/>' : '') +
    (shaped(q) ? clothClip(q, W) : '') +
    q.layers
      .map((l, i) => {
        if (l.hidden) return '';
        const { x, y, sx, sy } = layerFrame(l, W);
        return (
          '<g' +
          (edit ? ' ' : '') +
          (edit
            ? l.locked
              ? 'pointer-events="none"'
              : 'data-k="' + i + '"'
            : '') +
          ' fill="' +
          l.color +
          '" transform="translate(' +
          round(x) +
          ' ' +
          round(y) +
          ')' +
          (l.angle ? ' rotate(' + l.angle + ')' : '') +
          ' scale(' +
          precise(sx) +
          ' ' +
          precise(sy) +
          ')"' +
          (l.alpha !== 100 ? ' opacity="' + l.alpha / 100 + '"' : '') +
          '>' +
          maskedArt(l) +
          '</g>'
        );
      })
      .join('') +
    (shaped(q) ? '</g>' : '') +
    '</svg>'
  );
}
function clothClip(q, W) {
  const id = 'cloth' + ++serial;
  return (
    '<defs><clipPath id="' +
    id +
    '"><path clip-rule="evenodd" d="' +
    curvePath(clothSubs(q.cut, W, 600)) +
    '"/></clipPath></defs><g clip-path="url(#' +
    id +
    ')">'
  );
}
function libraryUI(models) {
  $('#elements').classList.toggle('active', !models);
  $('#models').classList.toggle('active', models);
  let groups = [
    [
      T('Formas básicas'),
      'rect',
      'circle',
      'triangle',
      'diamond',
      'chevron',
      'field',
    ],
    [T('Listras'), 'h', 'v', 'd'],
    [T('Símbolos'), 'star', 'cross', 'moon', 'sun', 'rose', 'text'],
  ];
  $('#library').innerHTML = models
    ? shahadaCards() +
      '<h3>' +
      T('Escolha um modelo') +
      '</h3>' +
      cards(templates, false) +
      '<button class="primary wide" onclick="openFlags()">' +
      T('Modelos editáveis') +
      ' · ' +
      flagDB.items.length +
      '</button>'
    : groups
        .map(
          ([name, ...types]) =>
            '<h3>' +
            name +
            '</h3><div class="tiles">' +
            types
              .map((t) => {
                let trans =
                  {
                    h: 'scale(1 .25)',
                    v: 'scale(.25 1)',
                    d: 'rotate(-45) scale(1.2 .24)',
                    rect: 'scale(1 .72)',
                    triangle: 'rotate(-90)',
                    field: 'scale(.92)',
                  }[t] || '';
                return (
                  '<button class="tile" onclick="add(\'' +
                  t +
                  '\')"><svg viewBox="-54 -54 108 108" fill="currentColor"><g transform="' +
                  trans +
                  '">' +
                  (t === 'text'
                    ? '<text y="36" x="-51" font-family="Georgia" font-size="94">Aa</text>'
                    : shape(layer(t, 'currentColor'))) +
                  '</g></svg>' +
                  (t === 'rose' ? T('Bússola') : T(labels[t])) +
                  '</button>'
                );
              })
              .join('') +
            '</div>',
        )
        .join('') +
      '<div class="shahAdd"><h3>' +
      T('Shahada') +
      '</h3><button class="border wide" onclick="addShahada(false)">＋ ' +
      T('Caligrafia vetorial') +
      '</button><button class="border wide" onclick="addShahada(true)">＋ ' +
      T('Texto editável') +
      '</button></div>' +
      '<button class="border wide" onclick="$(\'#upload\').click()"><i>' +
      icon('upload') +
      '</i>' +
      T('Importar imagem') +
      '</button><p><small>' +
      T('SVG, PNG, JPG ou WebP') +
      '</small></p>';
}
function cards(list, hist) {
  return (
    '<div class="templates">' +
    list
      .map(
        (q, i) =>
          '<button onclick="loadProject(' +
          (hist ? 'historyList' : 'templates') +
          '[' +
          i +
          '])">' +
          (q.layers.length ? render(q) : '<div style="height:50px">＋</div>') +
          esc(hist ? q.name : T(q.name)) +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
// A pilha de desfazer registra uma única operação para cada arraste ou edição.
function snapshot() {
  return { p: structuredClone(p), sel };
}
function record(s = snapshot()) {
  back.push(s);
  if (back.length > 60) back.shift();
  forward = [];
}
function travel(a, b) {
  window.clearArea?.();
  if (!a.length) return;
  b.push(snapshot());
  ({ p, sel } = a.pop());
  refresh();
}
function remember() {
  historyList = [
    structuredClone(p),
    ...historyList.filter((q) => q.name !== p.name),
  ].slice(0, 10);
  try {
    localStorage.vexHistory = JSON.stringify(historyList);
    $('#status').textContent = T('✓  Salvo localmente');
  } catch {
    $('#status').textContent = T('Use Salvar para guardar o JSON');
  }
}
function loadProject(q) {
  window.clearArea?.();
  panMode(false);
  record();
  p = structuredClone(q);
  if (templates.includes(q)) p.name = T(q.name);
  sel = p.layers.length - 1;
  modal.close();
  panel('');
  fit();
  refresh();
}
function files() {
  show(
    T('Arquivo'),
    '<button class="wide border" onclick="loadProject(templates[1])">' +
      T('Novo projeto') +
      '</button><button class="wide border" onclick="$(\'#open\').click()">' +
      T('Abrir projeto JSON') +
      '</button><button class="wide border" onclick="save()">' +
      T('Salvar projeto JSON') +
      '</button><h3 style="margin-top:22px">' +
      T('Recentes') +
      '</h3>' +
      cards(historyList, true),
  );
}
function add(t, src) {
  let sizes = {
    field: [100, 100],
    h: [100, 20],
    v: [20, 100],
    d: [Math.max(210, 110 * Math.hypot(1, p.a / p.b)), 18],
    triangle: [45, 100],
    chevron: [35, 100],
    rect: [40, 32],
    text: [14, 14],
  };
  let [w, h] = sizes[t] || [35, 35];
  record();
  let l = layer(
    t,
    current()?.color === gold ? white : gold,
    t === 'triangle' ? 22.5 : 50,
    50,
    w,
    h,
    { angle: t === 'd' ? (-Math.atan(p.a / p.b) * 180) / Math.PI : 0 },
  );
  if (symbols.has(t)) {
    l.color = symbols.get(t).color || gold;
    l.w = l.h = Math.min(46, 76 * p.b / p.a);
  }
  if (src) l.src = src;
  if (t === 'field') {
    let index = p.layers.findLastIndex((item) => item.type === 'field') + 1;
    p.layers.splice(index, 0, l);
    sel = index;
  } else sel = p.layers.push(l) - 1;
  panel('');
  panMode(false);
  refresh();
}
function duplicate() {
  if (!current()) return;
  record();
  let l = { ...structuredClone(current()), locked: false };
  sel = p.layers.push(l) - 1;
  refresh();
}
function removeLayer() {
  if (!current() || current().locked) return;
  record();
  p.layers.splice(sel, 1);
  sel = Math.min(sel, p.layers.length - 1);
  refresh();
}
function move(n) {
  if (!current() || current().locked || !p.layers[sel + n]) return;
  record();
  p.layers.splice(sel + n, 0, p.layers.splice(sel, 1)[0]);
  sel += n;
  refresh();
}
function toggle(i, k) {
  record();
  p.layers[i][k] = !p.layers[i][k];
  refresh();
}
function select(i) {
  sel = i;
  inspector();
}
function btn(k, title, fn) {
  return (
    '<button title="' +
    title +
    '" onclick="event.stopPropagation();' +
    fn +
    '"><i>' +
    icon(k) +
    '</i></button>'
  );
}
function num(k, label, min = -5000, max = 5000) {
  return (
    '<label>' +
    label +
    '<input type="number" min="' +
    min +
    '" max="' +
    max +
    '" step="any" data-key="' +
    k +
    '" value="' +
    round(current()[k]) +
    '"></label>'
  );
}
function inspector() {
  window.syncHandles?.();
  window.syncNodes?.();
  $('#count').textContent = p.layers.length;
  $('#layers').innerHTML =
    p.layers
      .map(
        (l, i) =>
          '<div data-layer="' +
          i +
          '" onmouseenter="highlightPart(this,true)" onmouseleave="highlightPart(this,false)" tabindex="0" onkeydown="if(event.key===\'Enter\')select(' +
          i +
          ')" onclick="select(' +
          i +
          ')" class="row layer ' +
          (i === sel ? 'selected' : '') +
          '"><svg class="thumb" viewBox="-60 -60 120 120" fill="' +
          l.color +
          '"><g transform="' +
          ({
            h: 'scale(1 .35)',
            v: 'scale(.35 1)',
            d: 'rotate(-45) scale(1 .35)',
          }[l.type] || '') +
          '">' +
          (l.type === 'text'
            ? '<text font-size="100" y="40" x="-35">T</text>'
            : shape(l)) +
          '</g></svg><span>' +
          esc(
            l.type === 'text'
              ? l.text
              : l.type === 'part'
                ? layerName(l)
                : l.flagName || T(labels[l.type]),
          ) +
          '</span>' +
          btn(
            l.locked ? 'lock' : 'unlock',
            l.locked ? T('Desbloquear') : T('Bloquear'),
            'toggle(' + i + ",'locked')",
          ) +
          btn(
            l.hidden ? 'hide' : 'eye',
            l.hidden ? T('Exibir') : T('Ocultar'),
            'toggle(' + i + ",'hidden')",
          ) +
          '</div>',
      )
      .reverse()
      .join('') || '<p>' + T('Adicione um elemento') + '</p>';
  let l = current(),
    title =
      '<h2><i>' +
      icon('settings') +
      '</i>' +
      T('Propriedades') +
      '<b></b>' +
      btn('up', T('Subir camada'), 'move(1)') +
      btn('down', T('Descer camada'), 'move(-1)') +
      '</h2>';
  $('#props').innerHTML =
    title +
    (!l
      ? T('Selecione uma camada')
      : l.locked
        ? T('Desbloqueie a camada para editar.')
        : (l.type === 'star'
            ? '<label>' +
              T('Estilo da estrela') +
              '<select onchange="starStyle(this.value)"><option value="">' +
              T('Personalizado') +
              '</option><option value="0">' +
              T('Clássica') +
              '</option><option value="1">' +
              T('Brilho') +
              '</option><option value="2">' +
              T('Octograma') +
              '</option><option value="3">' +
              T('Radiante') +
              '</option></select></label>'
            : '') +
          (l.type === 'text'
            ? '<label>' +
              T('Texto') +
              '<input data-key="text" maxlength="200" value="' +
              esc(l.text) +
              '"></label><label>' +
              T('Fonte') +
              '<select data-key="font">' +
              [...new Set([...fonts, l.font])]
                .map(
                  (f) =>
                    '<option ' +
                    (l.font === f ? 'selected' : '') +
                    '>' +
                    f +
                    '</option>',
                )
                .join('') +
              '</select></label>'
            : '') +
          (l.type === 'part' && modelMap.get(l.model).parts
            ? partTools(l)
            : l.type === 'image'
              ? vectorTools(l)
              : '<small>' +
                T('Preenchimento') +
                '</small><div class="row"><input aria-label="' +
                T('Cor') +
                '" type="color" data-key="color" value="' +
                l.color +
                '"><input class="wide" aria-label="HEX" data-key="hex" value="' +
                l.color.toUpperCase() +
                '"><button class="border" onclick="colors()">RGB/HSL</button></div><div class="colors">' +
                [
                  white,
                  '#121212',
                  navy,
                  '#3366ef',
                  teal,
                  '#16a05f',
                  gold,
                  '#ff792b',
                  red,
                ]
                  .map(
                    (c) =>
                      '<button aria-label="' +
                      c +
                      '" style="background:' +
                      c +
                      '" onclick="paint(\'' +
                      c +
                      '\')"></button>',
                  )
                  .join('') +
                '</div>') +
          '<label>' +
          T('Opacidade') +
          ' <span style="float:right" id="opacity">' +
          l.alpha +
          '%</span><input type="range" min="0" max="100" data-key="alpha" value="' +
          l.alpha +
          '"></label><div class="pairs">' +
          num('x', 'X (%)') +
          num('y', 'Y (%)') +
          (l.type === 'text'
            ? num('h', T('Tamanho (%)'), 0.1)
            : num('w', T('Largura (%)'), 0.1) + num('h', T('Altura (%)'), 0.1)) +
          num('angle', T('Rotação (°)'), -360, 360) +
          (l.type === 'star'
            ? num('points', T('Pontas'), 3, 64) +
              num('inner', T('Raio interno (%)'), 1, 99)
            : '') +
          '</div><button class="border wide" onclick="centerLayer()">' +
          T('Centralizar') +
          '</button>');
  if (l?.type === 'part' && !l.locked) {
    $('#props h2').insertAdjacentHTML(
      'afterend',
      '<label class="layerName">' +
        T('Nome da parte') +
        '<input maxlength="64" dir="auto" placeholder="' +
        esc(layerName({ ...l, nickname: '' })) +
        '" value="' +
        esc(l.nickname || '') +
        '" onchange="renamePart(this)"></label>',
    );
    $('#props').insertAdjacentHTML(
      'beforeend',
      '<button class="wide border partReset"  onclick="resetPart()">' +
        T('Restaurar parte') +
        '</button>',
    );
  }
  if (l && !l.locked) window.studioProps?.(l);
  if (l?.cuts?.length && !l.locked)
    $('#props').insertAdjacentHTML(
      'beforeend',
      '<button class="border wide" onclick="record();delete current().cuts;refresh()">' +
        T('Restaurar áreas apagadas') +
        '</button>',
    );
}
function starStyle(v) {
  const options = [
    [5, 38],
    [4, 20],
    [8, 48],
    [12, 70],
  ];
  if (!options[v]) return;
  record();
  [current().points, current().inner] = options[v];
  refresh();
}
function paint(c) {
  record();
  current().color = c;
  refresh();
}
function centerLayer() {
  record();
  current().x = current().y = 50;
  refresh();
}
let editing = false;
$('#props').oninput = (e) => {
  let el = e.target,
    k = el.dataset.key,
    v = el.value;
  if (!k || (v === '' && k !== 'text')) return;
  if (k === 'hex') {
    if (!/^#?[0-9a-f]{6}$/i.test(v)) return;
    k = 'color';
    v = '#' + v.slice(-6);
  }
  if (el.type === 'number' || el.type === 'range')
    v = clamp(+v, +el.min, +el.max);
  if (k === 'points') v = Math.round(v);
  if (!editing) record();
  editing = true;
  current()[k] = v;
  if (k === 'h' && current().type === 'text') current().w = v;
  if (k === 'color') {
    if (el.type === 'color') $('#props [data-key=hex]').value = v.toUpperCase();
    else $('#props [data-key=color]').value = v;
  }
  if (k === 'alpha') $('#opacity').textContent = v + '%';
  draw();
};
$('#props').onchange = (e) => {
  editing = false;
  remember();
  let el = e.target,
    k = el.dataset.key,
    l = current();
  if (!k) return;
  if (k === 'hex' || k === 'color') {
    $('#props [data-key=hex]').value = l.color.toUpperCase();
    $('#props [data-key=color]').value = l.color;
  }
  if (el.type === 'number') el.value = round(l[k]);
  let row = $('.layer.selected');
  if (row) {
    row.querySelector('.thumb').setAttribute('fill', l.color);
    if (k === 'text') row.querySelector('span').textContent = l.text;
  }
};
$('#props').onfocusout = (e) => {
  if (editing) {
    editing = false;
    remember();
  }
};
function draw() {
  board.innerHTML = render(p, true);
  for (let l of p.layers)
    if (l.type === 'part' && modelMap.get(l.model).masks) maskAlpha(l);
  $('#undo').disabled = !back.length;
  $('#redo').disabled = !forward.length;
  window.syncHandles?.();
  window.showArea?.();
  window.syncNodes?.();
  window.syncRulers?.();
}
function resize() {
  let w =
    Math.min(
      stage.clientWidth * 0.85,
      (Math.max(80, stage.clientHeight - 150) * p.b) / p.a,
    ) * zoom;
  Object.assign(board.style, {
    width: w + 'px',
    height: (w * p.a) / p.b + 'px',
    transform: 'translate(-50%,-50%) translate(' + dx + 'px,' + dy + 'px)',
  });
  $('#zoom').textContent = Math.round(zoom * 100) + '%';
  window.syncHandles?.();
  window.showArea?.();
  window.syncNodes?.();
  window.syncRulers?.();
}
function scale(d) {
  // Above 100% each step is proportional, up to 40x for fine detail.
  zoom = clamp(zoom + d * Math.max(1, zoom), 0.2, 40);
  resize();
}
function fit() {
  dx = dy = 0;
  zoom = 1;
  resize();
}
function panMode(v) {
  if (window.chooseTool) {
    window.chooseTool(v ? 'h' : 'v');
    return;
  }
  pan = v;
  $('#pointer').classList.toggle('active', !v);
  $('#hand').classList.toggle('active', v);
  stage.style.cursor = v ? 'grab' : '';
}
function toggleGrid() {
  grid = !grid;
  board.classList.toggle('grid', grid);
  $('#grid').classList.toggle('active', grid);
}
let drag;
new ResizeObserver(resize).observe(stage);
function refresh(save = true) {
  $('#name').value = p.name;
  let ratio = p.a + ':' + p.b;
  $('#ratio').innerHTML = [
    ...new Set([
      ratio,
      '2:3',
      '3:5',
      '1:2',
      '1:1',
      '3:4',
      '5:8',
      '4:3',
      T('Livre'),
    ]),
  ]
    .map((r) => '<option>' + r + '</option>')
    .join('');
  draw();
  resize();
  inspector();
  if (save) remember();
}
$('#name').onchange = (e) => {
  record();
  p.name = e.target.value.trim() || T('Sem título');
  refresh();
};
$('#ratio').onchange = (e) => {
  let r = e.target.value;
  if (r === T('Livre')) {
    e.target.selectedIndex = 0;
    show(
      T('Proporção livre'),
      '<form><label>' +
        T('Altura') +
        '<input required id="a" type="number" min="1" max="10000" step="any" value="' +
        p.a +
        '"></label><label>' +
        T('Largura') +
        '<input required id="b" type="number" min="1" max="10000" step="any" value="' +
        p.b +
        '"></label><button class="primary wide">' +
        T('Aplicar') +
        '</button></form>',
    );
    $('form').onsubmit = (e) => {
      e.preventDefault();
      ratioChange(+$('#a').value, +$('#b').value);
    };
  } else ratioChange(...r.split(':').map(Number));
};
function ratioChange(a, b) {
  window.clearArea?.();
  if (!ratioOK(a, b))
    return notify(T('Use largura entre 1/20 e 20 vezes a altura.'));
  record();
  p.a = a;
  p.b = b;
  modal.close();
  fit();
  refresh();
}
function colors() {
  show(
    T('Cor personalizada'),
    '<div id="sample" style="height:65px;border-radius:8px"></div><label>HEX<input id="hex"></label>' +
      ['RGB', 'HSL']
        .map(
          (s) =>
            '<div class="row">' +
            [...s]
              .map(
                (k) =>
                  '<label>' +
                  k +
                  '<input type="number" id="' +
                  k +
                  '" min="0" max="' +
                  (s === 'RGB' ? 255 : k === 'H' ? 360 : 100) +
                  '"></label>',
              )
              .join('') +
            '</div>',
        )
        .join('') +
      '<button class="primary wide" id="apply">' +
      T('Aplicar') +
      '</button>',
  );
  let color = current().color;
  function sync(from) {
    let read = (k) => clamp(+$('#' + k).value, 0, +$('#' + k).max);
    if (from === 'hex') {
      if (!/^#?[0-9a-f]{6}$/i.test($('#hex').value)) return;
      color = '#' + $('#hex').value.slice(-6);
    }
    if (from === 'HSL') {
      let h = read('H') / 30,
        s = read('S') / 100,
        l = read('L') / 100;
      [0, 8, 4].forEach((n, i) => {
        let k = (n + h) % 12;
        $('#' + 'RGB'[i]).value = Math.round(
          255 *
            (l -
              s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))),
        );
      });
    }
    if (from === 'HSL' || from === 'RGB')
      color =
        '#' +
        [...'RGB']
          .map((k) => Math.round(read(k)).toString(16).padStart(2, '0'))
          .join('');
    let [r, g, b] = color
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16) / 255),
      m = Math.max(r, g, b),
      d = m - Math.min(r, g, b),
      l = m - d / 2;
    let h = d
      ? ((m === r ? (g - b) / d : m === g ? 2 + (b - r) / d : 4 + (r - g) / d) *
          60 +
          360) %
        360
      : 0;
    if (from !== 'HSL')
      [h, d ? (100 * d) / (1 - Math.abs(2 * l - 1)) : 0, l * 100].forEach(
        (v, i) => ($('#' + 'HSL'[i]).value = Math.round(v)),
      );
    if (from !== 'RGB')
      [r, g, b].forEach(
        (v, i) => ($('#' + 'RGB'[i]).value = Math.round(v * 255)),
      );
    if (from !== 'hex') $('#hex').value = color;
    $('#sample').style.background = color;
  }
  sync();
  document
    .querySelectorAll('article input')
    .forEach(
      (el) =>
        (el.oninput = () =>
          sync(
            el.id === 'hex' ? 'hex' : 'RGB'.includes(el.id) ? 'RGB' : 'HSL',
          )),
    );
  $('#apply').onclick = () => {
    paint(color);
    modal.close();
  };
}

function validate(q) {
  function check(v) {
    if (!v) throw Error(T('Projeto inválido'));
  }
  check(
    typeof q.name === 'string' &&
      q.name.length <= 60 &&
      ratioOK(q.a, q.b) &&
      validCut(q.cut) &&
      validReal(q.real) &&
      Array.isArray(q.layers),
  );
  for (let l of q.layers) {
    check(
      typeof l.type === 'string' &&
        typeof l.color === 'string' &&
        Object.hasOwn(labels, l.type) &&
        /^#[a-f0-9]{6}$/i.test(l.color) &&
        typeof l.font === 'string' &&
        fontName.test(l.font) &&
        typeof l.text === 'string' &&
        l.text.length <= 200,
    );
    for (let k of ['x', 'y', 'w', 'h', 'angle', 'alpha', 'inner', 'points'])
      check(
        Number.isFinite(l[k]) &&
          Math.abs(l[k]) <= ('xywh'.includes(k) ? 5000 : 500),
      );
    check([l.fx, l.fy].every((v) => v === undefined || typeof v === 'boolean'));
    if (l.type === 'path') check(validPath(l));
    check(
      typeof l.hidden === 'boolean' &&
        typeof l.locked === 'boolean' &&
        l.w > 0 &&
        l.h > 0 &&
        Number.isInteger(l.points) &&
        l.points >= 3 &&
        l.points <= 64 &&
        l.alpha >= 0 &&
        l.alpha <= 100,
    );
    const validNodes = (nodes) =>
      Array.isArray(nodes) &&
      nodes.length >= 2 &&
      nodes.every(
        (pt) =>
          Array.isArray(pt) && pt.length === 2 && pt.every(Number.isFinite),
      );
    const weight = (x) => Number.isFinite(x) && x > 0 && x <= 50000;
    if (['ink', 'poly'].includes(l.type))
      check(validNodes(l.nodes) && weight(l.weight));
    if (l.stencil !== undefined) check(validNodes(l.stencil));
    if (l.cuts !== undefined)
      check(
        Array.isArray(l.cuts) &&
          l.cuts.every(
            (c) =>
              (c.stencil === undefined || validNodes(c.stencil)) &&
              validNodes(c.nodes) &&
              weight(c.weight) &&
              Array.isArray(c.matrix) &&
              c.matrix.length === 6 &&
              c.matrix.every(Number.isFinite),
          ),
      );
    if (l.type === 'part')
      check(
        validPart(l) &&
          (l.nickname === undefined || typeof l.nickname === 'string'),
      );
    if (l.type === 'image')
      check(
        typeof l.src === 'string' &&
          imagePattern.test(l.src) &&
          (l.flagName === undefined || typeof l.flagName === 'string'),
      );
  }
  return q;
}
$('#open').onchange = async (e) => {
  let f = e.target.files[0];
  if (!f) return;
  e.target.value = '';
  try {
    loadProject(validate(JSON.parse(await f.text())));
  } catch {
    notify(T('Não foi possível ler o projeto JSON.'));
  }
};
$('#upload').onchange = (e) => {
  let f = e.target.files[0];
  if (!f) return;
  e.target.value = '';
  let reader = new FileReader(),
    fail = () => notify(T('Imagem inválida ou formato incompatível.'));
  reader.onerror = fail;
  reader.onload = async () => {
    try {
      let src = reader.result;
      if (!imagePattern.test(src)) return fail();
      let img = new Image();
      img.src = src;
      await img.decode();
      add('image', src);
    } catch {
      fail();
    }
  };
  reader.readAsDataURL(f);
};
libraryUI(false);
panMode(false);
refresh();
