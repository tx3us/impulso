(() => {
'use strict';
const step=100;
const tiers=Object.freeze([
 ['E',1,'Aprendiz','#b1c2d9','#496078'],
 ['D',3,'Explorador','#5adaca','#08776a'],
 ['C',6,'Executor','#75caff','#165ca3'],
 ['B',10,'Construtor','#bca6ff','#6843af'],
 ['A',15,'Estrategista','#ff9ba7','#b12647'],
 ['S',21,'Mestre da jornada','#ffcf74','#956012']
].map(([name,level,title,dark,light])=>Object.freeze({name,level,title,dark,light})));
function atLevel(level){return [...tiers].reverse().find(x=>level>=x.level)||tiers[0];}
function fromXP(xp){const total=Math.max(0,Math.floor(Number(xp)||0)),level=1+Math.floor(total/step),tier=atLevel(level),next=tiers[tiers.indexOf(tier)+1]||null,start=(tier.level-1)*step,end=next?(next.level-1)*step:null;return {total,level,tier,next,start,end,remaining:end===null?0:end-total,progress:end===null?1:(total-start)/(end-start)};}
window.impulsoRanks=Object.freeze({tiers,step,atLevel,fromXP});
const root=document.documentElement,$=id=>document.getElementById(id),fmt=n=>n.toLocaleString('pt-BR');
function update(){
 const m=fromXP(window.impulsoStatusXP?.()||0);
 root.dataset.rank=m.tier.name;
 const list=$('rank-ladder');if(!list)return;
 for(const li of list.children){
  const t=tiers.find(x=>x.name===li.dataset.tier),active=t===m.tier;
  li.classList.toggle('is-current',active);
  li.querySelector('.rank-stage').textContent=active?'Atual':m.level>=t.level?'Alcançado':'A conquistar';
  if(active)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');
 }
 $('rank-roadmap-next').textContent=m.next?'Próximo rank '+m.next.name+' · faltam '+fmt(m.remaining)+' XP':'Rank S alcançado. Os níveis continuam evoluindo.';
 $('rank-roadmap-progress').value=m.progress*100;
 $('rank-roadmap-progress').setAttribute('aria-label','Progresso para o próximo rank');
}
function build(){
 const list=$('rank-ladder');
 tiers.forEach((t,i)=>{
  const next=tiers[i+1],li=document.createElement('li');li.className='rank-tier';li.dataset.tier=t.name;
  const badge=document.createElement('strong');badge.className='rank-symbol';badge.textContent=t.name;
  const copy=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('small'),stage=document.createElement('span');
  title.textContent=t.title;desc.textContent='Níveis '+t.level+(next?'–'+(next.level-1):'+')+' · '+fmt((t.level-1)*step)+(next?'–'+fmt((next.level-1)*step-1):'+')+' XP';stage.className='rank-stage';copy.append(title,desc);li.append(badge,copy,stage);list.append(li);
 });update();
}
document.addEventListener('impulso:status-changed',update);
window.addEventListener('DOMContentLoaded',build);
})();