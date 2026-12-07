(() => {
'use strict';
const key='impulso-journey-v1', $=id=>document.getElementById(id);
const empty=()=>({projects:[],checkins:[],wins:[],circles:[]});
const areas={carreira:'Carreira',estudos:'Estudos',saude:'Saúde e treino',pessoal:'Pessoal',financas:'Finanças'};
const energy={low:'Baixa',medium:'Moderada',high:'Alta'};
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const txt=(s,n,req=false)=>typeof s==='string'&&s.length<=n&&(!req||s.trim().length>0);
const id=s=>txt(s,200,true),unique=a=>new Set(a.map(x=>x.id)).size===a.length;
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
const link=s=>{if(s==='')return true;try{return new URL(s).protocol==='https:';}catch{return false;}};
function validate(data){
 if(!data||!Array.isArray(data.projects)||!Array.isArray(data.checkins)||!Array.isArray(data.wins)||!Array.isArray(data.circles))throw Error('Dados da jornada inválidos.');
 const {projects,checkins,wins,circles}=data;
 if(projects.length>100||checkins.length>3650||wins.length>3650||circles.length>30)throw Error('Limite de registros atingido.');
 if(!projects.every(p=>p&&id(p.id)&&txt(p.title,100,true)&&Object.hasOwn(areas,p.area)&&txt(p.why,240)&&txt(p.deadline,10)&&(p.deadline===''||date(p.deadline))&&Array.isArray(p.steps)&&p.steps.length<=60&&p.steps.every(s=>s&&id(s.id)&&txt(s.title,150,true)&&typeof s.done==='boolean'&&(s.doneDate===undefined||s.doneDate===null||date(s.doneDate)))&&unique(p.steps))||!unique(projects))throw Error('Projetos inválidos.');
 if(!checkins.every(x=>x&&date(x.date)&&Object.hasOwn(energy,x.energy)&&txt(x.note,240))||new Set(checkins.map(x=>x.date)).size!==checkins.length)throw Error('Check-ins inválidos.');
 if(!wins.every(x=>x&&id(x.id)&&date(x.date)&&txt(x.title,180,true))||!unique(wins))throw Error('Vitórias inválidas.');
 if(!circles.every(x=>x&&id(x.id)&&txt(x.name,100,true)&&txt(x.link,500)&&link(x.link)&&txt(x.intent,180))||!unique(circles))throw Error('Círculos inválidos.');
 return {projects,checkins,wins,circles};
}
let state=empty(),ok=true,chosen='medium',editing=null;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||JSON.stringify(empty())));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('journey-status').textContent=s;$('journey-status').dataset.error=String(error);};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const button=(text,fn,cls='button button-ghost agenda-small')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
function save(next,msg){if(!ok){report('Armazenamento indisponível. Dados anteriores preservados.',true);return false;}try{validate(next);window.impulsoStorage.write(key,JSON.stringify(next));state=next;render();document.dispatchEvent(new Event("impulso:journey-changed"));document.dispatchEvent(new Event("impulso:data-changed"));report(msg);return true;}catch(e){report('Não foi possível salvar: '+e.message,true);return false;}}
function showEnergy(){
 for(const b of $('journey-energy').querySelectorAll('[data-energy]'))b.setAttribute('aria-pressed',String(b.dataset.energy===chosen));
 $('journey-guide').textContent=chosen==='low'?'Cuide de uma necessidade básica. Escolha um passo de cinco minutos ou procure apoio. Descanso também conta.':chosen==='high'?'Escolha uma tarefa importante e reserve espaço para descansar.':'Escolha uma prioridade possível. Comece pequeno, faça pausas e avance no seu ritmo.';
}
function checkin(){const x=state.checkins.find(x=>x.date===day());chosen=x?.energy||'medium';$('journey-note').value=x?.note||'';showEnergy();}
$('journey-energy').addEventListener('click',e=>{const b=e.target.closest('[data-energy]');if(b&&Object.hasOwn(energy,b.dataset.energy)){chosen=b.dataset.energy;showEnergy();}});
$('journey-checkin').addEventListener('submit',e=>{e.preventDefault();const x={date:day(),energy:chosen,note:$('journey-note').value.trim()};save({...state,checkins:[...state.checkins.filter(c=>c.date!==x.date),x]},'Check-in salvo. Seu ritmo pode mudar.');});
let end=null,left=300000;
let sprintTimer=null;function tick(){const remain=end===null?left:Math.max(0,end-Date.now()),s=Math.ceil(remain/1000);const display=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');if($('sprint-clock').textContent!==display)$('sprint-clock').textContent=display;if(end!==null&&remain===0){end=null;left=0;$('sprint-message').textContent='Cinco minutos concluídos. Você pode descansar ou continuar por escolha própria.';}const label=end!==null?'Pausar':remain===0?'Novo começo':remain<300000?'Continuar':'Começar';if($('sprint-toggle').textContent!==label)$('sprint-toggle').textContent=label;if(end===null&&sprintTimer!==null){clearInterval(sprintTimer);sprintTimer=null;}else if(end!==null&&sprintTimer===null)sprintTimer=setInterval(tick,1000);}
$('sprint-toggle').addEventListener('click',()=>{if(end!==null){left=Math.max(0,end-Date.now());end=null;}else{if(left<=0)left=300000;end=Date.now()+left;$('sprint-message').textContent='Faça apenas o próximo passo. Não precisa terminar tudo.';}tick();});
$('sprint-reset').addEventListener('click',()=>{end=null;left=300000;$('sprint-message').textContent='Um pequeno começo vale mais que um plano perfeito.';tick();});tick();
function reset(){editing=null;$('project-form').reset();$('project-submit').textContent='Criar projeto';$('project-cancel').hidden=true;}
$('project-cancel').addEventListener('click',reset);
$('project-form').addEventListener('submit',e=>{e.preventDefault();const old=state.projects.find(x=>x.id===editing),p={id:old?.id||uid(),title:$('project-title').value.trim(),area:$('project-area').value,why:$('project-why').value.trim(),deadline:$('project-deadline').value,steps:old?.steps||[]};if(!p.title)return;if(save({...state,projects:old?state.projects.map(x=>x.id===p.id?p:x):[...state.projects,p]},old?'Projeto atualizado.':'Projeto criado. Escolha a primeira etapa.'))reset();});
function update(p,fn,msg){return save({...state,projects:state.projects.map(x=>x.id===p.id?fn(x):x)},msg);}
function renderProjects(){
 const list=$('project-list');list.replaceChildren();$('project-empty').hidden=state.projects.length>0;let total=0,done=0;
 for(const p of state.projects){
  const n=p.steps.filter(s=>s.done).length;done+=n;total+=p.steps.length;
  const card=el('li','journey-project'),head=el('div','study-course-top'),copy=el('div','');
  copy.append(el('span','study-kind',areas[p.area]),el('h3','',p.title));head.append(copy,el('strong','study-percent',p.steps.length?Math.round(n/p.steps.length*100)+'%':'0%'));card.append(head);
  if(p.why)card.append(el('p','journey-why','Meu motivo: '+p.why));
  if(p.deadline)card.append(el('p','study-course-meta','Prazo: '+p.deadline.split('-').reverse().join('/')));
  const progress=el('progress','daily-progress');progress.max=Math.max(1,p.steps.length);progress.value=n;progress.setAttribute('aria-label','Etapas de '+p.title);card.append(progress,el('p','study-course-meta',n+' de '+p.steps.length+' etapas'));
  const steps=el('ul','journey-steps');
  for(const s of p.steps){const row=el('li','journey-step'),label=el('label','routine-label'),check=el('input','');check.type='checkbox';check.checked=s.done;label.append(check,el('span','',s.title));check.addEventListener('change',()=>{const value=check.checked;if(!update(p,x=>({...x,steps:x.steps.map(t=>t.id===s.id?{...t,done:value,doneDate:value?day():null}:t)}),value?'Etapa concluída! Progresso real.':'Etapa reaberta.'))check.checked=!value;});row.append(label,button('Excluir',()=>{if(confirm('Excluir esta etapa?'))update(p,x=>({...x,steps:x.steps.filter(t=>t.id!==s.id)}),'Etapa excluída.');}));steps.append(row);}
  card.append(steps);
  const form=el('form','journey-step-form'),input=el('input',''),add=el('button','button','Adicionar etapa');input.required=true;input.maxLength=150;input.placeholder='Um próximo passo concreto';input.setAttribute('aria-label','Nova etapa de '+p.title);add.type='submit';form.append(input,add);form.addEventListener('submit',e=>{e.preventDefault();const title=input.value.trim();if(title)update(p,x=>({...x,steps:[...x.steps,{id:uid(),title,done:false}]}),'Etapa adicionada.');});card.append(form);
  const actions=el('div','study-actions'),next=p.steps.find(s=>!s.done);
  if(next)actions.append(button('Preparar próxima missão',()=>{document.dispatchEvent(new CustomEvent('impulso:plan-goal-step',{detail:{title:next.title.slice(0,120),step:'Projeto: '+p.title}}));$('missoes').scrollIntoView({block:'start',behavior:'smooth'});},'button button-primary'));
  actions.append(button('Editar',()=>{editing=p.id;$('project-title').value=p.title;$('project-area').value=p.area;$('project-why').value=p.why;$('project-deadline').value=p.deadline;$('project-submit').textContent='Salvar projeto';$('project-cancel').hidden=false;$('project-title').focus();}),button('Excluir projeto',()=>{if(confirm('Excluir projeto e suas etapas?')&&save({...state,projects:state.projects.filter(x=>x.id!==p.id)},'Projeto excluído.')&&editing===p.id)reset();}));card.append(actions);list.append(card);
 }
 $('journey-project-count').textContent=state.projects.length;$('journey-step-count').textContent=done+' / '+total;
}
$('win-form').addEventListener('submit',e=>{e.preventDefault();const input=$('win-title'),title=input.value.trim();if(title&&save({...state,wins:[...state.wins,{id:uid(),date:day(),title}]},'Vitória registrada. Reconheça seu esforço.'))input.value='';});
$('circle-form').addEventListener('submit',e=>{e.preventDefault();const c={id:uid(),name:$('circle-name').value.trim(),link:$('circle-link').value.trim(),intent:$('circle-intent').value.trim()};if(!c.name||!link(c.link)){report('Informe um nome e um endereço HTTPS válido (opcional).',true);return;}if(save({...state,circles:[...state.circles,c]},'Círculo adicionado.'))$('circle-form').reset();});
function render(){
 renderProjects();$('win-total').textContent=state.wins.length;
 const wins=$('win-list');wins.replaceChildren();$('win-empty').hidden=state.wins.length>0;
 for(const w of [...state.wins].reverse().slice(0,12)){const row=el('li','study-log'),copy=el('div','');copy.append(el('strong','',w.title),el('p','study-course-meta',w.date.split('-').reverse().join('/')));row.append(copy,button('Excluir',()=>{if(confirm('Excluir esta vitória?'))save({...state,wins:state.wins.filter(x=>x.id!==w.id)},'Vitória excluída.');}));wins.append(row);}
 const circles=$('circle-list');circles.replaceChildren();$('circle-empty').hidden=state.circles.length>0;
 for(const c of state.circles){const row=el('li','study-log'),copy=el('div',''),actions=el('div','study-actions');copy.append(el('strong','',c.name),el('p','study-course-meta',c.intent));if(c.link){const a=el('a','button button-ghost agenda-small','Abrir');a.href=c.link;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);}actions.append(button('Excluir',()=>{if(confirm('Excluir este círculo?'))save({...state,circles:state.circles.filter(x=>x.id!==c.id)},'Círculo excluído.');}));row.append(copy,actions);circles.append(row);}
 $('journey-checkin-saved').textContent=state.checkins.some(c=>c.date===day())?'Check-in de hoje registrado.':'Faça seu check-in quando quiser.';
}
window.impulsoJourneySnapshot=()=>JSON.parse(JSON.stringify(state));
window.impulsoJourneyValidate=data=>validate(data??empty());
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||JSON.stringify(empty())));ok=true;checkin();render();}catch{ok=false;report('Falha na leitura dos dados.',true);}});
let shown=day();window.impulsoClock.every(()=>{if(shown!==day()){shown=day();checkin();render();}},60000);
checkin();render();if(!ok)report('Não foi possível ler os dados da jornada; não serão sobrescritos.',true);
})();