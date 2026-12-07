(() => {
'use strict';
const $=id=>document.getElementById(id);
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const band=h=>Math.floor(h/6);
const labels=['00h–06h','06h–12h','12h–18h','18h–00h'];
const range=d=>d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
let cache=null,cacheDay='',dirty=true,queued=false,signature='';
function compute(now){
 const today=day(now),end=day(shift(now,-1)),start=day(shift(now,-28)),lastWeek=day(shift(now,-7)),priorWeek=day(shift(now,-14));
 const inside=d=>d>=start&&d<=end,focus=window.impulsoMissionSnapshot().sessions.filter(s=>Number.isFinite(s.finishedAt)&&s.finishedAt<=now.getTime()&&inside(day(new Date(s.finishedAt))));
 const bins=labels.map((label,index)=>({label,index,count:0,minutes:0,days:0})),days=bins.map(()=>new Set());
 for(const s of focus){const d=new Date(s.finishedAt),i=band(d.getHours());bins[i].count++;bins[i].minutes+=s.minutes;days[i].add(day(d));}
 bins.forEach((b,i)=>b.days=days[i].size);
 const sorted=[...bins].sort((a,b)=>b.count-a.count||a.index-b.index),top=sorted[0],sampleDays=new Set(focus.map(s=>day(new Date(s.finishedAt)))).size;
 const signal=focus.length>=5&&sampleDays>=3&&top.days>=3&&top.count>=sorted[1].count+2&&top.count/focus.length>=.4?top.index:null;
 const status=window.impulsoStatusData(),active=(status?.allDates||[]).filter(inside),week=active.filter(d=>d>=lastWeek).length,previous=active.filter(d=>d>=priorWeek&&d<lastWeek).length;
 const routine=window.impulsoRoutineSnapshot();
 const stale=routine.map(h=>({id:h.id,name:h.name,last:[...h.days].filter(d=>d<=today).sort().at(-1)||null})).filter(h=>h.last&&h.last<lastWeek).sort((a,b)=>a.last.localeCompare(b.last));
 const discipline=window.impulsoDisciplineSnapshot(),attempts=discipline.attempts.filter(a=>inside(a.date));
 const restarts=attempts.filter(a=>a.result==='restart'),acted=attempts.filter(a=>a.result==='acted');
 const plans=discipline.plans.filter(p=>!p.archived).map(p=>({id:p.id,action:p.action,acted:acted.filter(a=>a.planId===p.id).length,restarts:restarts.filter(a=>a.planId===p.id).length})).filter(p=>p.acted+p.restarts>0).sort((a,b)=>b.restarts-a.restarts||b.acted-a.acted);
 return {today,start,end,bins,focusCount:focus.length,sampleDays,signal,week,previous,stale,acted:acted.length,restarts:restarts.length,plans};
}
function model(now=new Date()){
 const d=day(now);if(dirty||!cache||cacheDay!==d){cache=compute(now);cacheDay=d;dirty=false;}return cache;
}
window.impulsoBehaviorSummary=()=>JSON.parse(JSON.stringify(model()));
window.impulsoBehaviorHint=now=>{
 const m=model(now);
 if(m.signal!==null&&band(now.getHours())===m.signal)return 'Esta faixa concentrou mais conclusões de foco nos seus registros recentes. Use-a apenas se for conveniente.';
 if(m.signal!==null)return 'Nos últimos 28 dias completos, mais sessões de foco terminaram entre '+labels[m.signal]+'. Não é uma previsão de rendimento.';
 if(m.stale.length)return 'Há hábitos anteriormente registrados sem atualização recente. Se ainda forem relevantes, retome um de cada vez.';
 if(m.restarts>0)return 'Você registrou momentos de retomada. Reutilize uma estratégia que faça sentido, sem se cobrar.';
 return '';
};
function render(){
 queued=false;if($('relatorio').hidden)return;
 const m=model(),sig=JSON.stringify(m);if(sig===signature)return;signature=sig;
 $('behavior-range').textContent=range(m.start)+' a '+range(m.end)+' · 28 dias completos';
 $('behavior-sessions').textContent=m.focusCount+' sessões';
 $('behavior-days').textContent=m.sampleDays+' dias';
 $('behavior-window').textContent=m.signal===null?'Sem padrão suficiente':labels[m.signal];
 $('behavior-window-note').textContent=m.signal===null?'São necessárias pelo menos cinco sessões em três dias distintos, com predominância clara em uma faixa.':'Esta faixa tem mais sessões concluídas registradas. Isso não mede qualidade, rendimento, nem horário ideal de trabalho.';
 const chart=$('behavior-bands');chart.replaceChildren();const max=Math.max(1,...m.bins.map(b=>b.count));
 for(const b of m.bins){const row=el('div','behavior-band'),title=el('strong','',b.label),track=el('div','behavior-track'),fill=el('span',m.signal===b.index?'is-leading':''),v=el('span','',b.count+' sessões');fill.style.width=b.count/max*100+'%';track.append(fill);track.setAttribute('aria-hidden','true');row.append(title,track,v);chart.append(row);}
 $('behavior-active-week').textContent=m.week+' / 7';$('behavior-active-prev').textContent=m.previous+' / 7';
 $('behavior-acted').textContent=m.acted;$('behavior-restarts').textContent=m.restarts;
 const habits=$('behavior-habits');habits.replaceChildren();
 $('behavior-habits-empty').hidden=m.stale.length>0;
 for(const h of m.stale.slice(0,5)){const li=el('li','study-log'),copy=el('div','');copy.append(el('strong','',h.name),el('p','card-kicker','Último registro: '+range(h.last)));const a=el('a','button button-ghost agenda-small','Rever hábito');a.href='#rotina';li.append(copy,a);habits.append(li);}
 const plans=$('behavior-plans');plans.replaceChildren();$('behavior-plans-empty').hidden=m.plans.length>0;
 for(const p of m.plans.slice(0,5)){const li=el('li','study-log'),copy=el('div','');copy.append(el('strong','',p.action),el('p','card-kicker',p.acted+' práticas · '+p.restarts+' retomadas registradas'));const a=el('a','button button-ghost agenda-small','Rever plano');a.href='#disciplina';li.append(copy,a);plans.append(li);}
}
function invalidate(){dirty=true;if(queued||$('relatorio').hidden)return;queued=true;requestAnimationFrame(render);}
for(const e of ['impulso:data-changed','impulso:agenda-changed','impulso:status-changed','impulso:finance-changed','impulso:map-changed','impulso:spending-changed'])document.addEventListener(e,invalidate);
document.addEventListener('impulso:view-changed',()=>{if(!$('relatorio').hidden)invalidate();});
window.addEventListener('storage',invalidate);window.addEventListener('focus',invalidate);
let shown=day();window.impulsoClock.every(()=>{if(day()!==shown){shown=day();invalidate();}},60000);
invalidate();
})();