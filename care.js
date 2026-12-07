(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-care-v1';
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const empty=()=>({waterTarget:0,water:[],meals:[],checks:[]});
const types={manha:'Café da manhã',almoco:'Almoço',lanche:'Lanche',jantar:'Jantar',outro:'Outra refeição'};
const fields=['vegetais','proteina','carboidrato'];
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const txt=(s,max)=>typeof s==='string'&&s.length<=max;
const id=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
function validate(data){
 if(data==null)return empty();
 if(!data||!int(data.waterTarget,0,20000)||!Array.isArray(data.water)||!Array.isArray(data.meals)||!Array.isArray(data.checks)||data.water.length>20000||data.meals.length>20000||data.checks.length>3650)throw Error('Dados de autocuidado inválidos.');
 if(!data.water.every(x=>x&&txt(x.id,200)&&x.id&&validDay(x.date)&&int(x.ml,1,2000))||new Set(data.water.map(x=>x.id)).size!==data.water.length)throw Error('Registros de água inválidos.');
 if(!data.meals.every(x=>x&&txt(x.id,200)&&x.id&&validDay(x.date)&&Object.hasOwn(types,x.type)&&txt(x.note,300)&&Array.isArray(x.groups)&&x.groups.every(g=>fields.includes(g))&&new Set(x.groups).size===x.groups.length)||new Set(data.meals.map(x=>x.id)).size!==data.meals.length)throw Error('Refeições inválidas.');
 if(!data.checks.every(x=>x&&validDay(x.date)&&typeof x.planned==='boolean')||new Set(data.checks.map(x=>x.date)).size!==data.checks.length)throw Error('Planejamento inválido.');
 return {waterTarget:data.waterTarget,water:data.water,meals:data.meals,checks:data.checks};
}
let state=empty(),ok=true;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('care-status').textContent=s;$('care-status').dataset.error=String(error);};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const remove=(fn)=>{const b=el('button','button button-ghost agenda-small','Excluir');b.type='button';b.addEventListener('click',fn);return b;};
function save(next,msg){if(!ok){report('Armazenamento indisponível; dados anteriores preservados.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();document.dispatchEvent(new Event("impulso:data-changed"));report(msg);return true;}catch(e){report('Não foi possível salvar: '+e.message,true);return false;}}
function render(){
 const today=day(),water=state.water.filter(x=>x.date===today),meals=state.meals.filter(x=>x.date===today),total=water.reduce((s,x)=>s+x.ml,0);
 $('care-water-total').textContent=total.toLocaleString('pt-BR')+' ml';
 $('care-water-goal').textContent=state.waterTarget?'Meta pessoal: '+state.waterTarget.toLocaleString('pt-BR')+' ml':'Meta opcional não definida';
 $('care-water-progress').max=Math.max(1,state.waterTarget);$('care-water-progress').value=state.waterTarget?Math.min(total,state.waterTarget):0;$('care-water-progress').hidden=!state.waterTarget;
 $('care-meal-count').textContent=meals.length;
 $('care-planned').checked=state.checks.find(x=>x.date===today)?.planned||false;
 $('care-tip').textContent=!meals.length?'Organize suas refeições com antecedência. Quando possível, inclua alimentos variados e minimamente processados.':!water.length?'Se for adequado para você, faça uma pausa e beba água.':'Continue no seu ritmo. Respeite a sede, a fome e as necessidades do seu corpo.';
 const wl=$('care-water-list');wl.replaceChildren();
 for(const w of [...water].reverse().slice(0,30)){const li=el('li','study-log');li.append(el('span','',w.ml+' ml'),remove(()=>save({...state,water:state.water.filter(x=>x.id!==w.id)},'Registro de água removido.')));wl.append(li);}
 const ml=$('care-meals-list');ml.replaceChildren();
 const names={vegetais:'Frutas/verduras/legumes',proteina:'Fonte de proteína',carboidrato:'Fonte de carboidrato'};
 for(const m of [...meals].reverse()){const li=el('li','study-log'),copy=el('div','');copy.append(el('strong','',types[m.type]),el('p','card-kicker',m.groups.map(g=>names[g]).join(' · ')||'Composição não informada'));if(m.note)copy.append(el('p','card-kicker',m.note));li.append(copy,remove(()=>save({...state,meals:state.meals.filter(x=>x.id!==m.id)},'Refeição removida.')));ml.append(li);}
 $('care-empty').hidden=meals.length>0;
}
$('care-target').value=state.waterTarget||'';
$('care-target-form').addEventListener('submit',e=>{e.preventDefault();const t=$('care-target').value===''?0:$('care-target').valueAsNumber;if(!int(t,0,20000)){report('Meta inválida.',true);return;}save({...state,waterTarget:t},'Referência pessoal atualizada. Não force a ingestão para atingir uma meta.');});
function addWater(ml){if(!int(ml,1,2000)){report('Informe uma quantidade de 1 a 2.000 ml.',true);return;}save({...state,water:[...state.water,{id:id(),date:day(),ml}]},'Água registrada.');}
$('care-water-buttons').addEventListener('click',e=>{const b=e.target.closest('[data-ml]');if(b)addWater(Number(b.dataset.ml));});
$('care-water-form').addEventListener('submit',e=>{e.preventDefault();addWater($('care-water-input').valueAsNumber);$('care-water-input').value='';});
$('care-meal-form').addEventListener('submit',e=>{e.preventDefault();const groups=fields.filter(g=>$('care-'+g).checked);if(save({...state,meals:[...state.meals,{id:id(),date:day(),type:$('care-meal-type').value,note:$('care-meal-note').value.trim(),groups}]},'Refeição registrada.'))$('care-meal-form').reset();});
$('care-planned').addEventListener('change',e=>{const date=day();save({...state,checks:[...state.checks.filter(x=>x.date!==date),{date,planned:e.target.checked}]},'Planejamento atualizado.');});
window.impulsoCareSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoCareValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;$('care-target').value=state.waterTarget||'';render();}catch{ok=false;report('Falha ao ler dados.',true);}});
let shown=day();window.impulsoClock.every(()=>{if(shown!==day()){shown=day();render();}},60000);
render();if(!ok)report('Dados anteriores indisponíveis.',true);
})();