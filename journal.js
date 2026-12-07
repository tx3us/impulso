(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-journal-v1';
const empty=()=>({entries:[]});
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const fields=['gratitude','learned','tomorrow','notes'];
const feelings={low:'Dia difícil',medium:'Dia tranquilo',high:'Dia positivo',none:'Prefiro não avaliar'};
function validate(data){
 if(data==null)return empty();
 if(!data||!Array.isArray(data.entries)||data.entries.length>3650||!data.entries.every(x=>x&&validDay(x.date)&&Object.hasOwn(feelings,x.feeling)&&fields.every(f=>typeof x[f]==='string'&&x[f].length<=(f==='notes'?1200:400)))||new Set(data.entries.map(x=>x.date)).size!==data.entries.length)throw Error('Dados de diário inválidos.');
 return {entries:data.entries};
}
let state=empty(),ok=true,loadedDate=day(),dirty=false;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('journal-status').textContent=s;$('journal-status').dataset.error=String(error);};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
function save(next,msg){if(!ok){report('Dados anteriores indisponíveis; não serão sobrescritos.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;dirty=false;renderHistory();document.dispatchEvent(new Event("impulso:data-changed"));report(msg);return true;}catch(e){report('Não foi possível salvar: '+e.message,true);return false;}}
function load(date,ask=true){
 if(!validDay(date)||date>day()){$('journal-date').value=loadedDate;report('Escolha uma data até hoje.',true);return false;}
 if(ask&&dirty&&!confirm('Descartar as alterações ainda não salvas?')){$('journal-date').value=loadedDate;return false;}
 loadedDate=date;$('journal-date').value=date;const x=state.entries.find(e=>e.date===date);$('journal-feeling').value=x?.feeling||'none';
 for(const f of fields)$('journal-'+f).value=x?.[f]||'';
 dirty=false;$('journal-delete').disabled=!x;report(x?'Reflexão carregada.':'Espaço para uma nova reflexão.');return true;
}
$('journal-date').addEventListener('change',()=>load($('journal-date').value));
$('journal-form').addEventListener('input',e=>{if(e.target.id!=='journal-date')dirty=true;});
$('journal-form').addEventListener('submit',e=>{
 e.preventDefault();const x={date:loadedDate,feeling:$('journal-feeling').value};
 for(const f of fields)x[f]=$('journal-'+f).value.trim();
 if(x.feeling==='none'&&fields.every(f=>!x[f])){report('Escreva algo ou escolha como foi seu dia.',true);return;}
 if(save({entries:[...state.entries.filter(e=>e.date!==loadedDate),x]},'Reflexão salva neste dispositivo.'))$('journal-delete').disabled=false;
});
$('journal-delete').addEventListener('click',()=>{if(!state.entries.some(x=>x.date===loadedDate)||!confirm('Excluir esta reflexão?'))return;if(save({entries:state.entries.filter(x=>x.date!==loadedDate)},'Reflexão excluída.'))load(loadedDate,false);});
$('journal-today').addEventListener('click',()=>load(day()));
function renderHistory(){
 const list=$('journal-history');list.replaceChildren();$('journal-empty').hidden=state.entries.length>0;
 const dates=[...state.entries].sort((a,b)=>b.date.localeCompare(a.date));
 $('journal-count').textContent=state.entries.length;
 for(const x of dates.slice(0,60)){
  const li=el('li','study-log'),copy=el('div','');
  copy.append(el('strong','',x.date.split('-').reverse().join('/')),el('p','card-kicker',feelings[x.feeling]));
  const btn=el('button','button button-ghost agenda-small','Abrir');btn.type='button';btn.addEventListener('click',()=>{if(load(x.date))$('journal-feeling').focus();});li.append(copy,btn);list.append(li);
 }
 $('journal-history-note').textContent=dates.length>60?'Mostrando as 60 datas mais recentes. Use o seletor de data para acessar as demais.':'';
}
window.impulsoJournalSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoJournalValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;renderHistory();if(!dirty)load(loadedDate,false);else report('Diário alterado em outra aba. Revise antes de salvar.');}catch{ok=false;report('Falha ao ler dados.',true);}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
$('journal-date').max=day();window.impulsoClock.every(()=>{$('journal-date').max=day();},60000);
load(day(),false);renderHistory();if(!ok)report('Dados anteriores indisponíveis.',true);
})();