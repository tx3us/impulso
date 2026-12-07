(() => {
'use strict';
const menu=document.getElementById('mobile-menu'),more=document.getElementById('mobile-more'),close=document.getElementById('mobile-close');
const search=document.getElementById('mobile-search'),empty=document.getElementById('mobile-search-empty');
const toolbar=document.createElement('div');toolbar.className='menu-toolbar';menu.prepend(toolbar);toolbar.append(menu.querySelector('.agenda-header'),search.closest('label'));
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
function filter(){
 const words=normalize(search.value).split(/\s+/).filter(Boolean);let count=0;
 for(const section of menu.querySelectorAll('.mobile-menu-category')){
  let shown=0;const name=normalize(section.querySelector('h3').textContent);
  for(const a of section.querySelectorAll('a')){const id=a.getAttribute('href').slice(1),aliases={compromisso:'nofap compromisso pessoal',reflexao:'fe biblia meditacao espiritualidade',recuperacao:'sono descanso',dados:'backup google nuvem privacidade restaurar exportar',configuracoes:'configuracao configuracoes preferencias tema claro escuro aparencia',ritual:'planejamento dia',rotina:'habitos rotina'};const terms=normalize(a.textContent+' '+name+' '+(aliases[id]||''));a.hidden=!words.every(word=>terms.includes(word));if(!a.hidden)shown++;}
  section.hidden=!shown;count+=shown;
 }
 empty.hidden=count>0;
}
search.addEventListener('input',()=>{filter();menu.scrollTop=0;});
more.addEventListener('click',()=>{if(!menu.open){search.value='';filter();menu.showModal();close.focus({preventScroll:true});menu.scrollTop=0;more.setAttribute('aria-expanded','true');}});
document.addEventListener('impulso:view-changed',()=>{const active=document.documentElement.dataset.screen;more.classList.toggle('is-area-active',!['hoje','executar','evolucao','financas'].includes(active));});
close.addEventListener('click',()=>menu.close());
menu.addEventListener('close',()=>more.setAttribute('aria-expanded','false'));
menu.addEventListener('click',e=>{if(e.target.closest('a'))menu.close();else if(e.target===menu){const r=menu.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close();}});
matchMedia('(min-width:836px)').addEventListener('change',e=>{if(e.matches&&menu.open)menu.close();});
const viewport=window.visualViewport;
function keyboard(){
 const field=document.activeElement,editing=field?.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])');
 const reduced=viewport&&window.innerHeight-viewport.height>120&&viewport.scale<=1.05;
 document.documentElement.classList.toggle('keyboard-open',innerWidth<=835&&!!editing&&!!reduced);
}
viewport?.addEventListener('resize',keyboard);window.addEventListener('resize',keyboard);
document.addEventListener('focusin',keyboard);document.addEventListener('focusout',()=>requestAnimationFrame(keyboard));
keyboard();
})();