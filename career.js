(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-career-v1';
const areas={support:'Suporte e serviços',dev:'Desenvolvimento',infra:'Infraestrutura',data:'Dados',soft:'Comunicação',other:'Outras competências'};
const levels=['A explorar','Fundamentos','Prática guiada','Prática independente','Aprofundamento'];
const presets=[['ITIL e gestão de serviços','support'],['Diagnóstico e atendimento','support'],['Redes e sistemas operacionais','infra'],['Lógica de programação','dev'],['Git e versionamento','dev'],['Comunicação profissional','soft']];
const empty=()=>({skills:[],evidence:[]});
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s&&s<=day();
const text=(s,n,required=false)=>typeof s==='string'&&s.length<=n&&(!required||!!s.trim());
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
const unique=a=>new Set(a.map(x=>x.id)).size===a.length;
function validate(data){
 if(data==null)return empty();
 if(!Array.isArray(data.skills)||!Array.isArray(data.evidence)||data.skills.length>150||data.evidence.length>10000)throw Error('Dados de carreira inválidos.');
 const {skills,evidence}=data;
 if(!skills.every(s=>s&&text(s.id,200,true)&&text(s.name,100,true)&&Object.hasOwn(areas,s.area)&&Number.isInteger(s.level)&&s.level>=0&&s.level<levels.length&&text(s.next,180)&&text(s.courseId,200)&&text(s.projectId,200)&&typeof s.archived==='boolean')||!unique(skills))throw Error('Competências inválidas.');
 const ids=new Set(skills.map(s=>s.id));
 if(!evidence.every(e=>e&&text(e.id,200,true)&&ids.has(e.skillId)&&validDate(e.date)&&text(e.note,400,true))||!unique(evidence))throw Error('Evidências inválidas.');
 return {skills,evidence};
}
let state=empty(),ok=true,editing=null,signature='',dirty=true,queued=false;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const btn=(txt,fn)=>{const b=el('button','button button-ghost agenda-small',txt);b.type='button';b.addEventListener('click',fn);return b;};
const report=(s,error=false)=>{$('career-status').textContent=s;$('career-status').dataset.error=String(error);};
function save(next,msg){
 if(!ok){report('Dados anteriores indisponíveis; não serão sobrescritos.',true);return false;}
 try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;signature='';render();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}catch(e){report(e.message,true);return false;}
}
const related=()=>({courses:window.impulsoStudySnapshot().courses,projects:window.impulsoJourneySnapshot().projects});
function options(select,items,label,selected=select.value){
 const option=(v,t)=>{const o=el('option','',t);o.value=v;return o;};
 select.replaceChildren(option('',label),...items.map(x=>option(x.id,x.name||x.title)));
 if(selected&&!items.some(x=>x.id===selected))select.append(option(selected,'Vínculo removido'));
 select.value=selected;
}
function reset(){editing=null;$('career-form').reset();$('career-form-title').textContent='Nova competência';$('career-submit').textContent='Adicionar';$('career-cancel').hidden=true;}
$('career-cancel').addEventListener('click',reset);
$('career-form').addEventListener('submit',e=>{
 e.preventDefault();const old=state.skills.find(s=>s.id===editing),name=$('career-name').value.trim();
 if(!name)return;
 if(state.skills.some(s=>s.id!==editing&&s.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR'))){report('Já existe uma competência com esse nome.',true);return;}
 const s={id:old?.id||uid(),name,area:$('career-area').value,level:$('career-level').valueAsNumber||Number($('career-level').value),next:$('career-next').value.trim(),courseId:$('career-course').value,projectId:$('career-project').value,archived:old?.archived||false};
 if(save({...state,skills:old?state.skills.map(x=>x.id===old.id?s:x):[...state.skills,s]},'Competência salva. Nível informado por você.'))reset();
});
function edit(s){editing=s.id;$('career-name').value=s.name;$('career-area').value=s.area;$('career-level').value=String(s.level);$('career-next').value=s.next;const r=related();options($('career-course'),r.courses,'Sem trilha vinculada',s.courseId);options($('career-project'),r.projects,'Sem projeto vinculado',s.projectId);$('career-form-title').textContent='Editar competência';$('career-submit').textContent='Salvar';$('career-cancel').hidden=false;$('career-name').focus();}
$('career-presets').addEventListener('click',e=>{
 const b=e.target.closest('[data-preset]');if(!b)return;
 if(editing||$('career-name').value.trim()||$('career-next').value.trim()){report('Salve ou cancele o rascunho antes de escolher um modelo.',true);return;}
 const [name,area]=presets[Number(b.dataset.preset)];$('career-name').value=name;$('career-area').value=area;$('career-name').focus();
});
$('career-evidence-form').addEventListener('submit',e=>{
 e.preventDefault();const note=$('career-evidence-note').value.trim(),skillId=$('career-evidence-skill').value,date=$('career-evidence-date').value;
 if(!note||!state.skills.some(s=>s.id===skillId&&!s.archived)||!validDate(date)){report('Confira competência, data e descrição da evidência.',true);return;}
 if(save({...state,evidence:[...state.evidence,{id:uid(),skillId,date,note}]},'Evidência registrada.'))$('career-evidence-note').value='';
});
$('career-filter').addEventListener('change',()=>{signature='';render();});
function render(){
 const r=related(),filter=$('career-filter').value,today=day(),sig=JSON.stringify([state,r.courses.map(c=>[c.id,c.name]),r.projects.map(p=>[p.id,p.title,p.steps]),filter,today]);dirty=false;if(signature===sig)return;signature=sig;
 options($('career-course'),r.courses,'Sem trilha vinculada');options($('career-project'),r.projects,'Sem projeto vinculado');
 const active=state.skills.filter(s=>!s.archived);
 options($('career-evidence-skill'),active,'Escolha a competência');$('career-evidence-submit').disabled=!active.length;
 $('career-evidence-date').max=today;
 $('career-count').textContent=active.length;$('career-practice').textContent=active.filter(s=>s.level>=2).length;$('career-evidence-count').textContent=state.evidence.length;
 const tree=$('career-tree');tree.replaceChildren();$('career-empty').hidden=state.skills.length>0;
 for(const [area,label] of Object.entries(areas)){
  const skills=state.skills.filter(s=>s.area===area&&(filter==='all'||filter==='active'&&!s.archived||filter==='archived'&&s.archived));
  if(!skills.length)continue;
  const branch=el('section','career-branch'),head=el('header','career-branch-head');head.append(el('h3','',label),el('span','card-kicker',skills.length+' competência(s)'));branch.append(head);
  for(const s of skills){
   const card=el('div','career-skill'),proof=state.evidence.filter(e=>e.skillId===s.id);
   card.append(el('h4','',s.name),el('p','card-kicker',(s.archived?'Arquivada · ':'')+'Autoavaliação: '+levels[s.level]));
   const level=el('div','career-level');level.setAttribute('aria-label','Etapa '+s.level+' de 4: '+levels[s.level]);
   for(let i=1;i<=4;i++)level.append(el('span',i<=s.level?'is-reached':''));card.append(level,el('p','card-kicker',proof.length+' evidência(s) registrada(s)'));
   if(s.next)card.append(el('p','career-next','Próximo passo: '+s.next));
   const course=r.courses.find(c=>c.id===s.courseId),project=r.projects.find(p=>p.id===s.projectId);
   if(s.courseId)card.append(el('p','card-kicker',course?'Trilha: '+course.name:'Trilha removida'));
   if(s.projectId)card.append(el('p','card-kicker',project?'Projeto: '+project.title+' · '+project.steps.filter(x=>x.done).length+'/'+project.steps.length+' etapas':'Projeto removido'));
   const actions=el('div','study-actions');actions.append(btn('Editar',()=>edit(s)),btn(s.archived?'Reativar':'Arquivar',()=>save({...state,skills:state.skills.map(x=>x.id===s.id?{...x,archived:!x.archived}:x)},'Competência atualizada. Evidências preservadas.')));
   if(course)actions.append(btn('Abrir trilha',()=>window.impulsoNavigate?.('estudos')));
   if(project)actions.append(btn('Abrir projeto',()=>window.impulsoNavigate?.('jornada')));
   if(!s.archived&&s.next)actions.append(btn('Preparar missão',()=>document.dispatchEvent(new CustomEvent('impulso:plan-goal-step',{detail:{title:s.next.slice(0,120),step:'Competência: '+s.name}}))));
   if(!s.archived)actions.append(btn('Registrar prática',()=>{$('career-evidence-skill').value=s.id;$('career-evidence-note').focus();}));
   card.append(actions);branch.append(card);
  }tree.append(branch);
 }
 const history=$('career-history');history.replaceChildren();$('career-history-empty').hidden=state.evidence.length>0;
 for(const e of [...state.evidence].reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30)){
  const li=el('li','study-log'),copy=el('div','');copy.append(el('strong','',state.skills.find(s=>s.id===e.skillId).name),el('p','card-kicker',e.date.split('-').reverse().join('/')+' · '+e.note));li.append(copy,btn('Excluir',()=>{if(confirm('Excluir esta evidência?'))save({...state,evidence:state.evidence.filter(x=>x.id!==e.id)},'Evidência excluída.');}));history.append(li);
 }
}
for(const [i,[name]] of presets.entries()){const b=el('button','button button-ghost',name);b.type='button';b.dataset.preset=String(i);$('career-presets').append(b);}
function schedule(){dirty=true;if(queued||$('carreira').hidden)return;queued=true;requestAnimationFrame(()=>{queued=false;if(dirty)render();});}
for(const event of ['impulso:data-changed','impulso:journey-changed','impulso:view-changed'])document.addEventListener(event,schedule);
window.addEventListener('storage',e=>{if(e.key===key){try{state=validate(JSON.parse(e.newValue||'null'));ok=true;reset();}catch{ok=false;report('Falha ao ler dados.',true);}}schedule();});
window.impulsoCareerSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoCareerValidate=validate;
$('career-evidence-date').value=day();render();if(!ok)report('Dados anteriores indisponíveis.',true);
})();