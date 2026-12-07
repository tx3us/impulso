(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-nofap-v1',DAY=86400000;
const empty=()=>({start:null,history:[],checkins:[]});
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const stamp=n=>Number.isSafeInteger(n)&&n>=0&&n<=8640000000000000;
function validate(data){
 if(data==null)return empty();
 if(!data||!(data.start===null||stamp(data.start))||!Array.isArray(data.history)||data.history.length>5000)throw Error('Contador inválido.');
 if(!data.history.every(x=>x&&stamp(x.start)&&stamp(x.end)&&x.start<=x.end))throw Error('Histórico do contador inválido.');
 for(let i=1;i<data.history.length;i++)if(data.history[i].start<data.history[i-1].end)throw Error('Períodos sobrepostos.');
 if(data.start!==null&&data.history.length&&data.start<data.history.at(-1).end)throw Error('Início incompatível com o histórico.');
 const checkins=data.checkins??[];if(!Array.isArray(checkins)||checkins.length>20000||!checkins.every(dateOK)||new Set(checkins).size!==checkins.length)throw Error('Práticas pessoais inválidas.');return {start:data.start,history:data.history.map(x=>({start:x.start,end:x.end})),checkins:[...checkins]};
}
let state=empty(),ok=true;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('nofap-status').textContent=s;$('nofap-status').dataset.error=String(error);};
const local=t=>{const d=new Date(t),pad=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());};
const duration=n=>Math.max(0,Math.floor(n/DAY));
const formatDate=t=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
function save(next,msg){if(!ok){report('Não foi possível ler os dados anteriores; eles não serão sobrescritos.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}catch(e){report('Não foi possível salvar: '+e.message,true);return false;}}
function tick(){
 const active=state.start!==null,elapsed=active?Math.max(0,Date.now()-state.start):0;
 $('nofap-days').textContent=active?String(duration(elapsed)):'—';
 $('nofap-clock').textContent=active?String(Math.floor(elapsed/3600000)%24).padStart(2,'0')+'h '+String(Math.floor(elapsed/60000)%60).padStart(2,'0')+'min':'Ainda não iniciado';
 const best=Math.max(elapsed,0,...state.history.map(x=>x.end-x.start));
 $('nofap-best').textContent=duration(best)+' dias';
}
function calendar(){
 const grid=$('nofap-calendar');grid.replaceChildren();
 for(let i=29;i>=0;i--){
  const d=new Date();d.setDate(d.getDate()-i);d.setHours(0,0,0,0);
  const start=d.getTime(),next=new Date(d);next.setDate(next.getDate()+1);const end=next.getTime();
  const restarts=state.history.filter(h=>h.end>=start&&h.end<end).length;
  const active=(state.start!==null&&state.start<end&&Date.now()>=start)||state.history.some(h=>h.start<end&&h.end>start);
  const cell=document.createElement('span');cell.className='nofap-day'+(restarts?' is-restart':active?' is-active':'');
  cell.title=d.toLocaleDateString('pt-BR')+' · '+(restarts?restarts+' recomeço(s)':active?'Período registrado':'Sem registro');
  cell.setAttribute('aria-label',cell.title);
  const date=document.createElement('span');date.textContent=d.getDate()+'/'+(d.getMonth()+1);
  const mark=document.createElement('strong');mark.textContent=restarts?(restarts>1?'◆'+restarts:'◆'):active?'●':'○';
  cell.append(date,mark);grid.append(cell);
 }
}

function render(){renderCheckin();
 calendar();
 tick();
 const active=state.start!==null;
 $('nofap-since').textContent=active?'Início: '+formatDate(state.start):'Defina quando começou seu compromisso.';
 $('nofap-restart').disabled=!active;$('nofap-clear').disabled=!active&&!state.history.length;
 $('nofap-start').value=active?local(state.start):local(Date.now());
 $('nofap-restarts').textContent=String(state.history.length);
 $('nofap-empty').hidden=state.history.length>0;
 const list=$('nofap-history');list.replaceChildren();
 for(const h of [...state.history].reverse().slice(0,12)){
  const li=document.createElement('li');li.className='study-log';
  const info=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p');
  title.textContent=duration(h.end-h.start)+' dias completos';detail.className='card-kicker';detail.textContent=formatDate(h.start)+' até '+formatDate(h.end);info.append(title,detail);li.append(info);list.append(li);
 }
}
$('nofap-form').addEventListener('submit',e=>{
 e.preventDefault();const value=$('nofap-start').value,t=new Date(value).getTime();
 if(!stamp(t)||t>Date.now()){report('Escolha uma data e hora válidas, sem usar uma data futura.',true);return;}
 if(state.history.length&&t<state.history.at(-1).end){report('A data não pode ser anterior ao fim do último período. Você pode limpar o histórico se quiser começar do zero.',true);return;}
 save({...state,start:t},state.start===null?'Contador iniciado.':'Data inicial ajustada.');
});
$('nofap-restart').addEventListener('click',()=>{
 if(state.start===null||!confirm('Registrar o período atual e recomeçar a partir de agora? Seu histórico e seu XP serão preservados.'))return;
 const now=Date.now();if(now<state.start){report('Confira o relógio do dispositivo.',true);return;}
 save({...state,start:now,history:[...state.history,{start:state.start,end:now}]},'Novo começo registrado. O caminho que você já percorreu continua valendo.');
});
$('nofap-clear').addEventListener('click',()=>{if(confirm('Apagar apenas o contador NoFap e todo o seu histórico deste dispositivo? Os outros dados não serão alterados.'))save(empty(),'Contador e histórico apagados.');});
window.impulsoNoFapSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoNoFapValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;render();document.dispatchEvent(new Event('impulso:data-changed'));}catch{ok=false;report('Falha ao ler os dados.',true);}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();calendar();}});
window.impulsoClock.every(()=>{if(!document.hidden&&!$('compromisso').hidden&&$('nofap-panel').open)tick();},15000);
$('nofap-panel').addEventListener('toggle',()=>{if($('nofap-panel').open)tick();});
const milestones=[1,3,7,14,30,60,90,180,365];
function summary(){
 const now=Date.now(),active=state.start!==null&&state.start<=now,current=active?duration(now-state.start):0,history=state.history.filter(x=>x.end<=now),best=Math.max(current,0,...history.map(x=>duration(x.end-x.start)));
 const marks=Object.create(null);for(const x of history){const d=day(new Date(x.end));marks[d]=(marks[d]||0)+1;}
 return {active,current,best,restarts:history.length,marks,checkins:state.checkins.filter(d=>d<=day()),milestones:milestones.filter(x=>x<=best),next:milestones.find(x=>x>best)??null};
}
window.impulsoNoFapSummary=summary;
function renderCheckin(){const b=$('nofap-checkin');b.disabled=state.checkins.includes(day());b.textContent=b.disabled?'Prática registrada hoje':'Registrar prática de hoje';}
$('nofap-checkin').addEventListener('click',()=>{if(!state.checkins.includes(day()))save({...state,checkins:[...state.checkins,day()]},'Prática consciente registrada.');});
let lastSignature='';
function refresh(){const s=summary(),sig=JSON.stringify([day(),s.current,s.best,s.milestones]);if(sig!==lastSignature){lastSignature=sig;renderCheckin();calendar();document.dispatchEvent(new Event('impulso:data-changed'));}}
window.impulsoClock.every(()=>{if(!document.hidden)refresh();},60000);window.addEventListener('focus',refresh);
render();if(!ok)report('Dados anteriores indisponíveis; eles não serão sobrescritos.',true);
})();