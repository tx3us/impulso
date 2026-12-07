(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-ritual-v1';
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s&&s<=day();
const modes={balanced:'Equilíbrio',learning:'Aprendizado',gentle:'Ritmo leve'};
const empty=()=>({entries:[]});
function validate(d){
 if(d==null)return empty();
 if(!Array.isArray(d.entries)||d.entries.length>3650||!d.entries.every(x=>x&&dateOK(x.date)&&Object.hasOwn(modes,x.mode)&&typeof x.started==='boolean'&&typeof x.closed==='boolean'&&typeof x.tomorrow==='string'&&x.tomorrow.length<=160&&(!x.tomorrow||x.closed))||new Set(d.entries.map(x=>x.date)).size!==d.entries.length)throw Error('Rituais diários inválidos.');
 return {entries:d.entries};
}
let state=empty(),ok=true,shown=day(),queued=false,signature='',dirty=false;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const report=(s,e=false)=>{$('ritual-status').textContent=s;$('ritual-status').dataset.error=String(e);};
function current(){return state.entries.find(x=>x.date===day())||{date:day(),mode:'balanced',started:false,closed:false,tomorrow:''};}
function save(x,msg){
 if(!ok){report('Dados anteriores indisponíveis.',true);return false;}
 try{const v=validate({entries:[...state.entries.filter(y=>y.date!==x.date),x]});window.impulsoStorage.write(key,JSON.stringify(v));state=v;signature='';render();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}catch(e){report(e.message,true);return false;}
}
function duration(n){return Math.floor(n/60)+'h '+n%60+'min';}
function schedule(){if(queued||$('ritual').hidden||document.hidden)return;queued=true;requestAnimationFrame(()=>{queued=false;render();});}
function render(){
 const now=new Date(),today=day(now),x=current(),m=window.impulsoMissionSnapshot(),a=window.impulsoAgendaSnapshot(),study=window.impulsoStudySnapshot(),routine=window.impulsoRoutineSnapshot(),status=window.impulsoStatusData?.();
 if(today!==shown){shown=today;dirty=false;$('ritual-mode').value=x.mode;$('ritual-tomorrow').value=x.tomorrow;signature='';report('Novo dia.');}
 const loose=today.split('-').map(Number).join('-'),priorities=m.tasks.filter(t=>t.priorityDate===today||t.priorityDate===loose);
 const open=priorities.filter(t=>!t.completedAt),finished=m.tasks.filter(t=>Number.isFinite(t.completedAt)&&day(new Date(t.completedAt))===today).length;
 const blocks=a.filter(b=>today>=b.date&&(b.repeat==='daily'||b.repeat==='weekdays'&&now.getDay()>=1&&now.getDay()<=5||b.repeat==='once'&&b.date===today));
 const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3)),at=now.getHours()*60+now.getMinutes(),intervals=blocks.filter(b=>minutes(b.end)>at).map(b=>[Math.max(at,minutes(b.start)),minutes(b.end)]).sort((a,b)=>a[0]-b[0]);
 let occupied=0,last=at;for(const [start,end] of intervals){if(end>last){occupied+=end-Math.max(start,last);last=end;}}
 const gap=Math.max(0,1440-at-occupied),estimated=open.reduce((s,t)=>s+(t.estimate||0),0),unknown=open.filter(t=>!t.estimate).length;
 const focus=m.sessions.filter(s=>day(new Date(s.finishedAt))===today).reduce((n,s)=>n+s.minutes,0),learn=study.logs.filter(s=>s.date===today).reduce((n,s)=>n+s.minutes,0),habits=routine.filter(h=>h.days.includes(today)).length;
 const lastEntry=[...state.entries].filter(e=>e.date<today&&e.closed&&e.tomorrow).sort((a,b)=>b.date.localeCompare(a.date))[0];
 const todayState=x.closed?'Dia encerrado':x.started?'Dia planejado':'Dia por organizar';
 const sig=JSON.stringify([today,x,priorities,blocks,finished,gap,focus,learn,habits,routine.length,lastEntry,status?.dates.reflexao.includes(today)]);
 if(sig===signature)return;signature=sig;
 $('ritual-date').textContent=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long'}).format(now);
 $('ritual-state').textContent=todayState;
 $('ritual-open-count').textContent=open.length+' / 3';
 $('ritual-agenda-count').textContent=blocks.filter(b=>b.done.includes(today)).length+' / '+blocks.length;
 $('ritual-time').textContent=duration(estimated)+(unknown?' + '+unknown+' sem estimativa':'');
 $('ritual-capacity').textContent=estimated>gap?'As estimativas excedem o tempo ainda não ocupado na agenda até meia-noite. Reduza ou divida prioridades.':'Tempo ainda não ocupado até meia-noite: '+duration(gap)+'. Não é uma meta de trabalho: preserve sono, refeições e pausas.';
 const list=$('ritual-priorities');list.replaceChildren();
 if(!priorities.length)list.append(el('li','card-kicker','Nenhuma prioridade definida. Escolha até três na central de produtividade.'));
 for(const t of priorities){const li=el('li','study-log'),copy=el('div','');copy.append(el('strong','',t.title),el('p','card-kicker',t.completedAt?'Concluída':t.estimate?t.estimate+' min previstos':'Sem estimativa'));li.append(copy);if(!t.completedAt){const b=el('button','button button-ghost','Focar');b.type='button';b.onclick=()=>window.impulsoTaskActions.focus(t.id);li.append(b);}list.append(li);}
 $('ritual-carry').hidden=!lastEntry;
 if(lastEntry){$('ritual-carry-text').textContent=lastEntry.tomorrow;$('ritual-carry-date').textContent='Preparado em '+lastEntry.date.split('-').reverse().join('/');}
 $('ritual-missions-done').textContent=finished;$('ritual-focus-done').textContent=focus+' min';$('ritual-study-done').textContent=learn+' min';$('ritual-habits-done').textContent=habits+' / '+routine.length;
 $('ritual-start').textContent=x.started?'Atualizar meu ritmo':'Iniciar meu dia';
 $('ritual-close').textContent=x.closed?'Atualizar encerramento':'Encerrar meu dia';
 $('ritual-reopen').hidden=!x.closed;
 $('ritual-close-note').textContent=x.closed?'Você encerrou o dia. O mentor prioriza pausa, salvo compromissos e foco já em andamento.':'Registre uma reflexão breve e, se desejar, deixe um próximo passo para amanhã.';
 if(!dirty){$('ritual-mode').value=x.mode;$('ritual-tomorrow').value=x.tomorrow;}
 const history=$('ritual-history');history.replaceChildren();
 for(const e of [...state.entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7))history.append(el('li','study-log',e.date.split('-').reverse().join('/')+' · '+(e.closed?'Encerrado':e.started?'Planejado':'Reaberto')+' · '+modes[e.mode]));
}
$('ritual-mode').addEventListener('change',()=>{dirty=true;});
$('ritual-tomorrow').addEventListener('input',()=>{dirty=true;});
$('ritual-start').onclick=()=>{
 const x=current();if(x.closed){report('Reabra o dia antes de alterar o ritmo.',true);return;}
 const mode=$('ritual-mode').value;
 if(save({...x,started:true,mode},'Planejamento registrado. O mentor foi atualizado.')){dirty=$('ritual-tomorrow').value!==x.tomorrow;document.dispatchEvent(new CustomEvent('impulso:ritual-mode',{detail:mode}));}
};
$('ritual-close').onclick=()=>{
 const x=current(),tomorrow=$('ritual-tomorrow').value.trim();
 if(save({...x,closed:true,tomorrow},'Dia encerrado. Reconheça o que foi possível fazer.'))dirty=false;
};
$('ritual-reopen').onclick=()=>{const x=current();if(save({...x,closed:false,tomorrow:''},'Dia reaberto. As atividades anteriores foram preservadas.')){dirty=false;$('ritual-tomorrow').value='';render();}};
$('ritual-carry-action').onclick=()=>{
 const text=$('ritual-carry-text').textContent;if(text)document.dispatchEvent(new CustomEvent('impulso:plan-goal-step',{detail:{title:text.slice(0,120),step:''}}));
};
window.impulsoRitualSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoRitualValidate=validate;window.impulsoRitualToday=current;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;signature='';render();document.dispatchEvent(new Event('impulso:data-changed'));}catch{ok=false;window.impulsoStorage.invalid(key);report('Dados indisponíveis.',true);}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
for(const event of ['impulso:data-changed','impulso:agenda-changed','impulso:status-changed','impulso:view-changed'])document.addEventListener(event,schedule);
window.addEventListener('focus',schedule);window.impulsoClock.every(schedule,60000);
$('ritual-mode').value=current().mode;$('ritual-tomorrow').value=current().tomorrow;render();if(!ok)report('Dados anteriores indisponíveis.',true);
})();