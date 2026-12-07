(() => {
'use strict';
const $=id=>document.getElementById(id);
const attrs=[
 {key:'disciplina',label:'Disciplina',short:'DISCIPLINA',target:1,unit:'hábitos/dia'},
 {key:'foco',label:'Foco',short:'FOCO',target:25,unit:'min/dia'},
 {key:'conhecimento',label:'Conhecimento',short:'CONHECIMENTO',target:30,unit:'min/dia'},
 {key:'treino',label:'Treino',short:'TREINO',target:30,unit:'min/dia'},
 {key:'produtividade',label:'Produtividade',short:'PRODUTIVIDADE',target:2,unit:'ações/dia'},
 {key:'autocuidado',label:'Autocuidado',short:'CUIDADO',target:1,unit:'dias'},
 {key:'financas',label:'Finanças',short:'FINANÇAS',target:1,unit:'dias'},
 {key:'consistencia',label:'Consistência',short:'CONSISTÊNCIA',target:1,unit:'dias ativos'},
];
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const stampDay=t=>Number.isFinite(t)?day(new Date(t)):'';
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
const cap=n=>Math.max(0,Math.min(100,Math.round(n)));
let period=7,signature='';
function collect(){
 return {
  missions:window.impulsoMissionSnapshot(),routine:window.impulsoRoutineSnapshot(),
  agenda:window.impulsoAgendaSnapshot(),study:window.impulsoStudySnapshot(),gym:window.impulsoGymSnapshot(),status:window.impulsoStatusData()
 };
}
function calculate(data,start,end,days,targets){
 const inside=d=>d>=start&&d<=end;
 const activity=new Set();
 let habits=0,focus=0,study=0,training=0,actions=0;
 for(const h of data.routine)for(const date of new Set(h.days))if(inside(date)){habits++;activity.add(date);}
 for(const s of data.missions.sessions){const d=stampDay(s.finishedAt);if(s.finishedAt<=Date.now()&&inside(d)){focus+=s.minutes;activity.add(d);}}
 for(const t of data.missions.tasks){const d=stampDay(t.completedAt);if(t.completedAt<=Date.now()&&inside(d)){actions++;activity.add(d);}}
 for(const s of data.study.logs)if(inside(s.date)){study+=s.minutes;activity.add(s.date);}
 for(const a of data.agenda)for(const d of new Set(a.done))if(inside(d)){
  if(a.category==='treino')training+=minutes(a.end)-minutes(a.start);
  if(a.category!=='descanso'&&!a.missionId){actions++;activity.add(d);}
 }
 const count=k=>(data.status?.dates[k]||[]).filter(inside).length;const gymDays=new Set(data.gym.logs.filter(l=>inside(l.date)).map(l=>l.date)).size;for(const d of data.status?.allDates||[])if(inside(d))activity.add(d);const raw=[habits,focus,study,training,actions,count("autocuidado"),count("financas"),activity.size];
 const practiced=count('pratica'),learningDays=count('aprendizado'),projectDays=count('projetos');const scores=raw.map((v,i)=>cap(v/((targets[attrs[i].key]??attrs[i].target)*days)*100));scores[3]=Math.max(scores[3],cap(gymDays/days*100));scores[0]=Math.max(scores[0],cap(practiced/days*100));scores[2]=Math.max(scores[2],cap(learningDays/days*100));scores[4]=Math.max(scores[4],cap(projectDays/days*100));return {raw,scores,active:activity.size,gymDays,disciplineDays:practiced,learningDays,projectDays};
}
function title(level){return window.impulsoRanks.atLevel(level).title;}
function rank(level){return window.impulsoRanks.atLevel(level).name;}
const ns='http://www.w3.org/2000/svg';
function svg(tag,props={},text){const x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(props))x.setAttribute(k,String(v));if(text!==undefined)x.textContent=text;return x;}
const center={x:180,y:139},radius=100;
const point=(i,f=1)=>{const a=-Math.PI/2+i*2*Math.PI/attrs.length;return [center.x+Math.cos(a)*radius*f,center.y+Math.sin(a)*radius*f];};
const polygon=scores=>scores.map((v,i)=>point(i,v/100).map(n=>n.toFixed(2)).join(',')).join(' ');
function draw(now,prev){
 const chart=$('player-radar');chart.replaceChildren();
 const heading=svg('title',{},'Radar de atividades: '+attrs.map((a,i)=>a.label+' '+now[i]+' de 100').join(', '));chart.append(heading);
 for(const f of [.25,.5,.75,1])chart.append(svg('polygon',{points:polygon(attrs.map(()=>f*100)),class:'radar-grid'}));
 attrs.forEach((a,i)=>{
  const [x,y]=point(i);chart.append(svg('line',{x1:center.x,y1:center.y,x2:x,y2:y,class:'radar-axis'}));
  const [lx,ly]=point(i,1.22);
  chart.append(svg('text',{x:lx,y:ly+3,'text-anchor':lx>center.x+5?'start':lx<center.x-5?'end':'middle',class:'radar-label'},a.short));
 });
 chart.append(svg('polygon',{points:polygon(prev),class:'radar-previous'}),svg('polygon',{points:polygon(now),class:'radar-current'}));
 now.forEach((v,i)=>{const [x,y]=point(i,v/100);chart.append(svg('circle',{cx:x,cy:y,r:3,class:'radar-dot'}));});
}
function achievements(data,discipline){
 const completed=data.missions.tasks.filter(t=>Number.isFinite(t.completedAt)&&t.completedAt<=Date.now());
 const days=new Set();
 for(const h of data.routine)for(const d of h.days)days.add(d);
 for(const t of completed)days.add(stampDay(t.completedAt));
 for(const s of data.missions.sessions)days.add(stampDay(s.finishedAt));
 for(const a of data.agenda)for(const d of a.done)days.add(d);
 for(const l of data.study.logs)days.add(l.date);
 const items=[
  ['Primeiro passo','Conclua uma missão',completed.length,1,'✓'],
  ['Mente focada','Conclua 5 sessões de foco',data.missions.sessions.filter(s=>s.finishedAt<=Date.now()).length,5,'◴'],
  ['Aprendiz ativo','Registre 60 minutos de estudo',data.study.logs.reduce((s,l)=>s+l.minutes,0),60,'▤'],
  ['Movimento','Registre treino em 3 dias',data.status?.dates.treino.length||0,3,'◇'],
  ['Presença','Registre atividade em 7 dias diferentes',data.status?.allDates.length||days.size,7,'◎'],
  ['Escolha consciente','Pratique um plano de disciplina 3 vezes',discipline.attempts.filter(a=>a.result==='acted').length,3,'↗'],
  ['Construtor de futuro','Conclua 5 etapas de projetos',data.status?.stats.steps||0,5,'◇'],
  ['Objetivo alcançado','Conclua um objetivo ou meta',data.status?.stats.completed||0,1,'◎'],
  ['Biblioteca viva','Registre 3 anotações',data.status?.stats.notes||0,3,'▤'],
  ['Memória em prática','Realize 5 revisões de flashcards',data.status?.stats.reviews||0,5,'◴'],
  ['Carreira em construção','Registre práticas em 3 dias',data.status?.dates.carreira.length||0,3,'↗'],
  ['Guardião do orçamento','Registre 3 revisões financeiras',data.status?.stats.financeReviews||0,3,'$'],
  ['Cuidado constante','Registre autocuidado em 7 dias',data.status?.dates.autocuidado.length||0,7,'✦'],
  ['Desafio superado','Conquiste um desafio',data.status?.stats.medals||0,1,'★']
 ];
 return items;
}
function renderAchievements(items){
 const list=$('achievement-list');list.replaceChildren();
 $('achievement-count').textContent=items.filter(x=>x[2]>=x[3]).length+' / '+items.length;
 for(const [name,description,count,target,symbol] of items){
  const earned=count>=target,li=document.createElement('li');li.className='achievement'+(earned?' is-earned':'');
  const icon=document.createElement('span');icon.className='achievement-symbol';icon.textContent=earned?symbol:'○';icon.setAttribute('aria-hidden','true');
  const title=document.createElement('strong');title.textContent=name;
  const desc=document.createElement('p');desc.className='card-kicker';desc.textContent=description;
  const progress=document.createElement('progress');progress.className='daily-progress';progress.max=target;progress.value=Math.min(count,target);progress.setAttribute('aria-label',name);
  const status=document.createElement('small');status.className='card-kicker';status.textContent=earned?'Conquistada':Math.min(count,target)+' / '+target;
  li.append(icon,title,desc,progress,status);list.append(li);
 }
}

const strategyLinks={disciplina:['disciplina','Rever estratégias de disciplina'],foco:['missoes','Preparar uma sessão de foco'],conhecimento:['estudos','Escolher um estudo'],treino:['academia','Conferir treino e recuperação'],produtividade:['produtividade','Revisar prioridades'],autocuidado:['autocuidado','Conferir autocuidado'],financas:['financas','Rever o orçamento'],consistencia:['ritual','Organizar um próximo passo']};
function renderStrategy(current,previous){
 const enough=period>=7&&current.active>=3;
 const metrics=attrs.map((a,i)=>({a,score:current.scores[i],delta:current.scores[i]-previous.scores[i],i}));
 const fmt=items=>items.map(x=>x.a.label).join(' / ');
 $('strategy-period').textContent=period===1?'Hoje · acompanhe 7 ou 30 dias para identificar padrões':period+' dias · comparação com o período anterior';
 const max=Math.max(...current.scores),strong=metrics.filter(x=>x.score===max),gain=Math.max(...metrics.map(x=>x.delta)),growing=metrics.filter(x=>x.delta===gain);
 $('strategy-strength').textContent=enough&&max>0?fmt(strong):'Em descoberta';
 $('strategy-strength-note').textContent=enough&&max>0?max+'/100 da referência do período.':'Registre atividades em pelo menos 3 dias de um período de 7 ou 30 dias.';
 $('strategy-growth').textContent=enough&&gain>0?fmt(growing):'Sem destaque ainda';
 $('strategy-growth-note').textContent=enough&&gain>0?'+'+gain+' pontos no radar, comparados ao período anterior.':'A evolução aparecerá quando houver uma variação positiva nos registros.';
 const next=enough?metrics.filter(x=>x.a.key!=='consistencia'&&x.score<100).sort((a,b)=>a.score-b.score||a.i-b.i)[0]:null;
 $('strategy-action-title').textContent=next?next.a.label:'Escolha um próximo passo';
 $('strategy-action-note').textContent=next?'Há menos registros em relação à sua referência. Confira se essa área é prioridade; preserve seus horários e descanso.':'O mentor e a agenda ajudam a escolher o que faz sentido hoje.';
 const link=$('strategy-action');link.href='#'+(next?strategyLinks[next.a.key][0]:'ritual');link.textContent=next?strategyLinks[next.a.key][1]:'Organizar dia';
}
function render(force=false){
 const data=collect(),now=new Date(),end=day(now),start=day(shift(now,1-period)),prevEnd=day(shift(now,-period)),prevStart=day(shift(now,1-2*period));
 const targets=window.impulsoAttributeTargets(), discipline=window.impulsoDisciplineSnapshot(); const current=calculate(data,start,end,period,targets),previous=calculate(data,prevStart,prevEnd,period,targets); const awards=achievements(data,discipline);
 const xp=window.impulsoStatusXP();
 const level=window.impulsoRanks.fromXP(xp).level,r=rank(level);
 const sig=JSON.stringify([period,end,current,previous,xp,targets,awards]);
 if(!force&&sig===signature)return;signature=sig;
 $('player-rank').textContent=r;$('player-level').textContent='Nível '+level;$('player-title').textContent=title(level);$('player-xp').textContent=(xp%100)+' / 100 XP';$('player-xp-bar').value=xp%100;
 $('player-period-label').textContent=period===1?'Hoje vs. ontem':period+' dias vs. período anterior';
 $('player-active').textContent=current.active+' / '+period+' dias ativos';
 $('player-empty').hidden=current.scores.some(v=>v>0);
 for(const b of $('player-periods').querySelectorAll('[data-period]'))b.setAttribute('aria-pressed',String(Number(b.dataset.period)===period));
 draw(current.scores,previous.scores);renderAchievements(awards);renderStrategy(current,previous);
 const list=$('player-attributes');list.replaceChildren();
 attrs.forEach((a,i)=>{
  const row=document.createElement('li');row.className='player-attribute';
  const head=document.createElement('div');head.className='player-attr-head';
  const name=document.createElement('strong');name.textContent=a.label;
  const value=document.createElement('span');value.textContent=current.scores[i]+'/100';
  const delta=document.createElement('small');const diff=current.scores[i]-previous.scores[i];delta.textContent=diff===0?'0':(diff>0?'+':'')+diff;delta.className='player-delta';
  head.append(name,value,delta);
  const bar=document.createElement('progress');bar.className='daily-progress';bar.max=100;bar.value=current.scores[i];bar.setAttribute('aria-label',a.label);
  const detail=document.createElement('p');detail.className='card-kicker';detail.textContent='Registro: '+current.raw[i]+' · Referência: '+(targets[a.key]??a.target)*period+' '+(i===0?'hábitos':i===4?'ações':i>=5?'dias':'min');if(a.key==='treino')detail.textContent+=' · '+current.gymDays+' dias de academia';if(a.key==='disciplina')detail.textContent+=' · '+current.disciplineDays+' dias de prática';if(a.key==='conhecimento')detail.textContent+=' · '+current.learningDays+' dias de prática ou revisão';if(a.key==='produtividade')detail.textContent+=' · '+current.projectDays+' dias de avanço em objetivos';
  row.append(head,bar,detail);list.append(row);
 });
}
$('player-periods').addEventListener('click',e=>{const b=e.target.closest('[data-period]');if(b&&[1,7,30].includes(Number(b.dataset.period))){period=Number(b.dataset.period);render(true);}});
window.addEventListener('focus',()=>{if(!$('jogador').hidden)render();});
document.addEventListener('impulso:agenda-changed',()=>schedule());
let pending=false,lastDay=day(new Date());
function schedule(){if(pending||$('jogador').hidden||document.hidden)return;pending=true;requestAnimationFrame(()=>{pending=false;if(!$('jogador').hidden&&!document.hidden)render();});}
document.addEventListener('impulso:data-changed',schedule);document.addEventListener('impulso:status-changed',schedule);document.addEventListener('impulso:view-changed',schedule);
window.addEventListener('storage',schedule);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
window.impulsoClock.every(()=>{const now=day(new Date());if(now!==lastDay){lastDay=now;schedule();}},60000);
render(true);
})();