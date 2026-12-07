(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-gym-v1';
const empty=()=>({plans:[],logs:[]});
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const text=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
const id=s=>text(s,200),unique=a=>new Set(a.map(x=>x.id)).size===a.length;
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const kg=n=>Number.isFinite(n)&&n>=0&&n<=10000;
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
function validate(data){
 if(data==null)return empty();
 if(!data||!Array.isArray(data.plans)||!Array.isArray(data.logs)||data.plans.length>100||data.logs.length>20000)throw Error('Dados de academia inválidos.');
 const {plans,logs}=data;
 if(!plans.every(p=>p&&id(p.id)&&text(p.name,80)&&typeof p.archived==='boolean'&&Array.isArray(p.exercises)&&p.exercises.length<=80&&p.exercises.every(x=>x&&id(x.id)&&text(x.name,100)&&integer(x.sets,1,30)&&integer(x.reps,1,300))&&unique(p.exercises))||!unique(plans))throw Error('Fichas inválidas.');
 const exercises=plans.flatMap(p=>p.exercises.map(e=>({...e,planId:p.id})));
 const exerciseMap=new Map(exercises.map(e=>[e.id,e.planId]));const today=day();if(!unique(exercises)||!logs.every(l=>l&&id(l.id)&&exerciseMap.get(l.exerciseId)===l.planId&&date(l.date)&&l.date<=today&&integer(l.sets,1,30)&&integer(l.reps,1,300)&&kg(l.load))||!unique(logs))throw Error('Registros de treino inválidos.');
 return {plans,logs};
}
let state=empty(),ok=true,selected='';
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('gym-status').textContent=s;$('gym-status').dataset.error=String(error);};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const btn=(text,fn,primary=false)=>{const b=el('button',primary?'button button-primary':'button button-ghost agenda-small',text);b.type='button';b.addEventListener('click',fn);return b;};
const fmt=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(n);
function save(next,msg){
 if(!ok){report('Dados locais indisponíveis. Nenhum registro anterior foi sobrescrito.',true);return false;}
 try{const checked=validate(next);window.impulsoStorage.write(key,JSON.stringify(checked));state=checked;render();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}
 catch(e){report('Não foi possível salvar: '+e.message,true);return false;}
}
function option(value,label){const o=el('option','',label);o.value=value;return o;}
function allExercises(activeOnly=false){return state.plans.filter(p=>!activeOnly||!p.archived).flatMap(p=>p.exercises.map(e=>({...e,planId:p.id,plan:p.name})));}
function selectExercise(exercise){
 selected=exercise.id;$('gym-log-exercise').value=selected;$('gym-log-sets').value=exercise.sets;$('gym-log-reps').value=exercise.reps;
 $('gym-log-load').focus();renderHistory();
}
$('gym-plan-form').addEventListener('submit',e=>{
 e.preventDefault();const name=$('gym-plan-name').value.trim();if(!name)return;
 if(state.plans.some(p=>p.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR'))){report('Já existe uma ficha com esse nome.',true);return;}
 if(save({...state,plans:[...state.plans,{id:uid(),name,archived:false,exercises:[]}]},'Ficha criada. Adicione exercícios.'))$('gym-plan-form').reset();
});
$('gym-log-exercise').addEventListener('change',()=>{
 selected=$('gym-log-exercise').value;const ex=allExercises(true).find(e=>e.id===selected);
 if(ex){$('gym-log-sets').value=ex.sets;$('gym-log-reps').value=ex.reps;}renderHistory();
});
$('gym-log-form').addEventListener('submit',e=>{
 e.preventDefault();const ex=allExercises(true).find(e=>e.id===$('gym-log-exercise').value);
 const l={id:uid(),exerciseId:ex?.id,planId:ex?.planId,date:$('gym-log-date').value,sets:$('gym-log-sets').valueAsNumber,reps:$('gym-log-reps').valueAsNumber,load:$('gym-log-load').valueAsNumber};
 if(!ex||!date(l.date)||l.date>day()||!integer(l.sets,1,30)||!integer(l.reps,1,300)||!kg(l.load)){report('Confira exercício, data, séries, repetições e carga.',true);return;}
 if(save({...state,logs:[...state.logs,l]},'Treino registrado.')){$('gym-log-load').value='';$('gym-log-load').focus();}
});
$('gym-history-exercise').addEventListener('change',renderHistory);
function renderHistory(){
 const all=allExercises(),filter=$('gym-history-exercise'),chosen=filter.value||selected;
 filter.replaceChildren(option('','Selecione um exercício'),...all.map(e=>option(e.id,e.plan+' · '+e.name)));
 if(all.some(e=>e.id===chosen))filter.value=chosen;else if(all.length===1)filter.value=all[0].id;
 const logs=state.logs.filter(l=>l.exerciseId===filter.value),ex=all.find(e=>e.id===filter.value);
 $('gym-history-title').textContent=ex?ex.name:'Escolha um exercício';
 $('gym-best').textContent=logs.length?fmt(Math.max(...logs.map(l=>l.load)))+' kg':'—';
 $('gym-volume').textContent=logs.length?fmt(logs.reduce((s,l)=>s+l.sets*l.reps*l.load,0))+' kg':'—';
 const dates=new Map();for(const l of logs)dates.set(l.date,Math.max(dates.get(l.date)||0,l.load));
 const recent=[...dates.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-7),max=Math.max(1,...recent.map(x=>x[1]));
 const chart=$('gym-chart');chart.replaceChildren();
 for(const [d,load] of recent){const item=el('div','gym-chart-row'),bar=el('span','gym-chart-track'),fill=el('span','gym-chart-fill');fill.style.width=(load/max*100)+'%';bar.append(fill);item.append(el('span','',d.slice(8)+'/'+d.slice(5,7)),bar,el('strong','',fmt(load)+' kg'));chart.append(item);}
 $('gym-history-empty').hidden=logs.length>0;
 const list=$('gym-history');list.replaceChildren();
 for(const l of [...logs].reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30)){
  const row=el('li','study-log'),copy=el('div','');
  copy.append(el('strong','',l.sets+' × '+l.reps+' · '+fmt(l.load)+' kg'),el('p','study-course-meta',l.date.split('-').reverse().join('/')));
  row.append(copy,btn('Excluir',()=>{if(confirm('Excluir este registro de treino?'))save({...state,logs:state.logs.filter(x=>x.id!==l.id)},'Registro excluído.');}));list.append(row);
 }
}
function render(){
 const active=allExercises(true),chosen=$('gym-log-exercise').value||selected;
 $('gym-log-exercise').replaceChildren(option('','Selecione um exercício'),...active.map(e=>option(e.id,e.plan+' · '+e.name)));
 if(active.some(e=>e.id===chosen))$('gym-log-exercise').value=chosen;else if(active.length===1)$('gym-log-exercise').value=active[0].id;
 selected=$('gym-log-exercise').value;$('gym-log-submit').disabled=!active.length;$('gym-log-date').max=day();
 const week=new Date();week.setDate(week.getDate()-6);const recent=state.logs.filter(l=>l.date>=day(week)&&l.date<=today);
 $('gym-days').textContent=new Set(recent.map(l=>l.date)).size;
 $('gym-sets').textContent=recent.reduce((s,l)=>s+l.sets,0);
 $('gym-exercises').textContent=new Set(recent.map(l=>l.exerciseId)).size;
 const list=$('gym-plans');list.replaceChildren();$('gym-empty').hidden=state.plans.length>0;
 for(const p of state.plans){
  const card=el('li','gym-plan'),head=el('div','study-course-top'),copy=el('div','');
  copy.append(el('span','agenda-kicker',p.archived?'ARQUIVADA':'FICHA DE TREINO'),el('h3','',p.name));head.append(copy,btn(p.archived?'Reativar':'Arquivar',()=>save({...state,plans:state.plans.map(x=>x.id===p.id?{...x,archived:!x.archived}:x)},p.archived?'Ficha reativada.':'Ficha arquivada. Histórico preservado.')));card.append(head);
  const exercises=el('ul','gym-exercise-list');
  for(const ex of p.exercises){const row=el('li','study-log'),info=el('div','');info.append(el('strong','',ex.name),el('p','study-course-meta','Planejado: '+ex.sets+' × '+ex.reps));row.append(info);if(!p.archived)row.append(btn('Registrar',()=>selectExercise({...ex,planId:p.id}),true));exercises.append(row);}
  card.append(exercises);
  if(!p.archived){
   const form=el('form','gym-exercise-form'),name=el('input',''),sets=el('input',''),reps=el('input',''),add=el('button','button','Adicionar');
   name.required=true;name.maxLength=100;name.placeholder='Ex.: Supino reto';name.setAttribute('aria-label','Nome do exercício');
   for(const [input,label,max,value] of [[sets,'Séries previstas',30,3],[reps,'Repetições previstas',300,10]]){input.type='number';input.required=true;input.min=1;input.max=max;input.step=1;input.value=value;input.setAttribute('aria-label',label);const field=el('label','form-field');field.append(el('span','',label),input);form.append(field);}
   form.prepend(name);add.type='submit';form.append(add);
   form.addEventListener('submit',e=>{e.preventDefault();const title=name.value.trim();if(!title)return;if(p.exercises.some(x=>x.name.toLocaleLowerCase('pt-BR')===title.toLocaleLowerCase('pt-BR'))){report('Esse exercício já existe nesta ficha.',true);return;}save({...state,plans:state.plans.map(x=>x.id===p.id?{...x,exercises:[...x.exercises,{id:uid(),name:title,sets:sets.valueAsNumber,reps:reps.valueAsNumber}]}:x)},'Exercício adicionado.');});
   card.append(form);
  }
  list.append(card);
 }
 renderHistory();
}
window.impulsoGymSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoGymValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;render();}catch{ok=false;report('Falha ao ler os dados.',true);}});
let shown=day();window.impulsoClock.every(()=>{if(shown!==day()){if($('gym-log-date').value===shown)$('gym-log-date').value=day();shown=day();render();}},60000);
$('gym-log-date').value=day();render();if(!ok)report('Os registros salvos não puderam ser lidos e não serão sobrescritos.',true);
})();