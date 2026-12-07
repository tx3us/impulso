(() => {
'use strict';
const $=id=>document.getElementById(id);
const groups={do:['Fazer primeiro','Importante e urgente'],plan:['Planejar','Importante, não urgente'],delegate:['Simplificar ou delegar','Urgente, menos importante'],later:['Reavaliar','Nem urgente nem importante'],inbox:['Classificar','Sem classificação']};
const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const btn=(txt,fn)=>{const b=el('button','button button-ghost agenda-small',txt);b.type='button';b.addEventListener('click',fn);return b;};
const format=d=>d.split('-').reverse().join('/');
let dirty=true,queued=false,signature='';
function render(){
 if($('produtividade').hidden)return;
 const data=window.impulsoMissionSnapshot(),today=day(),loose=today.split('-').map(Number).join('-');
 const open=data.tasks.filter(t=>!t.completedAt);
 const priorities=data.tasks.filter(t=>t.priorityDate===loose||t.priorityDate===today);
 const planned=priorities.filter(t=>!t.completedAt);
 const estimate=planned.reduce((sum,t)=>sum+(t.estimate||0),0),unknown=planned.filter(t=>!t.estimate).length;
 const query=$('matrix-search').value.trim().toLocaleLowerCase('pt-BR'),filter=$('matrix-filter').value;
 const sig=JSON.stringify([open,priorities,today,query,filter]);dirty=false;if(sig===signature)return;signature=sig;
 $('matrix-total').textContent=open.length;
 $('matrix-due').textContent=open.filter(t=>t.due&&t.due<=today).length;
 $('matrix-planned').textContent=planned.length+' / 3';
 $('matrix-minutes').textContent=estimate+' min'+(unknown?' + '+unknown+' sem estimativa':'');
 const plan=$('matrix-plan');plan.replaceChildren();
 for(const t of priorities){const li=el('li','matrix-plan-row'),copy=el('div','');copy.append(el('strong','',t.title),el('p','card-kicker',t.completedAt?'Concluída':t.estimate?t.estimate+' min previstos':'Sem estimativa'));li.append(copy);if(!t.completedAt)li.append(btn('Focar',()=>window.impulsoTaskActions.focus(t.id)));plan.append(li);}
 $('matrix-plan-empty').hidden=priorities.length>0;
 const visible=open.filter(t=>(!query||(t.title+' '+(t.nextStep||'')).toLocaleLowerCase('pt-BR').includes(query))&&(filter==='all'||(filter==='due'&&t.due&&t.due<=today)||(filter==='today'&&(t.priorityDate===loose||t.priorityDate===today))));
 const grid=$('matrix-grid');grid.replaceChildren();
 for(const [key,[label,description]] of Object.entries(groups)){
  const section=el('section','matrix-lane matrix-'+key),header=el('header','matrix-lane-head');
  const tasks=visible.filter(t=>(Object.hasOwn(groups,t.quadrant)?t.quadrant:'inbox')===key).sort((a,b)=>Number(b.priorityDate===loose)-Number(a.priorityDate===loose)||(a.due||'9999').localeCompare(b.due||'9999')||b.createdAt-a.createdAt);
  const title=el('div','');title.append(el('h3','',label),el('p','card-kicker',description));header.append(title,el('span','matrix-count',String(tasks.length)));section.append(header);
  if(!tasks.length)section.append(el('p','card-kicker','Nenhuma missão nesta categoria.'));
  const list=el('ul','matrix-list');
  for(const t of tasks){
   const row=el('li','matrix-task'),head=el('div','');head.append(el('strong','',t.title));if(t.nextStep)head.append(el('p','card-kicker',t.nextStep));
   const detail=[t.due?(t.due<today?'Prazo a revisar: ':t.due===today?'Prazo hoje: ':'Prazo: ')+format(t.due):'',t.estimate?t.estimate+' min':''].filter(Boolean).join(' · ');
   if(detail)head.append(el('p','card-kicker',detail));row.append(head);
   const actions=el('div','study-actions');
   actions.append(btn(t.priorityDate===loose?'Retirar prioridade':'Priorizar hoje',()=>window.impulsoTaskActions.priority(t.id)),btn('Editar',()=>window.impulsoTaskActions.edit(t.id)),btn('Focar',()=>window.impulsoTaskActions.focus(t.id)));
   row.append(actions);list.append(row);
  }
  section.append(list);grid.append(section);
 }
}
function schedule(){dirty=true;if(queued||$('produtividade').hidden)return;queued=true;requestAnimationFrame(()=>{queued=false;if(dirty)render();});}
$('matrix-search').addEventListener('input',schedule);$('matrix-filter').addEventListener('change',schedule);
for(const event of ['impulso:data-changed','impulso:view-changed'])document.addEventListener(event,schedule);
window.addEventListener('storage',schedule);window.addEventListener('focus',schedule);
let shown=day();window.impulsoClock.every(()=>{if(shown!==day()){shown=day();schedule();}},60000);
const dialog=$('focus-immersive-dialog'),observer=new MutationObserver(syncFocus);
function syncFocus(){
 if(!dialog.open)return;
 $('immersive-clock').textContent=$('timer-display').textContent;
 $('immersive-mode').textContent=$('timer-mode').textContent;
 $('immersive-toggle').textContent=$('timer-toggle').textContent;
 $('immersive-reset').disabled=$('timer-reset').disabled;
 const selected=$('focus-task').selectedOptions[0];$('immersive-task').textContent=selected?.value?selected.textContent:'Foco livre';
 $('immersive-status').textContent=$('timer-status').textContent;
}
$('focus-immersive-open').addEventListener('click',()=>{if(dialog.open)return;dialog.showModal();for(const id of ['timer-display','timer-mode','timer-toggle','timer-reset','timer-status','focus-task'])observer.observe($(id),{childList:true,subtree:true,characterData:true,attributes:true});syncFocus();});
$('immersive-close').addEventListener('click',()=>dialog.close());
$('immersive-toggle').addEventListener('click',()=>{$('timer-toggle').click();syncFocus();});
$('immersive-reset').addEventListener('click',()=>{if(confirm('Reiniciar o tempo desta sessão?')){$('timer-reset').click();syncFocus();}});
dialog.addEventListener('close',()=>observer.disconnect());
document.addEventListener('impulso:data-changed',syncFocus);
schedule();
})();