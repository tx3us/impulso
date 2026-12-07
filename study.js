(() => {
  'use strict';
  const key='impulso-study-v1';
  const $=id=>document.getElementById(id);
  const empty=()=>({courses:[],logs:[]});
  const dayKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const today=()=>dayKey(new Date());
  const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&dayKey(new Date(s+'T12:00:00'))===s;
  const time=m=>Math.floor(m/60)?Math.floor(m/60)+'h'+(m%60?' '+m%60+'min':''):m+'min';
  const kinds={faculdade:'Faculdade',certificacao:'Certificação',tecnologia:'Tecnologia',outros:'Outros'};
  const validText=(x,max)=>typeof x==='string'&&x.length<=max;
  const id=x=>typeof x==='string'&&x.length>0&&x.length<=200;
  const uniq=a=>new Set(a.map(x=>x.id)).size===a.length;
  function validate(data){
    if(!data||!Array.isArray(data.courses)||!Array.isArray(data.logs)||data.courses.length>100||data.logs.length>10000)throw Error('Dados de estudos inválidos.');
    const c=data.courses,l=data.logs;
    if(!c.every(x=>x&&id(x.id)&&validText(x.name,90)&&x.name.trim()&&Object.hasOwn(kinds,x.kind)&&Number.isInteger(x.target)&&x.target>=15&&x.target<=10080&&validText(x.next,180)&&validText(x.deadline,10)&&(x.deadline===''||validDay(x.deadline))&&typeof x.archived==='boolean')||!uniq(c))throw Error('Cursos inválidos.');
    if(!l.every(x=>x&&id(x.id)&&c.some(y=>y.id===x.courseId)&&validDay(x.date)&&x.date<=today()&&Number.isInteger(x.minutes)&&x.minutes>=1&&x.minutes<=1440&&validText(x.note,220))||!uniq(l))throw Error('Registros de estudo inválidos.');
    return {courses:c,logs:l};
  }
  let state=empty(),ok=true,editing=null;
  try{state=validate(JSON.parse(window.impulsoStorage.read(key)||JSON.stringify(empty())));}catch{ok=false;window.impulsoStorage.invalid(key);}
  const report=(msg,error=false)=>{$('study-status').textContent=msg;$('study-status').dataset.error=String(error);};
  function commit(next,msg){
    if(!ok){report('Armazenamento de estudos indisponível. Dados anteriores preservados.',true);return false;}
    try{validate(next);window.impulsoStorage.write(key,JSON.stringify(next));state=next;render();document.dispatchEvent(new Event("impulso:data-changed"));report(msg);return true;}
    catch(e){report('Não foi possível salvar: '+e.message,true);return false;}
  }
  const node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
  const button=(text,fn,label)=>{const b=node('button','button button-ghost agenda-small',text);b.type='button';if(label)b.setAttribute('aria-label',label);b.addEventListener('click',fn);return b;};
  function monday(){const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));return dayKey(d);}
  const weekly=id=>state.logs.filter(l=>l.courseId===id&&l.date>=monday()&&l.date<=today()).reduce((s,l)=>s+l.minutes,0);
  const makeId=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
  function render(){
    const active=state.courses.filter(c=>!c.archived),total=state.logs.filter(l=>l.date>=monday()&&l.date<=today()).reduce((s,l)=>s+l.minutes,0);
    const target=active.reduce((s,c)=>s+c.target,0),activeMinutes=active.reduce((s,c)=>s+weekly(c.id),0);
    $('study-total').textContent=time(total);
    $('study-goal').textContent=time(target);
    $('study-active').textContent=active.length;
    $('study-progress').max=Math.max(1,target);$('study-progress').value=Math.min(activeMinutes,target);
    $('study-progress-label').textContent=target?time(activeMinutes)+' de '+time(target)+' nas trilhas ativas':'Cadastre uma trilha para definir sua meta.';
    const list=$('study-courses');list.replaceChildren();
    $('study-empty').hidden=state.courses.length!==0;
    const select=$('study-log-course'),selected=select.value;select.replaceChildren(node('option','','Selecione uma trilha'));select.firstChild.value='';
    for(const c of active){const option=node('option','',c.name);option.value=c.id;select.append(option);}
    if(active.some(c=>c.id===selected))select.value=selected;
    else if(active.length===1)select.value=active[0].id;
    $('study-log-submit').disabled=!active.length;
    $('study-log-date').max=today();
    for(const c of [...state.courses].sort((a,b)=>Number(a.archived)-Number(b.archived)||a.name.localeCompare(b.name,'pt-BR'))){
      const achieved=weekly(c.id),row=node('li','study-course'+(c.archived?' archived':''));row.dataset.id=c.id;
      const top=node('div','study-course-top'),copy=node('div','');
      copy.append(node('span','study-kind',kinds[c.kind]+(c.archived?' · Arquivada':'')),node('h3','',c.name));
      top.append(copy,node('strong','study-percent',Math.round(achieved/c.target*100)+'%'));row.append(top);
      const meter=node('progress','daily-progress');meter.max=c.target;meter.value=Math.min(c.target,achieved);meter.setAttribute('aria-label','Meta semanal de '+c.name);
      row.append(meter,node('p','study-course-meta',time(achieved)+' / '+time(c.target)+' nesta semana'));
      if(c.deadline)row.append(node('p','study-course-meta',(c.deadline<today()?'Prazo passado: ':'Prazo: ')+c.deadline.split('-').reverse().join('/')));
      if(c.next)row.append(node('p','study-next','Próximo passo: '+c.next));
      const actions=node('div','study-actions');
      if(!c.archived)actions.append(button('Registrar estudo',()=>{select.value=c.id;$('study-log-minutes').focus();},'Registrar estudo de '+c.name));
      if(!c.archived)actions.append(button('Criar missão',()=>{
        document.dispatchEvent(new CustomEvent('impulso:plan-goal-step',{detail:{title:'Estudar: '+c.name,step:c.next||'Escolher o próximo conteúdo'}}));
        $('missoes').scrollIntoView({block:'start',behavior:'smooth'});
      },'Criar missão de '+c.name));
      actions.append(button('Editar',()=>edit(c),'Editar '+c.name));
      actions.append(button(c.archived?'Reativar':'Arquivar',()=>{
        if(commit({...state,courses:state.courses.map(x=>x.id===c.id?{...x,archived:!x.archived}:x)},c.archived?'Trilha reativada.':'Trilha arquivada; histórico preservado.')){
          if(editing===c.id)reset();
        }
      },(c.archived?'Reativar ':'Arquivar ')+c.name));
      row.append(actions);list.append(row);
    }
    const logs=$('study-logs');logs.replaceChildren();$('study-logs-empty').hidden=state.logs.length>0;
    const ordered=[...state.logs].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
    for(const l of ordered.slice(0,30)){
      const row=node('li','study-log'),copy=node('div','');
      copy.append(node('strong','',state.courses.find(c=>c.id===l.courseId)?.name||'Trilha'),node('p','study-course-meta',l.date.split('-').reverse().join('/')+' · '+time(l.minutes)));
      if(l.note)copy.append(node('p','study-next',l.note));
      row.append(copy,button('Excluir',()=>{if(confirm('Excluir este registro de estudo?'))commit({...state,logs:state.logs.filter(x=>x.id!==l.id)},'Registro excluído.');},'Excluir registro de '+time(l.minutes)));logs.append(row);
    }
    $('study-log-note-count').textContent=ordered.length>30?'Mostrando os 30 registros mais recentes de '+ordered.length+'.':'';
  }
  function reset(){editing=null;$('study-course-form').reset();$('study-course-heading').textContent='Nova trilha';$('study-course-submit').textContent='Criar trilha';$('study-course-cancel').hidden=true;}
  function edit(c){editing=c.id;$('study-name').value=c.name;$('study-kind').value=c.kind;$('study-target').value=c.target;$('study-next').value=c.next;$('study-deadline').value=c.deadline;$('study-course-heading').textContent='Editar trilha';$('study-course-submit').textContent='Salvar';$('study-course-cancel').hidden=false;$('study-name').focus();}
  $('study-course-cancel').addEventListener('click',reset);
  $('study-course-form').addEventListener('submit',e=>{
    e.preventDefault();const old=state.courses.find(x=>x.id===editing);
    const c={id:old?.id||makeId(),name:$('study-name').value.trim(),kind:$('study-kind').value,target:$('study-target').valueAsNumber,next:$('study-next').value.trim(),deadline:$('study-deadline').value,archived:old?.archived||false};
    if(!c.name||!Number.isInteger(c.target)||c.target<15||c.target>10080){report('Informe um nome e uma meta semanal válida em minutos (15 a 10080).',true);return;}
    if(state.courses.some(x=>x.id!==c.id&&x.name.toLocaleLowerCase('pt-BR')===c.name.toLocaleLowerCase('pt-BR'))){report('Já existe uma trilha com esse nome.',true);return;}
    if(commit({...state,courses:old?state.courses.map(x=>x.id===c.id?c:x):[...state.courses,c]},old?'Trilha atualizada.':'Trilha criada.')){reset();$('study-log-course').value=c.id;}
  });
  $('study-log-form').addEventListener('submit',e=>{
    e.preventDefault();const log={id:makeId(),courseId:$('study-log-course').value,date:$('study-log-date').value,minutes:$('study-log-minutes').valueAsNumber,note:$('study-log-note').value.trim()};
    if(!state.courses.some(c=>c.id===log.courseId&&!c.archived)||!validDay(log.date)||log.date>today()||!Number.isInteger(log.minutes)||log.minutes<1||log.minutes>1440){report('Selecione a trilha, data não futura e duração válida.',true);return;}
    if(commit({...state,logs:[...state.logs,log]},'Estudo registrado. Bom progresso!')){$('study-log-minutes').value='';$('study-log-note').value='';$('study-log-date').value=today();}
  });
  window.impulsoStudySnapshot=()=>JSON.parse(JSON.stringify(state));
  window.impulsoStudyValidate=data=>validate(data??empty());
  window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||JSON.stringify(empty())));ok=true;if(editing&&!state.courses.some(x=>x.id===editing))reset();render();}catch{ok=false;report('Falha ao ler dados de outra aba.',true);}});
  let current=today();
  const refresh=()=>{if(today()!==current){if($('study-log-date').value===current)$('study-log-date').value=today();current=today();render();}};
  window.addEventListener('focus',refresh);window.impulsoClock.every(refresh,60000);
  reset();$('study-log-date').value=today();render();if(!ok)report('Não foi possível ler o histórico salvo; ele não será sobrescrito.',true);
})();