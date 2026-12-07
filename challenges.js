(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-challenges-v1';
const types={
 missions:{name:'Missões concluídas',unit:'missões',suggest:3,max:100,icon:'✓',target:'missoes'},
 focus:{name:'Sessões de foco',unit:'sessões',suggest:3,max:100,icon:'◴',target:'foco'},
 study:{name:'Minutos de estudo',unit:'min',suggest:90,max:5040,icon:'▤',target:'estudos'},
 gym:{name:'Dias de treino registrados',unit:'dias',suggest:2,max:7,icon:'◇',target:'academia'},
 habits:{name:'Hábitos concluídos',unit:'hábitos',suggest:5,max:210,icon:'◎',target:'rotina'},
 discipline:{name:'Dias de disciplina praticada',unit:'dias',suggest:3,max:7,icon:'↗',target:'disciplina'}
};
const empty=()=>({items:[]});
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const plus=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return day(d);};
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
function validate(data){
 if(data==null)return empty();
 if(!data||!Array.isArray(data.items)||data.items.length>500)throw Error('Desafios inválidos.');
 const items=data.items;
 if(!items.every(x=>x&&typeof x.id==='string'&&x.id.length>0&&x.id.length<=200&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=100&&Object.hasOwn(types,x.type)&&Number.isInteger(x.target)&&x.target>=1&&x.target<=types[x.type].max&&validDate(x.start)&&typeof x.archived==='boolean'&&(x.earned===null||(validDate(x.earned)&&x.earned>=x.start&&x.earned<=plus(x.start,6))))||new Set(items.map(x=>x.id)).size!==items.length)throw Error('Registros de desafios inválidos.');
 return {items};
}
let state=empty(),ok=true,editing=null;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const report=(s,error=false)=>{$('challenge-status').textContent=s;$('challenge-status').dataset.error=String(error);};
const btn=(txt,fn,primary=false)=>{const b=el('button',primary?'button button-primary':'button button-ghost agenda-small',txt);b.type='button';b.addEventListener('click',fn);return b;};
function write(next){
 if(!ok)throw Error('Armazenamento indisponível; dados anteriores preservados.');
 const checked=validate(next);window.impulsoStorage.write(key,JSON.stringify(checked));state=checked;document.dispatchEvent(new Event("impulso:data-changed"));
}
function save(next,msg){try{write(next);render();report(msg);return true;}catch(e){report(e.message,true);return false;}}
function collect(){
 const missions=window.impulsoMissionSnapshot();
 const stamp=t=>Number.isFinite(t)?day(new Date(t)):'';
 return {
  missions:missions.tasks.filter(t=>Number.isFinite(t.completedAt)).map(t=>[stamp(t.completedAt),1]),
  focus:missions.sessions.map(s=>[stamp(s.finishedAt),1]),
  study:window.impulsoStudySnapshot().logs.map(l=>[l.date,l.minutes]),
  gym:[...new Set(window.impulsoGymSnapshot().logs.map(l=>l.date))].map(d=>[d,1]),
  habits:window.impulsoRoutineSnapshot().flatMap(h=>[...new Set(h.days)].map(d=>[d,1])),
  discipline:[...new Set(window.impulsoDisciplineSnapshot().attempts.filter(a=>a.result==='acted').map(a=>a.date))].map(d=>[d,1])
 };
}
function progress(item,source){
 const end=plus(item.start,6),today=day(),days=new Map();
 for(const [d,v] of source[item.type])if(d>=item.start&&d<=end&&d<=today)days.set(d,(days.get(d)||0)+v);
 let total=0,earned=null;
 for(const [d,v] of [...days].sort((a,b)=>a[0].localeCompare(b[0]))){total+=v;if(total>=item.target&&earned===null)earned=d;}
 return {total,earned};
}
function reset(){
 editing=null;$('challenge-form').reset();$('challenge-start').value=day();$('challenge-form-title').textContent='Novo desafio de 7 dias';$('challenge-submit').textContent='Aceitar desafio';$('challenge-cancel').hidden=true;
 setType();
}
function setType(){const type=types[$('challenge-type').value];$('challenge-target').max=type.max;$('challenge-target').value=type.suggest;$('challenge-unit').textContent=type.unit;}
$('challenge-type').addEventListener('change',setType);
$('challenge-cancel').addEventListener('click',reset);
$('challenge-form').addEventListener('submit',e=>{
 e.preventDefault();const old=state.items.find(x=>x.id===editing);
 const type=$('challenge-type').value,start=$('challenge-start').value,title=$('challenge-title').value.trim()||types[type].name;
 if(!old&&state.items.filter(x=>!x.archived&&!x.earned&&plus(x.start,6)>=day()).length>=3){report('Escolha até três desafios ativos de cada vez. Arquive um ou espere o fim do período.',true);return;}
 const item={id:old?.id||uid(),type,title,start,target:$('challenge-target').valueAsNumber,archived:old?.archived||false,earned:null};
 if(old?.earned){report('Um desafio já conquistado não precisa ser alterado.',true);return;}
 if(save({items:old?state.items.map(x=>x.id===old.id?item:x):[...state.items,item]},old?'Desafio ajustado.':'Desafio aceito. O progresso vem dos seus registros.'))reset();
});
let signature='',queued=false,rendering=false;
function render(){
 if(rendering)return;rendering=true;
 try{
  const source=collect(),today=day(),results=state.items.map(x=>({item:x,...progress(x,source)}));
  const next=state.items.map(x=>{const r=results.find(y=>y.item.id===x.id);return !x.earned&&r.earned&&!x.archived?{...x,earned:r.earned}:x;});
  if(next.some((x,i)=>x!==state.items[i])){try{write({items:next});report('Novo marco alcançado. Reconheça seu esforço!');}catch(e){report(e.message,true);}}
  const sig=JSON.stringify([state,results.map(r=>r.total),today]);
  if(sig===signature)return;signature=sig;
  $('challenge-active').textContent=state.items.filter(x=>!x.archived&&!x.earned&&x.start<=today&&plus(x.start,6)>=today).length;
  $('challenge-earned').textContent=state.items.filter(x=>x.earned).length;
  $('challenge-empty').hidden=state.items.length>0;
  const list=$('challenge-list');list.replaceChildren();
  for(const item of [...state.items].reverse()){
   const type=types[item.type],r=results.find(x=>x.item.id===item.id),end=plus(item.start,6);
   const status=item.earned?'Conquistado':item.archived?'Arquivado':today<item.start?'Agendado':today>end?'Período encerrado':'Em andamento';
   const card=el('li','challenge-item'+(item.earned?' is-earned':'')),head=el('div','challenge-item-head');
   const icon=el('span','achievement-symbol',item.earned?'★':type.icon);icon.setAttribute('aria-hidden','true');
   const copy=el('div','');copy.append(el('span','agenda-kicker',status),el('h3','',item.title),el('p','card-kicker',item.start.split('-').reverse().join('/')+' a '+end.split('-').reverse().join('/')));
   head.append(icon,copy);card.append(head);
   const bar=el('progress','daily-progress');bar.max=item.target;bar.value=Math.min(r.total,item.target);bar.setAttribute('aria-label','Progresso de '+item.title);
   card.append(el('p','challenge-count',r.total+' / '+item.target+' '+type.unit),bar);
   if(item.earned)card.append(el('p','card-kicker','Medalha registrada em '+item.earned.split('-').reverse().join('/')+'. Sem bônus de XP.'));
   else if(today>end&&!item.archived)card.append(el('p','card-kicker','Seu progresso parcial continua valendo. Você pode começar outro desafio.'));
   const actions=el('div','study-actions');
   actions.append(btn('Ver atividade',()=>window.impulsoNavigate?.(type.target)));
   if(!item.earned&&!item.archived&&today<=end)actions.append(btn('Ajustar',()=>{editing=item.id;$('challenge-title').value=item.title;$('challenge-type').value=item.type;setType();$('challenge-target').value=item.target;$('challenge-start').value=item.start;$('challenge-form-title').textContent='Ajustar desafio';$('challenge-submit').textContent='Salvar';$('challenge-cancel').hidden=false;$('challenge-title').focus();}));
   if(!item.archived)actions.append(btn('Arquivar',()=>{if(save({items:state.items.map(x=>x.id===item.id?{...x,archived:true}:x)},'Desafio arquivado; progresso preservado.')&&editing===item.id)reset();}));
   actions.append(btn('Excluir',()=>{if(confirm('Excluir este desafio e sua medalha? Os registros de atividades serão preservados.')){if(save({items:state.items.filter(x=>x.id!==item.id)},'Desafio excluído.')&&editing===item.id)reset();}}));
   card.append(actions);list.append(card);
  }
 }finally{rendering=false;}
}
function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;render();});}
window.impulsoChallengeSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoChallengeValidate=validate;
document.addEventListener('impulso:data-changed',schedule);document.addEventListener('impulso:agenda-changed',schedule);
window.addEventListener('storage',e=>{if(e.key===key){try{state=validate(JSON.parse(e.newValue||'null'));ok=true;reset();}catch{ok=false;report('Falha ao ler dados.',true);}}schedule();});
window.addEventListener('focus',schedule);document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
let shown=day();window.impulsoClock.every(()=>{if(shown!==day()){shown=day();schedule();}},60000);
reset();render();if(!ok)report('Os dados anteriores não puderam ser lidos e não serão sobrescritos.',true);
})();