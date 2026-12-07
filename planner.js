(() => {
'use strict';
const $=id=>document.getElementById(id),day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3)),time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const occurs=(a,date)=>date>=a.date&&(a.repeat==='daily'||a.repeat==='once'&&date===a.date||a.repeat==='weekdays'&&[1,2,3,4,5].includes(new Date(date+'T12:00:00').getDay()));
const validTime=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
let draft=null,initialDay=day();
function compute(date,start,end,now=new Date()){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||day(new Date(date+'T12:00:00'))!==date||date<day(now)||!validTime(start)||!validTime(end)||minutes(start)>=minutes(end))throw Error('Escolha uma data futura ou de hoje e horários válidos.');
 const blocks=window.impulsoAgendaSnapshot().filter(a=>occurs(a,date)),tasks=window.impulsoMissionSnapshot().tasks.filter(t=>!t.completedAt),loose=date.split('-').map(Number).join('-');
 const min=date===day(now)?Math.ceil((now.getHours()*60+now.getMinutes()+1)/5)*5:0;
 const from=Math.max(minutes(start),min),to=minutes(end);
 if(from>=to)throw Error('A janela escolhida já terminou ou não está no futuro.');
 // All occupied blocks count, including completed recurring commitments.
 const occupied=blocks.map(b=>[Math.max(from,minutes(b.start)-5),Math.min(to,minutes(b.end)+5)]).filter(([a,b])=>a<b).sort((a,b)=>a[0]-b[0]);
 const free=[];let cursor=from;
 for(const [a,b] of occupied){if(a>cursor)free.push([cursor,a]);cursor=Math.max(cursor,b);}
 if(cursor<to)free.push([cursor,to]);
 const freeMinutes=free.reduce((n,[a,b])=>n+b-a,0);
 const planned=new Set(blocks.map(b=>b.missionId).filter(Boolean));
 const score=t=>(t.priorityDate===date||t.priorityDate===loose?100:0)+(t.due&&t.due<=date?70:0)+(t.quadrant==='do'?20:t.quadrant==='plan'?10:t.quadrant==='later'?-20:0);
 const candidates=tasks.filter(t=>!planned.has(t.id)).sort((a,b)=>score(b)-score(a)||(a.due||'9999').localeCompare(b.due||'9999')||a.createdAt-b.createdAt);
 const suggestions=[];let unknown=0,noFit=0;
 for(const t of candidates){
  if(!Number.isInteger(t.estimate)||t.estimate<1){unknown++;continue;}
  if(suggestions.length>=3){noFit++;continue;}
  const at=free.findIndex(([a,b])=>b-a>=t.estimate);
  if(at<0){noFit++;continue;}
  const [a,b]=free[at];suggestions.push({missionId:t.id,title:t.title.slice(0,100),date,start:time(a),end:time(a+t.estimate)});
  free[at]=[Math.min(b,a+t.estimate+5),b];
 }
 return {date,start,end,suggestions,freeMinutes,unknown,noFit,plannedCount:planned.size};
}
function render(p){
 const list=$('planner-list');list.replaceChildren();
 for(const x of p.suggestions){const row=el('li','study-log'),copy=el('div','');copy.append(el('strong','',x.title),el('p','card-kicker',x.start+'–'+x.end));row.append(copy);list.append(row);}
 $('planner-apply').disabled=!p.suggestions.length;
 $('planner-status').textContent=p.suggestions.length?p.suggestions.length+' proposta(s) · '+p.freeMinutes+' minutos livres antes do planejamento. '+(p.unknown?p.unknown+' missão(ões) sem duração estimada não foram planejadas. ':'')+'Revise antes de incluir na agenda.':'Nenhuma missão com duração estimada coube nesta janela. Ajuste a disponibilidade ou as estimativas.';
}
function clear(){draft=null;$('planner-list').replaceChildren();$('planner-apply').disabled=true;}
$('planner-form').onsubmit=e=>{e.preventDefault();clear();try{draft=compute($('planner-date').value,$('planner-start').value,$('planner-end').value);render(draft);}catch(e){$('planner-status').textContent=e.message;}};
for(const id of ['planner-date','planner-start','planner-end'])$(id).addEventListener('input',()=>{clear();$('planner-status').textContent='Gere uma nova proposta para esta janela.';});
$('planner-apply').onclick=()=>{
 if(!draft)return;
 try{
  const fresh=compute(draft.date,draft.start,draft.end);
  if(JSON.stringify(fresh.suggestions)!==JSON.stringify(draft.suggestions)){draft=fresh;render(fresh);$('planner-status').textContent='A agenda ou o horário mudou. Confira a nova proposta antes de confirmar.';return;}
  const count=draft.suggestions.length;
  if(!confirm('Adicionar '+count+' bloco(s) vinculados às missões? Nenhuma missão será concluída automaticamente.'))return;
  if(!window.impulsoAgendaAddPlan(draft.suggestions))throw Error('Não foi possível salvar o plano. Confira a agenda e tente novamente.');
  const date=draft.date;clear();$('planner-status').textContent='Plano incluído na agenda. Nenhuma missão foi duplicada.';
  window.impulsoNavigate?.('agenda');$('agenda-date').value=date;$('agenda-date').dispatchEvent(new Event('change'));
 }catch(e){$('planner-status').textContent=e.message;}
};
$('planner-date').min=initialDay;$('planner-date').value=initialDay;
const now=new Date(),start=Math.ceil((now.getHours()*60+now.getMinutes()+1)/5)*5;
if(start>=1320){const tomorrow=new Date(now);tomorrow.setDate(now.getDate()+1);$('planner-date').value=day(tomorrow);$('planner-start').value='08:00';}else $('planner-start').value=time(start);
window.impulsoPlanner=Object.freeze({compute});
document.addEventListener('impulso:view-changed',()=>{const d=day();if(d!==initialDay){initialDay=d;$('planner-date').min=d;clear();if($('planner-date').value<d)$('planner-date').value=d;}});
})();