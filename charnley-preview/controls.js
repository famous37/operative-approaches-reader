
/* Local vector glyphs. Browser-native inputs retain focus, keyboard and touch. */
(()=>{
 const glyphs={
   darkTheme:'<path fill="currentColor" stroke="none" d="M20.9 14.7A9.3 9.3 0 0 1 9.3 3.1a9.35 9.35 0 1 0 11.6 11.6Z"/><path d="M16.5 4v5m-2.5-2.5h5"/>',
   trimMargins:'<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
   pinBars:'<path transform="rotate(38 12 12)" d="M7 3h10M9 3v7l-3 3v1h12v-1l-3-3V3m-3 11v7"/>',
   layoutMode:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16M6.5 8h2m-2 3h2m7-3h2m-2 3h2"/>',
   filters:'<circle cx="12" cy="12" r="4.4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
   guide:'<path d="M9 13V4.5a1.6 1.6 0 0 1 3.2 0V11 8a1.55 1.55 0 0 1 3.1 0v3-2a1.55 1.55 0 0 1 3.1 0v3-1a1.5 1.5 0 1 1 3 0v3c0 4-2.7 7-6 7h-2c-3 0-4.4-1.4-6-3.6L4 13c-1-1.8.8-3.3 2.4-2.2Z"/>',
   brightness:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
   contrast:'<circle cx="12" cy="12" r="8.5"/><path fill="currentColor" stroke="none" d="M12 3.5a8.5 8.5 0 0 1 0 17Z"/>',
   sharpness:'<path d="M12 3 2.7 20h18.6Z"/><path d="M12 3v17" />',
   saturation:'<path d="M12 2c-1 2-7 8-7 12a7 7 0 0 0 14 0c0-4-6-10-7-12Z"/><path d="M8.5 14a3.5 3.5 0 0 0 3.5 3.5"/>',
   warmth:'<path d="M14.5 13.2V5a2.5 2.5 0 0 0-5 0v8.2a4.6 4.6 0 1 0 5 0ZM12 10v7m6-12h2m-2 4h1"/>',
   reset:'<path d="M4 4v6h6M4.4 10A8 8 0 1 1 5 16"/>',
   down:'<path d="m6 9 6 6 6-6"/>',
   choose:'<path d="m7 10 5 5 5-5"/>'
 };
 function svg(name){
   return '<svg class="settingGlyph" aria-hidden="true" viewBox="0 0 24 24">'+glyphs[name]+'</svg>';
 }
 function decorate(el,name){
   el.insertAdjacentHTML('afterbegin','<span class="symbolTile '+name+'">'+svg(name)+'</span>');
 }
 for(const name of ['darkTheme','trimMargins','pinBars','layoutMode'])decorate($(name).closest('label'),name);
 const select=$('layoutMode'),wrap=document.createElement('span');
 wrap.className='layoutPicker';select.before(wrap);wrap.append(select);
 wrap.insertAdjacentHTML('beforeend',svg('choose'));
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
   ['Свайп','Перегорнути сторінку'],
   ['Два пальці','Змінити масштаб'],
   ['Подвійний дотик','Збільшити ділянку або повернути масштаб'],
   ['← →','Гортати сторінки'],
   ['+  −  0','Змінити або скинути масштаб'],
   ['Ctrl + F','Відкрити пошук'],
   ['B','Додати або зняти закладку'],
   ['Пробіл','Показати або сховати панелі'],
   ['F / Esc','Увійти в режим читання або вийти']
  ].map(([key,help])=>'<div><span>'+key+'</span><span>'+help+'</span></div>').join('')+'</div>');
 $('viewSettings').querySelector('.settings-note').textContent='Для перегляду рентгенограм і клінічних зображень виберіть «Оригінал».';
 $('i-prev').innerHTML='<path d="M20 12H4m7-7-7 7 7 7"/>';
 $('i-next').innerHTML='<path d="M4 12h16m-7-7 7 7-7 7"/>';
 $('i-close').innerHTML='<path d="M6 6l12 12M18 6 6 18"/>';
 $('i-search').innerHTML='<circle cx="10.6" cy="10.6" r="7.15"/><path d="m16 16 4.7 4.7"/>';
 $('i-settings').innerHTML='<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>';
 function syncColor(){
   document.querySelector('meta[name=theme-color]').content=document.body.classList.contains('dark')?'#101417':'#f5f9fc';
 }
 $('theme').addEventListener('click',syncColor);syncColor();
})();

