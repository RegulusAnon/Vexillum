'use strict';
// Stable layer IDs keep projects independent of the active language.
// Only the bundled registry supplies SVG. Coordinates use a centered 100-unit square.
const symbols = new Map(), symbolLabels = {};
(() => {
  let group;
  const translate = line => {
    const [pt,...rest] = line.split('|');
    lexicon[pt] = rest;
    return pt;
  };
  const category = names => { group = translate(names); };
  const put = (id,names,svg,color) => {
    const type = 'sig_'+id;
    symbolLabels[type] = translate(names);
    symbols.set(type,{group,svg,color,names});
  };
  const path = d => '<path d="'+d+'"/>';
  const line = (d,w=5) => '<path fill="none" stroke="currentColor" stroke-width="'+w+'" d="'+d+'"/>';
  const turn = (svg,a) => '<g transform="rotate('+a+')">'+svg+'</g>';
  const radial = (n,svg) => Array.from({length:n},(_,i)=>turn(svg,i*360/n)).join('');
  const mirror = s => s+'<g transform="scale(-1 1)">'+s+'</g>';
  const disc = r => '<circle r="'+r+'"/>';
  const arm = d => radial(4,path(d));
  category('Cruzes|Crosses|Croix|Кресты|Cruces|الصلبان');
  put('latin','Cruz latina|Latin cross|Croix latine|Латинский крест|Cruz latina|صليب لاتيني',path('M-7-48H7V-24H36V-10H7V48H-7V-10H-36V-24H-7Z'));
  put('greek','Cruz grega|Greek cross|Croix grecque|Греческий крест|Cruz griega|صليب يوناني',arm('M-12 1V-46H12V1Z'));
  put('saltire','Santo André|St Andrew|Saint André|Андреевский крест|San Andrés|صليب أندراوس',line('M-39-39L39 39M-39 39L39-39',14));
  put('pattee','Cruz pátea|Cross pattée|Croix pattée|Лапчатый крест|Cruz patada|صليب باتيه',arm('M-7 2Q-7-24-23-46H23Q7-24 7 2Z'));
  put('malta','Cruz de Malta|Maltese cross|Croix de Malte|Мальтийский крест|Cruz de Malta|صليب مالطي',arm('M0 1L-21-48 0-34 21-48Z'));
  put('lorraine','Lorena|Lorraine|Lorraine|Лотарингский крест|Lorena|صليب اللورين',line('M0-48V48M-26-26H26M-38 0H38',12));
  put('orthodox','Cruz ortodoxa|Orthodox cross|Croix orthodoxe|Православный крест|Cruz ortodoxa|صليب أرثوذكسي',line('M0-49V49M-19-35H19M-36-12H36M-22 14L22 33',8));
  put('jerusalem','Jerusalém|Jerusalem|Jérusalem|Иерусалим|Jerusalén|القدس',radial(4,line('M0 1V-42M-15-42H15',9)+line('M16-24H32M24-32V-16',5)));
  put('celtic','Cruz celta|Celtic cross|Croix celtique|Кельтский крест|Cruz celta|صليب سلتي',line('M0-48V48M-38-10H38',12)+'<circle cy="-10" r="26" fill="none" stroke="currentColor" stroke-width="6"/>');
  category('Crescentes|Crescents|Croissants|Полумесяцы|Crecientes|الأهلة');
  const moon = path('M25-40A47.17 47.17 0 1 0 25 40A40.6 40.6 0 0 1 25-40Z');
  const star = path('M0-16L3.6-5 15-5 6 2 9.4 13 0 6-9.4 13-6 2-15-5-3.6-5Z');
  put('east','Lua crescente|Crescent moon|Croissant de lune|Полумесяц|Luna creciente|هلال',moon);
  put('west','Lua minguante|Waning moon|Lune décroissante|Убывающая луна|Luna menguante|هلال معكوس',turn(moon,180));
  put('up','Crescente ascendente|Upward crescent|Croissant montant|Рогами вверх|Creciente ascendente|هلال صاعد',turn(moon,-90));
  put('moonstar','Lua e estrela|Star and crescent|Étoile et croissant|Звезда и полумесяц|Luna y estrella|هلال ونجمة',moon+'<g transform="translate(25 0) rotate(18)">'+star+'</g>');
  put('trio','Três crescentes|Three crescents|Trois croissants|Три полумесяца|Tres crecientes|ثلاثة أهلة',[[0,-24],[-24,21],[24,21]].map(([x,y])=>'<g transform="translate('+x+' '+y+') scale(.46)">'+moon+'</g>').join(''));
  category('Espadas e cimitarras|Swords & scimitars|Épées et cimeterres|Мечи и сабли|Espadas y cimitarras|السيوف والسيوف المقوسة');
  const sword = path('M0-49L7-31 5 17Q13 17 21 13L23 21 4 23V37L8 42 0 49-8 42-4 37V23L-23 21-21 13Q-13 17-5 17L-7-31Z');
  const saber = path('M23-48Q30-9-14 20L-5 27-10 31-19 24-30 40Q-33 46-40 40L-24 20-33 14-30 8-20 15Q14-12 23-48Z');
  const crossed = s => mirror(turn(s,40));
  put('sword','Espada longa|Longsword|Épée longue|Длинный меч|Espada larga|سيف طويل',sword);
  put('swords','Espadas cruzadas|Crossed swords|Épées croisées|Скрещённые мечи|Espadas cruzadas|سيفان متقاطعان',crossed(sword));
  put('scimitar','Cimitarra|Scimitar|Cimeterre|Ятаган|Cimitarra|سيف مقوس',saber);
  put('sabers','Cimitarras cruzadas|Crossed scimitars|Cimeterres croisés|Скрещённые сабли|Cimitarras cruzadas|سيفان مقوسان',mirror(saber));
  put('blade','Espada horizontal|Horizontal sword|Épée horizontale|Горизонтальный меч|Espada horizontal|سيف أفقي',path('M-49-10Q-41 2 18 0V-8H22V-2H42Q51-2 47 8L42 5H22V11H18V6Q-42 10-49-10Z'));
  category('Dragões|Dragons|Dragons|Драконы|Dragones|التنانين');
  // flag-icons (MIT), via the local Vexillum catalog. Retain outlines and remove fields.
  const parts = c => flagDB.items.find(i=>i.g==='world' && i.c===c).parts.map(s=>s.replace(/^<svg[^>]*>|<\/svg>$/g,''));
  const fit = (svg,k) => '<g transform="scale('+k+') translate(-320 -240)">'+svg+'</g>';
  put('wales','Dragão galês|Welsh dragon|Dragon gallois|Валлийский дракон|Dragón galés|التنين الويلزي',fit(parts('GB-WLS').slice(2).join('').replaceAll('#d21034','currentColor'),.16),'#db313f');
  put('druk','Druk do Butão|Bhutanese Druk|Druk du Bhoutan|Друк Бутана|Druk de Bután|تنين بوتان',fit(parts('BT').join('').replace(/^.*?<g /,'<g ').replaceAll('#ffffff','currentColor'),.16),'#ffda78');
  const head = '<path fill-rule="evenodd" d="M-30-4L-21-10-18-18-12-14 9-25 4-15 25-22 13-9 29-10 15 0 24 6 13 7 24 21 1 12-5 5-18 4-21 9-23 3-30 2ZM-13-9L-8-5-1-11Z M-27 9L-10 8-4 13-20 15Z"/>';
  put('head','Cabeça de dragão|Dragon head|Tête de dragon|Голова дракона|Cabeza de dragón|رأس تنين','<g transform="scale(1.6)">'+head+'</g>');
  const neck = '<g transform="translate(-26 -24) scale(.7)">'+head+'</g>'+line('M-22-26Q-7-23-13-8T2 8',10);
  const tail = line('M-3 6C46-7 6 47 39 28',7)+path('M29 25L48 17 42 36Z');
  const wing = path('M-7 5Q-1-45 45-46Q26-36 46-19Q25-24 34-6Q17-13 10 6Z');
  const foot = path('M-4 5L4 9-9 25-5 38-24 38-19 32-13 32-19 23Z');
  put('wyvern','Serpe alada|Wyvern|Vouivre|Виверна|Guiverno|وايفرن',neck+tail+wing+foot+'<g transform="translate(13 0)">'+foot+'</g>');
  put('wyrm','Dragão serpentino|Wyrm|Dragon serpent|Змей|Dragón serpentino|تنين أفعواني',neck+line('M-1 8C56 15 38-44 16-30S40 0 43-28M3 7C-51 4-45 42-12 33S31 20 34 44',9)+path('M34 48L22 36 39 34Z'));
  put('hydra','Hidra|Hydra|Hydre|Гидра|Hidra|هيدرا',mirror('<g transform="translate(-7 6) scale(.83)">'+neck+'</g>')+line('M0 20V-29',9)+'<g transform="translate(0 -34) scale(.53)">'+head+'</g>'+mirror(foot)+disc(13));
  put('amphiptere','Anfíptero|Amphiptere|Amphiptère|Амфиптер|Anfíptero|أمفيبتر',mirror('<g transform="translate(0 5) scale(1 .65)">'+wing+'</g>')+'<g transform="translate(0 -30) scale(.58)">'+head+'</g>'+line('M0-28C9-7-13 1 0 12S10 37-8 42',8)+path('M-16 45L-6 32 1 45Z'));
  category('Estrelas de Davi e menorás|Stars of David & menorahs|Étoiles de David et ménorahs|Звёзды Давида и меноры|Estrellas de David y menorás|نجوم داود والشمعدانات');
  const david = w=>radial(2,line('M0-42L36.37 21H-36.37Z',w));
  put('david','Estrela de Davi|Star of David|Étoile de David|Звезда Давида|Estrella de David|نجمة داود',david(6));
  put('davidFine','Davi · traço fino|David · fine|David · fin|Давид · тонкая|David · fina|داود رفيعة',david(3));
  put('davidSolid','Hexagrama sólido|Solid hexagram|Hexagramme plein|Гексаграмма|Hexagrama sólido|نجمة سداسية',radial(2,path('M0-48L41.57 24H-41.57Z')));
  const menorah = (angular,n=3) => {
    let s = line('M0-32V35',5)+path('M-8 28H8L13 35H20V41H-20V35H-13Z');
    for(let i=1;i<=n;i++){
      let x=i*39/n;
      s+=mirror(line('M'+x+'-31V-20'+(angular?'L0 '+(x-20):'A'+x+' '+x+' 0 0 1 0 '+(x-20)),4));
    }
    for(let i=-n;i<=n;i++)
      s+='<g transform="translate('+(i*39/n)+' 0)">'+path('M-4-36H4L2-30H-2ZM0-47Q7-38 0-38Q-5-38 0-47Z')+'</g>';
    return s;
  };
  put('menorah','Menorá|Menorah|Ménorah|Менора|Menorá|شمعدان سباعي',menorah(false));
  put('angular','Menorá angular|Angular menorah|Ménorah angulaire|Угловая менора|Menorá angular|شمعدان زاوي',menorah(true));
  category('Sol chinês|Chinese sun|Soleil chinois|Китайское солнце|Sol chino|الشمس الصينية');
  const sun = radial(12,path('M0-48L-6.2-26H6.2Z'))+disc(23);
  put('roc','Sol branco · 12 raios|White sun · 12 rays|Soleil blanc · 12 rayons|Белое солнце · 12 лучей|Sol blanco · 12 rayos|شمس بيضاء · ١٢ شعاعًا',sun,'#ffffff');
  put('sky','Céu azul e sol branco|Blue sky, white sun|Ciel bleu et soleil blanc|Синее небо и белое солнце|Cielo azul y sol blanco|سماء زرقاء وشمس بيضاء',disc(49)+'<g fill="white" transform="scale(.83)">'+sun+'</g>','#002a91');
  category('Heráldica europeia|European heraldry|Héraldique européenne|Европейская геральдика|Heráldica europea|شعارات أوروبا');
  put('lily','Flor-de-lis|Fleur-de-lis|Fleur de lys|Геральдическая лилия|Flor de lis|زهرة الزنبق',mirror(path('M0-49Q21-24 10-9Q3 4 4 14H0ZM7 15C8-34 62-18 39 13Q37-7 21 5L13 15ZM13 22Q15 34 26 31Q17 43 7 22ZM0 21H6L9 34 0 49Z'))+path('M-17 14H17V21H-17Z'));
  put('crown','Coroa real|Royal crown|Couronne royale|Корона|Corona real|تاج ملكي',path('M-45-21L-24-4-22-31-7-9 0-37 7-9 22-31 24-4 45-21 34 20H-34ZM-34 24H34V32H-34Z')+mirror('<circle cx="44" cy="-25" r="4"/><circle cx="22" cy="-35" r="4"/>')+'<circle cy="-40" r="5"/>');
  put('eagle','Águia bicéfala|Double-headed eagle|Aigle bicéphale|Двуглавый орёл|Águila bicéfala|نسر برأسين',fit(mirrorAlbania(),.235));
  function mirrorAlbania(){
    const half=parts('AL')[1].replaceAll('#000001','currentColor').replace(/ id="[^"]+"/g,'');
    return half+'<g transform="translate(640) scale(-1 1)">'+half+'</g>';
  }
  put('tower','Torre|Tower|Tour|Башня|Torre|برج','<path fill-rule="evenodd" d="M-36-42H-21V-31H-8V-42H8V-31H21V-42H36V-18L28-12 33 32H39V43H-39V32H-33L-28-12-36-18ZM-10 43V22A10 10 0 0 1 10 22V43ZM-5-11H5V3H-5Z"/>');
  put('rose','Rosa heráldica|Heraldic rose|Rose héraldique|Геральдическая роза|Rosa heráldica|وردة شعارية',radial(5,path('M0-16C-34-33-16-51 0-44C16-51 34-33 0-16ZM17-26L27-37 25-19Z'))+disc(11));
  put('shield','Escudo|Shield|Écu|Щит|Escudo|درع',path('M-39-43H39V-6Q39 27 0 48Q-39 27-39-6Z'));
  put('ermine','Arminho|Ermine|Hermine|Горностай|Armiño|فرو القاقم',path('M0-49L7-36 0-25-7-36ZM-9-20L-19-13-32-20-19-27ZM9-20L19-13 32-20 19-27ZM0-15Q12 24 34 38L12 31 0 48-12 31-34 38Q-12 24 0-15Z'));
  put('wheel','Roda de Mainz|Wheel of Mainz|Roue de Mayence|Майнцское колесо|Rueda de Maguncia|عجلة ماينتس','<circle r="41" fill="none" stroke="currentColor" stroke-width="9"/>'+radial(6,line('M0 0V-41',7))+disc(11));
  translate('Todos|All|Tous|Все|Todos|الكل');
  translate('Buscar símbolos|Search symbols|Rechercher un symbole|Поиск символов|Buscar símbolos|البحث عن رموز');
  translate('Nenhum símbolo encontrado|No symbols found|Aucun symbole trouvé|Символы не найдены|No se encontraron símbolos|لم يتم العثور على رموز');
})();
function symbolArt(type,color){
  return '<g color="'+color+'" fill="'+color+'">'+symbols.get(type).svg+'</g>';
}
function openSymbols(){
  const groups = [...new Set([...symbols.values()].map(s=>s.group))];
  show(T('Símbolos'),`<div class="sigBar"><input type="search" id="sigQuery" aria-label="${T('Buscar símbolos')}" placeholder="${T('Buscar símbolos')}"><span id="sigCount" aria-live="polite"></span></div>
    <div id="sigFilters"></div><div id="sigGrid"></div>`);
  const grid=$('#sigGrid'), query=$('#sigQuery'), filters=$('#sigFilters');
  let active='';
  const clean = v=>v.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/-/g,' ');
  function redraw(){
    const words=clean(query.value.trim()).split(/\s+/);
    const results=[...symbols].filter(([type,s])=>{
      const terms=[s.group,...lexicon[s.group]];
      const names=type==='sig_menorah'||type==='sig_angular'
        ? terms.map(v=>v.split(/ e | & | et | и | y | و/).pop())
        : ['sig_david','sig_davidFine','sig_davidSolid'].includes(type)
          ? terms.map(v=>v.split(/ e | & | et | и | y | و/)[0]) : terms;
      const tags=clean([...names,s.names,type].join(' '));
      return (!active||s.group===active) && words.every(w=>tags.includes(w));
    });
    $('#sigCount').textContent=results.length.toLocaleString(locale)+' / '+symbols.size.toLocaleString(locale);
    grid.innerHTML=results.map(([type,s])=>`<button data-sig="${type}"><svg aria-hidden="true" viewBox="-55 -55 110 110">${symbolArt(type,s.color||'#f4ce82')}</svg><span>${T(symbolLabels[type])}</span></button>`).join('') || '<p>'+T('Nenhum símbolo encontrado')+'</p>';
    grid.scrollTop=0;
  }
  for(const group of ['',...groups]){
    const b=document.createElement('button');
    b.textContent=T(group||'Todos');
    b.setAttribute('aria-pressed',group===active);
    b.onclick=()=>{
      active=group;
      for(const btn of filters.children)btn.setAttribute('aria-pressed',btn===b);
      redraw();
    };
    filters.append(b);
  }
  query.oninput=redraw;
  grid.onclick=e=>{
    const type=e.target.closest('[data-sig]')?.dataset.sig;
    if(!symbols.has(type))return;
    modal.close();
    add(type);
    chooseTool('v');
  };
  redraw();
}
