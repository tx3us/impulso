(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-moneyplan-v1';
const groups={essential:'Essenciais',free:'Gastos livres',reserve:'Guardar dinheiro'};
const essential=['moradia','alimentacao','transporte','saude','estudos'];
const empty=()=>({plans:{},goals:[]});
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000000;
const monthOK=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const fmt=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
function validate(data){
 if(data==null)return empty();
 if(!data||!data.plans||typeof data.plans!=='object'||Array.isArray(data.plans)||!Array.isArray(data.goals)||data.goals.length>100||Object.keys(data.plans).length>2400)throw Error('Planejamento inválido.');
 for(const [m,p] of Object.entries(data.plans))if(!monthOK(m)||!p||!['income','essential','free','reserve'].every(k=>money(p[k]))||p.essential+p.free+p.reserve>p.income)throw Error('Distribuição do orçamento inválida.');
 if(!data.goals.every(g=>g&&typeof g.id==='string'&&g.id.length>0&&g.id.length<=200&&typeof g.title==='string'&&g.title.trim()&&g.title.length<=90&&money(g.target)&&g.target>0&&money(g.saved))||new Set(data.goals.map(g=>g.id)).size!==data.goals.length)throw Error('Metas de economia inválidas.');
 return {plans:data.plans,goals:data.goals};
}
let state=empty(),ok=true,editing=null;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('money-status').textContent=s;$('money-status').dataset.error=String(error);};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const btn=(txt,fn)=>{const b=el('button','button button-ghost agenda-small',txt);b.type='button';b.addEventListener('click',fn);return b;};
function save(next,msg){if(!ok){report('Dados anteriores indisponíveis.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}catch(e){report(e.message,true);return false;}}
const month=()=>$('finance-month').value;
const cents=id=>Math.round($(id).valueAsNumber*100);
function totals(){
 const entries=window.impulsoFinanceSnapshot().entries.filter(x=>x.date.startsWith(month()+'-'));
 const t={income:0,essential:0,free:0,reserve:0};
 for(const x of entries)t[x.type==='income'?'income':x.category==='reserva'?'reserve':essential.includes(x.category)?'essential':'free']+=x.cents;
 return t;
}
function loadPlan(){const p=state.plans[month()];for(const k of ['income','essential','free','reserve'])$('money-'+k).value=p?p[k]/100:'';}
$('money-form').addEventListener('submit',e=>{
 e.preventDefault();const p=Object.fromEntries(['income','essential','free','reserve'].map(k=>[k,cents('money-'+k)]));
 if(!monthOK(month())||!Object.values(p).every(money)||p.essential+p.free+p.reserve>p.income){report('Distribua no máximo a renda prevista. Revise os valores.',true);return;}
 save({...state,plans:{...state.plans,[month()]:p}},'Plano do mês salvo.');
});
function resetGoal(){editing=null;$('saving-form').reset();$('saving-submit').textContent='Criar meta';$('saving-cancel').hidden=true;}
$('saving-cancel').addEventListener('click',resetGoal);
$('saving-form').addEventListener('submit',e=>{
 e.preventDefault();const title=$('saving-title').value.trim(),target=cents('saving-target'),saved=cents('saving-saved');
 if(!title||!money(target)||!target||!money(saved)){report('Confira nome e valores da meta.',true);return;}
 const g={id:editing||uid(),title,target,saved};
 if(save({...state,goals:editing?state.goals.map(x=>x.id===editing?g:x):[...state.goals,g]},'Meta de economia atualizada.'))resetGoal();
});
function render(){
 const p=state.plans[month()],t=totals();
 $('money-unallocated').textContent=p?fmt(p.income-p.essential-p.free-p.reserve):'—';
 $('money-remaining').textContent=p?fmt(p.free-t.free):'—';
 $('money-saved').textContent=fmt(t.reserve);
 $('money-guidance').textContent=!p?'Defina a renda prevista e divida os valores antes de gastar.':t.essential>p.essential?'Essenciais acima do plano. Revise os gastos livres e a previsão antes de assumir novas despesas.':t.free>p.free?'Gastos livres acima da referência. Reveja as próximas compras.':t.reserve<p.reserve?'Ainda faltam '+fmt(p.reserve-t.reserve)+' para a reserva planejada. Guarde apenas o que couber no seu caixa.':'Você atingiu a reserva planejada. Confira os compromissos restantes antes de gastar.';
 const list=$('money-envelopes');list.replaceChildren();
 for(const [k,label] of Object.entries(groups)){
  const row=el('div','finance-panel'),head=el('div','finance-chart-top');head.append(el('strong','',label),el('span','',fmt(t[k])));row.append(head);
  if(p){const bar=el('progress','daily-progress');bar.max=Math.max(1,p[k]);bar.value=Math.min(t[k],p[k]);bar.setAttribute('aria-label',label);row.append(bar,el('p','card-kicker','Planejado: '+fmt(p[k])+' · '+(k==='reserve'?'Falta: '+fmt(Math.max(0,p[k]-t[k])):'Restante: '+fmt(p[k]-t[k]))));}
  list.append(row);
 }
 const gs=$('saving-list');gs.replaceChildren();$('saving-empty').hidden=state.goals.length>0;
 for(const g of state.goals){
  const row=el('li','finance-panel'),head=el('div','finance-chart-top');head.append(el('strong','',g.title),el('span','',Math.min(100,Math.round(g.saved/g.target*100))+'%'));const bar=el('progress','daily-progress');bar.max=g.target;bar.value=Math.min(g.saved,g.target);bar.setAttribute('aria-label',g.title);row.append(head,bar,el('p','card-kicker',fmt(g.saved)+' de '+fmt(g.target)+' · Falta '+fmt(Math.max(0,g.target-g.saved))));
  const actions=el('div','study-actions');actions.append(btn('Atualizar valor',()=>{editing=g.id;$('saving-title').value=g.title;$('saving-target').value=g.target/100;$('saving-saved').value=g.saved/100;$('saving-submit').textContent='Salvar meta';$('saving-cancel').hidden=false;$('saving-saved').focus();}),btn('Excluir',()=>{if(confirm('Excluir esta meta? Nenhum lançamento financeiro será alterado.')){if(save({...state,goals:state.goals.filter(x=>x.id!==g.id)},'Meta excluída.')&&editing===g.id)resetGoal();}}));row.append(actions);gs.append(row);
 }
 simulate();
}
function simulate(){
 const p=state.plans[month()],t=totals(),value=cents('purchase-value'),balance=t.income-t.essential-t.free-t.reserve;
 if(!money(value)||value<=0){$('purchase-result').textContent='Informe o valor de uma compra à vista.';return;}
 const free=p?p.free-t.free:null,unpaid=p?Math.max(0,p.essential-t.essential)+Math.max(0,p.reserve-t.reserve):0,available=balance-unpaid;
 if(!p){$('purchase-result').textContent='Saldo dos lançamentos após a compra: '+fmt(balance-value)+'. Defina um plano e confira contas pendentes antes de decidir.';return;}
 $('purchase-result').textContent='Gastos livres após a compra: '+fmt(free-value)+' restantes. Caixa registrado após reservar o restante do plano: '+fmt(available-value)+'. '+(value<=free&&value<=available?'Cabe nas referências registradas, desde que não faltem contas ou despesas previstas.':'A compra excede uma das referências. Considere adiar ou revisar o plano.');
}
$('purchase-value').addEventListener('input',simulate);
$('finance-month').addEventListener('change',()=>{loadedMonth=month();loadPlan();render();});
let loadedMonth=month();document.addEventListener('impulso:finance-changed',()=>{if(loadedMonth!==month()){loadedMonth=month();loadPlan();}render();});
window.impulsoMoneyPlanSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoMoneyPlanValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;loadPlan();render();}catch{ok=false;report('Falha ao ler dados.',true);}});
loadPlan();render();
})();