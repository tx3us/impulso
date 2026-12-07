(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-spiritual-v1';
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const empty=()=>({entries:[]});
function validate(data){
 if(data==null)return empty();
 if(!Array.isArray(data.entries)||data.entries.length>3650||!data.entries.every(x=>x&&dateOK(x.date)&&typeof x.read==='boolean'&&Number.isInteger(x.minutes)&&x.minutes>=0&&x.minutes<=1440&&(x.read||x.minutes>0))||new Set(data.entries.map(x=>x.date)).size!==data.entries.length)throw Error('Registros de reflexão inválidos.');
 return {entries:data.entries};
}
let state=empty(),ok=true,remaining=600000,end=null,ready=0,startedDay='',duration=10,shown=day(),interval=null;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const current=()=>state.entries.find(x=>x.date===day())||{date:day(),read:false,minutes:0};
const report=(s,error=false)=>{$('spiritual-status').textContent=s;$('spiritual-status').dataset.error=String(error);};
function save(x,msg){
 if(!ok){report('Dados anteriores indisponíveis.',true);return false;}
 try{const entries=state.entries.filter(y=>y.date!==x.date);if(x.read||x.minutes)entries.push(x);const v=validate({entries});window.impulsoStorage.write(key,JSON.stringify(v));state=v;renderRecords();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}catch(e){report(e.message,true);return false;}
}
let recordSignature='';
function renderRecords(){
 if($('reflexao').hidden||$('pref-body-reflexao')?.hidden)return;
 const x=current(),today=day(),journal=window.impulsoJournalSnapshot().entries.find(e=>e.date===today);
 const sig=JSON.stringify([today,state.entries,journal?.gratitude||'']);if(sig===recordSignature)return;recordSignature=sig;
 $('spiritual-read').textContent=x.read?'Desmarcar leitura':'Registrar leitura ou reflexão bíblica';
 $('spiritual-read').setAttribute('aria-pressed',String(x.read));
 $('spiritual-read-status').textContent=x.read?'Registrada hoje':'Ainda não registrada';
 $('spiritual-minutes').textContent=x.minutes+' min';
 $('spiritual-gratitude').textContent=journal?.gratitude?.trim()?'Gratidão registrada no diário':'Um espaço para reconhecer algo bom, se quiser.';
 $('spiritual-undo').hidden=!x.minutes;
 const list=$('spiritual-history');list.replaceChildren();
 for(const e of [...state.entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7)){
  const li=document.createElement('li');li.className='study-log';li.textContent=e.date.split('-').reverse().join('/')+' · '+(e.read?'Leitura/reflexão registrada · ':'')+e.minutes+' min de meditação';list.append(li);
 }
 $('spiritual-history-empty').hidden=!!state.entries.length;
}
function stopInterval(){if(interval!==null){clearInterval(interval);interval=null;}}
function reset(){stopInterval();end=null;ready=0;startedDay='';remaining=duration*60000;renderTimer();}
function renderTimer(){
 const seconds=Math.ceil(remaining/1000),time=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 if($('spiritual-clock').textContent!==time)$('spiritual-clock').textContent=time;
 $('spiritual-start').textContent=end!==null?'Pausar':remaining<duration*60000?'Continuar':'Começar';
 $('spiritual-start').disabled=!!ready;
 $('spiritual-duration').disabled=end!==null||remaining<duration*60000||!!ready;
 $('spiritual-record').hidden=!ready;
 $('spiritual-timer-state').textContent=ready?'Tempo concluído. Registre se realizou a prática.':end!==null?'Em andamento. Respire naturalmente, sem forçar.':remaining<duration*60000?'Pausado':'Pronto para começar';
}
function tick(){
 if(day()!==shown){shown=day();reset();renderRecords();report('Novo dia. O temporizador anterior não foi registrado automaticamente.');return;}
 if(end===null)return;
 remaining=Math.max(0,end-Date.now());
 if(remaining===0){end=null;ready=duration;stopInterval();}
 renderTimer();
}
function pause(){if(end===null)return;tick();if(end!==null){end=null;stopInterval();renderTimer();}}
$('spiritual-duration').onchange=()=>{duration=Number($('spiritual-duration').value);reset();};
$('spiritual-start').onclick=()=>{
 if(end!==null){pause();return;}
 if(ready)return;
 if(window.impulsoTimerRunning?.()){report('Há uma sessão de foco em andamento. Pause ou encerre antes de meditar.',true);return;}
 if(!startedDay)startedDay=day();
 end=Date.now()+remaining;interval=setInterval(tick,250);renderTimer();
};
$('spiritual-reset').onclick=()=>{if((end!==null||ready||remaining<duration*60000)&&!confirm('Descartar o tempo desta sessão?'))return;reset();};
$('spiritual-record').onclick=()=>{if(!ready||startedDay!==day())return;const x=current();if(save({...x,minutes:Math.min(1440,x.minutes+ready)},'Meditação registrada.'))reset();};
$('spiritual-read').onclick=()=>{const x=current();save({...x,read:!x.read},x.read?'Registro de leitura removido.':'Leitura ou reflexão registrada.');};
$('spiritual-undo').onclick=()=>{if(confirm('Remover o tempo de meditação registrado hoje?'))save({...current(),minutes:0},'Tempo removido.');};
$('spiritual-meditation').addEventListener('toggle',()=>{if(!$('spiritual-meditation').open)pause();});
const reflectionBody=$('pref-body-reflexao');if(reflectionBody)new MutationObserver(()=>{if(reflectionBody.hidden)pause();else renderRecords();}).observe(reflectionBody,{attributes:true,attributeFilter:['hidden']});
$('spiritual-journal').onclick=()=>{window.impulsoNavigate?.('diario');$('journal-today').click();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else{tick();renderRecords();}});
document.addEventListener('impulso:view-changed',()=>{if($('reflexao').hidden)pause();else{tick();renderRecords();}});
document.addEventListener('impulso:data-changed',()=>{if(end!==null&&window.impulsoTimerRunning?.())pause();if(!$('reflexao').hidden)renderRecords();});
window.addEventListener('focus',()=>{tick();renderRecords();});
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;renderRecords();document.dispatchEvent(new Event('impulso:data-changed'));}catch{ok=false;window.impulsoStorage.invalid(key);report('Dados indisponíveis.',true);}});
window.impulsoSpiritualSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoSpiritualValidate=validate;
window.impulsoSpiritualToday=()=>({...current()});
window.impulsoClock.every(()=>{if(!document.hidden&&day()!==shown)tick();},60000);
renderRecords();renderTimer();
})();