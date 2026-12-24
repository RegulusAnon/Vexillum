'use strict';
// Coordinates use the document's 600-unit height, independently of zoom.
const toolDefs = {
  v: ['Mover', paths.pointer],
  f: [
    'Transformação livre',
    'M6 4h12M6 20h12M4 6v12M20 6v12M2 2h4v4H2zM18 2h4v4h-4zM2 18h4v4H2zM18 18h4v4h-4z',
  ],
  m: [
    'Seleção retangular',
    'M3 3h4m3 0h4m3 0h4v4m0 3v4m0 3v4h-4m-3 0h-4m-3 0H3v-4m0-3v-4m0-3V3',
  ],
  l: [
    'Laço',
    'M7 16C-7 6 15-2 21 7Q26 18 9 17Q3 13 5 19Q7 22 10 17Q15 22 18 21',
  ],
  b: ['Pincel', 'M9 13 18 3q4-3 3 1L12 16M9 13q-5-1-5 4l-2 4q12 0 10-5Z'],
  e: ['Borracha', 'M3 14 14 3l7 7-11 11H9zM7 10l7 7m-4 4h11'],
  i: ['Conta-gotas', 'M15 6l4-4 3 3-4 4M12 5l7 7M14 7 3 18l-1 4 4-1L17 10'],
  g: [
    'Balde de tinta',
    'M3 12 12 3l8 8-10 10zM6 2l6 6M4 12h15M20 15q-5 7 0 7t0-7Z',
  ],
  p: [
    'Caneta de curvas',
    'M3 21 7 7l9-3 5 5-3 9zM3 21l8-8M14 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  ],
  a: ['Editar nós', 'M4 19Q5 6 19 5M2 17h4v4H2zM17 3h4v4h-4zM11 13l9 4-4 1-2 4z'],
  n: ['Lápis', 'M3 21l2-6L16 4l4 4L9 19zM14 6l4 4M5 15l4 4'],
  u: ['Formas', 'M3 4h18v16H3Z'],
  t: ['Texto', 'M4 8V4h16v4M12 4v16m-4 0h8'],
  c: ['Cortar', 'M6 2v16h16M2 6h16v16M9 15 22 2'],
  h: ['Mover tela', paths.hand],
  r: ['Medir', paths.ruler],
  z: ['Zoom', 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l7 7M7 10h6m-3-3v6'],
};
const rail = $('#rail'),
  contextBar = $('#contextBar');
let tool = 'v',
  brush = 12,
  fg = '#ffcb59',
  bgInk = '#ffffff',
  spaceHeld = false,
  shapeTool = 'rect',
  vertices = [],
  copied = null,
  transformStart = null;
const toolIcons = Object.entries(toolDefs);
const editable = () => current() && !current().locked && !current().hidden;
const artNode = () => board.querySelector('g[data-k="' + sel + '"]');
const inBoard = (e) => board.contains(e.target);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// Drawing tools may leave the flag. The cloth outline trims the result.
const freeTools = ['p', 'a', 'n', 'r', 'b', 'e', 'u'];
function point(e, snap = false, free = false) {
  const box = board.getBoundingClientRect(),
    over = free ? 4 : 0;
  let u = clamp((e.clientX - box.left) / box.width, -over, 1 + over),
    v = clamp((e.clientY - box.top) / box.height, -over, 1 + over);
  if (grid && snap) {
    u = Math.round(20 * u) / 20;
    v = Math.round(20 * v) / 20;
  }
  return [round(u * width(p)), round(v * 600)];
}
function renderRail() {
  rail.innerHTML =
    '<div id="toolsScroll">' +
    toolIcons
      .map(([k, [name, path]]) => {
        const label = T(name) + ' (' + k.toUpperCase() + ')';
        return (
          '<button data-tool="' +
          k +
          '" title="' +
          label +
          '" aria-label="' +
          label +
          '"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="' +
          path +
          '"/></svg></button>'
        );
      })
      .join('') +
    '</div><div class="swatches"><input id="inkBack" type="color" title="' +
    T('Fundo') +
    ' (X)" value="' +
    bgInk +
    '"><input id="inkFront" type="color" title="' +
    T('Primeiro plano') +
    ' (X)" value="' +
    fg +
    '"></div><button title="' +
    T('Trocar cores') +
    ' (X)" onclick="swapColors()">⇄</button><button id="quickHelp" title="' +
    T('Atalhos') +
    ' (?)" onclick="shortcutGuide()">?</button>';
  $('#inkFront').oninput = (e) => (fg = e.target.value);
  $('#inkBack').oninput = (e) => (bgInk = e.target.value);
  rail
    .querySelectorAll('input')
    .forEach((el) => (el.onchange = () => el.blur()));
  rail
    .querySelectorAll('[data-tool]')
    .forEach((el) => (el.onclick = () => chooseTool(el.dataset.tool)));
  syncRail();
}
function swapColors(reset = false) {
  [fg, bgInk] = reset ? ['#000000', '#ffffff'] : [bgInk, fg];
  $('#inkFront').value = fg;
  $('#inkBack').value = bgInk;
}
function syncRail() {
  rail
    .querySelectorAll('[data-tool]')
    .forEach((el) => el.setAttribute('aria-pressed', el.dataset.tool === tool));
  $('#pointer').classList.toggle('active', tool === 'v');
  $('#hand').classList.toggle('active', tool === 'h' || spaceHeld);
  let cursor =
    spaceHeld || pan
      ? 'grab'
      : tool === 'v'
        ? 'default'
        : tool === 't'
          ? 'text'
          : tool === 'z'
            ? 'zoom-in'
            : 'crosshair';
  stage.style.cursor = cursor;
  stage.dataset.tool = spaceHeld ? 'h' : tool;
  let html = '';
  if (['b', 'e', 'n'].includes(tool))
    html =
      '<span>' +
      T('Tamanho') +
      '</span><input type="range" min="1" max="200" value="' +
      brush +
      '" oninput="brush=+this.value;this.nextElementSibling.textContent=brush+\' px\'"><span>' +
      brush +
      ' px</span>';
  if (tool === 'u')
    html =
      '<select aria-label="' +
      T('Formas') +
      '" onchange="shapeTool=this.value;this.blur()">' +
      ['rect', 'circle', 'triangle', 'diamond', 'star', 'chevron']
        .map(
          (k) =>
            '<option value="' +
            k +
            '" ' +
            (shapeTool === k ? 'selected' : '') +
            '>' +
            T(labels[k]) +
            '</option>',
        )
        .join('') +
      '</select><span>' +
      T('Arraste para desenhar') +
      '</span>';
  if (tool === 'f')
    html =
      '<span>' +
      T('Arraste os cantos para redimensionar ou o círculo para girar.') +
      '</span><button onclick="cancelTransform()" title="' +
      T('Cancelar') +
      '">✕</button><button class="primary" onclick="chooseTool(\'v\')" title="' +
      T('Aplicar') +
      '">✓</button>';
  if (tool === 'p')
    html =
      '<span>' +
      T('Clique para retas, arraste para curvas') +
      '</span><button onclick="finishPolygon()">' +
      T('Fechar forma') +
      ' ↵</button><button onclick="finishPolygon(false)">' +
      T('Terminar linha') +
      '</button><button onclick="clearPolygon()">' +
      T('Cancelar') +
      '</button>';
  html += penBar();
  if (tool === 'c') html = T('Arraste para cortar');
  if (tool === 'l' || tool === 'm')
    html =
      T('Arraste para selecionar') +
      '<button class="border" onclick="clearArea()">' +
      T('Desmarcar') +
      '</button>';
  if (tool === 'g') html = T('Preenchimento por camada');
  contextBar.hidden = !html;
  contextBar.innerHTML = html;
}
function chooseTool(key) {
  if (drag || !toolDefs[key]) return;
  if (key === 'f' && !editable()) {
    notify(T('Selecione uma camada editável.'));
    return;
  }
  if (key !== 'p') clearPolygon();
  if (key === 'f' && tool !== 'f')
    transformStart = {
      before: snapshot(),
      back: [...back],
      forward: [...forward],
    };
  if (key !== 'f') transformStart = null;
  if (key !== 'a') nodeSel.clear();
  if (key !== 'r') clearRuler();
  tool = key;
  pan = key === 'h';
  syncRail();
  resize();
}
function cancelTransform() {
  if (transformStart) {
    const s = transformStart;
    p = s.before.p;
    sel = s.before.sel;
    back = s.back;
    forward = s.forward;
    refresh();
  }
  chooseTool('v');
}
function shortcutGuide() {
  const rows = [
    ...toolIcons.map(([k, [name]]) => [k.toUpperCase(), name]),
    ['Ctrl+T / F', 'Transformação livre'],
    ['Shift+U', 'Formas'],
    ['Shift+R', 'Tamanho real'],
    ['Alt / 2×', 'Canto ou curva no nó'],
    ['Ctrl+N', 'Novo projeto'],
    ['Ctrl+O', 'Abrir projeto JSON'],
    ['Ctrl+S', 'Salvar projeto JSON'],
    ['Ctrl+Shift+S', 'Exportar'],
    ['Ctrl+Z', 'Desfazer'],
    ['Ctrl+Shift+Z / Ctrl+Y', 'Refazer'],
    ['Ctrl+Shift+N', 'Nova camada'],
    ['Ctrl+J / Alt+↔', 'Duplicar'],
    ['Ctrl+A', 'Selecionar tudo'],
    ['Ctrl+D', 'Desmarcar'],
    ['Ctrl+X / C / V', 'Recortar / copiar / colar camada'],
    ['Ctrl+[ / ]', 'Ordem das camadas'],
    ['Ctrl+Shift+[ / ]', 'Ordem das camadas'],
    ['Delete / ⌫', 'Excluir'],
    ['← ↑ ↓ → / Shift', 'Mover 1 ou 10 px'],
    ['[ / ]', 'Tamanho'],
    ['D', 'Cores padrão'],
    ['X', 'Trocar cores'],
    ['Alt+⌫', 'Primeiro plano'],
    ['Ctrl+⌫', 'Fundo'],
    ['1–9 / 0', 'Opacidade'],
    ['Ctrl+0', 'Ajustar à tela'],
    ['Ctrl++ / −', 'Zoom'],
    ["Ctrl+'", 'Grade e encaixe'],
    ['Space', 'Mover tela'],
    ['Enter', 'Aplicar'],
    ['Esc', 'Cancelar'],
    ['?', 'Atalhos'],
  ];
  show(
    T('Atalhos'),
    '<p>Ctrl = ⌘ (macOS) · Alt = ⌥</p><p>' +
      T(
        'O navegador pode reservar alguns atalhos. Use os botões ou F para transformar.',
      ) +
      '</p><div id="keyList">' +
      rows
        .map(
          ([key, name]) =>
            '<div><span>' +
            T(name) +
            '</span><kbd dir="ltr">' +
            esc(key) +
            '</kbd></div>',
        )
        .join('') +
      '</div>',
  );
}
function syncHandles() {
  const existing = $('#handles');
  if (tool !== 'f' || !editable()) return existing?.remove();
  const g = artNode();
  if (!g) return existing?.remove();
  const a = g.getBoundingClientRect(),
    b = stage.getBoundingClientRect();
  if (!a.width || !a.height) return existing?.remove();
  const box = existing || document.createElement('div');
  box.id = 'handles';
  Object.assign(box.style, {
    left: a.left - b.left + 'px',
    top: a.top - b.top + 'px',
    width: a.width + 'px',
    height: a.height + 'px',
  });
  if (existing) return;
  box.innerHTML = ['nw', 'ne', 'sw', 'se', 'spin']
    .map((k) => '<i data-grip="' + k + '"></i>')
    .join('');
  stage.append(box);
}
function outline(points, closed, box = false) {
  $('#trace')?.remove();
  if (!points.length) return;
  const value = box
    ? '<rect x="' +
      Math.min(points[0][0], points[1][0]) +
      '" y="' +
      Math.min(points[0][1], points[1][1]) +
      '" width="' +
      Math.abs(points[0][0] - points[1][0]) +
      '" height="' +
      Math.abs(points[0][1] - points[1][1]) +
      '"/>'
    : '<path d="' +
      pathData(points) +
      (closed ? 'Z' : '') +
      '"/><circle cx="' +
      points[0][0] +
      '" cy="' +
      points[0][1] +
      '" r="5"/>';
  board.insertAdjacentHTML(
    'beforeend',
    '<svg id="trace" viewBox="0 0 ' +
      width(p) +
      ' 600" stroke="#a18cff" stroke-width="2" fill="#7560ee33">' +
      value +
      '</svg>',
  );
}
function clearPolygon() {
  vertices = [];
  $('#trace')?.remove();
}
function finishPolygon(closed = true) {
  if (vertices.length < (closed ? 3 : 2)) return;
  record();
  sel =
    p.layers.push(
      pathLayer(
        [{ closed, nodes: vertices }],
        closed ? { color: fg } : { color: fg, filled: false, line: fg, weight: brush },
      ),
    ) - 1;
  clearPolygon();
  refresh();
}
function strokeLayer(kind, pts) {
  const nodes = pts.map(([x, y]) => [
    round((x - width(p) / 2) / 6),
    round((y - 300) / 6),
  ]);
  return layer(kind, fg, 50, 50, 100, 100, { nodes, weight: round(brush / 6) });
}
function emptyLayer() {
  record();
  sel =
    p.layers.push({
      ...strokeLayer('ink', [
        [0, 0],
        [0, 0],
      ]),
      empty: true,
    }) - 1;
  refresh();
  chooseTool('b');
}
function setFill(i, color, target) {
  let l = p.layers[i];
  if (!l || l.locked || l.hidden || l.type === 'image' || l.empty)
    return notify(T('Selecione uma camada editável.'));
  if (l.type === 'part' && modelMap.get(l.model).parts) {
    const svg = vectorMarkup(modelMap.get(l.model), l.index);
    const palette = [
      ...new Set(Array.from(svg.matchAll(colorsRE), (m) => m[2])),
    ];
    const old =
      palette.find((c) => (l.inks[c] || c) === target?.getAttribute('fill')) ||
      palette[0];
    if (!old) return;
    record();
    l.inks[old] = color;
  } else {
    record();
    l.color = color;
  }
  sel = i;
  refresh();
}
async function sampleColor([x, y]) {
  const img = new Image(),
    url = URL.createObjectURL(new Blob([render()], { type: 'image/svg+xml' }));
  const w = width(p);
  try {
    img.src = url;
    await img.decode();
    let c = document.createElement('canvas');
    c.width = c.height = 1;
    const ctx = c.getContext('2d');
    ctx.drawImage(
      img,
      -Math.min(Math.floor(x), Math.ceil(w) - 1),
      -Math.min(Math.floor(y), 599),
      w,
      600,
    );
    const rgba = ctx.getImageData(0, 0, 1, 1).data;
    if (!rgba[3]) return;
    fg =
      '#' +
      [...rgba.slice(0, 3)]
        .map((n) => n.toString(16).padStart(2, '0'))
        .join('');
    $('#inkFront').value = fg;
    notify(fg.toUpperCase());
  } catch {
    notify(T('Imagem inválida ou formato incompatível.'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
function crop(a, b) {
  const w = Math.abs(b[0] - a[0]),
    h = Math.abs(b[1] - a[1]),
    left = Math.min(a[0], b[0]),
    top = Math.min(a[1], b[1]);
  if (shaped(p)) return notify(T('Volte ao pano retangular antes de cortar.'));
  const q = structuredClone(p);
  q.real = { ...q.real, h: precise((realOf().h * h) / 600) };
  q.a = round(h);
  q.b = round(w);
  for (let l of q.layers) {
    l.x = round((l.x * width(p) - left * 100) / w);
    l.y = round((l.y * 600 - top * 100) / h);
    l.w = round(
      l.w *
        (WIDE.has(l.type)
          ? width(p) / w
          : 600 / h),
    );
    l.h = round((l.h * 600) / h);
  }
  try {
    validate(q);
  } catch {
    return notify(T('Corte fora dos limites. Selecione uma área maior.'));
  }
  record();
  clearArea();
  p = q;
  chooseTool('v');
  fit();
  refresh();
}
function addTextAt(pt) {
  const l = layer(
    'text',
    fg,
    round((pt[0] * 100) / width(p)),
    round(pt[1] / 6),
    11,
    11,
    { font: 'Arial', text: T('Texto') },
  );
  record();
  sel = p.layers.push(l) - 1;
  chooseTool('v');
  refresh();
  panel('right');
  const input = $('[data-key=text]');
  input.focus();
  input.select();
}
// One history entry per gesture. Escape rolls back the pending gesture.
stage.onpointerdown = (e) => {
  if (drag || e.button > 1) return;
  stage.focus({ preventScroll: true });
  const grip = e.target.dataset.grip;
  const mode = spaceHeld || pan || e.button === 1 ? 'h' : tool;
  const g = pickLayer(e);
  const free = freeTools.includes(mode),
    start = point(e, ['p', 'u', 'a', 'r'].includes(mode), free);
  if (!inBoard(e) && mode !== 'h' && !grip && mode !== 'v' && mode !== 'f' && !free)
    return;
  if (mode === 'z') {
    scale(e.altKey ? -0.25 : 0.25);
    return;
  }
  if (mode === 'i' || (mode === 'b' && e.altKey)) {
    sampleColor(start);
    return;
  }
  if (mode === 't') {
    e.preventDefault();
    addTextAt(start);
    return;
  }
  if (mode === 'g') {
    if (area) {
      record();
      sel = p.layers.push(strokeLayer('poly', area)) - 1;
      refresh();
      return;
    }
    if (g) setFill(+g.dataset.k, fg, e.target);
    else if (!p.layers.length) {
      record();
      p.layers.push(field(fg));
      sel = 0;
      refresh();
    }
    return;
  }
  if (['p', 'a', 'n', 'r'].includes(mode)) {
    penDown(e, mode, start, g);
    return;
  }
  if (mode === 'v' && g) {
    select(+g.dataset.k);
    $('.layer.selected')?.scrollIntoView({ block: 'nearest' });
  }
  if ((mode === 'e' || mode === 'f') && (!editable() || !artNode()))
    return notify(T('Selecione uma camada editável.'));
  const rect = board.getBoundingClientRect();
  const l = current();
  drag = {
    mode,
    grip,
    start,
    x: e.clientX,
    y: e.clientY,
    dx,
    dy,
    id: e.pointerId,
    before: snapshot(),
    savedBack: [...back],
    savedForward: [...forward],
    copy: e.altKey && mode === 'v',
    pts: [start],
    pan: mode === 'h' || (mode === 'v' && !g),
  };
  stage.setPointerCapture(e.pointerId);
  if (drag.pan) return;
  if (mode === 'f') {
    drag.center = [
      rect.left + (l.x * rect.width) / 100,
      rect.top + (l.y * rect.height) / 100,
    ];
    return;
  }
  if (mode === 'm' || mode === 'l') clearArea();
  if (mode === 'b' || mode === 'e') {
    record(drag.before);
    drag.moved = true;
    if (mode === 'b') {
      const replace = l?.type === 'ink' && l.empty && editable();
      const ink = strokeLayer('ink', [start, start]);
      if (area)
        ink.stencil = area.map(([x, y]) => [
          round((x - width(p) / 2) / 6),
          round((y - 300) / 6),
        ]);
      if (replace) p.layers[sel] = ink;
      else sel = p.layers.push(ink) - 1;
    } else {
      const inv = artNode().transform.baseVal.consolidate().matrix.inverse();
      const cut = {
        matrix: [inv.a, inv.b, inv.c, inv.d, inv.e, inv.f],
        nodes: [start, start],
        weight: brush,
      };
      if (area) cut.stencil = localArea();
      (l.cuts ??= []).push(cut);
    }
    draw();
  }
};
function updateShape(d, pt, constrain) {
  let [x, y] = d.start,
    [x2, y2] = pt;
  if (constrain) {
    const side = Math.min(Math.abs(x2 - x), Math.abs(y2 - y));
    x2 = x + Math.sign(x2 - x) * side;
    y2 = y + Math.sign(y2 - y) * side;
  }
  const l = current();
  l.x = round(((x + x2) * 50) / width(p));
  l.y = round((y + y2) / 12);
  l.w = round(
    Math.max(
      0.1,
      (Math.abs(x2 - x) * 100) /
        (['circle', 'star'].includes(shapeTool) ? 600 : width(p)),
    ),
  );
  l.h = round(Math.max(0.1, Math.abs(y2 - y) / 6));
  l.w = Math.min(5000, l.w);
}
stage.onpointermove = (e) => {
  const d = drag;
  if (!d) {
    if (tool === 'p' && vertices.length)
      drawPen([...vertices, corner(...penPoint(e))]);
    return;
  }
  if (e.pointerId !== d.id) return;
  let x = e.clientX - d.x,
    y = e.clientY - d.y;
  if (d.pan) {
    dx = d.dx + x;
    dy = d.dy + y;
    resize();
    return;
  }
  if (penMove(d, e)) return;
  const pt = point(e, d.mode === 'u', freeTools.includes(d.mode));
  if (d.mode === 'l') {
    if (distance(pt, d.pts.at(-1)) > 0.8) d.pts.push(pt);
    outline(d.pts, true);
    return;
  }
  if (d.mode === 'm' || d.mode === 'c') {
    outline([d.start, pt], false, true);
    return;
  }
  if (d.mode === 'b' || d.mode === 'e') {
    if (distance(d.pts.at(-1), pt) < 0.45) return;
    d.pts.push(pt);
    if (d.mode === 'b') {
      const nodes = current().nodes;
      nodes.push([round((pt[0] - width(p) / 2) / 6), round((pt[1] - 300) / 6)]);
    } else current().cuts.at(-1).nodes = d.pts;
    draw();
    return;
  }
  if (!d.moved && Math.hypot(x, y) < 2) return;
  if (!d.moved) {
    record(d.before);
    d.moved = true;
    if (d.mode === 'u') sel = p.layers.push(layer(shapeTool, fg)) - 1;
    else if (d.copy) sel = p.layers.push(structuredClone(current())) - 1;
  }
  const old = d.before.p.layers[d.before.sel],
    l = current();
  if (d.mode === 'u') updateShape(d, pt, e.shiftKey);
  else if (d.grip) {
    const [cx, cy] = d.center;
    const a = d.x - cx,
      b = d.y - cy,
      u = e.clientX - cx,
      v = e.clientY - cy;
    if (d.grip === 'spin') {
      let angle =
        old.angle + ((Math.atan2(v, u) - Math.atan2(b, a)) * 180) / Math.PI;
      if (e.shiftKey) angle = Math.round(angle / 15) * 15;
      l.angle = round(angle % 360);
    } else {
      const factor = Math.hypot(u, v) / Math.max(0.1, Math.hypot(a, b));
      const free = e.shiftKey && l.type !== 'text';
      l.w = round(
        clamp(old.w * (free ? Math.abs(u / (a || 1)) : factor), 0.1, 5000),
      );
      l.h = round(
        clamp(old.h * (free ? Math.abs(v / (b || 1)) : factor), 0.1, 5000),
      );
    }
  } else {
    if (e.shiftKey) {
      if (Math.abs(x) > Math.abs(y)) y = 0;
      else x = 0;
    }
    const snap = (v) =>
      clamp(grid ? Math.round(v / 5) * 5 : round(v), -5000, 5000);
    l.x = snap(old.x + (x * 100) / board.offsetWidth);
    l.y = snap(old.y + (y * 100) / board.offsetHeight);
  }
  draw();
};
function endGesture(e, cancel = false) {
  const d = drag;
  if (!d || (e && e.pointerId !== d.id)) return;
  drag = null;
  if (stage.hasPointerCapture(d.id)) stage.releasePointerCapture(d.id);
  if (!['p', 'r'].includes(d.mode)) $('#trace')?.remove();
  if (cancel) {
    ({ p, sel } = d.before);
    back = d.savedBack;
    forward = d.savedForward;
    dx = d.dx;
    dy = d.dy;
    refresh();
  } else if (d.mode === 'm' || d.mode === 'l') {
    const pt = point(e);
    if (d.mode === 'l' && d.pts.length > 2) area = d.pts;
    else if (
      d.mode === 'm' &&
      Math.abs(d.start[0] - pt[0]) > 1 &&
      Math.abs(d.start[1] - pt[1]) > 1
    )
      area = boxArea(d.start, pt);
    showArea();
  } else if (d.mode === 'c') {
    const pt = point(e);
    if (Math.abs(d.start[0] - pt[0]) > 3 && Math.abs(d.start[1] - pt[1]) > 3)
      crop(d.start, pt);
  } else if (!penEnd(d) && d.moved) refresh();
}
stage.onpointerup = (e) => {
  if (drag && e.pointerId === drag.id) {
    if (!drag.pan && drag.mode !== 'c') stage.onpointermove(e);
    endGesture(e);
  }
};
stage.onpointercancel = (e) => endGesture(e, true);
stage.onlostpointercapture = (e) => {
  if (drag) endGesture(e, true);
};
stage.addEventListener(
  'wheel',
  (e) => {
    if (!drag && (e.altKey || e.ctrlKey || e.metaKey || tool === 'z')) {
      e.preventDefault();
      scale(e.deltaY < 0 ? 0.1 : -0.1);
    }
  },
  { passive: false },
);
function cancelPending() {
  if (drag) {
    endGesture(null, true);
    return;
  }
  if (tool === 'f') {
    cancelTransform();
    return;
  }
  if (vertices.length) clearPolygon();
  else if (area) clearArea();
  else chooseTool('v');
}
function pasteLayer() {
  if (!copied) return;
  record();
  const clone = structuredClone(copied);
  clone.locked = false;
  sel = p.layers.push(clone) - 1;
  refresh();
}
function deselect() {
  if (area) {
    clearArea();
    return;
  }
  chooseTool('v');
  sel = -1;
  inspector();
}
function shortcutKey(e) {
  // Physical letter keys also work with Cyrillic and Arabic keyboard layouts.
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase();
  return (
    {
      BracketLeft: '[',
      BracketRight: ']',
      Equal: '=',
      Minus: '-',
      Quote: "'",
      NumpadAdd: '=',
      NumpadSubtract: '-',
    }[e.code] || e.key.toLowerCase()
  );
}
function shortcut(e) {
  const k = shortcutKey(e),
    ctrl = e.ctrlKey || e.metaKey;
  if (k === 'escape') {
    cancelPending();
    return true;
  }
  if (drag) return false;
  if (k === '?' || (e.code === 'Slash' && e.shiftKey)) {
    shortcutGuide();
    return true;
  }
  if (k === ' ' && !ctrl && !e.altKey) {
    if (!spaceHeld) {
      spaceHeld = true;
      syncRail();
    }
    return true;
  }
  if (ctrl) {
    if (
      ['j', 'n', 'd', 'x', 'v', 'z', 'y', '[', ']', 'o'].includes(k) &&
      tool === 'f'
    )
      chooseTool('v');
    if (k === 'z' || k === 'y') {
      if (vertices.length && k === 'z' && !e.shiftKey) {
        vertices.pop();
        drawPen(vertices);
      } else if (k === 'y' || e.shiftKey) travel(forward, back);
      else travel(back, forward);
    } else if (k === 's') {
      if (e.shiftKey || e.altKey) exportsUI();
      else save();
    } else if (k === 'o') $('#open').click();
    else if (k === 'n') {
      if (e.shiftKey) emptyLayer();
      else loadProject(templates[1]);
    } else if (k === 'a') {
      area = boxArea([0, 0], [width(p), 600]);
      showArea();
    } else if (k === 'j') {
      if (area && editable()) {
        const clone = copyArea();
        record();
        sel = p.layers.push(clone) - 1;
        clearArea();
        refresh();
      } else duplicate();
    } else if (k === 't') chooseTool('f');
    else if (k === 'd') deselect();
    else if (k === 'v') {
      clearArea();
      pasteLayer();
    } else if ((k === 'c' || k === 'x') && current()) {
      if (k === 'x' && current().locked) return true;
      copied = area && editable() ? copyArea() : structuredClone(current());
      notify(T('Camada copiada'));
      if (k === 'x') {
        if (area) eraseArea();
        else removeLayer();
      }
    } else if (k === '[' || k === ']') {
      const n = k === '[' ? -1 : 1;
      move(e.shiftKey ? (n === 1 ? p.layers.length - 1 : 0) - sel : n);
    } else if (k === '0') fit();
    else if (k === '=' || k === '+' || k === '-') scale(k === '-' ? -0.1 : 0.1);
    else if (k === "'") toggleGrid();
    else if (k === 'backspace' || k === 'delete') setFill(sel, bgInk);
    else return false;
    return true;
  }
  if (e.altKey) {
    if (k === 'backspace' || k === 'delete') {
      setFill(sel, fg);
      return true;
    }
    return false;
  }
  if (k === 'enter' && tool === 'f') {
    chooseTool('v');
    return true;
  }
  if (k === 'enter' && tool === 'p') {
    finishPolygon();
    return true;
  }
  if (k === 'backspace' && vertices.length) {
    vertices.pop();
    drawPen(vertices);
    return true;
  }
  if ((k === 'delete' || k === 'backspace') && tool === 'a' && nodeSel.size) {
    deleteNodes();
    return true;
  }
  if (k === 'delete' || k === 'backspace') {
    if (area) eraseArea();
    else {
      chooseTool('v');
      removeLayer();
    }
    return true;
  }
  if (k === 'x' || k === 'd') {
    swapColors(k === 'd');
    return true;
  }
  if (k === '[' || k === ']') {
    brush = clamp(brush + (k === ']' ? 1 : -1) * (brush > 20 ? 5 : 1), 1, 200);
    syncRail();
    return true;
  }
  if (k.startsWith('arrow') && tool === 'a' && nodeSel.size) {
    nudgeNodes(k, e.shiftKey ? 10 : 1);
    return true;
  }
  if (k.startsWith('arrow') && editable()) {
    let axis = k === 'arrowup' || k === 'arrowdown' ? 'y' : 'x';
    let delta =
      (k === 'arrowup' || k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 10 : 1);
    record();
    current()[axis] = clamp(
      current()[axis] + (delta * 100) / (axis === 'x' ? width(p) : 600),
      -5000,
      5000,
    );
    refresh();
    return true;
  }
  if (/^[0-9]$/.test(k) && editable()) {
    record();
    current().alpha = (+k || 10) * 10;
    refresh();
    return true;
  }
  if (k === 'r' && e.shiftKey) {
    workshop();
    return true;
  }
  if (Object.hasOwn(toolDefs, k)) {
    if (k === 'u' && e.shiftKey) {
      const shapes = [
        'rect',
        'circle',
        'triangle',
        'diamond',
        'star',
        'chevron',
      ];
      shapeTool = shapes[(shapes.indexOf(shapeTool) + 1) % shapes.length];
    }
    chooseTool(k);
    return true;
  }
  return false;
}
document.onkeydown = (e) => {
  if (modal.open || e.isComposing || e.defaultPrevented) return;
  if (e.target.closest('input,textarea,select,[contenteditable=true]')) {
    if (
      e.key === 'Escape' ||
      (e.key === 'Enter' &&
        e.target.matches('[data-key=text],#name,.layerName input'))
    )
      e.target.blur();
    return;
  }
  if (
    e.key === ' ' &&
    e.target.matches('button:focus-visible') &&
    !e.target.closest('#rail,.float')
  )
    return;
  if (shortcut(e)) e.preventDefault();
};
function releaseSpace() {
  if (spaceHeld) {
    spaceHeld = false;
    syncRail();
  }
}
for (const selector of ['#language', '#ratio'])
  $(selector).addEventListener('change', (e) => e.target.blur());
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') releaseSpace();
});
window.addEventListener('blur', () => {
  releaseSpace();
  if (drag) endGesture(null, true);
});
document.addEventListener(
  'click',
  (e) => {
    if (
      tool === 'f' &&
      !e.target.closest('#stage,#rail,#contextBar,.float,#props,dialog')
    )
      chooseTool('v');
    if (vertices.length && !e.target.closest('#stage,#contextBar,.float,#rail .swatches'))
      clearPolygon();
  },
  true,
);
let area = null;
function boxArea([x, y], [xx, yy]) {
  return [
    [x, y],
    [xx, y],
    [xx, yy],
    [x, yy],
  ];
}
function clearArea() {
  area = null;
  $('#area')?.remove();
}
function showArea() {
  $('#area')?.remove();
  if (!area) return;
  const path = pathData(area) + 'Z';
  board.insertAdjacentHTML(
    'beforeend',
    '<svg id="area" viewBox="0 0 ' +
      width(p) +
      ' 600" fill="none"><path d="' +
      path +
      '" stroke="white"/><path d="' +
      path +
      '" stroke="#171720" stroke-dasharray="5 5"/></svg>',
  );
}
function localArea() {
  const m = artNode().transform.baseVal.consolidate().matrix.inverse();
  return area.map(([x, y]) => {
    const pt = new DOMPoint(x, y).matrixTransform(m);
    return [round(pt.x), round(pt.y)];
  });
}
function copyArea() {
  const clone = structuredClone(current());
  const region = localArea();
  if (clone.stencil) {
    // Preserve the previous clip by erasing the exterior of the new selection.
    const outside = [
      [-10000, -10000],
      [10000, -10000],
      [10000, 10000],
      [-10000, 10000],
      [-10000, -10000],
      ...region,
      region[0],
    ];
    (clone.cuts ??= []).push({
      weight: 0.001,
      matrix: [1, 0, 0, 1, 0, 0],
      nodes: outside,
      solid: true,
      even: true,
    });
  } else clone.stencil = region;
  return clone;
}
function eraseArea() {
  if (!editable() || !artNode()) return;
  record();
  (current().cuts ??= []).push({
    weight: 0.001,
    matrix: [1, 0, 0, 1, 0, 0],
    nodes: localArea(),
    solid: true,
  });
  refresh();
}
