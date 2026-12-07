(() => {
'use strict';
const $=id=>document.getElementById(id);
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const stamp=t=>Number.isFinite(t)?day(new Date(t)):'';
const fmtDate=d=>d.slice(8)+'/'+d.slice(5,7);
const fmt=n=>new Intl.NumberFormat('pt-BR').format(n);
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const metrics=[
 ['Dias ativos','dias','rotina'],['Missões concluídas','missões','missoes'],['Foco','min','foco'],['Estudos','min','estudos'],['Treino','dias','academia'],['Disciplina','dias','disciplina'],['Autocuidado','dias','autocuidado'],['Reserva ou revisão financeira','dias','financas'],['Reflexão','dias','diario'],['Agenda concluída','blocos','agenda']
];
let period=7,offset=0,dirty=true,queued=false,signature='';
function collect(){
 return {missions:window.impulsoMissionSnapshot(),study:window.impulsoStudySnapshot(),agenda:window.impulsoAgendaSnapshot(),status:window.impulsoStatusData()};
}
function summarize(data,start,end){
 const inside=d=>d>=start&&d<=end;
 const dates=k=>(data.status?.dates[k]||[]).filter(inside).length;
 const active=(data.status?.allDates||[]).filter(inside);
 const missions=data.missions.tasks.filter(t=>inside(stamp(t.completedAt))).length;
 const focus=data.missions.sessions.filter(s=>inside(stamp(s.finishedAt))).reduce((a,s)=>a+s.minutes,0);
 const study=data.study.logs.filter(l=>inside(l.date)).reduce((a,l)=>a+l.minutes,0);
 const blocks=data.agenda.reduce((sum,a)=>sum+new Set(a.done.filter(inside)).size,0);
 return {values:[active.length,missions,focus,study,dates('treino'),dates('disciplina'),dates('autocuidado'),dates('financas'),dates('reflexao'),blocks],active};
}
function render(){
 if($('relatorio').hidden)return;
 const now=new Date(),end=day(shift(now,-offset*period)),start=day(shift(now,1-(offset+1)*period)),prevEnd=day(shift(now,-(offset+1)*period)),prevStart=day(shift(now,1-(offset+2)*period));
 const data=collect(),current=summarize(data,start,end),previous=summarize(data,prevStart,prevEnd);
 const sig=JSON.stringify([period,offset,end,current,previous]);
 dirty=false;if(signature===sig)return;signature=sig;
 $('review-range').textContent=fmtDate(start)+' a '+fmtDate(end)+'/'+end.slice(0,4);
 $('review-previous-range').textContent='Comparação: '+fmtDate(prevStart)+' a '+fmtDate(prevEnd)+'/'+prevEnd.slice(0,4);
 $('review-active').textContent=current.values[0]+' / '+period;
 $('review-missions').textContent=fmt(current.values[1]);
 $('review-focus').textContent=fmt(current.values[2])+' min';
 $('review-study').textContent=fmt(current.values[3])+' min';
 $('review-next').disabled=offset===0;
 for(const b of $('review-periods').querySelectorAll('[data-review-period]'))b.setAttribute('aria-pressed',String(Number(b.dataset.reviewPeriod)===period));
 const grid=$('review-calendar');grid.replaceChildren();
 for(let i=0;i<period;i++){const d=day(shift(now,1-(offset+1)*period+i)),active=current.active.includes(d),cell=el('span','review-day'+(active?' is-active':''),String(Number(d.slice(8))));cell.title=fmtDate(d)+' · '+(active?'Atividade registrada':'Sem registro');cell.setAttribute('aria-label',cell.title);grid.append(cell);}
 const list=$('review-metrics');list.replaceChildren();
 metrics.forEach(([name,unit,target],i)=>{
  const a=current.values[i],b=previous.values[i],delta=a-b,max=Math.max(1,a,b),row=el('li','review-metric');
  const head=el('div','review-metric-head'),link=el('a','',name);link.href='#'+target;
  head.append(link,el('strong','',fmt(a)+' '+unit),el('span','review-delta',delta===0?'Sem variação':(delta>0?'+':'')+fmt(delta)+' '+unit));
  const bars=el('div','review-bars');
  for(const [v,cls,label] of [[a,'review-bar-current','Atual'],[b,'review-bar-previous','Anterior']]){
   const track=el('div','review-track'),fill=el('span',cls);fill.style.width=(v/max*100)+'%';track.append(fill);track.setAttribute('role','img');track.setAttribute('aria-label',label+': '+fmt(v)+' '+unit);bars.append(track);
  }
  row.append(head,bars,el('p','card-kicker','Anterior: '+fmt(b)+' '+unit));list.append(row);
 });
 const suggestions=[];
 const add=(title,text,target)=>suggestions.push({title,text,target});
 if(!current.values.some(Boolean))add('Comece pelo que importa','Não há atividades registradas neste período. Isso não significa que você não fez nada. Escolha uma ação pequena para registrar.','missoes');
 else{
  const increased=metrics.map((m,i)=>({name:m[0],delta:current.values[i]-previous.values[i],i})).filter(x=>x.delta>0);
  if(increased.length)add('Reconheça seu progresso',increased.map(x=>x.name).slice(0,3).join(', ')+' aumentaram em relação ao período anterior.','diario');
  if(current.values[3]===0&&data.study.courses.some(c=>!c.archived))add('Retome uma trilha','Há uma trilha ativa sem minutos registrados neste período. Escolha um conteúdo e um horário possível.','estudos');
  if(current.values[0]<period)add('Planeje com flexibilidade','Nem todos os dias têm registros. Preserve pausas e escolha uma prioridade realista para o próximo período.','agenda');
  if(current.values[8]===0)add('Reserve um momento de reflexão','Se fizer sentido, escreva sobre o que aprendeu e qual passo deseja dar agora.','diario');
  if(!suggestions.length)add('Mantenha o que funciona','Revise seus registros e escolha o que deseja manter. Não é necessário aumentar todos os indicadores.','mapa');
 }
 const tips=$('review-suggestions');tips.replaceChildren();
 for(const x of suggestions.slice(0,3)){const li=el('li','review-tip'),copy=el('div','');copy.append(el('strong','',x.title),el('p','card-kicker',x.text));const a=el('a','button button-ghost agenda-small','Abrir');a.href='#'+x.target;li.append(copy,a);tips.append(li);}
}
function schedule(){dirty=true;if(queued||$('relatorio').hidden)return;queued=true;requestAnimationFrame(()=>{queued=false;if(dirty)render();});}
$('review-periods').addEventListener('click',e=>{const b=e.target.closest('[data-review-period]');if(b){period=Number(b.dataset.reviewPeriod);offset=0;schedule();}});
$('review-prev').addEventListener('click',()=>{offset=Math.min(120,offset+1);schedule();});
$('review-next').addEventListener('click',()=>{offset=Math.max(0,offset-1);schedule();});
$('review-today').addEventListener('click',()=>{offset=0;schedule();});
for(const event of ['impulso:data-changed','impulso:agenda-changed','impulso:status-changed','impulso:finance-changed','impulso:view-changed'])document.addEventListener(event,schedule);
window.addEventListener('storage',schedule);window.addEventListener('focus',schedule);
let shown=day(new Date());window.impulsoClock.every(()=>{const d=day(new Date());if(d!==shown){shown=d;schedule();}},60000);
schedule();
})();