(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-knowledge-v1';
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const later=n=>{const d=new Date();d.setDate(d.getDate()+n);return day(d);};
const empty=()=>({notes:[],cards:[]}),uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
const str=(s,n,req=false)=>typeof s==='string'&&s.length<=n&&(!req||!!s.trim()),unique=a=>new Set(a.map(x=>x.id)).size===a.length;
function validate(d){
 if(d==null)return empty();
 if(!Array.isArray(d.notes)||!Array.isArray(d.cards)||d.notes.length>1000||d.cards.length>3000)throw Error('Biblioteca inválida.');
 if(!d.notes.every(x=>x&&str(x.id,200,true)&&str(x.title,120,true)&&str(x.topic,80)&&str(x.body,5000,true)&&validDay(x.date))||!unique(d.notes))throw Error('Anotações inválidas.');
 if(!d.cards.every(x=>x&&str(x.id,200,true)&&str(x.topic,80)&&str(x.front,300,true)&&str(x.back,1500,true)&&validDay(x.due)&&Number.isInteger(x.stage)&&x.stage>=0&&x.stage<=5&&Array.isArray(x.days)&&x.days.length<=3650&&x.days.every(validDay)&&new Set(x.days).size===x.days.length)||!unique(d.cards))throw Error('Flashcards inválidos.');
 return {notes:d.notes,cards:d.cards};
}
let state=empty(),ok=true,editing=null,selected=null,revealed=false;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const btn=(t,f)=>{const b=el('button','button button-ghost agenda-small',t);b.type='button';b.onclick=f;return b;};
const report=(s,e=false)=>{$('knowledge-status').textContent=s;$('knowledge-status').dataset.error=String(e);};
function save(next,msg){if(!ok){report('Dados anteriores indisponíveis.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}catch(e){report(e.message,true);return false;}}
function reset(){editing=null;$('knowledge-note-form').reset();$('knowledge-note-submit').textContent='Salvar anotação';$('knowledge-note-cancel').hidden=true;}
$('knowledge-note-cancel').onclick=reset;
$('knowledge-note-form').onsubmit=e=>{e.preventDefault();const x={id:editing||uid(),title:$('knowledge-title').value.trim(),topic:$('knowledge-topic').value.trim(),body:$('knowledge-body').value.trim(),date:day()};if(!x.title||!x.body)return;if(save({...state,notes:editing?state.notes.map(y=>y.id===editing?x:y):[...state.notes,x]},'Anotação salva.'))reset();};
$('knowledge-card-form').onsubmit=e=>{e.preventDefault();const x={id:uid(),topic:$('flash-topic').value.trim(),front:$('flash-front').value.trim(),back:$('flash-back').value.trim(),due:day(),stage:0,days:[]};if(!x.front||!x.back)return;if(save({...state,cards:[...state.cards,x]},'Flashcard criado.'))$('knowledge-card-form').reset();};
function render(){
 const today=day(),q=$('knowledge-search').value.trim().toLocaleLowerCase('pt-BR'),match=(...xs)=>xs.join(' ').toLocaleLowerCase('pt-BR').includes(q);
 $('knowledge-notes-count').textContent=state.notes.length;$('knowledge-cards-count').textContent=state.cards.length;$('knowledge-due-count').textContent=state.cards.filter(x=>x.due<=today).length;
 const list=$('knowledge-notes');list.replaceChildren();
 for(const x of [...state.notes].reverse().filter(x=>match(x.title,x.topic,x.body)).slice(0,100)){const li=el('li','finance-panel'),d=el('details','player-method'),s=el('summary','',x.title),body=el('p','knowledge-body',x.body);d.append(s,el('p','card-kicker',x.topic||'Sem assunto'),body);const actions=el('div','study-actions');actions.append(btn('Editar',()=>{editing=x.id;$('knowledge-title').value=x.title;$('knowledge-topic').value=x.topic;$('knowledge-body').value=x.body;$('knowledge-note-submit').textContent='Atualizar anotação';$('knowledge-note-cancel').hidden=false;$('knowledge-title').focus();}),btn('Excluir',()=>{if(confirm('Excluir anotação?')){if(save({...state,notes:state.notes.filter(y=>y.id!==x.id)},'Anotação excluída.')&&editing===x.id)reset();}}));li.append(d,actions);list.append(li);}
 const cards=$('knowledge-cards');cards.replaceChildren();
 for(const x of [...state.cards].reverse().filter(x=>match(x.topic,x.front,x.back)).slice(0,100)){const li=el('li','study-log'),copy=el('div','');copy.append(el('strong','',x.front),el('p','card-kicker',(x.topic||'Sem assunto')+' · Revisão: '+x.due.split('-').reverse().join('/')));li.append(copy,btn('Excluir',()=>{if(confirm('Excluir flashcard?'))save({...state,cards:state.cards.filter(y=>y.id!==x.id)},'Flashcard excluído.');}));cards.append(li);}
 const due=state.cards.filter(x=>x.due<=today).sort((a,b)=>a.due.localeCompare(b.due));
 if(!due.some(x=>x.id===selected)){selected=due[0]?.id||null;revealed=false;}
 const x=due.find(x=>x.id===selected);
 $('flash-review').hidden=!x;$('flash-empty').hidden=!!x;
 if(x){$('flash-question').textContent=x.front;$('flash-answer').textContent=x.back;$('flash-answer').hidden=!revealed;$('flash-grade').hidden=!revealed;$('flash-reveal').hidden=revealed;}
}
$('flash-reveal').onclick=()=>{revealed=true;render();};
$('flash-grade').onclick=e=>{const b=e.target.closest('[data-grade]');if(!b||!revealed)return;const c=state.cards.find(x=>x.id===selected);if(!c)return;const good=b.dataset.grade==='good',stage=good?Math.min(5,c.stage+1):0,days=[1,2,4,7,14,30],today=day();const next={...c,stage,due:later(days[stage]),days:[...new Set([...c.days,today])]};selected=null;revealed=false;save({...state,cards:state.cards.map(x=>x.id===c.id?next:x)},'Próxima revisão: '+next.due.split('-').reverse().join('/'));};
$('knowledge-search').addEventListener('input',render);
window.impulsoKnowledgeSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoKnowledgeValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;reset();render();}catch{ok=false;report('Falha ao ler dados.',true);}});
window.addEventListener('focus',()=>{if(!$('conhecimento').hidden)render();});document.addEventListener('impulso:view-changed',()=>{if(!$('conhecimento').hidden)render();});let shown=day();window.impulsoClock.every(()=>{if(day()!==shown){shown=day();render();}},60000);
render();
})();