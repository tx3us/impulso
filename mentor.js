(() => {
'use strict';
const $=id=>document.getElementById(id);
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
const occurs=(a,d,k)=>k>=a.date&&(a.repeat==='daily'||(a.repeat==='weekdays'&&d.getDay()>=1&&d.getDay()<=5)||(a.repeat==='once'&&k===a.date));
const labels={trabalho:'Trabalho',estudos:'Estudos',treino:'Treino',pessoal:'Pessoal',descanso:'Descanso',financas:'Finanças'};
const action=(id,kind,title,detail,button,target,score=0,taskId=null)=>({id,kind,title,detail,button,target,score,taskId});
let signature='',queued=false,mode=window.impulsoRitualToday().mode,dismissed=new Set(),lastDay=day();
function plan(now){
 const today=day(now),loose=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
 if(lastDay!==today){lastDay=today;mode=window.impulsoRitualToday().mode;$('mentor-mode').value=mode;dismissed.clear();}
 const mins=now.getHours()*60+now.getMinutes(),weekStart=day(shift(now,-((now.getDay()+6)%7))),soon=day(shift(now,7));
 const missions=window.impulsoMissionSnapshot(),routine=window.impulsoRoutineSnapshot(),agenda=window.impulsoAgendaSnapshot(),study=window.impulsoStudySnapshot(),journey=window.impulsoJourneySnapshot(),map=window.impulsoLifeMapSnapshot(),career=window.impulsoCareerSnapshot(),knowledge=window.impulsoKnowledgeSnapshot(),finance=window.impulsoFinanceCoachSnapshot(),care=window.impulsoCareSnapshot();
 const check=journey.checkins.find(x=>x.date===today),recovery=window.impulsoRecoverySnapshot().entries.find(x=>x.date===today),energy=check?.energy==='low'||recovery?.energy==='low'?'low':check?.energy||(recovery?.energy==='unknown'?'unknown':recovery?.energy)||'unknown';
 const blocks=agenda.filter(a=>occurs(a,now,today)).sort((a,b)=>a.start.localeCompare(b.start));
 const remaining=blocks.filter(a=>!a.done.includes(today));
 const active=blocks.filter(a=>minutes(a.start)<=mins&&minutes(a.end)>mins&&(["trabalho","estudos","treino"].includes(a.category)||!a.done.includes(today)));
 const rest=blocks.find(a=>a.category==='descanso'&&minutes(a.start)<=mins&&minutes(a.end)>mins);
 const next=blocks.find(a=>minutes(a.start)>mins&&(["trabalho","estudos","treino","descanso"].includes(a.category)||!a.done.includes(today)));
 const gap=next?minutes(next.start)-mins:null;
 const available=active.length||rest?0:Math.max(0,Math.min(gap===null?1440-mins:gap-5,1440-mins));
 const scheduled=new Set(blocks.filter(a=>a.missionId&&!a.done.includes(today)&&minutes(a.start)>mins).map(a=>a.missionId));
 const open=missions.tasks.filter(t=>!Number.isFinite(t.completedAt));
 const isPriority=t=>t.priorityDate===loose||t.priorityDate===today;
 const priorities=open.filter(isPriority);
 const due=open.filter(t=>t.due&&t.due<=today);
 const reviews=knowledge.cards.filter(c=>c.due<=today).length;
 const oneOffBills=finance.items.filter(x=>!x.done&&x.type==='bill'&&x.date<=today).length;const bills=oneOffBills+window.impulsoFuturePending(today).length;
 const water=care.water.filter(x=>x.date===today).reduce((a,x)=>a+x.ml,0);
 const journal=window.impulsoJournalSnapshot().entries.some(x=>x.date===today);
 const status=window.impulsoStatusData();
 const hasActivity=status?.allDates.includes(today)||blocks.some(b=>b.done.includes(today));
 const blockCard=a=>action('block:'+a.id,'agenda',a.title,a.start+'–'+a.end+' · '+(labels[a.category]||'Agenda')+(a.category==='descanso'?' · Preserve sua pausa.':''),'Ver agenda','agenda');
 const candidates=[], deferred=[];const fits=c=>c.kind!=='missão'||(c.estimate!==null&&c.estimate<=available);
 for(const t of open){
  const priority=isPriority(t),urgent=t.due&&t.due<=today,important=t.quadrant==='do'||t.quadrant==='plan';
  if(scheduled.has(t.id))continue;
  const estimate=Number.isInteger(t.estimate)&&t.estimate>0?t.estimate:null;
  const fit=estimate!==null&&estimate<=available;
  let score=(priority?90:35)+(urgent?35:0)+(important?10:0)+(t.nextStep?3:0)+(fit?4:-20)-(t.quadrant==='later'?18:0);
  const details=[t.nextStep?'Próxima ação: '+t.nextStep:'Defina um primeiro passo.',t.estimate?t.estimate+' min previstos':'Sem estimativa',urgent?'Prazo até hoje':null,!fit?'Talvez seja melhor dividir antes do próximo compromisso.':null].filter(Boolean).join(' · ');
  const focusMinutes=[45,25,15].find(n=>n<=available&&n<=Math.max(estimate||0,15))||null;
  const candidate={...action('task:'+t.id,'missão',t.title,details+(fit&&focusMinutes?' · Bloco de foco: '+focusMinutes+' min':''),focusMinutes?'Preparar foco':'Ver missão',focusMinutes?'foco':'missoes',score,t.id),estimate,focusMinutes,edit:!focusMinutes};
  if(fit)candidates.push(candidate);
  else deferred.push({...candidate,kind:'planejamento',button:'Rever missão',target:'missoes',edit:true,detail:estimate===null?'Defina a duração antes de reservar tempo.':'Tempo previsto: '+estimate+' min; janela atual: '+available+' min. Divida a missão ou planeje outro horário.'});
 }
 if(bills)candidates.push(action('bills','finanças','Revisar compromissos financeiros','Há contas com vencimento até hoje que ainda constam como pendentes. Confira se já foram pagas.','Ver contas',oneOffBills?'assistente-financeiro':'financeiro-futuro',88));
 if(reviews)candidates.push(action('reviews','conhecimento','Revisar '+reviews+' flashcard'+(reviews===1?'':'s'),'Escolha alguns cartões disponíveis, conforme o tempo que tiver.','Abrir revisão','conhecimento',mode==='learning'?104:62));
 const logs=new Map();for(const l of study.logs)if(l.date>=weekStart&&l.date<=today)logs.set(l.courseId,(logs.get(l.courseId)||0)+l.minutes);
 for(const c of study.courses.filter(c=>!c.archived&&c.target>(logs.get(c.id)||0))){
  const left=c.target-(logs.get(c.id)||0);
  candidates.push(action('course:'+c.id,'estudos',c.name,'Restam '+left+' min na referência semanal.'+(c.next?' Próximo conteúdo: '+c.next:''),'Ver trilha','estudos', (mode==='learning'?92:53)+(c.deadline&&c.deadline<=soon?14:0)));
 }
 for(const p of journey.projects){const step=p.steps.find(s=>!s.done);if(step)candidates.push(action('project:'+p.id,'projeto',step.title,'Próxima etapa de '+p.title+'.','Ver projeto','jornada',48+(p.deadline&&p.deadline<=soon?15:0)));}
 for(const g of map.goals.filter(g=>!g.done&&g.next&&!g.projectId))candidates.push(action('goal:'+g.id,'objetivo',g.next,'Próxima ação do objetivo '+g.title+'.','Ver objetivo','mapa',42+(g.deadline<=soon?18:0)));
 for(const s of career.skills.filter(s=>!s.archived&&s.next&&!s.courseId&&!s.projectId))candidates.push(action('skill:'+s.id,'carreira',s.next,'Prática da competência '+s.name+'.','Ver competência','carreira',mode==='learning'?75:43));
 for(const h of routine.filter(h=>!h.days.includes(today)))candidates.push(action('habit:'+h.id,'hábito',h.name,'Um hábito ainda não registrado. Faça quando for adequado.','Abrir rotina','rotina',36));
 if(care.waterTarget>0&&water<care.waterTarget)candidates.push(action('care','autocuidado','Fazer uma pausa de autocuidado','Se precisar, faça uma pausa e confira sua referência pessoal de hidratação. Não force a ingestão.','Abrir autocuidado','autocuidado',mode==='gentle'?70:29));
 if(!journal&&hasActivity)candidates.push(action('journal','reflexão','Reconhecer o que aprendi hoje','Registre uma reflexão, se fizer sentido. Descansar também é uma opção.','Abrir diário','diario',mins>=18*60?61:27));
 if(window.impulsoRitualToday().started&&!status?.dates.reflexao.includes(today))candidates.push(action('spiritual','reflexão','Um momento de silêncio','Se desejar, reserve alguns minutos para leitura, oração ou meditação.','Abrir reflexão','reflexao',24));
 const restart=action('restart','retomada','Um passo de cinco minutos','Escolha uma ação pequena. Você pode pausar ou descansar quando precisar.','Abrir retomada','sprint-toggle');
 const pause=action('pause','cuidado','Respeitar meu ritmo','Uma pausa ou cuidar de uma necessidade básica também é válido.','Rever check-in','journey-checkin');
 let main,why,locked=false;
 if(rest){main=blockCard(rest);why='Há uma pausa planejada neste horário. Preserve seu descanso.';locked=true;}
 else if(window.impulsoTimerRunning?.()){main=action('running','foco','Sessão em andamento','Volte ao temporizador existente, sem iniciar uma sessão duplicada.','Voltar ao foco','foco');why='Seu temporizador já está em andamento.';locked=true;}
 else if(window.impulsoRitualToday().closed){main=action('closed','pausa','Dia encerrado','Você já fez sua revisão. Preserve seu descanso ou reabra o dia se quiser continuar.','Ver meu dia','ritual-evening');why='Você encerrou o dia no ritual diário.';locked=true;if(active.length||next&&gap<=15){main=blockCard(active[0]||next);why='O dia está encerrado, mas há um compromisso registrado neste horário ou próximo.';}}

 else if(recovery?.soreness==='high'){main=action('recovery','cuidado','Respeitar a recuperação','Você relatou desconforto intenso. Considere descansar e não force o treino.','Rever recuperação','recuperacao');why='Seu registro de hoje indicou desconforto muscular intenso.';locked=true;}
 else if(active.length){main=blockCard(active[0]);why='Este bloco está no horário atual da sua agenda. Preserve o tempo reservado.';locked=true;}
 else if(next&&gap<=15){main=blockCard(next);why='Seu próximo compromisso começa em até 15 minutos.';locked=true;}

 else if(energy==='low'||mode==='gentle'){main=restart;why=energy==='low'?'Seu registro de hoje indicou pouca energia.':'Você escolheu um ritmo leve.';locked=true;}
 else{
  const ranked=candidates.filter(c=>!dismissed.has(c.id)&&fits(c)).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  const planning=deferred.filter(c=>!dismissed.has(c.id)).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  main=ranked.some(c=>c.kind==='missão')?ranked[0]:[...ranked,...planning].sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id))[0];
  if(main)why=main.kind==='planejamento'?'A duração não foi informada ou não cabe na janela. Revise antes de iniciar.':main.kind==='missão'?'A missão cabe em '+available+' min disponíveis. Prioridade, prazo e classificação orientam a escolha.':main.id==='bills'?'Há compromissos financeiros cadastrados que precisam ser conferidos.':main.id==='reviews'?'Sua biblioteca tem cartões disponíveis para revisão.':'Esta opção foi selecionada a partir dos seus registros e do ritmo escolhido.';
  else if(next&&!dismissed.has('block:'+next.id)){main=blockCard(next);why='É o próximo compromisso planejado.';locked=true;}
  else{main=hasActivity||dismissed.size?action('done','pausa','Reconheça o que você fez','Não é necessário criar mais obrigações. Você pode descansar ou revisar o dia.','Abrir diário','diario'):action('new','começo','Escolha uma prioridade','Defina uma tarefa concreta que caiba no seu dia.','Criar missão','task-title');why='Não há outra sugestão prioritária nos registros atuais.';locked=true;}
 }
 const alternatives=locked?(energy==='low'||mode==='gentle'||rest||recovery?.soreness==='high'?[pause]:[]):candidates.filter(c=>c.id!==main.id&&!dismissed.has(c.id)&&fits(c)).sort((a,b)=>b.score-a.score).slice(0,2);
 const pattern=locked?'':window.impulsoBehaviorHint(now);return {energy,mode,main,why,alternatives,locked,gap,available,scheduled:scheduled.size,deferred:deferred.length,priorities:priorities.length,due:due.length,reviews,bills,pattern};
}
function open(item){
 if(item.taskId){if(item.edit)window.impulsoTaskActions.edit(item.taskId);else window.impulsoTaskActions.focus(item.taskId,item.focusMinutes);return;}
 if(item.target==='agenda')$('agenda-today').click();
 window.impulsoNavigate?.(item.target);
 if(item.target==='task-title')$(item.target).focus({preventScroll:true});
}
function render(){
 const p=plan(new Date()),sig=JSON.stringify(p);
 if(sig===signature)return;signature=sig;
 $('mentor-energy').textContent={low:'Ritmo leve',medium:'Ritmo moderado',high:'Boa energia',unknown:'Sem check-in hoje'}[p.energy];
 $('mentor-kind').textContent=p.main.kind.toLocaleUpperCase('pt-BR');
 $('mentor-action-title').textContent=p.main.title;$('mentor-action-detail').textContent=p.main.detail;$('mentor-why').textContent=p.why;
 $('mentor-pattern').textContent=p.pattern;$('mentor-pattern').hidden=!p.pattern;
 $('mentor-context-priorities').textContent=p.priorities+' de 3';
 $('mentor-context-gap').textContent=p.available===0?'Sem janela agora':p.gap===null?'Até fim do dia: '+p.available+' min':p.available+' min úteis';
 $('mentor-context-planned').textContent=String(p.scheduled);
 $('mentor-context-deferred').textContent=String(p.deferred);
 $('mentor-context-review').textContent=String(p.reviews);
 $('mentor-context-bills').textContent=String(p.bills);
 $('mentor-action').textContent=p.main.button;$('mentor-action').onclick=()=>{const fresh=plan(new Date());if(fresh.main.id!==p.main.id||fresh.main.edit!==p.main.edit){signature='';render();return;}open(fresh.main);};
 $('mentor-skip').hidden=p.locked;$('mentor-skip').onclick=()=>{dismissed.add(p.main.id);render();};
 const list=$('mentor-alternatives');list.replaceChildren();
 for(const item of p.alternatives){
  const row=document.createElement('li');row.className='mentor-option';
  const copy=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p');
  title.textContent=item.title;detail.className='card-kicker';detail.textContent=item.detail;copy.append(title,detail);
  const button=document.createElement('button');button.type='button';button.className='button button-ghost agenda-small';button.textContent=item.button;button.onclick=()=>{const fresh=plan(new Date());const valid=fresh.alternatives.find(x=>x.id===item.id&&x.edit===item.edit);if(valid)open(valid);else{signature='';render();}};row.append(copy,button);list.append(row);
 }
 $('mentor-alternatives-wrap').hidden=!p.alternatives.length;
}
function schedule(){if(queued||$('mentor').hidden||document.hidden)return;queued=true;requestAnimationFrame(()=>{queued=false;render();});}
for(const e of ['impulso:data-changed','impulso:agenda-changed','impulso:map-changed','impulso:status-changed','impulso:coach-changed','impulso:future-changed','impulso:view-changed'])document.addEventListener(e,schedule);
window.addEventListener('storage',schedule);window.addEventListener('focus',schedule);document.addEventListener('visibilitychange',schedule);
window.impulsoClock.every(schedule,60000);
$('mentor-mode').value=mode;document.addEventListener('impulso:ritual-mode',e=>{mode=e.detail;$('mentor-mode').value=mode;dismissed.clear();render();});
$('mentor-mode').addEventListener('change',e=>{mode=e.target.value;dismissed.clear();render();});
$('mentor-refresh').addEventListener('click',()=>{dismissed.clear();signature='';render();$('mentor-updated').textContent='Sugestões revisadas com seus registros atuais.';});
render();
})();