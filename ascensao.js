/* Ascensão: keep the actionable content first, all details reachable. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),mentor=$('mentor'),context=mentor.querySelector('.system-mentor-settings');
const explanation=document.createElement('div');explanation.className='mentor-explanation';
explanation.append($('mentor-why'),$('mentor-pattern'));context.querySelector('summary').after(explanation);
context.append(mentor.querySelector('.mentor-footer'));
context.querySelector('summary').textContent='Entender e ajustar sugestão';
$('mentor-heading').textContent='Próxima ação';
$('welcome-title').textContent='Sua evolução';
const dashboard=document.querySelector('.dashboard'),overview=$('home-overview');
dashboard.after(overview);
const picker=$('section-picker'),nav=$('section-subnav'),anchor=document.createComment('section navigation');
picker.before(anchor);
function layout(){
 const landing=document.documentElement.dataset.landing==='true';
 const pane=window.impulsoSubnav.active();document.documentElement.dataset.pane=pane;
 const tab=nav.querySelector('[aria-current="page"]');
 if(!landing&&tab)$('screen-title').textContent=pane==='produtividade'?'Planejamento':tab.textContent;
 if(landing){overview.after(picker,nav);}
 else{anchor.after(picker,nav);}
}
document.addEventListener('impulso:view-changed',layout);layout();
})();
