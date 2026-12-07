(() => {
  'use strict';
  const key='impulso-agenda-v1';
  const $=id=>document.getElementById(id);
  const categories={
    trabalho:'Trabalho', estudos:'Estudos', treino:'Treino',
    pessoal:'Pessoal', descanso:'Descanso', financas:'Finanças'
  };
  const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const today=()=>dateKey(new Date());
  const dateFrom=s=>new Date(s+'T12:00:00');
  const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+dateFrom(s))&&dateKey(dateFrom(s))===s;
  const validTime=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const mins=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
  const formatDuration=n=>Math.floor(n/60)?Math.floor(n/60)+'h'+(n%60?' '+n%60+'min':''):n+'min';
  const formatDay=d=>new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long'}).format(dateFrom(d));
  function validEntry(x){
    return x&&typeof x==='object'&&typeof x.id==='string'&&x.id.length>0&&
      typeof x.title==='string'&&x.title.trim()&&x.title.length<=100&&
      Object.hasOwn(categories,x.category)&&validDay(x.date)&&validTime(x.start)&&validTime(x.end)&&mins(x.end)>mins(x.start)&&
      ['once','daily','weekdays'].includes(x.repeat)&&Array.isArray(x.done)&&x.done.every(validDay)&&
      new Set(x.done).size===x.done.length&&(x.missionId===undefined||typeof x.missionId==='string'&&x.missionId.length>0&&x.missionId.length<=200&&x.repeat==='once');
  }
  function read(raw){
    const data=JSON.parse(raw||'[]');
    if(!Array.isArray(data)||!data.every(validEntry)||new Set(data.map(x=>x.id)).size!==data.length)throw Error('Agenda inválida');
    return data;
  }
  let entries=[],storageOK=true;
  try{entries=read(window.impulsoStorage.read(key));}catch{storageOK=false;}
  let selected=today(),editing=null,knownToday=today();
  const report=(message,error=false)=>{$('agenda-status').textContent=message;$('agenda-status').dataset.error=String(error);};
  function commit(next,message){
    if(!storageOK){report('Agenda salva indisponível. Nenhum dado foi sobrescrito.',true);return false;}
    try{window.impulsoStorage.write(key,JSON.stringify(next));entries=next;render();document.dispatchEvent(new Event("impulso:agenda-changed"));report(message);return true;}
    catch{report('Não foi possível salvar. A agenda anterior foi preservada.',true);return false;}
  }
  const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  function button(text,handler,label){
    const b=node('button','button button-ghost agenda-small',text);b.type='button';if(label)b.setAttribute('aria-label',label);b.addEventListener('click',handler);return b;
  }
  function occurs(entry,day){
    if(day<entry.date)return false;
    if(entry.repeat==='once')return day===entry.date;
    if(entry.repeat==='daily')return true;
    const weekday=dateFrom(day).getDay();
    return weekday>=1&&weekday<=5;
  }
  const ordered=day=>entries.filter(x=>occurs(x,day)).sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'pt-BR'));
  function render(){
    const dayEntries=ordered(selected),todayEntries=ordered(today());
    const complete=dayEntries.filter(x=>x.done.includes(selected));
    const total=dayEntries.reduce((s,x)=>s+mins(x.end)-mins(x.start),0);
    $('agenda-date').value=selected;
    $('agenda-day-label').textContent=(selected===today()?'Hoje · ':'')+formatDay(selected);
    $('agenda-count').textContent=complete.length+' / '+dayEntries.length;
    $('agenda-time').textContent=formatDuration(total);
    $('agenda-progress').max=Math.max(dayEntries.length,1);
    $('agenda-progress').value=complete.length;
    const now=new Date(),currentMinute=now.getHours()*60+now.getMinutes();
    const active=todayEntries.find(x=>!x.done.includes(today())&&mins(x.start)<=currentMinute&&mins(x.end)>currentMinute);
    const next=active||todayEntries.find(x=>!x.done.includes(today())&&mins(x.start)>=currentMinute);
    $('agenda-next-name').textContent=next?next.title:todayEntries.some(x=>!x.done.includes(today()))?'Revise os blocos pendentes':todayEntries.length?'Dia concluído!':'Planeje seu dia';
    $('agenda-next-meta').textContent=next?(active?'Agora · ':'A seguir · ')+next.start+'–'+next.end+' · '+categories[next.category]:todayEntries.length?'Confira sua programação e ajuste quando precisar.':'Adicione seu primeiro bloco de tempo.';
    const list=$('agenda-list');list.replaceChildren();
    $('agenda-empty').hidden=dayEntries.length!==0;
    const missions=dayEntries.some(a=>a.missionId)?window.impulsoMissionSnapshot().tasks:[];
    for(const entry of dayEntries){
      const done=entry.done.includes(selected),row=node('li','agenda-row'+(done?' is-done':''));
      row.dataset.id=entry.id;row.dataset.category=entry.category;
      const time=node('div','agenda-clock');time.append(node('strong','',entry.start),node('span','',entry.end));
      const info=node('div','agenda-entry');const title=node('strong','agenda-entry-title',entry.title);
      const meta=node('span','agenda-entry-meta',categories[entry.category]+' · '+formatDuration(mins(entry.end)-mins(entry.start))+
        (entry.repeat==='daily'?' · Todos os dias':entry.repeat==='weekdays'?' · Seg–sex':''));
      info.append(title,meta);
      const actions=node('div','agenda-actions');
      const check=node('button','agenda-check',done?'✓':'○');check.type='button';
      check.setAttribute('aria-pressed',String(done));check.setAttribute('aria-label',(done?'Reabrir ':'Concluir ')+entry.title);
      check.disabled=selected>today();
      check.addEventListener('click',()=>{
        const day=selected, updated=entries.map(x=>x.id===entry.id?{...x,done:done?x.done.filter(d=>d!==day):[...x.done,day]}:x);
        if(commit(updated,done?'Bloco reaberto.':'Bloco concluído.'))list.querySelector('[data-id="'+CSS.escape(entry.id)+'"] .agenda-check')?.focus();
      });
      if(entry.missionId){const mission=missions.find(t=>t.id===entry.missionId);info.append(node('span','card-kicker',mission?(mission.completedAt?'Missão concluída':'Missão vinculada'):'Missão não está mais cadastrada'));if(mission&&!mission.completedAt)actions.append(button('Focar',()=>window.impulsoTaskActions.focus(mission.id),'Preparar foco para '+entry.title));}
      actions.append(check,button('Editar',()=>startEdit(entry),'Editar '+entry.title),button('Excluir',()=>{
        if(!confirm('Excluir '+(entry.repeat==='once'?'este bloco':'esta série recorrente e seu histórico')+'?'))return;
        if(commit(entries.filter(x=>x.id!==entry.id),'Bloco excluído.')){if(editing===entry.id)resetForm();$('agenda-title').focus();}
      },'Excluir '+entry.title));
      row.append(time,info,actions);list.append(row);
    }
    const breakdown=$('agenda-breakdown');breakdown.replaceChildren();
    for(const [id,label] of Object.entries(categories)){
      const blocks=dayEntries.filter(x=>x.category===id);
      if(!blocks.length)continue;
      const amount=blocks.reduce((s,x)=>s+mins(x.end)-mins(x.start),0);
      const chip=node('span','agenda-area',label+' · '+formatDuration(amount));chip.dataset.category=id;breakdown.append(chip);
    }
    breakdown.hidden=!dayEntries.length;
  }
  function setDay(day){
    if(!validDay(day))return;
    selected=day;if(!editing)$('agenda-form-date').value=day;render();
  }
  function shift(n){const d=dateFrom(selected);d.setDate(d.getDate()+n);setDay(dateKey(d));}
  function resetForm(){
    editing=null;$('agenda-form').reset();$('agenda-form-date').value=selected;$('agenda-form-title').textContent='Novo bloco';
    $('agenda-submit').textContent='Adicionar bloco';$('agenda-cancel').hidden=true;
  }
  function startEdit(entry){
    editing=entry.id;$('agenda-title').value=entry.title;$('agenda-category').value=entry.category;
    $('agenda-form-date').value=entry.date;$('agenda-start').value=entry.start;$('agenda-end').value=entry.end;$('agenda-repeat').value=entry.repeat;
    $('agenda-form-title').textContent=entry.repeat==='once'?'Editar bloco':'Editar série recorrente';$('agenda-submit').textContent='Salvar alterações';$('agenda-cancel').hidden=false;
    $('agenda-title').focus();
  }
  $('agenda-prev').addEventListener('click',()=>shift(-1));
  $('agenda-next').addEventListener('click',()=>shift(1));
  $('agenda-today').addEventListener('click',()=>setDay(today()));
  $('agenda-date').addEventListener('change',e=>setDay(e.target.value));
  $('agenda-cancel').addEventListener('click',()=>{resetForm();report('Edição cancelada.');});
  $('agenda-form').addEventListener('submit',e=>{
    e.preventDefault();
    const old=entries.find(x=>x.id===editing);
    const item={id:old?.id??(crypto.randomUUID?.()||Date.now()+'-'+Math.random()),title:$('agenda-title').value.trim(),
      category:$('agenda-category').value,date:$('agenda-form-date').value,start:$('agenda-start').value,end:$('agenda-end').value,repeat:$('agenda-repeat').value,done:old?.done??[]};
    if(old?.missionId&&item.repeat==='once')item.missionId=old.missionId;
    if(old?.missionId&&item.repeat!=='once'&&!confirm('Transformar este bloco em uma série remove o vínculo com a missão. Continuar?'))return;
    if(!validEntry(item)){report('Preencha os campos e use um horário final posterior ao inicial.',true);return;}
    if(item.repeat==='weekdays'&&[0,6].includes(dateFrom(item.date).getDay())){report('Para a rotina de segunda a sexta, escolha uma data inicial em dia útil.',true);return;}
    if(!old&&entries.length>=500){report('Limite de 500 blocos e séries.',true);return;}
    if(old&&old.done.length&&(old.date!==item.date||old.repeat!==item.repeat)){
      if(!confirm('Alterar a recorrência pode remover registros que não se encaixam na nova programação. Continuar?'))return;
      item.done=item.done.filter(d=>occurs(item,d));
    }
    const overlap=entries.some(x=>x.id!==item.id&&occurs(x,item.date)&&mins(x.start)<mins(item.end)&&mins(item.start)<mins(x.end));
    if(overlap&&!confirm('Já há um bloco nesse horário na data inicial. Salvar mesmo assim?'))return;
    const updated=old?entries.map(x=>x.id===item.id?item:x):[...entries,item];
    if(commit(updated,old?'Bloco atualizado.':'Bloco adicionado.')){setDay(item.date);resetForm();$('agenda-title').focus();}
  });
  window.impulsoAgendaAddPlan=items=>{
    if(!storageOK||!Array.isArray(items)||items.length<1||items.length>3||entries.length+items.length>500)return false;
    try{
      // Refuse stale edits from another tab instead of overwriting it.
      if(JSON.stringify(read(window.impulsoStorage.read(key)))!==JSON.stringify(entries))return false;
      const tasks=window.impulsoMissionSnapshot().tasks,proposed=[];
      for(const x of items){
        const task=tasks.find(t=>t.id===x.missionId&&!t.completedAt);
        const now=new Date(),current=now.getHours()*60+now.getMinutes();
        if(!task||!Number.isInteger(task.estimate)||x.date<today()||x.date===today()&&mins(x.start)<=current||mins(x.end)-mins(x.start)!==task.estimate)return false;
        const item={id:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),title:task.title.slice(0,100),category:'pessoal',date:x.date,start:x.start,end:x.end,repeat:'once',done:[],missionId:task.id};
        if(!validEntry(item)||[...entries,...proposed].some(a=>occurs(a,item.date)&&(a.missionId===item.missionId||mins(a.start)<mins(item.end)&&mins(item.start)<mins(a.end))))return false;
        proposed.push(item);
      }
      return commit([...entries,...proposed],'Plano incluído. Missões existentes vinculadas.');
    }catch{return false;}
  };
  window.impulsoAgendaValidate=data=>{if(!Array.isArray(data)||data.length>500)throw Error("Agenda invalida.");return read(JSON.stringify(data));};
  window.impulsoAgendaSnapshot=()=>JSON.parse(JSON.stringify(entries));
  window.addEventListener('storage',e=>{
    if(e.key!==key)return;
    try{entries=read(e.newValue);storageOK=true;if(editing&&!entries.some(x=>x.id===editing))resetForm();render();document.dispatchEvent(new Event("impulso:agenda-changed"));}
    catch{storageOK=false;report('Não foi possível atualizar a agenda de outra aba.',true);}
  });
  function refresh(){
    const now=today();
    if(now!==knownToday){if(selected===knownToday)setDay(now);knownToday=now;}
    render();
  }
  window.addEventListener('focus',refresh);
  window.impulsoClock.every(refresh,60000);
  resetForm();render();
  if(!storageOK)report('Não foi possível ler sua agenda. Os dados salvos não serão sobrescritos.',true);
})();