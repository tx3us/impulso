(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-reminders-v1';
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const types={water:['Pausa para água','autocuidado'],meal:['Refeição','autocuidado'],study:['Estudo','estudos'],focus:['Sessão de foco','foco'],gym:['Treino','academia'],journal:['Reflexão','diario'],finance:['Revisar dinheiro','financas'],routine:['Revisar rotina','rotina'],custom:['Compromisso','agenda']};
const empty=()=>({items:[],policy:{adapt:true,quiet:false,start:'22:00',end:'06:00'}});
function validate(data){
 if(data==null)return empty();
 if(!Array.isArray(data.items)||data.items.length>30||!data.items.every(x=>x&&typeof x.id==='string'&&x.id.length>0&&x.id.length<=200&&Object.hasOwn(types,x.type)&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=90&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time)&&typeof x.enabled==='boolean'&&typeof x.last==='string'&&(!x.last||/^\d{4}-\d{2}-\d{2}$/.test(x.last))&&(x.dismissed===undefined||typeof x.dismissed==='string'&&(!x.dismissed||/^\d{4}-\d{2}-\d{2}$/.test(x.dismissed))))||new Set(data.items.map(x=>x.id)).size!==data.items.length)throw Error('Lembretes inválidos.');
 const policy=data.policy??empty().policy;if(!policy||typeof policy.adapt!=='boolean'||typeof policy.quiet!=='boolean'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(policy.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(policy.end)||policy.quiet&&policy.start===policy.end)throw Error('Horários de silêncio inválidos.');return {items:data.items,policy};
}
let state=empty(),ok=true,notices=[],nativeSignature=null;const native=typeof window.ImpulsoAndroid?.syncReminders==='function'&&typeof window.ImpulsoAndroid?.requestReminderPermission==='function';
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('reminder-status').textContent=s;$('reminder-status').dataset.error=String(error);};
const mins=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function policy(){
 const p=state.policy,blocks=p.adapt?window.impulsoAgendaSnapshot().filter(a=>['trabalho','estudos','treino','descanso'].includes(a.category)).map(a=>[a.date,a.repeat,mins(a.start),mins(a.end)]):[];
 return {times:[...new Set(state.items.filter(x=>x.enabled).map(x=>mins(x.time)))].sort((a,b)=>a-b),blocks,quiet:p.quiet?[mins(p.start),mins(p.end)]:[-1,-1]};
}
function free(date,m,p){
 const key=day(date),weekday=date.getDay();
 while(m<1440){
  let end=m;const [a,b]=p.quiet;
  if(a>=0){if(a<b&&m>=a&&m<b)end=b;else if(a>b){if(m>=a)end=1440;else if(m<b)end=b;}}
  for(const [start,repeat,from,to] of p.blocks)if(key>=start&&(repeat==='daily'||repeat==='once'&&key===start||repeat==='weekdays'&&weekday>=1&&weekday<=5)&&m>=from&&m<to)end=Math.max(end,to);
  if(end===m)return m;m=end;
 }
 return -1;
}
window.impulsoReminderPlan=(date,preferred)=>free(date,preferred,policy());
function syncNative(force=false){if(!native||!ok)return;const payload=JSON.stringify(policy());if(!force&&payload===nativeSignature)return;try{window.ImpulsoAndroid.syncReminders(payload);nativeSignature=payload;}catch{nativeSignature=null;report('Não foi possível sincronizar os lembretes com o Android.',true);}}
window.impulsoNativeReminderStatus=(success,scheduled,message)=>{if(!native)return;if(!success)nativeSignature=null;$('reminder-native-status').textContent=message;$('reminder-native-status').dataset.error=String(!success);};
function save(next){if(!ok){report('Armazenamento indisponível.',true);return false;}try{const v=validate({...state,...next});window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();renderNotices();syncNative();return true;}catch(e){report(e.message,true);return false;}}
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const btn=(txt,fn)=>{const b=el('button','button button-ghost agenda-small',txt);b.type='button';b.addEventListener('click',fn);return b;};
function render(){
 const now=new Date(),p=policy();const list=$('reminder-list');list.replaceChildren();$('reminder-empty').hidden=state.items.length>0;
 for(const x of [...state.items].sort((a,b)=>a.time.localeCompare(b.time))){
  const row=el('li','study-log'),copy=el('div',''),actions=el('div','study-actions');copy.append(el('strong','',x.time+' · '+x.title),el('p','card-kicker',x.enabled?(()=>{const m=free(now,mins(x.time),p);return m<0?'Sem janela livre hoje':m!==mins(x.time)?'Hoje: '+time(m)+' · ajustado pela rotina':'Ativo diariamente';})():'Pausado'));
  actions.append(btn(x.enabled?'Pausar':'Ativar',()=>save({items:state.items.map(y=>y.id===x.id?{...y,enabled:!y.enabled}:y)})),btn('Excluir',()=>{if(confirm('Excluir este lembrete?'))save({items:state.items.filter(y=>y.id!==x.id)});}));
  row.append(copy,actions);list.append(row);
 }
}
$('reminder-form').addEventListener('submit',e=>{
 e.preventDefault();const type=$('reminder-type').value,time=$('reminder-time').value,title=$('reminder-title').value.trim()||types[type][0];
 if(state.items.some(x=>x.type===type&&x.time===time&&x.title.toLocaleLowerCase('pt-BR')===title.toLocaleLowerCase('pt-BR'))){report('Já existe um lembrete igual neste horário.',true);return;}
 if(save({items:[...state.items,{id:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),type,title,time,enabled:true,last:'',dismissed:''}]})){report('Lembrete salvo neste dispositivo.');$('reminder-form').reset();$('reminder-time').value='08:00';tick();}
});
function dismiss(id){return save({items:state.items.map(x=>x.id===id?{...x,dismissed:day()}:x)});}
function renderNotices(){
 notices=state.items.filter(x=>x.enabled&&x.last===day()&&x.dismissed!==day());
 const panel=$('reminder-notices'),list=$('reminder-notice-list');const now=new Date(),p=policy();panel.hidden=!notices.length||free(now,now.getHours()*60+now.getMinutes(),p)!==now.getHours()*60+now.getMinutes();list.replaceChildren();
 for(const x of notices){const row=el('li','study-log'),copy=el('div',''),actions=el('div','study-actions');copy.append(el('strong','',x.title),el('p','card-kicker','Lembrete das '+x.time));actions.append(btn('Abrir',()=>{if(dismiss(x.id))window.impulsoNavigate?.(types[x.type][1]);}),btn('Dispensar',()=>{dismiss(x.id);}));row.append(copy,actions);list.append(row);}
}
function tick(){if(document.hidden)return;
 const now=new Date(),today=day(now),minutes=now.getHours()*60+now.getMinutes();
 const p=policy(),busy=free(now,minutes,p)!==minutes;
 const panel=$('reminder-notices');
 if(busy){panel.hidden=true;return;}
 if(notices.length)panel.hidden=false;
 const due=state.items.filter(x=>{const planned=free(now,mins(x.time),p),delta=minutes-planned;return x.enabled&&x.last!==today&&planned>=0&&delta>=0&&delta<(native?120:60);});
 if(!due.length){if(notices.some(x=>x.last!==today))renderNotices();return;}
 if(!save({items:state.items.map(x=>due.some(y=>y.id===x.id)?{...x,last:today}:x)}))return;
 renderNotices();
 if(!native&&'Notification' in window&&Notification.permission==='granted'){try{new Notification('Impulso',{body:'Você tem um lembrete pessoal. Abra o aplicativo para ver.'});}catch{}}
}
$('reminder-permission').addEventListener('click',async()=>{
 if(native){try{window.ImpulsoAndroid.requestReminderPermission();}catch{report('Não foi possível solicitar permissão.',true);}return;}
 if(!('Notification' in window)||!window.isSecureContext){report('Notificação do sistema indisponível neste modo. Os avisos internos continuam ativos.');return;}
 try{const p=await Notification.requestPermission();report(p==='granted'?'Permissão concedida, quando o navegador permitir.':'Permissão não concedida; avisos internos ativos.');}catch{report('Este navegador não permite notificações neste modo.');}
});
$('storage-persist').addEventListener('click',async()=>{
 try{if(!navigator.storage?.persist){report('Armazenamento persistente não suportado neste navegador. Exporte backups regularmente.');return;}const granted=await navigator.storage.persist();report(granted?'Navegador autorizou armazenamento persistente. Ainda faça backups.':'Navegador não autorizou persistência adicional. Seus registros continuam locais.');}catch{report('Não foi possível solicitar persistência adicional.');}
});
function loadPolicy(){const p=state.policy;$('reminder-adapt').checked=p.adapt;$('reminder-quiet').checked=p.quiet;$('reminder-quiet-start').value=p.start;$('reminder-quiet-end').value=p.end;}
$('reminder-policy-form').addEventListener('submit',e=>{e.preventDefault();if(save({policy:{adapt:$('reminder-adapt').checked,quiet:$('reminder-quiet').checked,start:$('reminder-quiet-start').value,end:$('reminder-quiet-end').value}})){report('Preferências de horários salvas.');tick();}});
document.addEventListener('impulso:agenda-changed',()=>{render();renderNotices();syncNative();tick();});
window.impulsoReminderSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoReminderValidate=validate;
window.addEventListener('storage',e=>{if(e.key===key){try{state=validate(JSON.parse(e.newValue||'null'));ok=true;loadPolicy();render();renderNotices();syncNative();}catch{ok=false;report('Falha ao ler dados.',true);}}});
window.addEventListener('focus',()=>{tick();if(nativeSignature===null)syncNative();});document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});window.impulsoClock.every(tick,30000);
loadPolicy();if(native){$('reminder-native-status').hidden=false;$('reminder-native-status').textContent='Sincronizando horários locais com o Android…';$('reminder-description').textContent='Avisos internos e lembretes do Android, inclusive fora do app quando permitidos. Os horários são aproximados.';}render();renderNotices();syncNative();tick();if(!ok)report('Lembretes anteriores indisponíveis.',true);
})();