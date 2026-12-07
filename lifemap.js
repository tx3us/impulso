(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-lifemap-v1';
const horizons={'30':'30 dias','90':'90 dias','365':'1 ano','1825':'5 anos'};
const areas={carreira:'Carreira',estudos:'Estudos',saude:'Saúde e treino',pessoal:'Vida pessoal',financas:'Finanças'};
const empty=()=>({goals:[]});
const text=(v,n,required=false)=>typeof v==='string'&&v.length<=n&&(!required||v.trim().length>0);
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
function validate(data){
 if(data==null)return empty();
 if(!data||!Array.isArray(data.goals)||data.goals.length>100)throw Error('Mapa da vida inválido.');
 const g=data.goals;
 if(!g.every(x=>x&&text(x.id,200,true)&&text(x.title,100,true)&&Object.hasOwn(horizons,x.horizon)&&Object.hasOwn(areas,x.area)&&text(x.why,240)&&text(x.next,180)&&validDate(x.deadline)&&text(x.projectId,200)&&typeof x.done==='boolean'&&(x.doneDate===undefined||x.doneDate===null||validDate(x.doneDate)))||new Set(g.map(x=>x.id)).size!==g.length)throw Error('Objetivos do mapa inválidos.');
 return {goals:g};
}
let state=empty(),ok=true,editing=null,filter='all';
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('map-status').textContent=s;$('map-status').dataset.error=String(error);};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const btn=(txt,fn,primary=false)=>{const b=el('button',primary?'button button-primary':'button button-ghost agenda-small',txt);b.type='button';b.addEventListener('click',fn);return b;};
function save(next,msg){
 if(!ok){report('Dados locais indisponíveis. Nenhum registro foi sobrescrito.',true);return false;}
 try{const checked=validate(next);window.impulsoStorage.write(key,JSON.stringify(checked));state=checked;render();document.dispatchEvent(new Event('impulso:map-changed'));report(msg);return true;}
 catch(e){report('Não foi possível salvar: '+e.message,true);return false;}
}
function defaultDeadline(){
 const now=new Date(),h=$('map-horizon').value;
 if(h==='30'||h==='90')now.setDate(now.getDate()+Number(h));
 else{
  const month=now.getMonth(),originalDay=now.getDate();
  now.setDate(1);now.setFullYear(now.getFullYear()+(h==='365'?1:5));
  now.setDate(Math.min(originalDay,new Date(now.getFullYear(),month+1,0).getDate()));
 }
 $('map-deadline').value=day(now);
}
function projects(){return window.impulsoJourneySnapshot().projects;}
function updateProjects(){
 const select=$('map-project'),value=select.value;
 select.replaceChildren();const none=el('option','','Sem projeto vinculado');none.value='';select.append(none);
 for(const p of projects()){const o=el('option','',p.title);o.value=p.id;select.append(o);}
 if(value&&!Array.from(select.options).some(o=>o.value===value)){const o=el('option','','Projeto removido');o.value=value;select.append(o);}
 select.value=value;
}
function reset(){editing=null;$('map-form').reset();$('map-form-title').textContent='Novo objetivo';$('map-submit').textContent='Adicionar objetivo';$('map-cancel').hidden=true;defaultDeadline();updateProjects();}
$('map-horizon').addEventListener('change',defaultDeadline);
$('map-cancel').addEventListener('click',reset);
$('map-form').addEventListener('submit',e=>{
 e.preventDefault();const old=state.goals.find(x=>x.id===editing);
 const g={id:old?.id||uid(),title:$('map-title').value.trim(),horizon:$('map-horizon').value,area:$('map-area').value,why:$('map-why').value.trim(),next:$('map-next').value.trim(),deadline:$('map-deadline').value,projectId:$('map-project').value,done:old?.done||false,doneDate:old?.doneDate??null};
 if(!g.title)return;
 if(save({...state,goals:old?state.goals.map(x=>x.id===old.id?g:x):[...state.goals,g]},old?'Objetivo atualizado.':'Objetivo adicionado ao mapa.'))reset();
});
function edit(g){
 editing=g.id;$('map-title').value=g.title;$('map-horizon').value=g.horizon;$('map-area').value=g.area;$('map-why').value=g.why;$('map-next').value=g.next;$('map-deadline').value=g.deadline;updateProjects();
 const s=$('map-project');if(g.projectId&&!Array.from(s.options).some(o=>o.value===g.projectId)){const o=el('option','','Projeto removido');o.value=g.projectId;s.append(o);}s.value=g.projectId;
 $('map-form-title').textContent='Editar objetivo';$('map-submit').textContent='Salvar alterações';$('map-cancel').hidden=false;$('map-title').focus();
}
$('map-filters').addEventListener('click',e=>{const b=e.target.closest('[data-horizon]');if(b){filter=b.dataset.horizon;render();}});
function render(){
 const ps=projects(),today=day(),list=$('map-lanes');list.replaceChildren();updateProjects();
 $('map-total').textContent=state.goals.length;
 $('map-done').textContent=state.goals.filter(g=>g.done).length;
 $('map-linked').textContent=state.goals.filter(g=>ps.some(p=>p.id===g.projectId)).length;
 for(const b of $('map-filters').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.horizon===filter));
 for(const [h,label] of Object.entries(horizons)){
  if(filter!=='all'&&filter!==h)continue;
  const lane=el('section','map-lane'),head=el('header','map-lane-head'),items=state.goals.filter(g=>g.horizon===h).sort((a,b)=>Number(a.done)-Number(b.done)||a.deadline.localeCompare(b.deadline));
  head.append(el('h3','',label),el('span','card-kicker',items.filter(g=>g.done).length+' / '+items.length+' concluídos'));lane.append(head);
  if(!items.length)lane.append(el('p','map-empty','Nenhum objetivo neste horizonte.'));
  const cards=el('ul','map-goals');
  for(const g of items){
   const p=ps.find(p=>p.id===g.projectId),card=el('li','map-goal'+(g.done?' is-done':''));
   card.append(el('span','agenda-kicker',areas[g.area]),el('h4','',g.title),el('p','card-kicker',(g.done?'Concluído':g.deadline<today?'Prazo a revisar':'Prazo')+' · '+g.deadline.split('-').reverse().join('/')));
   if(g.why)card.append(el('p','map-why',g.why));
   if(g.next)card.append(el('p','map-next','Próximo passo: '+g.next));
   if(p){
    const done=p.steps.filter(s=>s.done).length,total=p.steps.length;
    const progress=el('progress','daily-progress');progress.max=Math.max(1,total);progress.value=done;progress.setAttribute('aria-label','Etapas do projeto '+p.title);
    card.append(el('p','card-kicker','Projeto: '+p.title+' · '+done+'/'+total+' etapas'),progress);
   }else if(g.projectId)card.append(el('p','card-kicker','Projeto removido. Edite para vincular outro.'));
   const actions=el('div','study-actions');
   if(p)actions.append(btn('Ver projeto',()=>window.impulsoNavigate?.('project-list')));
   if(g.next&&!g.done)actions.append(btn('Preparar missão',()=>document.dispatchEvent(new CustomEvent('impulso:plan-goal-step',{detail:{title:g.next.slice(0,120),step:'Objetivo: '+g.title}}))));
   actions.append(btn(g.done?'Reabrir':'Concluir',()=>save({...state,goals:state.goals.map(x=>x.id===g.id?{...x,done:!x.done,doneDate:x.done?null:day()}:x)},g.done?'Objetivo reaberto.':'Objetivo concluído. Reconheça o caminho percorrido.'),!g.done));
   actions.append(btn('Editar',()=>edit(g)),btn('Excluir',()=>{if(confirm('Excluir este objetivo? O projeto vinculado será preservado.')){if(save({...state,goals:state.goals.filter(x=>x.id!==g.id)},'Objetivo removido.')&&editing===g.id)reset();}}));card.append(actions);cards.append(card);
  }
  lane.append(cards);list.append(lane);
 }
}
window.impulsoLifeMapSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoLifeMapValidate=validate;
document.addEventListener('impulso:journey-changed',render);
window.addEventListener('storage',e=>{if(e.key===key){try{state=validate(JSON.parse(e.newValue||'null'));ok=true;reset();render();}catch{ok=false;report('Falha ao ler dados.',true);}}else if(e.key==='impulso-journey-v1')queueMicrotask(render);});
reset();render();if(!ok)report('Os dados anteriores não puderam ser lidos; não serão sobrescritos.',true);
})();