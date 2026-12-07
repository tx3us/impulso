(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-spending-v1';
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000000;
const fmt=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const empty=()=>({limit:null,wishes:[],reviews:[]}),uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
const statuses={pending:'Em avaliação',bought:'Comprada',declined:'Decidi não comprar'};
function validate(d){
 if(d==null)return empty();
 if(!d||!(d.limit===null||money(d.limit))||!Array.isArray(d.wishes)||d.wishes.length>500||!d.wishes.every(x=>x&&typeof x.id==='string'&&x.id.length>0&&x.id.length<=200&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=100&&money(x.amount)&&x.amount>0&&typeof x.reason==='string'&&x.reason.length<=240&&Number.isInteger(x.wait)&&x.wait>=0&&x.wait<=30&&Number.isSafeInteger(x.created)&&x.created>=0&&x.created<=8640000000000000&&Object.hasOwn(statuses,x.status))||new Set(d.wishes.map(x=>x.id)).size!==d.wishes.length)throw Error('Dados de compras inválidos.');
 const reviews=d.reviews??[];if(!Array.isArray(reviews)||reviews.length>20000||!reviews.every(dateOK)||new Set(reviews).size!==reviews.length)throw Error('Revisões financeiras inválidas.');return {limit:d.limit,wishes:d.wishes,reviews:[...reviews]};
}
let state=empty(),ok=true,editing=null;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const btn=(t,f)=>{const b=el('button','button button-ghost agenda-small',t);b.type='button';b.onclick=f;return b;};
const report=(s,e=false)=>{$('spending-status').textContent=s;$('spending-status').dataset.error=String(e);};
function save(next,msg){if(!ok){report('Dados anteriores indisponíveis.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;render();document.dispatchEvent(new Event("impulso:spending-changed"));report(msg);return true;}catch(e){report(e.message,true);return false;}}
const cents=id=>Math.round($(id).valueAsNumber*100);
function totals(){
 const today=day(),d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7);const start=day(d);d.setDate(d.getDate()+6);const end=day(d),month=today.slice(0,7);
 const expenses=window.impulsoFinanceSnapshot().entries.filter(x=>x.type==='expense'&&['lazer','outros'].includes(x.category));
 const weekly=expenses.filter(x=>x.date>=start&&x.date<=today).reduce((a,x)=>a+x.cents,0);
 const monthly=expenses.filter(x=>x.date.startsWith(month+'-')&&x.date<=today).reduce((a,x)=>a+x.cents,0);
 const plan=window.impulsoMoneyPlanSnapshot().plans[month];
 return {today,start,end,weekly,monthly,monthlyLeft:plan?plan.free-monthly:null,weeklyLeft:state.limit===null?null:state.limit-weekly,cash:window.impulsoCoachModel()};
}
function decision(w,t){
 const remaining=Math.max(0,w.created+w.wait*86400000-Date.now());
 if(remaining>0)return 'Refletir por mais '+Math.ceil(remaining/3600000)+' h. Você ainda pode decidir antes se necessário.';
 if(!t.cash.fresh||t.cash.available===null)return 'Atualize o caixa real antes de decidir.';
 if(w.amount>t.cash.available)return 'Adiar: faltam '+fmt(w.amount-t.cash.available)+' após compromissos.';
 if(t.weeklyLeft!==null&&w.amount>t.weeklyLeft)return 'Adiar ou revisar: excede o limite semanal em '+fmt(w.amount-t.weeklyLeft)+'.';
 if(t.monthlyLeft!==null&&w.amount>t.monthlyLeft)return 'Adiar ou revisar: excede o limite mensal em '+fmt(w.amount-t.monthlyLeft)+'.';
 return 'Cabe nas referências registradas para hoje. Confira outras contas, compare preços e decida se ainda faz sentido.'+(t.weeklyLeft===null?' Limite semanal não definido.':'')+(t.monthlyLeft===null?' Limite mensal não definido.':'');
}
$('spending-limit-form').onsubmit=e=>{e.preventDefault();const n=$('spending-limit').value===''?null:cents('spending-limit');save({...state,limit:n},'Referência semanal atualizada.');};
function reset(){editing=null;$('wish-form').reset();$('wish-submit').textContent='Adicionar desejo';$('wish-cancel').hidden=true;}
$('wish-cancel').onclick=reset;
$('wish-form').onsubmit=e=>{e.preventDefault();const old=state.wishes.find(x=>x.id===editing),x={id:old?.id||uid(),title:$('wish-title').value.trim(),amount:cents('wish-amount'),reason:$('wish-reason').value.trim(),wait:Number($('wish-wait').value),created:old?.created??Date.now(),status:old?.status||'pending'};if(save({...state,wishes:old?state.wishes.map(y=>y.id===old.id?x:y):[...state.wishes,x]},'Lista de desejos atualizada.'))reset();};
function setStatus(x,status){if(status==='bought'&&!confirm('Registrar sua decisão de comprar? Registre a despesa e atualize o saldo real separadamente.'))return;if(save({...state,wishes:state.wishes.map(y=>y.id===x.id?{...y,status}:y)},'Decisão registrada. Nenhum lançamento financeiro foi criado.')&&status==='bought')window.impulsoInvalidateCash();}
function simulateGoal(){
 const g=window.impulsoMoneyPlanSnapshot().goals.find(x=>x.id===$('saving-projection-goal').value),amount=cents('saving-projection-monthly');
 $('saving-projection-result').textContent=!g?'Escolha uma meta de economia cadastrada.':g.saved>=g.target?'O valor informado já alcança a meta.':!money(amount)||amount===0?'Informe uma contribuição mensal possível.':'Faltam '+fmt(g.target-g.saved)+'. Com '+fmt(amount)+' por mês, seriam '+Math.ceil((g.target-g.saved)/amount)+' meses, sem considerar juros ou mudanças na renda.';
}
function render(){renderReview();
 const t=totals(),pending=state.wishes.filter(x=>x.status==='pending'),declined=state.wishes.filter(x=>x.status==='declined');
 $('spending-week').textContent=t.start.split('-').reverse().join('/')+' a '+t.end.split('-').reverse().join('/');
 $('spending-used').textContent=fmt(t.weekly);$('spending-left').textContent=t.weeklyLeft===null?'Não definido':fmt(t.weeklyLeft);
 $('spending-declined').textContent=fmt(declined.reduce((a,x)=>a+x.amount,0));$('wish-count').textContent=pending.length;
 const list=$('wish-list');list.replaceChildren();$('wish-empty').hidden=state.wishes.length>0;
 for(const x of [...state.wishes].reverse().sort((a,b)=>Number(a.status!=='pending')-Number(b.status!=='pending'))){
  const row=el('li','finance-panel'),head=el('div','finance-chart-top');head.append(el('strong','',x.title),el('strong','',fmt(x.amount)));row.append(head,el('p','card-kicker',statuses[x.status]+' · '+x.wait+' dia(s) de reflexão'));if(x.reason)row.append(el('p','card-kicker',x.reason));if(x.status==='pending')row.append(el('p','wish-advice',decision(x,t)));
  const a=el('div','study-actions');if(x.status==='pending')a.append(btn('Decidi não comprar',()=>setStatus(x,'declined')),btn('Comprei',()=>setStatus(x,'bought')));else a.append(btn('Reavaliar',()=>setStatus(x,'pending')));
  a.append(btn('Editar',()=>{editing=x.id;$('wish-title').value=x.title;$('wish-amount').value=x.amount/100;$('wish-reason').value=x.reason;$('wish-wait').value=String(x.wait);$('wish-submit').textContent='Salvar';$('wish-cancel').hidden=false;$('wish-title').focus();}),btn('Excluir',()=>{if(confirm('Excluir este desejo e sua decisão?')){if(save({...state,wishes:state.wishes.filter(y=>y.id!==x.id)},'Desejo removido.')&&editing===x.id)reset();}}));row.append(a);list.append(row);
 }
 const select=$('saving-projection-goal'),old=select.value,goals=window.impulsoMoneyPlanSnapshot().goals;
 select.replaceChildren();const opt=el('option','','Escolha uma meta');opt.value='';select.append(opt);
 for(const g of goals){const o=el('option','',g.title);o.value=g.id;select.append(o);}if(goals.some(g=>g.id===old))select.value=old;simulateGoal();
}
$('saving-projection-goal').onchange=simulateGoal;$('saving-projection-monthly').oninput=simulateGoal;
function renderReview(){const b=$('finance-review-today');b.disabled=state.reviews.includes(day());b.textContent=b.disabled?'Revisão financeira registrada hoje':'Concluir revisão financeira de hoje';}
$('finance-review-today').addEventListener('click',()=>{if(!state.reviews.includes(day()))save({...state,reviews:[...state.reviews,day()]},'Revisão financeira registrada.');});
window.impulsoSpendingSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoSpendingValidate=validate;
window.addEventListener('storage',e=>{if(e.key===key){try{state=validate(JSON.parse(e.newValue||'null'));ok=true;$('spending-limit').value=state.limit===null?'':state.limit/100;render();}catch{ok=false;report('Falha ao ler dados.',true);}}});
let queued=false;function schedule(){if(queued||$('financas').hidden||$('compras-conscientes').hidden)return;queued=true;requestAnimationFrame(()=>{queued=false;render();});}
for(const e of ['impulso:finance-changed','impulso:coach-changed','impulso:future-changed','impulso:data-changed','impulso:view-changed'])document.addEventListener(e,schedule);
window.addEventListener('focus',schedule);window.impulsoClock.every(()=>{if(!document.hidden)schedule();},60000);
$('spending-limit').value=state.limit===null?'':state.limit/100;render();
})();