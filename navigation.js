(() => {
'use strict';
const $=id=>document.getElementById(id);
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const finance=$('financas'),plan=$('planejamento-financeiro'),future=$('financeiro-futuro');
const ledger=el('div','finance-subpage');ledger.id='lancamentos';
while(plan.nextElementSibling)ledger.append(plan.nextElementSibling);
finance.append(ledger);
const wealth=$('wealth-form').closest('.finance-panel');wealth.id='patrimonio';wealth.classList.add('finance-subpage');
future.after(wealth);
const summary=el('div','finance-subpage finance-overview');summary.id='finance-resumo';
const hero=el('div','finance-hero');hero.append(el('span','agenda-kicker','MARGEM APÓS COMPROMISSOS'),el('strong','finance-hero-number','—'),el('p','card-kicker','Informe seu saldo real para começar.'));
hero.children[1].id='finance-overview-cash';hero.children[2].id='finance-overview-guidance';
const action=el('a','button button-primary','Atualizar caixa');action.href='#assistente-financeiro';hero.append(action);summary.append(hero);
const metrics=el('div','finance-overview-metrics');
for(const [id,label] of [['finance-overview-bills','Contas pendentes em 30 dias'],['finance-overview-reserve','Reserva planejada em 30 dias'],['finance-overview-week','Limite livre da semana'],['finance-overview-net','Patrimônio registrado']]){
 const tile=el('div','agenda-stat'),value=el('strong','','—');value.id=id;tile.append(el('span','',label),value);metrics.append(tile);
}summary.append(metrics);
const links=el('div','finance-quick-grid');
for(const [id,title,note] of [['lancamentos','Registrar gasto ou renda','Veja seu fluxo de dinheiro'],['planejamento-financeiro','Planejar orçamento','Separe essenciais, livres e reserva'],['compras-conscientes','Avaliar uma compra','Reflita antes de gastar'],['financeiro-futuro','Organizar vencimentos','Parcelas e assinaturas'],['patrimonio','Registrar patrimônio','Ativos menos dívidas']]){
 const a=el('a','finance-quick');a.href='#'+id;a.append(el('strong','',title),el('span','card-kicker',note),el('span','finance-quick-arrow','›'));links.append(a);
}summary.append(links);finance.querySelector(':scope > header').after(summary);
const groups={
 hoje:[["mentor","Próxima ação"],["ritual","Meu dia"],["plano","Plano"],["agenda","Agenda"],["rotina","Hábitos"],["disciplina","Disciplina"],["compromisso","Compromisso"],["autocuidado","Autocuidado"],["reflexao","Reflexão"]],
 executar:[['foco','Foco'],['missoes','Missões'],['prioridades','Prioridades'],['produtividade','Planejar'],['progresso','Progresso']],
 academia:[['academia','Treinos'],['recuperacao','Sono e recuperação']],
 evolucao:[['jogador','Meu status'],['relatorio','Relatórios'],['semana','Semana'],['desafios','Desafios']],
 jornada:[['mapa','Mapa da vida'],['jornada','Projetos'],['metas','Metas']],
 estudos:[['estudos','Trilhas'],['carreira','Carreira'],['conhecimento','Biblioteca']],
 financas:[['finance-resumo','Visão geral'],['lancamentos','Lançamentos'],['planejamento-financeiro','Orçamento'],['assistente-financeiro','Meu caixa'],['compras-conscientes','Compras'],['financeiro-futuro','Contas futuras'],['patrimonio','Patrimônio']],
 dados:[['configuracoes','Aparência'],['lembretes','Lembretes'],['dados','Backup']]
};
const nav=el('nav','section-subnav');nav.id='section-subnav';nav.setAttribute('aria-label','Seções desta área');nav.hidden=true;$('section-heading').after(nav);
const picker=el('div','section-picker');picker.id='section-picker';picker.hidden=true;
const pickerLabel=el('label','section-picker-label','Seção');pickerLabel.htmlFor='section-picker-select';
const pickerSelect=el('select','');pickerSelect.id='section-picker-select';picker.append(pickerLabel,pickerSelect);nav.before(picker);
pickerSelect.addEventListener('change',()=>window.impulsoNavigate?.(pickerSelect.value));
let activeGroup='',activePane='';
const panelIds=new Set(Object.values(groups).flat().map(([id])=>id));
function select(group,id){
 const entries=groups[group],target=$(id);
 const old=activePane;
 if(!entries){nav.hidden=true;picker.hidden=true;activeGroup=group;activePane='';return old!=='';}
 const selected=entries.find(([key])=>{const node=$(key);return node===target||node.contains(target);})?.[0]||entries[0][0];
 for(const [key] of entries)$(key).hidden=key!==selected;
 if(group!==activeGroup){
  nav.replaceChildren();pickerSelect.replaceChildren();
  for(const [key,label] of entries){const a=el('a','section-tab',label);a.href='#'+key;a.dataset.pane=key;nav.append(a);const option=el('option','',label);option.value=key;pickerSelect.append(option);}
 }
 for(const a of nav.children){if(a.dataset.pane===selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 picker.hidden=entries.length<=4;pickerSelect.value=selected;nav.classList.toggle('has-picker',entries.length>4);nav.hidden=false;activeGroup=group;activePane=selected;const tab=nav.querySelector("[aria-current=page]");if(tab){nav.scrollLeft=Math.max(0,tab.offsetLeft-nav.offsetLeft-(nav.clientWidth-tab.offsetWidth)/2);}
 finance.classList.toggle('finance-overview-open',group==='financas'&&selected==='finance-resumo');
 finance.classList.toggle('finance-month-visible',group==='financas'&&['lancamentos','planejamento-financeiro'].includes(selected));
 return old!==selected;
}
window.impulsoSubnav={select,isPanel:id=>panelIds.has(id),active:()=>activePane};
const menu=$('mobile-menu').querySelector('.mobile-menu-grid');
const oldLinks=new Map([...menu.querySelectorAll('a')].map(a=>[a.getAttribute('href').slice(1),a]));
const categories=[['Planejamento',['ritual','agenda','rotina','produtividade','mapa','desafios','relatorio']],['Aprendizado',['estudos','carreira','conhecimento']],['Bem-estar',['academia','recuperacao','autocuidado','disciplina','compromisso','reflexao','diario']],['Configuração',['lembretes','configuracoes','dados']]];
menu.replaceChildren();
for(const [name,ids] of categories){const section=el('div','mobile-menu-category');section.append(el('h3','',name));const grid=el('div','mobile-menu-category-grid');for(const id of ids){const a=oldLinks.get(id);if(a){grid.append(a);oldLinks.delete(id);}}section.append(grid);menu.append(section);}
if(oldLinks.size){const section=el('div','mobile-menu-category'),grid=el('div','mobile-menu-category-grid');section.append(el('h3','','Outros'));for(const a of oldLinks.values())grid.append(a);section.append(grid);menu.append(section);}
let queued=false;
const fmt=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
function refresh(){
 queued=false;if(activePane!=='finance-resumo')return;
 const m=window.impulsoCoachModel(),s=window.impulsoSpendingSnapshot(),wealth=window.impulsoFinancialFutureSnapshot().snapshots;
 $('finance-overview-cash').textContent=m.available===null||!m.fresh?'—':fmt(m.available);
 $('finance-overview-guidance').textContent=m.available===null?'Informe seu saldo real e cadastre compromissos.':!m.fresh?'Atualize o saldo antes de decidir sobre compras.':m.available<0?'O caixa registrado não cobre as contas e reservas cadastradas.':'Estimativa com base no saldo informado e nos compromissos cadastrados.';
 $('finance-overview-bills').textContent=fmt(m.essential);$('finance-overview-reserve').textContent=fmt(m.reserve);
 const d=new Date(),date=x=>[x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-'),today=date(d);d.setDate(d.getDate()-(d.getDay()+6)%7);const start=date(d);
 const spent=window.impulsoFinanceSnapshot().entries.filter(x=>x.type==='expense'&&['lazer','outros'].includes(x.category)&&x.date>=start&&x.date<=today).reduce((a,x)=>a+x.cents,0);
 $('finance-overview-week').textContent=s.limit===null?'Não definido':fmt(s.limit-spent);
 const last=[...wealth].sort((a,b)=>b.date.localeCompare(a.date))[0];$('finance-overview-net').textContent=last?fmt(last.cash+last.investments+last.other-last.debts):'—';
}
function schedule(){if(queued||activePane!=='finance-resumo')return;queued=true;requestAnimationFrame(refresh);}
for(const event of ['impulso:view-changed','impulso:finance-changed','impulso:coach-changed','impulso:future-changed','impulso:spending-changed','impulso:data-changed'])document.addEventListener(event,schedule);
window.addEventListener('storage',schedule);window.addEventListener('focus',schedule);
})();