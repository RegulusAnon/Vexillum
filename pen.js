'use strict';
// Curve tools: pen, node editor, pencil and tape measure. Canvas units throughout.
let nodeSel = new Set(),
  tape = null;
const pixel = () => 600 / Math.max(1, board.offsetHeight);
const nodeKey = (s, i) => s + ',' + i;
const isPath = () => editable() && current().type === 'path';

function overlay(id, body, stroke = '#8f7bff') {
  $('#' + id)?.remove();
  if (!body) return;
  board.insertAdjacentHTML(
    'beforeend',
    '<svg id="' +
      id +
      '" class="overlay" viewBox="0 0 ' +
      width(p) +
      ' 600" fill="none" stroke="' +
      stroke +
      '" stroke-width="' +
      1.6 * pixel() +
      '">' +
      body +
      '</svg>',
  );
}
const dot = (x, y, r, extra = '') =>
  '<circle cx="' + round(x) + '" cy="' + round(y) + '" r="' + r + '" ' + extra + '/>';
const seg = (a, b, c, d) =>
  '<path d="M' + [a, b].map(round).join(' ') + 'L' + [c, d].map(round).join(' ') + '"/>';

// Pen -----------------------------------------------------------------------
function penPoint(e) {
  let q = point(e, true, true);
  const last = vertices.at(-1);
  if (e.shiftKey && last) {
    const a =
        (Math.round(Math.atan2(q[1] - last[1], q[0] - last[0]) / (Math.PI / 12)) *
          Math.PI) /
        12,
      r = distance(last, q);
    q = [last[0] + Math.cos(a) * r, last[1] + Math.sin(a) * r];
  }
  return q;
}
function drawPen(nodes) {
  const u = pixel();
  if (!nodes.length) return overlay('trace', '');
  const last = vertices.at(-1);
  overlay(
    'trace',
    '<path fill="#7560ee2a" d="' +
      subPath({ closed: false, nodes }) +
      '"/>' +
      (last && !straight(last, corner(last[0], last[1]))
        ? seg(last[2], last[3], last[4], last[5]) +
          dot(last[2], last[3], 3 * u, 'fill="#fff"') +
          dot(last[4], last[5], 3 * u, 'fill="#fff"')
        : '') +
      vertices
        .map((n, i) => dot(n[0], n[1], (i ? 3.4 : 5) * u, 'fill="#fff"'))
        .join(''),
  );
}
function gesture(e, mode, extra) {
  drag = {
    mode,
    x: e.clientX,
    y: e.clientY,
    dx,
    dy,
    id: e.pointerId,
    before: snapshot(),
    savedBack: [...back],
    savedForward: [...forward],
    ...extra,
  };
  stage.setPointerCapture(e.pointerId);
}
function penDown(e, mode, start, g) {
  if (mode === 'p') {
    if (vertices.length >= 3 && distance(vertices[0], start) / pixel() < 10) {
      finishPolygon();
      return;
    }
    vertices.push(corner(...penPoint(e)));
    drawPen(vertices);
    gesture(e, 'p');
  } else if (mode === 'n') gesture(e, 'n', { pts: [start] });
  else if (mode === 'r') {
    tape = [start, start];
    gesture(e, 'r');
  } else nodeDown(e, start, g);
}
function penMove(d, e) {
  if (d.mode === 'p') {
    const q = point(e, true, true),
      n = vertices.at(-1);
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) {
      [n[4], n[5]] = q;
      [n[2], n[3]] = [2 * n[0] - q[0], 2 * n[1] - q[1]];
    }
    drawPen(vertices);
  } else if (d.mode === 'n') {
    const q = point(e, false, true);
    if (distance(q, d.pts.at(-1)) > 0.8 * pixel()) d.pts.push(q);
    overlay(
      'trace',
      '<path d="' + pathData(d.pts.length > 1 ? d.pts : [d.pts[0], d.pts[0]]) + '"/>',
    );
  } else if (d.mode === 'r') {
    let q = point(e, true, true);
    if (e.shiftKey)
      q =
        Math.abs(q[0] - tape[0][0]) > Math.abs(q[1] - tape[0][1])
          ? [q[0], tape[0][1]]
          : [tape[0][0], q[1]];
    tape[1] = q;
    drawTape();
  } else if (d.mode === 'a') nodeMove(d, e);
  else return false;
  return true;
}
function penEnd(d) {
  if (d.mode === 'n') {
    finishPencil(d.pts);
    return true;
  }
  if (d.mode === 'a') {
    if (d.box) {
      const [a, b] = d.box;
      nodeSel = new Set(d.keep);
      eachNode((n, k) => {
        if (
          n[0] >= Math.min(a[0], b[0]) &&
          n[0] <= Math.max(a[0], b[0]) &&
          n[1] >= Math.min(a[1], b[1]) &&
          n[1] <= Math.max(a[1], b[1])
        )
          nodeSel.add(k);
      });
      syncNodes();
      syncRail();
    } else if (d.moved) {
      fitPath(current());
      refresh();
    }
    return true;
  }
  return d.mode === 'p' || d.mode === 'r';
}
function finishPencil(pts) {
  if (pts.length < 3) return;
  const u = pixel(),
    closed =
      distance(pts[0], pts.at(-1)) < 14 * u &&
      pts.some((q) => distance(q, pts[0]) > 24 * u);
  const slim = (closed ? thinRing : thin)(pts, 1.6 * u);
  if (slim.length < 2) return;
  record();
  sel =
    p.layers.push(
      pathLayer(
        [{ closed: closed && slim.length > 2, nodes: smoothNodes(slim, closed && slim.length > 2) }],
        closed
          ? { color: fg }
          : { color: fg, filled: false, line: fg, weight: brush, join: 'round' },
      ),
    ) - 1;
  refresh();
}

// Nodes ---------------------------------------------------------------------
function canvasSubs(l = current()) {
  const m = layerMatrix(l, width(p));
  return l.subs.map((s) => ({
    closed: s.closed,
    nodes: s.nodes.map((n) => mapNode(m, n)),
  }));
}
function storeSubs(subs, l = current()) {
  const inv = invert(layerMatrix(l, width(p)));
  l.subs = subs.map((s) => ({
    closed: s.closed,
    nodes: s.nodes.map((n) => mapNode(inv, n)),
  }));
}
function eachNode(fn, subs = canvasSubs()) {
  subs.forEach((s, a) => s.nodes.forEach((n, i) => fn(n, nodeKey(a, i), s, i)));
  return subs;
}
function syncNodes() {
  if (tool !== 'a' || !isPath()) return overlay('nodes', '');
  const u = pixel(),
    subs = canvasSubs();
  let marks = '',
    arms = '';
  eachNode((n, k) => {
    const on = nodeSel.has(k);
    if (on)
      for (const h of [2, 4])
        if (n[h] !== n[0] || n[h + 1] !== n[1])
          arms +=
            seg(n[0], n[1], n[h], n[h + 1]) +
            dot(n[h], n[h + 1], 3.6 * u, 'fill="#ffcb59"');
    marks +=
      '<rect x="' +
      round(n[0] - 4 * u) +
      '" y="' +
      round(n[1] - 4 * u) +
      '" width="' +
      8 * u +
      '" height="' +
      8 * u +
      '" fill="' +
      (on ? '#7158ed' : '#fff') +
      '"/>';
  }, subs);
  overlay('nodes', '<path d="' + curvePath(subs) + '"/>' + arms + marks);
}
function nodeDown(e, start, g) {
  const raw = point(e, false, true),
    reach = 9 * pixel();
  if (isPath()) {
    let hit = null;
    // Handles of selected nodes come first, then anchors.
    eachNode((n, k, s, i) => {
      if (!nodeSel.has(k)) return;
      for (const h of [2, 4])
        if (
          (n[h] !== n[0] || n[h + 1] !== n[1]) &&
          distance([n[h], n[h + 1]], raw) < reach
        )
          hit = { k, h };
    });
    if (!hit) {
      let near = reach;
      eachNode((n, k) => {
        const r = distance(n, raw);
        if (r < near) {
          near = r;
          hit = { k };
        }
      });
    }
    if (hit) {
      const again = e.timeStamp - (nodeDown.at || 0) < 350 && nodeDown.key === hit.k;
      nodeDown.at = e.timeStamp;
      nodeDown.key = hit.k;
      if (again && !hit.h) {
        nodeSel = new Set([hit.k]);
        curveNodes();
        return;
      }
      if (!hit.h) {
        if (e.shiftKey) {
          nodeSel.has(hit.k) ? nodeSel.delete(hit.k) : nodeSel.add(hit.k);
        } else if (!nodeSel.has(hit.k)) nodeSel = new Set([hit.k]);
      }
      gesture(e, 'a', { hit, from: raw, subs: canvasSubs(), pull: e.altKey && !hit.h });
      syncNodes();
      syncRail();
      return;
    }
    const place = nearestSegment(raw);
    const twice = e.timeStamp - (nodeDown.at || 0) < 350 && nodeDown.key === 'line';
    nodeDown.at = e.timeStamp;
    nodeDown.key = place.d < reach ? 'line' : '';
    if (place.d < reach) {
      if (twice) splitSegment(place);
      return;
    }
  }
  if (g && +g.dataset.k !== sel) {
    nodeSel.clear();
    select(+g.dataset.k);
    syncRail();
    return;
  }
  if (isPath())
    gesture(e, 'a', { box: [raw, raw], keep: e.shiftKey ? [...nodeSel] : [] });
}
function nodeMove(d, e) {
  const raw = point(e, false, true);
  if (d.box) {
    d.box[1] = raw;
    outline(d.box, false, true);
    return;
  }
  if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 2) return;
  if (!d.moved) {
    record(d.before);
    d.moved = true;
  }
  const subs = structuredClone(d.subs),
    find = (k) => {
      const [a, i] = k.split(',').map(Number);
      return subs[a].nodes[i];
    },
    n = find(d.hit.k);
  if (d.hit.h || d.pull) {
    const h = d.hit.h || 4,
      o = 6 - h,
      q = point(e, true, true);
    const smooth =
      d.pull ||
      (!e.altKey &&
        Math.abs(
          (n[h] - n[0]) * (n[o + 1] - n[1]) - (n[h + 1] - n[1]) * (n[o] - n[0]),
        ) <
          0.02 *
            (Math.hypot(n[h] - n[0], n[h + 1] - n[1]) *
              Math.hypot(n[o] - n[0], n[o + 1] - n[1]) +
              1e-6));
    const len = d.pull ? distance(n, q) : Math.hypot(n[o] - n[0], n[o + 1] - n[1]),
      r = distance(n, q) || 1;
    if (smooth && len) {
      n[o] = n[0] - ((q[0] - n[0]) * len) / r;
      n[o + 1] = n[1] - ((q[1] - n[1]) * len) / r;
    }
    [n[h], n[h + 1]] = q;
  } else {
    let mx = raw[0] - d.from[0],
      my = raw[1] - d.from[1];
    if (grid) {
      const q = point(e, true, true);
      mx = q[0] - n[0];
      my = q[1] - n[1];
    }
    if (e.shiftKey) Math.abs(mx) > Math.abs(my) ? (my = 0) : (mx = 0);
    shiftNodes(subs, mx, my);
  }
  // Keep the original frame while dragging. fitPath runs once at the end.
  const l = current();
  Object.assign(l, structuredClone(d.before.p.layers[sel]));
  storeSubs(subs, l);
  draw();
}
function shiftNodes(subs, mx, my) {
  eachNode((n, k) => {
    if (nodeSel.has(k))
      for (let i = 0; i < 6; i += 2) {
        n[i] += mx;
        n[i + 1] += my;
      }
  }, subs);
}
function editNodes(fn) {
  if (!isPath()) return;
  record();
  const subs = canvasSubs();
  fn(subs);
  storeSubs(subs);
  fitPath(current());
  refresh();
  syncRail();
}
function nudgeNodes(key, step) {
  editNodes((subs) =>
    shiftNodes(
      subs,
      key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0,
      key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0,
    ),
  );
}
function curveNodes() {
  editNodes((subs) =>
    eachNode((n, k, s, i) => {
      if (!nodeSel.has(k)) return;
      const round = !straight(n, corner(n[0], n[1]));
      if (round) {
        n[2] = n[4] = n[0];
        n[3] = n[5] = n[1];
        return;
      }
      const c = s.nodes.length,
        a = s.closed ? s.nodes[(i + c - 1) % c] : s.nodes[Math.max(0, i - 1)],
        b = s.closed ? s.nodes[(i + 1) % c] : s.nodes[Math.min(c - 1, i + 1)],
        len = distance(a, b) || 1,
        ux = (b[0] - a[0]) / len,
        uy = (b[1] - a[1]) / len;
      n[2] = n[0] - (ux * distance(a, n)) / 3;
      n[3] = n[1] - (uy * distance(a, n)) / 3;
      n[4] = n[0] + (ux * distance(b, n)) / 3;
      n[5] = n[1] + (uy * distance(b, n)) / 3;
    }, subs),
  );
}
function deleteNodes() {
  if (!isPath()) return;
  const left = canvasSubs()
    .map((s, a) => ({
      closed: s.closed,
      nodes: s.nodes.filter((_, i) => !nodeSel.has(nodeKey(a, i))),
    }))
    .map((s) => ({ ...s, closed: s.closed && s.nodes.length > 2 }))
    .filter((s) => s.nodes.length > 1);
  nodeSel.clear();
  if (!left.length) {
    removeLayer();
    return;
  }
  editNodes((subs) => subs.splice(0, subs.length, ...left));
}
function toggleClosed() {
  const parts = new Set([...nodeSel].map((k) => +k.split(',')[0]));
  editNodes((subs) =>
    subs.forEach((s, a) => {
      if (s.nodes.length > 2 && (!parts.size || parts.has(a))) s.closed = !s.closed;
    }),
  );
}
function nearestSegment(q) {
  let best = { d: Infinity };
  canvasSubs().forEach((s, a) => {
    const n = s.nodes;
    for (let i = 0; i < (s.closed ? n.length : n.length - 1); i++) {
      const b = n[(i + 1) % n.length];
      for (let k = 0; k <= 48; k++) {
        const d = distance(cubicAt(n[i], b, k / 48), q);
        if (d < best.d) best = { d, a, i, t: k / 48 };
      }
    }
  });
  return best;
}
function splitSegment({ a, i, t }) {
  t = clamp(t, 0.02, 0.98);
  editNodes((subs) => {
    const n = subs[a].nodes,
      A = n[i],
      B = n[(i + 1) % n.length],
      mix = (x, y, X, Y) => [x + (X - x) * t, y + (Y - y) * t];
    if (straight(A, B)) n.splice(i + 1, 0, corner(...mix(A[0], A[1], B[0], B[1])));
    else {
      const q0 = mix(A[0], A[1], A[4], A[5]),
        q1 = mix(A[4], A[5], B[2], B[3]),
        q2 = mix(B[2], B[3], B[0], B[1]),
        r0 = mix(...q0, ...q1),
        r1 = mix(...q1, ...q2),
        c = mix(...r0, ...r1);
      [A[4], A[5]] = q0;
      [B[2], B[3]] = q2;
      n.splice(i + 1, 0, [...c, ...r0, ...r1]);
    }
    nodeSel = new Set([nodeKey(a, i + 1)]);
  });
}
function penBar() {
  if (tool === 'n') return '<span>' + T('Termine perto do início para fechar a forma') + '</span>';
  if (tool === 'r')
    return (
      '<span id="tapeText">' + T('Arraste para medir no tamanho real') + '</span>'
    );
  if (tool !== 'a') return '';
  if (!isPath())
    return (
      '<span>' +
      T(editable() ? 'Esta camada ainda não é uma curva' : 'Selecione uma camada') +
      '</span>' +
      (editable()
        ? '<button class="border" onclick="convertLayer()">' +
          T('Converter em curvas') +
          '</button>'
        : '')
    );
  const off = nodeSel.size ? '' : ' disabled';
  return (
    '<span>' +
    T('Duplo clique na linha cria um nó') +
    '</span><button onclick="curveNodes()"' +
    off +
    '>' +
    T('Canto ou curva') +
    '</button><button onclick="deleteNodes()"' +
    off +
    '>' +
    T('Excluir nó') +
    '</button><button onclick="toggleClosed()">' +
    T('Abrir ou fechar') +
    '</button>'
  );
}

// Tape measure ----------------------------------------------------------------
function clearRuler() {
  tape = null;
  if (tool === 'r') $('#trace')?.remove();
}
function drawTape() {
  if (!tape) return;
  const [a, b] = tape,
    u = pixel(),
    k = realOf().h / 600,
    len = distance(a, b);
  const nx = len ? (-(b[1] - a[1]) / len) * 7 * u : 0,
    ny = len ? ((b[0] - a[0]) / len) * 7 * u : 0;
  overlay(
    'trace',
    seg(...a, ...b) +
      seg(a[0] - nx, a[1] - ny, a[0] + nx, a[1] + ny) +
      seg(b[0] - nx, b[1] - ny, b[0] + nx, b[1] + ny),
    '#e8386d',
  );
  const text = $('#tapeText');
  if (text)
    text.innerHTML =
      '<bdi dir="ltr"><b>' +
      measure(len * k) +
      '</b> · ↔ ' +
      measure(Math.abs(b[0] - a[0]) * k) +
      ' · ↕ ' +
      measure(Math.abs(b[1] - a[1]) * k) +
      ' · ' +
      round((Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI).toFixed(1) +
      '°</bdi>';
}

// Properties shared by every layer --------------------------------------------
function localBox(l) {
  if (l.type !== 'ink' && l.type !== 'poly') return { x: 0, y: 0, w: 100, h: 100 };
  const xs = l.nodes.map((n) => n[0]),
    ys = l.nodes.map((n) => n[1]),
    x0 = Math.min(...xs),
    y0 = Math.min(...ys),
    w = Math.max(0.01, Math.max(...xs) - x0),
    h = Math.max(0.01, Math.max(...ys) - y0);
  return { x: x0 + w / 2, y: y0 + h / 2, w, h };
}
function realBox(l) {
  const k = realOf().h / 600,
    b = localBox(l),
    f = layerFrame(l, width(p)),
    [x, y] = apply(layerMatrix(l, width(p)), b.x, b.y);
  return {
    x: x * k,
    y: y * k,
    w: Math.abs(f.sx) * b.w * k,
    h: Math.abs(f.sy) * b.h * k,
  };
}
function setReal(input) {
  const v = +input.value * units[realOf().unit],
    key = input.dataset.real,
    l = current();
  if (!l || !Number.isFinite(v) || ('wh'.includes(key) && v <= 0)) return refresh();
  const old = realBox(l)[key];
  record();
  if (key === 'x') l.x += (100 * (v - old)) / realWidth();
  else if (key === 'y') l.y += (100 * (v - old)) / realOf().h;
  else {
    l[key] = clamp((l[key] * v) / old, 0.1, 5000);
    if (l.type === 'text') l.w = l.h = l[key];
  }
  for (const k of ['x', 'y']) l[k] = clamp(l[k], -5000, 5000);
  refresh();
}
function flip(axis) {
  record();
  const l = current();
  l[axis] = !l[axis];
  if (l.angle) l.angle = -l.angle;
  refresh();
}
function setOption(k, v) {
  record();
  current()[k] = v;
  refresh();
}
function customFont(input) {
  const v = input.value.trim();
  if (!v) return;
  if (!fontName.test(v)) return notify(T('Nome de fonte inválido.'));
  setOption('font', v);
}
function studioProps(l) {
  const b = realBox(l),
    r = realOf(),
    cell = (k, label) =>
      '<label>' +
      T(label) +
      ' (' +
      r.unit +
      ')<input type="number" step="any" data-real="' +
      k +
      '" value="' +
      +(b[k] / units[r.unit]).toFixed(3) +
      '" onchange="setReal(this)"></label>';
  let html = '';
  if (l.type === 'path')
    html +=
      '<label class="check"><input type="checkbox" ' +
      (l.filled ? 'checked' : '') +
      ' onchange="setOption(\'filled\',this.checked)">' +
      T('Preencher') +
      '</label><label class="check"><input type="checkbox" ' +
      (l.line ? 'checked' : '') +
      ' onchange="setOption(\'line\',this.checked?fg:\'\')">' +
      T('Contorno') +
      '</label>' +
      (l.line
        ? '<div class="pairs"><label>' +
          T('Cor do contorno') +
          '<input type="color" class="wide" data-key="line" value="' +
          l.line +
          '"></label><label>' +
          T('Espessura') +
          ' (mm)<input type="number" step="any" min="0" value="' +
          +((l.weight * r.h) / 600).toFixed(2) +
          '" onchange="+this.value>0&&setOption(\'weight\',clamp(+(this.value*600/realOf().h).toFixed(4),.0001,5000))"></label></div><label class="check"><input type="checkbox" ' +
          (l.join === 'round' ? 'checked' : '') +
          ' onchange="setOption(\'join\',this.checked?\'round\':\'miter\')">' +
          T('Cantos arredondados') +
          '</label>'
        : '');
  if (l.type === 'text')
    html +=
      '<label>' +
      T('Outra fonte instalada') +
      '<input maxlength="60" placeholder="' +
      esc(l.font) +
      '" onchange="customFont(this)"></label>';
  html +=
    '<h3>' +
    T('Medidas reais') +
    '</h3><div class="pairs">' +
    cell('x', 'Centro X') +
    cell('y', 'Centro Y') +
    (l.type === 'text' ? '' : cell('w', 'Largura')) +
    cell('h', l.type === 'text' ? 'Corpo' : 'Altura') +
    '</div><div class="pairs"><button class="border" onclick="flip(\'fx\')">⇋ ' +
    T('Espelhar') +
    '</button><button class="border" onclick="flip(\'fy\')">⥮ ' +
    T('Inverter') +
    '</button></div>' +
    (l.type === 'path'
      ? '<button class="border wide" onclick="chooseTool(\'a\')">' +
        T('Editar nós') +
        '</button>' +
        (l.subs.every((s) => s.closed)
          ? '<button class="border wide" onclick="clothFromLayer()">' +
            T('Usar como formato do pano') +
            '</button>'
          : '')
      : '<button class="border wide" onclick="convertLayer()">' +
        T('Converter em curvas') +
        '</button>');
  $('#props').insertAdjacentHTML('beforeend', html);
}
