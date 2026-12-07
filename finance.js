(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-finance-v1';
const empty=()=>({entries:[],budgets:{}});
const categories={salario:'Salário',extra:'Renda extra',moradia:'Moradia',alimentacao:'Alimentação',transporte:'Transporte',saude:'Saúde',estudos:'Estudos',lazer:'Lazer',reserva:'Reserva e aportes',outros:'Outros'};
const expense=['moradia','alimentacao','transporte','saude','estudos','lazer','reserva','outros'],income=['salario','extra','outros'];
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const monthOK=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000000;
const fmt=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
function validate(data){
 if(data==null)return empty();
 if(!data||!Array.isArray(data.entries)||data.entries.length>20000||!data.budgets||typeof data.budgets!=='object'||Array.isArray(data.budgets))throw Error('Dados financeiros inválidos.');
 const entries=data.entries;
 if(!entries.every(x=>x&&typeof x.id==='string'&&x.id.length>0&&x.id.length<=200&&validDay(x.date)&&['income','expense'].includes(x.type)&&(x.type==='income'?income:expense).includes(x.category)&&money(x.cents)&&x.cents>0&&typeof x.note==='string'&&x.note.length<=180)||new Set(entries.map(x=>x.id)).size!==entries.length)throw Error('Lançamentos inválidos.');
 if(Object.keys(data.budgets).length>2400||!Object.entries(data.budgets).every(([m,v])=>monthOK(m)&&money(v)))throw Error('Orçamentos inválidos.');
 return {entries,budgets:data.budgets};
}
let state=empty(),ok=true,editing=null;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('finance-status').textContent=s;$('finance-status').dataset.error=String(error);};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const btn=(txt,fn)=>{const b=el('button','button button-ghost agenda-small',txt);b.type='button';b.addEventListener('click',fn);return b;};
function save(next,msg){if(!ok){report('Dados anteriores não puderam ser lidos; não serão sobrescritos.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();document.dispatchEvent(new Event("impulso:finance-changed"));report(msg);return true;}catch(e){report('Não foi possível salvar: '+e.message,true);return false;}}
function setCategories(){const select=$('finance-category'),old=select.value;select.replaceChildren();for(const k of $('finance-type').value==='income'?income:expense){const o=el('option','',categories[k]);o.value=k;select.append(o);}if([...select.options].some(o=>o.value===old))select.value=old;}
function reset(){editing=null;$('finance-form').reset();$('finance-date').value=day();setCategories();$('finance-form-title').textContent='Novo lançamento';$('finance-submit').textContent='Registrar';$('finance-cancel').hidden=true;}
$('finance-type').addEventListener('change',setCategories);$('finance-cancel').addEventListener('click',reset);
$('finance-form').addEventListener('submit',e=>{
 e.preventDefault();const n=Math.round($('finance-amount').valueAsNumber*100),old=state.entries.find(x=>x.id===editing);
 const x={id:old?.id||uid(),date:$('finance-date').value,type:$('finance-type').value,category:$('finance-category').value,cents:n,note:$('finance-note').value.trim()};
 if(!validDay(x.date)||!money(n)||n<=0){report('Confira data e valor.',true);return;}
 if(save({...state,entries:old?state.entries.map(y=>y.id===old.id?x:y):[...state.entries,x]},old?'Lançamento atualizado.':'Lançamento registrado.')){$('finance-month').value=x.date.slice(0,7);reset();render();document.dispatchEvent(new Event("impulso:finance-changed"));}
});
$('finance-month').addEventListener('change',()=>{if(!monthOK($('finance-month').value))$('finance-month').value=day().slice(0,7);render();});
$('finance-budget-form').addEventListener('submit',e=>{e.preventDefault();const m=$('finance-month').value,n=$('finance-budget').value===''?0:Math.round($('finance-budget').valueAsNumber*100);if(!monthOK(m)||!money(n)){report('Confira o orçamento.',true);return;}save({...state,budgets:{...state.budgets,[m]:n}},'Orçamento mensal atualizado.');});
function edit(x){editing=x.id;$('finance-type').value=x.type;setCategories();$('finance-category').value=x.category;$('finance-date').value=x.date;$('finance-amount').value=x.cents/100;$('finance-note').value=x.note;$('finance-form-title').textContent='Editar lançamento';$('finance-submit').textContent='Salvar';$('finance-cancel').hidden=false;$('finance-amount').focus();}
function render(){
 const month=$('finance-month').value,entries=state.entries.filter(x=>x.date.startsWith(month+'-'));
 const ins=entries.filter(x=>x.type==='income').reduce((s,x)=>s+x.cents,0),outs=entries.filter(x=>x.type==='expense').reduce((s,x)=>s+x.cents,0),budget=state.budgets[month]||0;
 $('finance-income').textContent=fmt(ins);$('finance-expenses').textContent=fmt(outs);$('finance-balance').textContent=fmt(ins-outs);
 $('finance-budget').value=budget?budget/100:'';
 $('finance-budget-progress').max=Math.max(1,budget);$('finance-budget-progress').value=Math.min(outs,budget);$('finance-budget-progress').hidden=!budget;
 $('finance-budget-text').textContent=budget?(outs>budget?'Acima da referência em '+fmt(outs-budget):fmt(budget-outs)+' disponíveis dentro da referência'):'Defina uma referência mensal de gastos, se desejar.';
 const chart=$('finance-chart');chart.replaceChildren();const totals=expense.map(k=>[k,entries.filter(x=>x.type==='expense'&&x.category===k).reduce((s,x)=>s+x.cents,0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
 for(const [k,v] of totals){const row=el('div','finance-chart-row'),top=el('div','finance-chart-top');top.append(el('span','',categories[k]),el('strong','',fmt(v)));const bar=el('progress','daily-progress');bar.max=Math.max(1,outs);bar.value=v;bar.setAttribute('aria-label',categories[k]);row.append(top,bar);chart.append(row);}
 $('finance-chart-empty').hidden=totals.length>0;
 const list=$('finance-list');list.replaceChildren();$('finance-empty').hidden=entries.length>0;
 for(const x of [...entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,100)){const row=el('li','finance-entry'),copy=el('div',''),right=el('div','finance-entry-right');copy.append(el('strong','',x.note||categories[x.category]),el('p','card-kicker',x.date.split('-').reverse().join('/')+' · '+categories[x.category]));right.append(el('strong',x.type==='income'?'finance-positive':'', (x.type==='income'?'+':'−')+fmt(x.cents)));const actions=el('div','study-actions');actions.append(btn('Editar',()=>edit(x)),btn('Excluir',()=>{if(confirm('Excluir este lançamento?')){if(save({...state,entries:state.entries.filter(y=>y.id!==x.id)},'Lançamento excluído.')&&editing===x.id)reset();}}));right.append(actions);row.append(copy,right);list.append(row);}
 $('finance-count').textContent=entries.length>100?'Exibindo 100 de '+entries.length+' lançamentos.':entries.length+' lançamentos no mês';
}
window.impulsoFinanceSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoFinanceValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;reset();render();document.dispatchEvent(new Event("impulso:finance-changed"));}catch{ok=false;report('Falha ao ler dados.',true);}});
$('finance-month').value=day().slice(0,7);reset();render();if(!ok)report('Dados financeiros anteriores indisponíveis.',true);
})();