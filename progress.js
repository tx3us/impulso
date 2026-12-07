(() => {
'use strict';
const $=id=>document.getElementById(id),el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const names=['Aprendiz','Em prática','Constante','Avançando','Experiente'];
const thresholds=[0,50,150,300,600];
const groups=[['Execução','missoes',['Missões e foco','Agenda']],['Disciplina','disciplina',['Disciplina','Marcos pessoais']],['Conhecimento','estudos',['Estudos','Carreira','Revisão']],['Treino e cuidado','academia',['Treino','Autocuidado']],['Finanças','financas',['Finanças']],['Jornada','mapa',['Projetos e metas','Reflexão','Desafios']]];
let sig='';
function render(){
 if($('jogador').hidden||document.hidden)return;const data=window.impulsoStatusData();if(!data)return;
 const c=data.commitment,signature=JSON.stringify([data.rows,c,day(new Date())]);if(signature===sig)return;sig=signature;
 const list=$('specialization-list');list.replaceChildren();const points=new Map(data.rows.map(r=>[r[0],r[1]]));
 for(const [name,target,sources] of groups){
  const xp=sources.reduce((s,k)=>s+(points.get(k)||0),0),level=thresholds.filter(t=>xp>=t).length-1,next=thresholds[level+1],base=thresholds[level];
  const card=el('div','achievement'),title=el('a','',name);title.href='#'+target;
  const p=el('progress','daily-progress');p.max=next?next-base:1;p.value=next?xp-base:1;p.setAttribute('aria-label','Progresso de '+name);
  card.append(title,el('strong','',names[level]),p,el('p','card-kicker',xp+' XP · '+(next?next-xp+' para próximo nível':'Última faixa atingida')));list.append(card);
 }
 $('commitment-current').textContent=c.active?c.current+' dias':'—';$('commitment-best').textContent=c.best+' dias';$('commitment-restarts').textContent=c.restarts;
 const medals=$('commitment-milestones');medals.replaceChildren();
 for(const n of [1,3,7,14,30,60,90,180,365]){const card=el('div','achievement'+(c.milestones.includes(n)?' is-earned':''));card.append(el('strong','',n+' dias'),el('p','card-kicker',c.milestones.includes(n)?'Marco alcançado':'Próximo caminho'));medals.append(card);}
 const marks=$('commitment-marks');marks.replaceChildren();
 for(let i=29;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=day(d),n=c.marks[k]||0,cell=el('span','nofap-day'+(n?' is-restart':''),d.getDate()+'/'+(d.getMonth()+1)+' '+(n?'◆'+(n>1?n:''):'○'));cell.title=k+(n?' · '+n+' recomeço(s)':' · sem recomeço registrado');marks.append(cell);}
}
document.addEventListener('impulso:status-changed',render);document.addEventListener('impulso:view-changed',render);document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});render();
})();