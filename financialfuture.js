(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-financial-future-v1';
const empty=()=>({series:[],snapshots:[]}),uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='2000-01-01'&&s<='2100-12-31'&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000000;
const fmt=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const labels={subscription:'Assinatura',fixed:'Despesa recorrente',installment:'Parcela'};
const monthDate=(start,i)=>{const d=new Date(start+'T12:00:00'),n=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+i);d.setDate(Math.min(n,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return day(d);};
const monthDelta=(a,b)=>(Number(b.slice(0,4))-Number(a.slice(0,4)))*12+Number(b.slice(5,7))-Number(a.slice(5,7));
function validate(d){
 if(d==null)return empty();
 if(!Array.isArray(d.series)||!Array.isArray(d.snapshots)||d.series.length>300||d.snapshots.length>1212)throw Error('Dados financeiros futuros inválidos.');
 if(!d.series.every(x=>x&&typeof x.id==='string'&&x.id.length>0&&x.id.length<=200&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=100&&Object.hasOwn(labels,x.type)&&money(x.amount)&&x.amount>0&&validDay(x.start)&&Number.isInteger(x.count)&&x.count>=1&&x.count<=600&&(x.stop===''||validDay(x.stop)&&x.stop>=x.start)&&Array.isArray(x.paid)&&x.paid.length<=600&&x.paid.every(p=>Number.isInteger(p)&&p>=0&&p<x.count)&&new Set(x.paid).size===x.paid.length)||new Set(d.series.map(x=>x.id)).size!==d.series.length)throw Error('Compromissos recorrentes inválidos.');
 if(!d.snapshots.every(x=>x&&validDay(x.date)&&x.date<=day()&&['cash','investments','other','debts'].every(k=>money(x[k])))||new Set(d.snapshots.map(x=>x.date)).size!==d.snapshots.length)throw Error('Histórico patrimonial inválido.');
 return {series:d.series,snapshots:d.snapshots};
}
let state=empty(),ok=true;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const btn=(t,f)=>{const b=el('button','button button-ghost agenda-small',t);b.type='button';b.onclick=f;return b;};
const report=(s,e=false)=>{$('future-status').textContent=s;$('future-status').dataset.error=String(e);};
function save(next,msg,changedCash=false){if(!ok){report('Dados anteriores indisponíveis; nenhum registro sobrescrito.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();document.dispatchEvent(new CustomEvent('impulso:future-changed',{detail:{changedCash}}));report(msg);return true;}catch(e){report(e.message,true);return false;}}
const cents=id=>Math.round($(id).valueAsNumber*100);
let occurrenceState=null;const occurrenceCache=new Map();
function occurrences(until){
 if(occurrenceState!==state){occurrenceState=state;occurrenceCache.clear();}if(occurrenceCache.has(until))return occurrenceCache.get(until);
 const result=[];
 for(const s of state.series){
  const last=Math.min(s.count-1,monthDelta(s.start,until)),paid=new Set(s.paid);
  for(let i=0;i<=last;i++){
   const date=monthDate(s.start,i);
   if(date>until)break;if(s.stop&&date>=s.stop&&!paid.has(i))continue;
   result.push({id:s.id,index:i,title:s.title,type:s.type,amount:s.amount,date,paid:paid.has(i),count:s.count});
  }
 }result.sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title));if(result.length<=5000){if(occurrenceCache.size>=2)occurrenceCache.delete(occurrenceCache.keys().next().value);occurrenceCache.set(until,result);}return result;
}
window.impulsoFuturePending=until=>occurrences(until).filter(x=>!x.paid);
const monthly=()=>$('future-type').value!=='installment';
$('future-type').onchange=()=>{$('future-count-wrap').hidden=monthly();$('future-count').required=!monthly();};
$('future-form').onsubmit=e=>{
 e.preventDefault();const x={id:uid(),title:$('future-title').value.trim(),type:$('future-type').value,amount:cents('future-amount'),start:$('future-start').value,count:monthly()?600:$('future-count').valueAsNumber,stop:'',paid:[]};
 if(save({...state,series:[...state.series,x]},'Compromisso cadastrado. Confira se não foi duplicado nas contas avulsas.')){$('future-form').reset();$('future-start').value=day();$('future-type').onchange();}
};
function togglePaid(o){
 if(!confirm(o.paid?'Reabrir esta cobrança? Atualize o saldo real se necessário.':'Confirmar que esta cobrança já foi paga? O lançamento bancário não será criado. Atualize o saldo real.'))return;
 save({...state,series:state.series.map(s=>s.id===o.id?{...s,paid:o.paid?s.paid.filter(i=>i!==o.index):[...s.paid,o.index]}:s)},'Cobrança atualizada. Confira o saldo real.',true);
}
$('wealth-date').onchange=()=>{const x=state.snapshots.find(x=>x.date===$('wealth-date').value);for(const k of ['cash','investments','other','debts'])$('wealth-'+k).value=x?x[k]/100:'';};
$('wealth-form').onsubmit=e=>{
 e.preventDefault();const x={date:$('wealth-date').value,...Object.fromEntries(['cash','investments','other','debts'].map(k=>[k,cents('wealth-'+k)]))};
 if(save({...state,snapshots:[...state.snapshots.filter(y=>y.date!==x.date),x]},'Posição patrimonial salva.'))$('wealth-date').onchange();
};
function render(){
 const today=day();
 const month=today.slice(0,7),months=[0,1,2].map(i=>monthDate(month+'-01',i).slice(0,7)),all=occurrences(months[2]+'-31'),pending=all.filter(o=>!o.paid);
 const due=pending.filter(o=>o.date<today),thisMonth=pending.filter(o=>o.date.startsWith(month)),subs=thisMonth.filter(o=>o.type==='subscription');
 $('future-overdue').textContent=fmt(due.reduce((a,o)=>a+o.amount,0));
 $('future-month-total').textContent=fmt(thisMonth.reduce((a,o)=>a+o.amount,0));
 $('future-sub-total').textContent=fmt(subs.reduce((a,o)=>a+o.amount,0));
 const list=$('future-series');list.replaceChildren();$('future-empty').hidden=state.series.length>0;
 for(const s of state.series){
  const li=el('li','finance-panel'),h=el('div','finance-chart-top');h.append(el('strong','',s.title),el('strong','',fmt(s.amount)));li.append(h,el('p','card-kicker',labels[s.type]+' · início '+s.start.split('-').reverse().join('/')+(s.stop?' · encerramento '+s.stop.split('-').reverse().join('/'):s.type==='installment'?' · '+s.paid.length+'/'+s.count+' pagas':' · mensal')));
  const actions=el('div','study-actions');
  if(!s.stop)actions.append(btn('Encerrar futuras',()=>{const next=new Date();next.setDate(next.getDate()+1);const tomorrow=day(next),stop=tomorrow<s.start?s.start:tomorrow;if(confirm('Encerrar cobranças a partir de '+stop.split('-').reverse().join('/')+'? Pendências anteriores permanecem.'))save({...state,series:state.series.map(x=>x.id===s.id?{...x,stop}:x)},'Cobranças futuras encerradas.');}));
  actions.append(btn('Excluir série',()=>{if(confirm('Excluir toda a série e seu histórico de pagamentos? Lançamentos reais serão preservados.'))save({...state,series:state.series.filter(x=>x.id!==s.id)},'Série excluída.');}));li.append(actions);list.append(li);
 }
 const rows=$('future-occurrences');rows.replaceChildren();
 const shown=all.filter(o=>o.date<=months[0]+'-31'&&(!o.paid||o.date.startsWith(month)));
 for(const o of shown.slice(0,100)){const li=el('li','study-log'),copy=el('div','');copy.append(el('strong','',o.title+' · '+fmt(o.amount)),el('p','card-kicker',o.date.split('-').reverse().join('/')+(o.type==='installment'?' · '+(o.index+1)+'/'+o.count:'')+(o.paid?' · Paga':o.date<today?' · Pendente anterior':'')));li.append(copy,btn(o.paid?'Reabrir':'Marcar paga',()=>togglePaid(o)));rows.append(li);}
 $('future-occurrence-note').textContent=shown.length>100?'Exibindo as primeiras 100 cobranças.':shown.length?'':'Nenhuma cobrança neste mês ou pendência anterior.';
 const coach=window.impulsoFinanceCoachSnapshot?.(),plans=window.impulsoMoneyPlanSnapshot().plans,forecast=$('future-forecast');forecast.replaceChildren();
 for(const m of months){const recurrence=pending.filter(x=>x.date.startsWith(m)).reduce((a,x)=>a+x.amount,0);const items=(coach?.items||[]).filter(x=>!x.done&&x.date.startsWith(m)&&x.type!=='purchase');const bills=items.filter(x=>x.type==='bill').reduce((a,x)=>a+x.amount,0),reserve=items.filter(x=>x.type==='saving').reduce((a,x)=>a+x.amount,0),plan=plans[m],li=el('li','finance-panel');
 li.append(el('strong','',m.slice(5)+'/'+m.slice(0,4)),el('p','card-kicker','Recorrentes e parcelas: '+fmt(recurrence)),el('p','card-kicker','Contas avulsas: '+fmt(bills)),el('p','card-kicker','Reserva planejada: '+fmt(reserve)),el('p','', 'Compromissos pendentes: '+fmt(recurrence+bills+reserve)),el('p','card-kicker',plan?'Renda prevista no orçamento: '+fmt(plan.income)+' (não recebida necessariamente)':'Sem renda prevista cadastrada.'));forecast.append(li);}
 const snapshots=[...state.snapshots].sort((a,b)=>b.date.localeCompare(a.date)),last=snapshots[0],net=x=>x.cash+x.investments+x.other-x.debts;
 $('wealth-net').textContent=last?fmt(net(last)):'—';$('wealth-change').textContent=last&&snapshots[1]?fmt(net(last)-net(snapshots[1])):'—';$('wealth-date-label').textContent=last?'Posição em '+last.date.split('-').reverse().join('/'):'Sem posição registrada';
 const history=$('wealth-history');history.replaceChildren();
 const chart=$('wealth-chart');chart.replaceChildren();const recent=snapshots.slice(0,6).reverse(),max=Math.max(1,...recent.map(x=>Math.abs(net(x))));
 for(const x of recent){const row=el('div','finance-chart-row'),head=el('div','finance-chart-top'),bar=el('progress','daily-progress');head.append(el('span','',x.date.split('-').reverse().join('/')),el('strong','',fmt(net(x))));bar.max=max;bar.value=Math.abs(net(x));bar.setAttribute('aria-label','Magnitude do patrimônio: '+fmt(net(x)));row.append(head,bar);chart.append(row);}
 for(const x of snapshots.slice(0,30)){const li=el('li','study-log'),copy=el('div','');copy.append(el('strong','',x.date.split('-').reverse().join('/')+' · '+fmt(net(x))),el('p','card-kicker','Ativos: '+fmt(x.cash+x.investments+x.other)+' · Dívidas: '+fmt(x.debts)));const actions=el('div','study-actions');actions.append(btn('Editar',()=>{$('wealth-date').value=x.date;$('wealth-date').onchange();$('wealth-cash').focus();}),btn('Excluir',()=>{if(confirm('Excluir esta posição patrimonial?'))save({...state,snapshots:state.snapshots.filter(y=>y.date!==x.date)},'Posição excluída.');}));li.append(copy,actions);history.append(li);}
}
window.impulsoFinancialFutureSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoFinancialFutureValidate=validate;
window.addEventListener('storage',e=>{if(e.key===key){try{state=validate(JSON.parse(e.newValue||'null'));ok=true;render();document.dispatchEvent(new CustomEvent('impulso:future-changed',{detail:{changedCash:true}}));}catch{ok=false;report('Falha ao ler dados.',true);}}});
let queued=false;function schedule(){if(queued||$('financas').hidden||($('financeiro-futuro').hidden&&$('patrimonio')?.hidden))return;queued=true;requestAnimationFrame(()=>{queued=false;render();});}
for(const e of ['impulso:finance-changed','impulso:data-changed','impulso:coach-changed','impulso:view-changed'])document.addEventListener(e,schedule);
window.addEventListener('focus',schedule);document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});let shownDay=day();window.impulsoClock.every(()=>{if(day()!==shownDay){shownDay=day();schedule();}},60000);$('future-start').value=day();$('wealth-date').value=day();$('wealth-date').max=day();$('wealth-date').onchange();$('future-type').onchange();render();
})();