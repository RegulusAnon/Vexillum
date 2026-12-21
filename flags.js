// Acervo estático. Apenas a página visível cria imagens no DOM.
const groups = {
  world: 'Países e territórios',
  shah: 'Shahada',
  hs: 'Históricas',
  ag: 'Angloesfera',
  un: 'Sem Estado e não reconhecidas',
  w2: 'Segunda Guerra Mundial',
  io: 'Organizações e alianças',
  tn: 'The New Order (TNO)',
  sr: 'Strangereal',
  lib: 'Simplificadas',
  emoji: 'Unicode e Twemoji',
  lu: 'Lusofonia',
  es: 'Hispanofonia',
  gr: 'Mundo helênico',
};
const cleanSearch = (s) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const regionNames = new Intl.DisplayNames(['pt-BR'], {
  type: 'region',
  fallback: 'none',
});
const searchState = { group: '', query: '', type: 'all', page: 0 };
const aliases = {
  US: 'EUA Estados Unidos da América USA',
  GB: 'UK Grã-Bretanha',
  DE: T('Alemanha'),
  CN: 'China RPC',
  RU: 'Rússia',
  TR: 'Turquia',
  UN: 'ONU',
  EU: 'União Europeia',
};
const libraryRows = flagDB.items.concat(
  flagDB.refs.map(([g, n, url]) => ({ g, n, url })),
);
function localizeCatalog() {
  libraryRows.forEach((item, i) => {
    item.id = i;
    const country =
      ['world', 'emoji', 'lib', 'lu', 'es'].includes(item.g) &&
      /^[A-Z]{2}$/.test(item.c) &&
      item.c !== 'XX';
    item.title = item.g === 'shah' ? T(item.n) : catalogTitle(item, country);
    item.names = (item.aliases || []).map((a) =>
      catalogTitle(
        a,
        ['world', 'emoji', 'lib', 'lu', 'es'].includes(a.g) &&
          /^[A-Z]{2}$/.test(a.c),
      ),
    );
    item.other = (item.aliases || [])
      .map((a) =>
        [
          a.n,
          a.en,
          a.t,
          a.c,
          T(groups[a.g]),
          /^[A-Z]{2}$/.test(a.c)
            ? allNames.map((x) => x.of(a.c)).join(' ')
            : '',
        ].join(' '),
      )
      .join(' ');
    item.kind = item.d
      ? item.d.startsWith('data:image/svg')
        ? 'svg'
        : 'png'
      : 'link';
    item.search = cleanSearch(
      [
        item.title,
        item.g === 'shah' ? lexicon[item.n].join(' ') : '',
        item.other,
        country ? allNames.map((x) => x.of(item.c)).join(' ') : '',
        T(groups[item.g]),
        item.n,
        item.en,
        item.c,
        item.t,
        groups[item.g],
        country ? aliases[item.c] : '',
      ].join(' '),
    );
  });
  document.getElementById('flagTotal').textContent =
    flagDB.items.length.toLocaleString(locale);
}
localizeCatalog();
function openFlags() {
  show(
    T('Modelos editáveis'),
    `
 <div class="filters"><input type="search" id="findFlag" placeholder="${T('Nome, código ou período')}" aria-label="${T('Buscar bandeiras')}">
 <select id="collection" aria-label="${T('Coleção')}"><option value="">${T('Todas as coleções')}</option>${Object.entries(
   groups,
 )
   .map(([g, n]) => '<option value="' + g + '">' + T(n) + '</option>')
   .join('')}</select>
 <select id="kind" aria-label="${T('Tipo')}"><option value="all">${T('Offline')}</option><option value="svg">SVG</option><option value="png">PNG</option><option value="link">${T('Referências externas')}</option></select></div>
 <div class="row"><small id="matches"></small><b></b><button onclick="flagCredits()">${T('Créditos')}</button></div>
 <div class="flagCards"></div>
 <div class="row pager"><button class="border" id="prevFlags" onclick="listFlags(-1)">${T('Anterior')}</button><small id="pageNo"></small><button class="border" id="nextFlags" onclick="listFlags(1)">${T('Próxima')}</button></div>`,
  );
  for (const [id, key] of [
    ['findFlag', 'query'],
    ['collection', 'group'],
    ['kind', 'type'],
  ]) {
    let el = $('#' + id);
    el.value = searchState[key];
    el.oninput = () => {
      searchState[key] = el.value;
      searchState.page = 0;
      listFlags();
    };
  }
  listFlags();
}
function listFlags(step = 0) {
  const { group, query, type } = searchState,
    terms = cleanSearch(query).trim().split(/\s+/);
  let rows = libraryRows.filter(
    (r) =>
      (!group || r.g === group || r.aliases?.some((a) => a.g === group)) &&
      (type === 'all' ? r.d : r.kind === type) &&
      terms.every((w) => r.search.includes(w)),
  );
  if (query.trim()) rows.sort((a, b) => rank(b) - rank(a));
  function rank(r) {
    let q = cleanSearch(query.trim());
    return r.c?.toLowerCase() === q
      ? 3
      : cleanSearch(r.title) === q
        ? 2
        : r.search.startsWith(q)
          ? 1
          : 0;
  }
  let pages = Math.max(1, Math.ceil(rows.length / 20));
  let page = (searchState.page = clamp(searchState.page + step, 0, pages - 1));
  $('#matches').textContent =
    rows.length.toLocaleString(locale) +
    (type === 'link'
      ? ' ' + T('referências · requer internet')
      : ' ' + T('modelos offline'));
  $('#pageNo').textContent = page + 1 + ' / ' + pages;
  $('#prevFlags').disabled = !page;
  $('#nextFlags').disabled = page + 1 === pages;
  let cards = $('.flagCards');
  cards.innerHTML =
    rows
      .slice(page * 20, page * 20 + 20)
      .map((r) =>
        r.d
          ? '<button onclick="flagDetail(' +
            r.id +
            ')" title="' +
            esc(r.title) +
            '"><img src="' +
            r.d +
            '" alt=""><span>' +
            esc(r.title) +
            '</span><small>' +
            r.kind.toUpperCase() +
            ' · ' +
            esc(r.c || T(groups[r.g])) +
            '</small></button>'
          : '<a target="_blank" rel="noopener noreferrer" href="' +
            esc(r.url) +
            '">' +
            esc(r.title) +
            ' ↗</a>',
      )
      .join('') ||
    '<p>' +
      T('Nenhum resultado. Tente outra coleção ou remova o filtro.') +
      '</p>';
  cards.scrollTop = 0;
}
function flagDetail(id) {
  let r = flagDB.items[id];
  show(
    T('Bandeira'),
    `<button onclick="openFlags()">${T('← Voltar à coleção')}</button>
 <img class="flagPreview" src="${r.d}" alt=""><h2>${esc(r.title)}</h2><p>${T(groups[r.g])} · ${r.kind.toUpperCase()} · ${round(r.w)} × ${round(r.h)}${r.kind === 'png' ? ' px' : ''}</p>
 <p><b style="font-weight:600">${countParts(r)} · ${T('Camadas')}</b> · ${r.kind === 'png' ? T('Máscaras por cor em resolução original') : T('Grupos vetoriais')} ${['ag', 'lib', 'lu', 'es'].includes(r.g) ? T('Representação simplificada.') : ''}</p>
 <div>${r.aliases ? '<details><summary>' + T('Outros nomes') + ' (' + r.aliases.length + ')</summary>' + r.aliases.map((a, k) => '<p>' + esc(r.names[k]) + ' · ' + T(groups[a.g]) + (a.url ? ' <a rel="noopener noreferrer" target="_blank" href="' + esc(a.url) + '">↗</a>' : '') + '</p>').join('') + '</details>' : ''}</div>
 <button class="primary wide" onclick="insertFlag(${id},false)">${T('Editar modelo')}</button><button class="border wide" onclick="insertFlag(${id},true)">${T('Adicionar como camada')}</button>
 <button class="wide" onclick="originalFlag(${id})">${T('Baixar original')} (${r.kind.toUpperCase()})</button>
 ${r.url ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(r.url) + '">' + T('Consultar referência ↗') + '</a>' : ''}`,
  );
}
function originalFlag(id) {
  let r = flagDB.items[id];
  download(
    new Blob(
      [Uint8Array.from(atob(r.d.split(',')[1]), (x) => x.charCodeAt(0))],
      { type: r.kind === 'svg' ? 'image/svg+xml' : 'image/png' },
    ),
    r.title.replace(/[^\p{L}\p{N}_-]+/gu, '_') + '.' + r.kind,
  );
}
function insertFlag(id, overlay) {
  const r = flagDB.items[id],
    ratio = r.w / r.h;
  let h = overlay ? Math.min(40, (48 * p.b) / p.a / ratio) : 100;
  let l = layer('image', white, 50, 50, round(h * ratio), round(h), {
    src: r.d,
    flagName: r.title,
  });
  panMode(false);
  if (!overlay) {
    let a = r.h,
      b = r.w;
    if (a < 1 || b < 1 || Math.max(a, b) > 10000) {
      a = 100;
      b = round(100 * ratio);
    }
    if (Number.isInteger(a) && Number.isInteger(b)) {
      let x = a,
        y = b;
      while (y) [x, y] = [y, x % y];
      a /= x;
      b /= x;
    }
    loadProject(makeModel(r, a, b));
  } else {
    record();
    sel = p.layers.push(l) - 1;
    modal.close();
    panel('');
    refresh();
  }
}
function flagCredits() {
  show(
    T('Fontes e licenças'),
    `<button onclick="openFlags()">${T('← Biblioteca')}</button>
 <p>${T('Acervos de WikiboxStudio, wikiboxmileditor e wikibox-alliance-emulator, de RegulusAnon. Flag-icons por Lipis e colaboradores (MIT).')}</p>
 <p>${T('Twemoji Mozilla · gráficos © Twitter, Inc. e colaboradores, extraídos como SVG.')} <a href="https://github.com/jdecked/twemoji" target="_blank" rel="noopener">${T('Projeto')}</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>${T('. Sark é uma recriação CC0.')}</p>
 <p>${T('Angloesfera, Lusofonia, Hispanofonia e acervo helênico incluem recriações e prévias. Commons tem licenças por arquivo. Consulte a origem antes de republicar. TNO pertence aos autores do mod. Strangereal inclui arte de Ace Combat, da Bandai Namco.')}</p><pre style="white-space:pre-wrap">${esc(flagDB.credits)}</pre>`,
  );
}
// A edição se restringe aos atributos de pintura. Nunca injeta SVG importado no DOM.
const svgPaint =
  /(\b(?:fill|stroke)\s*=\s*["'])(#[a-f0-9]{6}|#[a-f0-9]{3})(?=["'])/gi;
function svgText(l) {
  return new TextDecoder().decode(
    Uint8Array.from(atob(l.src.split(',')[1]), (v) => v.charCodeAt(0)),
  );
}
function vectorTools(l) {
  if (!l.flagName || !l.src.startsWith('data:image/svg')) return '';
  let colors = [
    ...new Set(
      Array.from(svgText(l).matchAll(svgPaint), (m) => m[2].toLowerCase()),
    ),
  ];
  if (!colors.length) return '';
  return (
    '<small>' +
    T('Cores do vetor') +
    '</small><div class="vectorColors">' +
    colors
      .map(
        (c) =>
          '<input type="color" title="' +
          c +
          '" aria-label="' +
          T('Trocar') +
          ' ' +
          c +
          '" value="' +
          (c.length === 4 ? c.replace(/[0-9a-f]/g, '$&$&') : c) +
          '" onchange="replacePaint(\'' +
          c +
          '\',this.value)">',
      )
      .join('') +
    '</div>'
  );
}
function replacePaint(old, color) {
  let l = current();
  const svg = svgText(l).replace(svgPaint, (all, key, c) =>
    c.toLowerCase() === old ? key + color : all,
  );
  record();
  l.src =
    'data:image/svg+xml;base64,' +
    btoa(
      Array.from(new TextEncoder().encode(svg), (v) =>
        String.fromCharCode(v),
      ).join(''),
    );
  refresh();
}
