
/* Local vector glyphs. Browser-native inputs retain focus, keyboard and touch. */
(()=>{
 const glyphs={
   darkTheme:'<path fill="currentColor" stroke="none" d="M20.9 14.7A9.3 9.3 0 0 1 9.3 3.1a9.35 9.35 0 1 0 11.6 11.6Z"/><path d="M16.5 4v5m-2.5-2.5h5"/>',
   trimMargins:'<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
   showChapters:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16m3-11h5m-5 4h4"/>',
   showEdge:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 8h6m-6 4h4m-4 4h6m4-7v6" />',
   pinBars:'<path transform="rotate(38 12 12)" d="M7 3h10M9 3v7l-3 3v1h12v-1l-3-3V3m-3 11v7"/>',
   filters:'<circle cx="12" cy="12" r="4.4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
   guide:'<path d="M9 13V4.5a1.6 1.6 0 0 1 3.2 0V11 8a1.55 1.55 0 0 1 3.1 0v3-2a1.55 1.55 0 0 1 3.1 0v3-1a1.5 1.5 0 1 1 3 0v3c0 4-2.7 7-6 7h-2c-3 0-4.4-1.4-6-3.6L4 13c-1-1.8.8-3.3 2.4-2.2Z"/>',
   brightness:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
   contrast:'<circle cx="12" cy="12" r="8.5"/><path fill="currentColor" stroke="none" d="M12 3.5a8.5 8.5 0 0 1 0 17Z"/>',
   sharpness:'<path d="M12 3 2.7 20h18.6Z"/><path d="M12 3v17" />',
   saturation:'<path d="M12 2c-1 2-7 8-7 12a7 7 0 0 0 14 0c0-4-6-10-7-12Z"/><path d="M8.5 14a3.5 3.5 0 0 0 3.5 3.5"/>',
   warmth:'<path d="M14.5 13.2V5a2.5 2.5 0 0 0-5 0v8.2a4.6 4.6 0 1 0 5 0ZM12 10v7m6-12h2m-2 4h1"/>',
   reset:'<path d="M4 4v6h6M4.4 10A8 8 0 1 1 5 16"/>',
   down:'<path d="m6 9 6 6 6-6"/>',
 };
 function svg(name){
   return '<svg class="settingGlyph" aria-hidden="true" viewBox="0 0 24 24">'+glyphs[name]+'</svg>';
 }
 function decorate(el,name){
   el.insertAdjacentHTML('afterbegin','<span class="symbolTile '+name+'">'+svg(name)+'</span>');
 }
 for(const name of ['darkTheme','trimMargins','pinBars','showEdge','showChapters'])decorate($(name).closest('label'),name);
 for(const name of ['filters','guide']){
    const summary=$(name).querySelector('summary');
    decorate(summary,name);summary.insertAdjacentHTML('beforeend',svg('down'));
 }
 $('resetDisplay').insertAdjacentHTML('afterbegin',svg('reset'));
 for(const input of document.querySelectorAll('.adjust-row input')){
   const key=input.id.slice(7);
   input.closest('.adjust-row').querySelector('label').insertAdjacentHTML('afterbegin',svg(key));
 }
 $('guide').querySelectorAll('p').forEach(p=>p.remove());
 $('guide').insertAdjacentHTML('beforeend',
  '<div class="shortcuts">'+[
   ['Один дотик','Показати або сховати панелі'],
   ['Свайп','Гортати вбік або вгору й униз. У стрічці торкніться сторінки, щоб спинити рух.'],
   ['Нижня шкала','Затримайте повзунок, щоб побачити мініатюру. Торкніться номера сторінки, щоб скопіювати посилання.'],
   ['Повзунок праворуч','Увімкніть у налаштуваннях. Потягніть до потрібної сторінки й відпустіть.'],
   ['Shift + ← →','Перейти між розділами, коли вибрано нижню шкалу.'],
   ['Два пальці','Змінити масштаб'],
   ['Подвійний дотик','Збільшити ділянку або повернути масштаб'],
   ['← →','Гортати сторінки'],
   ['+  −  0','Змінити або скинути масштаб'],
   ['Ctrl + F','Відкрити пошук'],
   ['B','Додати або зняти закладку'],
   ['Повернення','Натисніть стрілку повернення, щоб перейти назад. Утримуйте її, щоб відкрити історію.'],
   ['F3 / Shift + F3','Наступний або попередній результат пошуку. Дотик до лічильника відкриває список.'],
   ['Пробіл','Показати або сховати панелі'],
   ['F / Esc','Увійти в режим читання або вийти']
  ].map(([key,help])=>'<div><span>'+key+'</span><span>'+help+'</span></div>').join('')+'</div>');
 $('filters').querySelector('.settings-note').textContent='Для перегляду рентгенограм і клінічних зображень виберіть «Оригінал».';
 $('i-prev').innerHTML='<path d="m14.75 5.5-6.1 6.1a.57.57 0 0 0 0 .8l6.1 6.1"/>';
 $('i-next').innerHTML='<path d="m9.25 5.5 6.1 6.1a.57.57 0 0 1 0 .8l-6.1 6.1"/>';
 $('i-close').innerHTML='<path d="M6 6l12 12M18 6 6 18"/>';
 $('i-search').innerHTML='<circle cx="10.3" cy="10.3" r="6.95"/><path d="m15.5 15.5 5.1 5.1"/>';
 $('i-back').innerHTML='<path d="m8.6 5-5.3 5.3 5.3 5.3M3.8 10.3H14a6.7 6.7 0 0 1 6.7 6.7v1.75"/>';
 $('i-full').innerHTML='<path d="M8.5 4H6a2 2 0 0 0-2 2v2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M4 15.5V18a2 2 0 0 0 2 2h2.5"/>';
 $('i-exit').innerHTML='<path d="M3 8.5h4a1.5 1.5 0 0 0 1.5-1.5V3M21 8.5h-4A1.5 1.5 0 0 1 15.5 7V3M3 15.5h4A1.5 1.5 0 0 1 8.5 17v4M21 15.5h-4a1.5 1.5 0 0 0-1.5 1.5v4"/>';
 $('i-settings').innerHTML='<path d="M3 7h2.75M11.25 7H21M3 17h9.75M18.25 17H21"/><circle cx="8.5" cy="7" r="2.75"/><circle cx="15.5" cy="17" r="2.75"/>';
 $('i-target').innerHTML='<circle cx="12" cy="12" r="7.2"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>';
 $('i-collapse').innerHTML='<path d="m7.5 4 4.5 4.5L16.5 4M7.5 20l4.5-4.5 4.5 4.5M4 12h16"/>';
 const tabIcons={
   tabToc:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>',
   tabSearch:'<use href="#i-search"/>',
   tabMarks:'<path d="M6 5.5A2.25 2.25 0 0 1 8.25 3.25h7.5A2.25 2.25 0 0 1 18 5.5v15l-6-3.8-6 3.8Z"/>'
 };
 for(const [id,glyph] of Object.entries(tabIcons)){
   $(id).insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24">'+glyph+'</svg>');
 }
 function syncColor(){
   document.querySelector('meta[name=theme-color]').content=document.body.classList.contains('dark')?'#0b151e':'#edf5fb';
 }
 $('theme').addEventListener('click',syncColor);syncColor();
})();


