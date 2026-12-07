(() => {
'use strict';
const $=id=>document.getElementById(id);
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const distinct=arr=>new Set(arr.filter(d=>d&&d<=day())).size;
const stamp=t=>Number.isFinite(t)?day(new Date(t)):'';
let cached=0,model=null,queued=false,signature='';
function compute(){
 const missions=window.impulsoMissionSnapshot(),routine=window.impulsoRoutineSnapshot(),agenda=window.impulsoAgendaSnapshot(),study=window.impulsoStudySnapshot(),gym=window.impulsoGymSnapshot(),discipline=window.impulsoDisciplineSnapshot(),journey=window.impulsoJourneySnapshot(),care=window.impulsoCareSnapshot(),finance=window.impulsoFinanceSnapshot(),journal=window.impulsoJournalSnapshot(),map=window.impulsoLifeMapSnapshot(),challenges=window.impulsoChallengeSnapshot(),goals=window.impulsoGoalSnapshot();
 const now=Date.now(),today=day(),dateSet=arr=>[...new Set(arr.filter(d=>d&&d<=today))].sort();
 const habitDates=routine.flatMap(h=>h.days),commitment=window.impulsoNoFapSummary(),spending=window.impulsoSpendingSnapshot(),knowledge=window.impulsoKnowledgeSnapshot(),career=window.impulsoCareerSnapshot();
 const practiceDates=dateSet([...discipline.attempts.filter(a=>a.result==='acted').map(a=>a.date),...commitment.checkins]);
 const agendaDates=agenda.filter(a=>a.category!=='descanso'&&!a.missionId).flatMap(a=>a.done);
 const gymDates=dateSet([...gym.logs.map(l=>l.date),...agenda.filter(a=>a.category==='treino').flatMap(a=>a.done)]);
 const disciplineDates=dateSet([...practiceDates,...habitDates]);
 const careDates=dateSet([...care.water.map(x=>x.date),...care.meals.map(x=>x.date),...care.checks.filter(x=>x.planned).map(x=>x.date),...window.impulsoRecoverySnapshot().entries.map(x=>x.date)]);
 const financeDates=dateSet([...finance.entries.filter(x=>x.type==='expense'&&x.category==='reserva').map(x=>x.date),...spending.reviews]);
 const studyDates=dateSet(study.logs.map(x=>x.date));
 const careerDates=dateSet(career.evidence.map(e=>e.date));
 const reviewDates=dateSet([...knowledge.cards.flatMap(c=>c.days),...knowledge.notes.map(n=>n.date)]);
 const learningDates=dateSet([...careerDates,...reviewDates]);
 const projectDates=dateSet([...journey.projects.flatMap(p=>p.steps.filter(s=>s.done).map(s=>s.doneDate)),...map.goals.filter(g=>g.done).map(g=>g.doneDate),...goals.goals.flatMap(g=>g.records.map(r=>r.date))]);
 const reflectionDates=dateSet([...journal.entries.map(x=>x.date),...journey.checkins.map(x=>x.date),...journey.wins.map(x=>x.date),...window.impulsoRitualSnapshot().entries.filter(e=>e.closed).map(e=>e.date),...window.impulsoSpiritualSnapshot().entries.map(e=>e.date)]);
 const steps=journey.projects.reduce((s,p)=>s+p.steps.filter(x=>x.done).length,0);
 const completed=map.goals.filter(x=>x.done).length+goals.goals.filter(g=>g.records.length&&g.records.at(-1).value>=g.target).length;
 const medals=challenges.items.filter(x=>x.earned).length;
 const studySet=new Set(studyDates),careerSet=new Set(careerDates);const rows=[
 ['Missões e foco',missions.tasks.filter(t=>Number.isFinite(t.completedAt)&&t.completedAt<=now).length*25+missions.sessions.filter(s=>Number.isFinite(s.finishedAt)&&s.finishedAt<=now).length*15,'25 XP por missão, 15 por sessão'],
 ['Disciplina',disciplineDates.length*8,'8 XP por dia com hábito ou prática consciente'],
 ['Estudos',studyDates.length*10,'10 XP por dia de estudo registrado'],
 ['Treino',gymDates.length*10,'10 XP por dia de treino (agenda ou academia)'],
 ['Autocuidado',careDates.length*5,'5 XP por dia com registro de autocuidado'],
 ['Finanças',financeDates.length*8,'8 XP por dia com reserva ou revisão financeira registrada'],
 ['Reflexão',reflectionDates.length*5,'5 XP por dia de reflexão, meditação, check-in, vitória ou encerramento'],
 ['Agenda',distinct(agendaDates)*5,'5 XP por dia com atividade independente concluída na agenda'],
 ['Projetos e metas',steps*10+completed*20,'10 XP por etapa, 20 por objetivo concluído'],
 ['Desafios',medals*15,'15 XP por desafio conquistado'],
 ['Carreira',careerDates.filter(d=>!studySet.has(d)).length*10,'10 XP por dia de prática profissional sem estudo já pontuado'],
 ['Revisão',reviewDates.filter(d=>!studySet.has(d)&&!careerSet.has(d)).length*10,'10 XP por dia de revisão ou anotação sem estudo ou prática profissional já pontuados'],
 ['Marcos pessoais',commitment.milestones.length*10,'10 XP por marco do melhor período de compromisso; recomeçar não desconta']
 ];
 const dates={disciplina:disciplineDates,conhecimento:studyDates,treino:gymDates,autocuidado:careDates,financas:financeDates,reflexao:reflectionDates,carreira:careerDates,revisao:reviewDates,pratica:practiceDates,aprendizado:learningDates,projetos:projectDates};
 const allDates=dateSet([...Object.values(dates).flat(),...agendaDates,...missions.sessions.filter(x=>x.finishedAt<=now).map(x=>stamp(x.finishedAt)),...missions.tasks.filter(x=>x.completedAt<=now).map(x=>stamp(x.completedAt))]);
 const stats={steps,completed,medals,notes:knowledge.notes.length,reviews:knowledge.cards.reduce((s,c)=>s+c.days.length,0),skills:career.evidence.length,financeReviews:spending.reviews.filter(d=>d<=today).length};return {rows,total:rows.reduce((s,x)=>s+x[1],0),dates,allDates,commitment,stats};
}
function render(){
 queued=false;const data=compute();cached=data.total;model=data;
 const sig=JSON.stringify(data);if(signature===sig)return;signature=sig;
 const list=$('status-breakdown');list.replaceChildren();
 for(const [name,xp,detail] of data.rows){const row=document.createElement('li');row.className='finance-chart-row';const top=document.createElement('div');top.className='finance-chart-top';const title=document.createElement('strong'),value=document.createElement('span'),desc=document.createElement('p');title.textContent=name;value.textContent=xp+' XP';desc.className='card-kicker';desc.textContent=detail;top.append(title,value);row.append(top,desc);list.append(row);}
 $('status-total').textContent=data.total+' XP';
 window.impulsoRefreshProgress?.();
 document.dispatchEvent(new Event('impulso:status-changed'));
}
window.impulsoStatusXP=()=>cached;
window.impulsoStatusData=()=>model;
function schedule(){if(!queued){queued=true;queueMicrotask(render);}}
document.addEventListener('impulso:data-changed',schedule);document.addEventListener('impulso:agenda-changed',schedule);document.addEventListener('impulso:map-changed',schedule);document.addEventListener('impulso:finance-changed',schedule);document.addEventListener('impulso:spending-changed',schedule);
window.addEventListener('storage',schedule);window.addEventListener('focus',schedule);document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});let lastDay=day();window.impulsoClock.every(()=>{if(day()!==lastDay){lastDay=day();schedule();}},60000);
render();
})();