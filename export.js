'use strict';
function filename() {
  return (
    T('Bandeira') +
    '_' +
    (p.name.replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') ||
      T('Personalizada'))
  );
}
function download(blob, name) {
  let a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function save() {
  download(
    new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }),
    filename() + '.json',
  );
  remember();
}
async function copyText(s) {
  try {
    await navigator.clipboard.writeText(s);
    notify(T('Copiado!'));
  } catch {
    let area = document.createElement('textarea');
    modal.append(area);
    area.value = s;
    area.select();
    if (document.execCommand('copy')) {
      area.remove();
      notify(T('Copiado!'));
    } else notify(T('Use Ctrl+C para copiar.'));
  }
}
function preview() {
  show(
    T('Prévia da bandeira'),
    render() +
      '<p>' +
      esc(p.name) +
      ' · ' +
      p.a +
      ':' +
      p.b +
      '</p><button class="wide border" onclick="copyText(render())">' +
      T('Copiar SVG') +
      '</button>',
  );
}
function wiki() {
  show(
    'Wikibox',
    '<div style="background:#f8f9fa;color:#202122;padding:14px;border:1px solid #aaa;font:14px Arial;text-align:center"><div style="background:#d8e5ef;padding:8px;font-size:16px;font-weight:bold">' +
      esc(p.name) +
      '</div><div style="width:42%;margin:12px auto 4px;border:1px solid #bbb;line-height:0">' +
      render() +
      '</div>' +
      T('Bandeira') +
      '<hr><div style="display:flex;align-items:center;gap:15px"><strong style="font-size:14px;letter-spacing:0">' +
      T('País') +
      '</strong><span style="width:' +
      Math.min(23, (15 * p.b) / p.a) +
      'px;line-height:0;border:1px solid #aaa">' +
      render() +
      '</span>' +
      esc(p.name) +
      '</div></div><p>' +
      T(
        'Envie o SVG ao repositório da wiki antes de usar o código. O parâmetro depende da predefinição.',
      ) +
      '</p><label>' +
      T('Nome do arquivo') +
      '<input id="wikiName" value="' +
      esc(filename()) +
      '.svg"></label><label>' +
      T('Formato') +
      '<select id="wikiType"><option>Infobox · 23 × 15 px</option><option>' +
      T('Miniatura · thumb') +
      '</option><option>' +
      T('Imagem da bandeira') +
      '</option></select></label><textarea readonly rows="3" id="code"></textarea><button class="primary wide" onclick="copyText($(\'#code\').value)">' +
      T('Copiar código Wikibox') +
      '</button>',
  );
  function update() {
    let name =
      $('#wikiName')
        .value.replace(/[\[\]|{}<>\n]/g, '')
        .trim() || filename() + '.svg';
    $('#code').value = [
      '|flag = [[File:' + name + '|23x15px|border]]',
      '[[File:' + name + '|thumb|' + T('Bandeira') + ']]',
      '|image_flag = ' + name,
    ][$('#wikiType').selectedIndex];
  }
  $('#wikiName').oninput = $('#wikiType').onchange = update;
  update();
}
const formats = [
  ['SVG vetorial', 'svg', 0],
  ...[512, 1024, 2048, 4096].map((n) => ['PNG · ' + n + ' px', 'png', n]),
  ...[512, 1024, 2048, 4096].map((n) => ['JPG · ' + n + ' px', 'jpg', n]),
  ['Discord · 128 × 128', 'png', 128, 'Discord'],
  ['Discord · 256 × 256', 'png', 256, 'Discord'],
  ['Twitter/X · 1024 × 1024', 'png', 1024, 'X'],
  ['iOS / Android · 512 × 512', 'png', 512, 'Sticker'],
];
function dims(f) {
  let n = f[2],
    r = p.b / p.a;
  return f[3]
    ? [n, n]
    : r >= 1
      ? [n, Math.round(n / r)]
      : [Math.round(n * r), n];
}
async function raster(f, bg) {
  let [w, h] = dims(f),
    c = document.createElement('canvas'),
    img = new Image();
  c.width = w;
  c.height = h;
  let ctx = c.getContext('2d'),
    url = URL.createObjectURL(new Blob([render()], { type: 'image/svg+xml' }));
  try {
    img.src = url;
    await img.decode();
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }
    let r = p.b / p.a,
      W = f[3] ? Math.min(w, h * r) : w,
      H = f[3] ? Math.min(h, w / r) : h;
    ctx.drawImage(img, (w - W) / 2, (h - H) / 2, W, H);
    return await new Promise((ok, fail) =>
      c.toBlob(
        (b) => (b ? ok(b) : fail(Error())),
        f[1] === 'jpg' ? 'image/jpeg' : 'image/png',
        0.97,
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
    c.width = 0;
  }
}
function make(f, bg) {
  return f[1] === 'svg'
    ? new Blob([render(p, false, bg)], { type: 'image/svg+xml' })
    : raster(f, bg);
}
function size(blob) {
  return blob.size < 1024
    ? blob.size + ' B'
    : blob.size < 1048576
      ? (blob.size / 1024).toFixed(1) + ' KB'
      : (blob.size / 1048576).toFixed(2) + ' MB';
}
function outName(f, bg) {
  return (
    filename() +
    (f[3] ? '_' + f[3] : '') +
    (f[2] ? '_' + f[2] : '') +
    (bg && f[1] !== 'jpg' ? '_' + T('Fundo').toLowerCase() : '') +
    '.' +
    f[1]
  );
}
function exportsUI() {
  show(
    T('Exportar bandeira'),
    '<button class="border wide" onclick="workshop(\'files\')">' +
      T('Imprimir ou costurar em tamanho real') +
      '</button><div style="height:150px;display:grid;place-items:center;background:var(--bg);overflow:hidden;border-radius:9px"><div id="mini" style="line-height:0"></div></div><p id="size"></p><label>' +
      T('Formato e resolução') +
      '<select id="format">' +
      formats.map((f) => '<option>' + T(f[0]) + '</option>').join('') +
      '</select></label><div class="row"><label style="flex:1">' +
      T('Fundo') +
      '<select id="background"><option>' +
      T('Transparente') +
      '</option><option>' +
      T('Sólido') +
      '</option></select></label><input aria-label="' +
      T('Cor de fundo') +
      '" type="color" id="bg" value="#ffffff"></div><small>' +
      T('Para remover o campo de cor, oculte a camada correspondente.') +
      '</small><button class="wide primary" id="single">' +
      T('Baixar arquivo') +
      '</button><button class="wide border" id="batch">' +
      T('Baixar todos os formatos (.zip)') +
      '</button><button class="wide" id="copySvg">' +
      T('Copiar SVG') +
      '</button>',
  );
  let token = 0,
    one = $('#single'),
    batch = $('#batch'),
    info = $('#size'),
    fmt = $('#format'),
    bg = $('#bg'),
    mode = $('#background'),
    mini = $('#mini');
  async function update() {
    let id = ++token,
      f = formats[fmt.selectedIndex],
      jpg = f[1] === 'jpg';
    mode.disabled = jpg;
    if (jpg) mode.selectedIndex = 1;
    let color = mode.selectedIndex ? bg.value : '',
      r = f[3] ? 1 : p.b / p.a;
    mini.style.cssText =
      'line-height:0;display:grid;place-items:center;width:' +
      Math.min(250, 125 * r) +
      'px;height:' +
      Math.min(125, 250 / r) +
      'px;background:' +
      (color || 'repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0/14px 14px');
    mini.innerHTML = render();
    mini.firstChild.style.maxHeight = mini.style.height;
    one.disabled = true;
    info.textContent = T('Calculando tamanho…');
    $('#copySvg').onclick = () => copyText(render(p, false, color));
    try {
      let blob = await make(f, color);
      if (id !== token) return;
      info.textContent =
        (f[2] ? dims(f).join(' × ') + ' px' : T('SVG escalável')) +
        ' · ' +
        size(blob);
      one.disabled = false;
      one.onclick = () => download(blob, outName(f, color));
    } catch {
      info.textContent = T(
        'Falha ao gerar a imagem. Verifique os arquivos importados.',
      );
    }
  }
  fmt.onchange = mode.onchange = bg.onchange = update;
  update();
  batch.onclick = async () => {
    let files = [],
      color = bg.value;
    batch.disabled = true;
    modal.oncancel = (e) => e.preventDefault();
    $('dialog h2 button').disabled = true;
    try {
      for (let f of formats)
        for (let base of f[1] === 'jpg'
          ? [color]
          : f[1] === 'svg'
            ? ['']
            : ['', color]) {
          batch.textContent =
            T('Gerando arquivo') + ' ' + (files.length + 1) + ' / 21…';
          files.push([
            outName(f, base),
            new Uint8Array(await (await make(f, base)).arrayBuffer()),
          ]);
        }
      let blob = zip(files);
      download(blob, filename() + '.zip');
      notify('ZIP · ' + size(blob));
    } catch {
      notify(T('Falha na exportação em lote. Tente um formato individual.'));
    } finally {
      batch.disabled = false;
      batch.textContent = T('Baixar todos os formatos (.zip)');
      modal.oncancel = null;
      $('dialog h2 button').disabled = false;
    }
  };
}
// ZIP sem recompressão. Cabeçalhos locais, diretório central e registro final.
function zip(files) {
  const table = Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    return n;
  });
  let body = [],
    directory = [],
    offset = 0,
    total = 0;
  for (let [name, data] of files) {
    let n = new TextEncoder().encode(name),
      crc = -1;
    for (let x of data) crc = table[(crc ^ x) & 255] ^ (crc >>> 8);
    let h = new DataView(new ArrayBuffer(30)),
      c = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 2048, true);
    h.setUint16(12, 33, true);
    h.setUint32(14, ~crc, true);
    h.setUint32(18, data.length, true);
    h.setUint32(22, data.length, true);
    h.setUint16(26, n.length, true);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    new Uint8Array(c.buffer, 6, 26).set(new Uint8Array(h.buffer, 4));
    c.setUint32(42, offset, true);
    body.push(h, n, data);
    directory.push(c, n);
    offset += 30 + n.length + data.length;
    total += 46 + n.length;
  }
  let end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, total, true);
  end.setUint32(16, offset, true);
  return new Blob([...body, ...directory, end], { type: 'application/zip' });
}
