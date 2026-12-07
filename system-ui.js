(() => {
'use strict';
const $=id=>document.getElementById(id);
const icons={"hoje":"M3 10 12 3l9 7v10H5V10m4 10v-7h6v7","executar":"M12 3a9 9 0 1 0 9 9M12 3v9l6 4M16 3h5v5","evolucao":"M12 2 21 8v8l-9 6-9-6V8Zm0 0v20M3 8l9 5 9-5","financas":"M4 7h16v13H4zM4 7V4h13v3m3 5h-5v4h5","mais":"M4 6h16M4 12h16M4 18h16","jornada":"M4 19 10 12 14 15 20 5M15 5h5v5","estudos":"M4 4h7a2 2 0 0 1 2 2v15a3 3 0 0 0-3-3H4zm9 2a2 2 0 0 1 2-2h5v14h-5a2 2 0 0 0-2 3","academia":"M5 8v8M19 8v8M2 10v4M22 10v4M5 12h14","diario":"M5 3h14v18H5zM8 7h8M8 11h8M8 15h5","dados":"M4 6h16M4 12h16M4 18h16M8 4v4M15 10v4M10 16v4"},ns='http://www.w3.org/2000/svg';
for(const item of document.querySelectorAll('.nav-link,.mobile-dock a,.mobile-dock button')){
 const path=icons[item.dataset.view||'mais'];if(!path)continue;const old=item.querySelector('span[aria-hidden="true"]');if(!old)continue;
 const svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v);
 p.setAttribute('d',path);svg.append(p);old.replaceWith(svg);
}
const sandbox=typeof window.ImpulsoAndroid?.isSandbox==='function'&&window.ImpulsoAndroid.isSandbox();
if(sandbox){
 document.documentElement.dataset.edition='sandbox';
 document.title='Impulso Teste';
 const brand=document.querySelector('.brand');
 brand.setAttribute('aria-label','Impulso Teste, início');
 brand.querySelector('.brand-label').textContent='Impulso Teste';
 const badge=document.createElement('span');
 badge.className='sandbox-marker';badge.textContent='TESTE · DADOS ISOLADOS';
 brand.after(badge);
}
const dashboard=document.querySelector('.dashboard'),extras=document.querySelector('.system-extra'),favorites=$('favorite-panel');
dashboard.after(favorites,extras);
const mentor=$('mentor'),context=mentor.querySelector('.mentor-context'),mode=mentor.querySelector('.mentor-mode'),main=mentor.querySelector('.mentor-main');
const detail=document.createElement('details');detail.className='player-method system-mentor-settings';
const summary=document.createElement('summary');summary.textContent='Contexto e ritmo do dia';detail.append(summary,context,mode);
main.after(detail);
function landing(){extras.hidden=document.documentElement.dataset.landing!=='true';}
document.addEventListener('impulso:view-changed',landing);landing();
function update(){
 const xp=window.impulsoStatusXP(),m=window.impulsoRanks.fromXP(xp),level=m.level,rank=m.tier.name;
 $('system-rank').textContent=rank;$('system-level').textContent='Nível '+level;$('system-xp').textContent=xp+' XP total';$('system-xp-bar').value=xp%100;$('system-next').textContent=xp%100+' / 100 XP';$('system-rank-next').textContent=m.next?'Rank '+m.next.name+' · '+m.remaining+' XP':'Rank máximo · S';
}
document.addEventListener('impulso:status-changed',update);
document.addEventListener('impulso:view-changed',update);update();
})();