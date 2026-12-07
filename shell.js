(() => {
'use strict';
const $=id=>document.getElementById(id);
const dashboard=document.querySelector('.dashboard');
// Independent execution panes; move the existing nodes, never clone forms or timers.
for(const wrapper of dashboard.querySelectorAll(':scope > .top-grid,:scope > .bottom-grid')){wrapper.replaceWith(...wrapper.children);}
const groups={
 hoje:{title:'Hoje',description:'Sua rotina, prioridades e próximos passos.',sections:['reflexao','mentor','ritual','plano','agenda','rotina','disciplina','compromisso','autocuidado']},
 executar:{title:'Foco',description:'Uma ação de cada vez.',sections:['foco','missoes','prioridades','produtividade','progresso']},
 evolucao:{title:'Evolução',description:'Acompanhe o que você construiu, sem comparações com outras pessoas.',sections:['jogador','relatorio','semana','desafios']},
 jornada:{title:'Projetos e metas',description:'Transforme seus objetivos maiores em passos possíveis.',sections:['mapa','jornada','metas']},
 estudos:{title:'Estudos e carreira',description:'Organize seu aprendizado e desenvolvimento profissional.',sections:['conhecimento','carreira','estudos']},
 academia:{title:'Academia e recuperação',description:'Acompanhe treinos, descanso e recuperação percebida.',sections:['academia','recuperacao']},
 financas:{title:'Finanças',description:'Organize seu dinheiro com clareza.',sections:['financas']},
 diario:{title:'Diário',description:'Reflita sobre o caminho e escolha o próximo passo.',sections:['diario']},
 dados:{title:'Meus dados',description:'Seu progresso, sob seu controle.',sections:['configuracoes','lembretes','dados']}
};
const panes=new Map();
for(const [name,g] of Object.entries(groups)){
 const nodes=g.sections.map(id=>{
  const section=$(id);
  if(!section)throw Error('Seção ausente: '+id);
  return section.closest('.top-grid,.bottom-grid')||section;
 });
 panes.set(name,[...new Set(nodes)]);
}
const groupFor=id=>{
 if(id==='inicio'||!id)return 'hoje';
 const target=$(id);if(!target)return null;
 for(const [name,nodes] of panes)if(nodes.some(node=>node===target||node.contains(target)))return name;
 return null;
};
let active='';
function reveal(group,id){
 if(!groups[group])return;
 active=group;
 for(const [name,nodes] of panes)for(const node of nodes)node.hidden=name!==group;

 $('screen-title').textContent=groups[group].title;
 $('screen-description').textContent=groups[group].description;
 for(const a of document.querySelectorAll('[data-view]')){
  if(a.dataset.view===group)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
 document.documentElement.dataset.screen=group;const paneChanged=window.impulsoSubnav.select(group,id);const landing=group==='hoje'&&window.impulsoSubnav.active()==='mentor';document.documentElement.dataset.landing=String(landing);document.querySelector('.welcome').hidden=!landing;$('home-overview').hidden=!landing;$('section-heading').hidden=landing;document.dispatchEvent(new Event('impulso:view-changed'));return paneChanged;
}
function currentHash(){try{return decodeURIComponent(location.hash.slice(1));}catch{return '';}}
function go(id,{scroll=true,historyEntry=true}={}){
 const group=groupFor(id);if(!group)return false;
 const paneChanged=reveal(group,id);window.impulsoRevealPanel?.(id);const targetNode=$(id);if(targetNode){for(let p=targetNode.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}if(id==="rank-roadmap")$(id).open=true;
 const hash='#'+id;
 if(historyEntry&&location.hash!==hash)history.pushState(null,'',hash);
 if(scroll){
  const target=$(id);
  if(id==='inicio'||panes.get(group).includes(target)||window.impulsoSubnav.isPanel(id))window.scrollTo({top:0,behavior:'instant'});
  else if(target)target.scrollIntoView({block:'start',behavior:(matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='off')?'instant':'smooth'});
 }
 return true;
}
window.impulsoNavigate=(id,options)=>go(id,options);
document.addEventListener('click',event=>{
 const a=event.target.closest('a[href^="#"]');
 if(!a||a.id==='next-mission-action'||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
 const id=a.getAttribute('href').slice(1);if(!groupFor(id))return;
 event.preventDefault();go(id);
},true);
function fromHistory(){const id=currentHash();go(groupFor(id)?id:'inicio',{historyEntry:false});}
window.addEventListener('hashchange',fromHistory);
window.addEventListener('popstate',fromHistory);
// Reveal the mission form before its existing listener focuses the field.
document.addEventListener('impulso:plan-goal-step',()=>go('missoes',{scroll:false}),true);
// Compact overview uses existing DOM outputs, not a second copy of the database.
let scheduled=false;
function overview(){
 scheduled=false;
 const read=id=>$(id)?.textContent||'0';
 $('home-missions').textContent=read('done-today');
 $('home-habits').textContent=read('routine-count').replace(' hoje','');
 $('home-focus').textContent=read('focus-today');
 $('home-xp').textContent='Nível '+(1+Math.floor(window.impulsoStatusXP()/100));
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(overview);}}
const observer=new MutationObserver(schedule);
for(const id of ['done-today','routine-count','focus-today','player-level'])observer.observe($(id),{childList:true,characterData:true,subtree:true});
document.addEventListener('impulso:status-changed',schedule);fromHistory();overview();
})();