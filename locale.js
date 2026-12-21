'use strict';
const languages = ['pt', 'en', 'fr', 'ru', 'es', 'ar'];
let language = 'pt',
  locale = 'pt-BR';
const languageMenu = document.getElementById('language');
function T(key) {
  return lexicon[key]?.[languages.indexOf(language) - 1] ?? key;
}
// Only static controls are bound here. Project content is never translated.
const bindings = [];
for (const el of document.querySelectorAll(
  'header *,main *,#mobile button,dialog button',
)) {
  for (const attr of ['title', 'aria-label']) {
    const key = el.getAttribute(attr);
    if (key && lexicon[key]) bindings.push(() => el.setAttribute(attr, T(key)));
  }
  for (const node of el.childNodes) {
    if (node.nodeType !== 3) continue;
    const original = node.data,
      key = original.trim().replace(/^＋ /, '');
    if (lexicon[key])
      bindings.push(() => (node.data = original.replace(key, T(key))));
  }
}
function setLanguage(code) {
  language = languages.includes(code) ? code : 'pt';
  locale = language === 'pt' ? 'pt-BR' : language;
  languageMenu.value = language;
  document.documentElement.lang = locale;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = 'Vexillum • ' + T('Estúdio de bandeiras');
  bindings.forEach((sync) => sync());
}
let preferred;
try {
  preferred = localStorage.vexLanguage;
} catch {}
setLanguage(
  new URLSearchParams(location.search).get('lang') ||
    document.documentElement.dataset.language ||
    preferred ||
    'pt',
);
languageMenu.onchange = () => {
  setLanguage(languageMenu.value);
  window.renderRail?.();
  try {
    localStorage.vexLanguage = language;
  } catch {}
  try {
    const url = new URL(location.href);
    url.searchParams.set('lang', language);
    history.replaceState(null, '', url);
  } catch {}
  localizeCatalog();
  libraryUI(document.getElementById('models').classList.contains('active'));
  refresh();
};
const allNames = languages.map(
  (code) =>
    new Intl.DisplayNames([code === 'pt' ? 'pt-BR' : code], {
      type: 'region',
      fallback: 'none',
    }),
);
const byEnglish = new Map();
for (const item of flagDB.items) {
  if (item.g === 'world' && /^[A-Z]{2}$/.test(item.c)) {
    byEnglish.set(item.n, item.c);
    byEnglish.set(allNames[1].of(item.c), item.c);
  }
}
function catalogTitle(item, country) {
  const display = allNames[languages.indexOf(language)];
  if (country) return display.of(item.c) || item.n;
  if (language === 'pt') return item.n;
  const name = item.en || item.n;
  const match = name.match(/^([^()]+?)(\s*\(.*\))?$/);
  const code = match && byEnglish.get(match[1]);
  return code ? (display.of(code) || match[1]) + (match[2] || '') : name;
}
