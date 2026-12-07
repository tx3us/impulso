(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-finance-coach-v1';
const empty=()=>({cash:null,items:[]});
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000000;
const fmt=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
const types={bill:'Conta essencial',purchase:'Compra desejada',saving:'Reserva planejada'};
function validate(d){
 if(d==null)return empty();
 if(!d||!(d.cash===null||d.cash&&money(d.cash.amount)&&validDay(d.cash.date)&&(d.cash.stale===undefined||typeof d.cash.stale==="boolean"))||!Array.isArray(d.items)||d.items.length>1000||!d.items.every(x=>x&&typeof x.id==='string'&&x.id.length>0&&x.id.length<=200&&Object.hasOwn(types,x.type)&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=100&&money(x.amount)&&x.amount>0&&validDay(x.date)&&typeof x.done==='boolean')||new Set(d.items.map(x=>x.id)).size!==d.items.length)throw Error('Planejamento de caixa inválido.');
 return {cash:d.cash,items:d.items};
}
let state=empty(),ok=true,editing=null;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const btn=(t,f)=>{const b=el('button','button button-ghost agenda-small',t);b.type='button';b.onclick=f;return b;};
const report=(s,e=false)=>{$('coach-status').textContent=s;$('coach-status').dataset.error=String(e);};
function save(next,msg){if(!ok){report('Dados anteriores indisponíveis.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();document.dispatchEvent(new Event("impulso:coach-changed"));report(msg);return true;}catch(e){report(e.message,true);return false;}}
const cents=id=>Math.round($(id).valueAsNumber*100);
$('coach-cash-form').onsubmit=e=>{e.preventDefault();const amount=cents('coach-cash');if(!money(amount))return;save({...state,cash:{amount,date:day()}},'Caixa atualizado. Informe novamente quando o saldo mudar.');};
$('coach-cash-clear').onclick=()=>{if(confirm('Remover a referência de caixa?'))save({...state,cash:null},'Referência removida.');};
function reset(){editing=null;$('coach-item-form').reset();$('coach-date').value=day();$('coach-item-submit').textContent='Adicionar ao plano';$('coach-item-cancel').hidden=true;}
$('coach-item-cancel').onclick=reset;
$('coach-item-form').onsubmit=e=>{e.preventDefault();const old=state.items.find(x=>x.id===editing),x={id:editing||uid(),title:$('coach-title').value.trim(),type:$('coach-type').value,amount:cents('coach-amount'),date:$('coach-date').value,done:old?.done||false};if(save({...state,items:editing?state.items.map(y=>y.id===editing?x:y):[...state.items,x]},'Plano atualizado.'))reset();};
function model(){
 const today=day(),end=new Date();end.setDate(end.getDate()+30);
 const until=day(end),pending=state.items.filter(x=>!x.done),obligations=pending.filter(x=>x.type!=='purchase'&&x.date<=until);
 const essential=obligations.filter(x=>x.type==='bill').reduce((a,x)=>a+x.amount,0)+window.impulsoFuturePending(until).reduce((a,x)=>a+x.amount,0),reserve=obligations.filter(x=>x.type==='saving').reduce((a,x)=>a+x.amount,0);
 const cash=state.cash?.amount??null,available=cash===null?null:cash-essential-reserve;
 return {today,until,pending,essential,reserve,cash,available,fresh:state.cash?.date===today&&!state.cash?.stale};
}
function simulate(){
 const m=model(),amount=cents('coach-purchase'),date=$('coach-purchase-date').value,kind=$('coach-need').value;
 if(!money(amount)||amount<=0||!validDay(date)){$('coach-advice').textContent='Informe valor, data e necessidade da compra.';return;}
 if(date<m.today){$('coach-advice').textContent='Escolha hoje ou uma data futura.';return;}
 if(m.available===null||!m.fresh){$('coach-advice').textContent='Atualize seu saldo disponível hoje antes de avaliar a compra.';return;}
 if(date>m.until){$('coach-advice').textContent='A data está além dos próximos 30 dias. Revise o plano mais perto da compra.';return;}
 const plan=window.impulsoMoneyPlanSnapshot().plans[date.slice(0,7)];
 const entries=window.impulsoFinanceSnapshot().entries.filter(x=>x.date.startsWith(date.slice(0,7)+'-')&&x.type==='expense'&&['lazer','outros'].includes(x.category));
 const free=plan?plan.free-entries.reduce((a,x)=>a+x.cents,0):null;
 if(amount>m.available){$('coach-advice').textContent='Adiar ou reorganizar: faltam '+fmt(amount-m.available)+' depois das contas e reservas cadastradas. Se for essencial, priorize a necessidade e revise o plano de reserva e gastos livres.';return;}
 if(kind==='free'&&free!==null&&amount>free){$('coach-advice').textContent='A compra excede o limite livre do mês em '+fmt(amount-free)+'. Considere esperar, reduzir o valor ou revisar a distribuição.';return;}
 $('coach-advice').textContent='Dentro do caixa informado, sobrariam '+fmt(m.available-amount)+' após esta compra, contas e reserva cadastradas. '+(kind==='free'?'Se não for urgente, experimente esperar 24 horas e comparar preços.':'Confira a necessidade e as alternativas.')+' '+(kind==='free'&&free===null?'Ainda falta definir o limite de gastos livres. ':'')+'Não é garantia de que cabe: confira despesas não cadastradas.';
}
function render(){
 const m=model();$('coach-cash-label').textContent=m.cash===null?'Não informado':fmt(m.cash);
 $('coach-cash-date').textContent=state.cash?'Atualizado em '+state.cash.date.split('-').reverse().join('/')+(m.fresh?'':' · atualize antes de comprar'):'Informe apenas dinheiro disponível, sem limite do cartão ou reserva já separada.';
 $('coach-bills').textContent=fmt(m.essential);$('coach-reserve').textContent=fmt(m.reserve);$('coach-available').textContent=m.available===null?'—':fmt(m.available);
 $('coach-guidance').textContent=m.cash===null?'Informe o caixa real e as contas dos próximos 30 dias.':!m.fresh?'Seu saldo precisa ser atualizado antes de tomar decisões.':m.available<0?'O caixa informado não cobre as contas e reservas planejadas. Priorize necessidades e renegocie o plano.':'Separe as contas essenciais e a reserva antes de decidir sobre compras livres. Não conte renda futura ainda não recebida.';
 const list=$('coach-list');list.replaceChildren();
 for(const x of [...state.items].sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date))){const row=el('li','finance-panel'),h=el('div','finance-chart-top');h.append(el('strong','',x.title),el('strong','',fmt(x.amount)));row.append(h,el('p','card-kicker',types[x.type]+' · '+x.date.split('-').reverse().join('/')+(x.done?' · Resolvido':x.date<m.today?' · Data a revisar':'')));const a=el('div','study-actions');a.append(btn(x.done?'Reabrir':'Marcar resolvido',()=>{if(save({...state,cash:state.cash?{...state.cash,stale:true}:null,items:state.items.map(y=>y.id===x.id?{...y,done:!y.done}:y)},'Plano atualizado. Confira também o saldo real.')){}}),btn('Editar',()=>{editing=x.id;$('coach-title').value=x.title;$('coach-type').value=x.type;$('coach-amount').value=x.amount/100;$('coach-date').value=x.date;$('coach-item-submit').textContent='Salvar alteração';$('coach-item-cancel').hidden=false;$('coach-title').focus();}),btn('Excluir',()=>{if(confirm('Remover este item do plano?')){if(save({...state,items:state.items.filter(y=>y.id!==x.id)},'Item removido.')&&editing===x.id)reset();}}));row.append(a);list.append(row);}
 $('coach-empty').hidden=state.items.length>0;simulate();
}
for(const id of ['coach-purchase','coach-purchase-date','coach-need'])$(id).addEventListener('input',simulate);
document.addEventListener('impulso:finance-changed',()=>{if(state.cash&&!state.cash.stale)save({...state,cash:{...state.cash,stale:true}},'Confira e atualize o saldo após alterar lançamentos.');else simulate();});document.addEventListener('impulso:data-changed',()=>{if(!$('financas').hidden&&!$('assistente-financeiro').hidden)simulate();});document.addEventListener('impulso:view-changed',()=>{if(!$('financas').hidden&&!$('assistente-financeiro').hidden)render();});
window.impulsoCoachModel=model;window.impulsoInvalidateCash=()=>{if(state.cash&&!state.cash.stale)save({...state,cash:{...state.cash,stale:true}},'Atualize o saldo após uma compra ou alteração de pagamento.');};window.impulsoFinanceCoachSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoFinanceCoachValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;render();}catch{ok=false;report('Falha ao ler dados.',true);}});
document.addEventListener('impulso:future-changed',e=>{if(e.detail?.changedCash&&state.cash&&!state.cash.stale)save({...state,cash:{...state.cash,stale:true}},'Confira e atualize o saldo após alterar pagamentos.');else render();});window.addEventListener('focus',render);$('coach-purchase-date').value=day();reset();render();document.dispatchEvent(new Event('impulso:coach-changed'));
})();