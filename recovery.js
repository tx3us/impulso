(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-recovery-v1';
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s&&s<=day();
const quality={unknown:'Não informado',poor:'Pouco reparador',medium:'Razoável',good:'Reparador'};
const energy={unknown:'Não informado',low:'Baixa',medium:'Moderada',high:'Boa'};
const soreness={unknown:'Não informado',none:'Sem desconforto',mild:'Leve',high:'Intenso'};
const empty=()=>({entries:[]});
function validate(d){
 if(d==null)return empty();
 if(!Array.isArray(d.entries)||d.entries.length>3650||!d.entries.every(x=>x&&dateOK(x.date)&&(x.minutes===null||Number.isInteger(x.minutes)&&x.minutes>=0&&x.minutes<=1440)&&Object.hasOwn(quality,x.quality)&&Object.hasOwn(energy,x.energy)&&Object.hasOwn(soreness,x.soreness)&&typeof x.note==='string'&&x.note.length<=400&&(x.minutes!==null||x.quality!=='unknown'||x.energy!=='unknown'||x.soreness!=='unknown'||x.note.trim()))||new Set(d.entries.map(x=>x.date)).size!==d.entries.length)throw Error('Registros de recuperação inválidos.');
 return {entries:d.entries};
}
let state=empty(),ok=true,loaded=day(),dirty=false;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const btn=(t,f)=>{const b=el('button','button button-ghost agenda-small',t);b.type='button';b.onclick=f;return b;};
const report=(s,e=false)=>{$('recovery-status').textContent=s;$('recovery-status').dataset.error=String(e);};
const duration=n=>n===null?'Não informado':Math.floor(n/60)+' h '+String(n%60).padStart(2,'0')+' min';
function save(next,msg){if(!ok){report('Dados anteriores indisponíveis; nenhum registro sobrescrito.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;dirty=false;render();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}catch(e){report(e.message,true);return false;}}
function load(date){
 loaded=date;const x=state.entries.find(x=>x.date===date);
 $('recovery-date').value=date;$('recovery-hours').value=x?.minutes==null?'':Math.floor(x.minutes/60);$('recovery-minutes').value=x?.minutes==null?'':x.minutes%60;
 for(const k of ['quality','energy','soreness'])$('recovery-'+k).value=x?.[k]||'unknown';
 $('recovery-note').value=x?.note||'';dirty=false;
}
function choose(date){if(!dateOK(date)){ $('recovery-date').value=loaded;return;}if(dirty&&!confirm('Descartar o rascunho desta data?')){$('recovery-date').value=loaded;return;}load(date);}
$('recovery-date').onchange=e=>choose(e.target.value);
$('recovery-today').onclick=()=>choose(day());
$('recovery-form').addEventListener('input',e=>{if(e.target.id!=='recovery-date')dirty=true;});
$('recovery-form').onsubmit=e=>{
 e.preventDefault();const h=$('recovery-hours').value,m=$('recovery-minutes').value;
 const n=h===''&&m===''?null:Number(h||0)*60+Number(m||0);
 const x={date:loaded,minutes:n,quality:$('recovery-quality').value,energy:$('recovery-energy').value,soreness:$('recovery-soreness').value,note:$('recovery-note').value.trim()};
 if(save({entries:[...state.entries.filter(y=>y.date!==loaded),x]},'Registro salvo neste dispositivo.'))load(loaded);
};
function render(){
 const today=day(),recent=state.entries.filter(x=>x.date>=day(shift(new Date(),-6))&&x.date<=today),sleep=recent.filter(x=>x.minutes!==null),current=state.entries.find(x=>x.date===today);
 $('recovery-average').textContent=sleep.length?duration(Math.round(sleep.reduce((a,x)=>a+x.minutes,0)/sleep.length)):'—';
 $('recovery-days').textContent=recent.length+' / 7';$('recovery-today-energy').textContent=energy[current?.energy||'unknown'];
 $('recovery-guidance').textContent=!current?'Registre como se sente hoje, se quiser.':current.energy==='low'||current.soreness==='high'?'Você relatou cansaço ou desconforto intenso. Considere reduzir o ritmo e descansar; não force o treino. Se houver dor importante, persistente ou sintomas preocupantes, procure avaliação profissional.':'Use sua percepção e as condições do dia para escolher atividades e pausas. Estes registros não medem recuperação fisiológica.';
 const chart=$('recovery-chart');chart.replaceChildren();const max=Math.max(1,...sleep.map(x=>x.minutes));
 for(let i=6;i>=0;i--){const d=day(shift(new Date(),-i)),x=recent.find(y=>y.date===d),v=x?.minutes??null,row=el('div','recovery-day');const label=el('span','',d.slice(8)+'/'+d.slice(5,7)),value=el('span','',v===null?'—':duration(v)),track=el('div','recovery-track'),fill=el('span','');fill.style.width=(v===null?0:v/max*100)+'%';track.append(fill);row.append(label,track,value);chart.append(row);}
 const list=$('recovery-history');list.replaceChildren();$('recovery-empty').hidden=state.entries.length>0;
 for(const x of [...state.entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30)){
  const li=el('li','study-log'),copy=el('div',''),actions=el('div','study-actions');copy.append(el('strong','',x.date.split('-').reverse().join('/')+' · '+duration(x.minutes)),el('p','card-kicker','Sono: '+quality[x.quality]+' · Energia: '+energy[x.energy]+' · Desconforto: '+soreness[x.soreness]));if(x.note)copy.append(el('p','card-kicker',x.note));
  actions.append(btn('Editar',()=>choose(x.date)),btn('Excluir',()=>{if(confirm('Excluir este registro de recuperação?')){const wasDirty=dirty;if(save({entries:state.entries.filter(y=>y.date!==x.date)},'Registro excluído.')){if(loaded===x.date&&!wasDirty)load(loaded);else dirty=wasDirty;}}}));li.append(copy,actions);list.append(li);
 }
 $('recovery-date').max=today;
}
window.impulsoRecoverySnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoRecoveryValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;if(!dirty)load(loaded);render();document.dispatchEvent(new Event('impulso:data-changed'));}catch{ok=false;report('Falha ao ler dados.',true);}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
document.addEventListener('impulso:view-changed',()=>{if(!$('recuperacao').hidden)render();});
window.addEventListener('focus',()=>{if(!$('recuperacao').hidden)render();});
load(day());render();if(!ok)report('Dados anteriores indisponíveis.',true);
})();