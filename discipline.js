(() => {
'use strict';
const $=id=>document.getElementById(id), key='impulso-discipline-v1';
const defaults={disciplina:1,foco:25,conhecimento:30,treino:30,produtividade:2,consistencia:1};
const limits={disciplina:30,foco:720,conhecimento:720,treino:720,produtividade:100,consistencia:1};
const empty=()=>({targets:{...defaults},plans:[],attempts:[]});
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00:00'))&&day(new Date(s+'T12:00:00'))===s;
const txt=(x,max,required=false)=>typeof x==='string'&&x.length<=max&&(!required||x.trim().length>0);
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
const unique=a=>new Set(a.map(x=>x.id)).size===a.length;
function validate(data){
 if(data===undefined||data===null)return empty();
 if(!data||!data.targets||!Array.isArray(data.plans)||!Array.isArray(data.attempts))throw Error('Dados de disciplina inválidos.');
 const targets={};
 for(const [k,max] of Object.entries(limits)){const v=data.targets[k];if(!Number.isInteger(v)||v<1||v>max)throw Error('Referências de atributos inválidas.');targets[k]=v;}
 const plans=data.plans,attempts=data.attempts;
 if(plans.length>50||attempts.length>5000)throw Error('Limite de registros atingido.');
 if(!plans.every(p=>p&&txt(p.id,200,true)&&txt(p.trigger,120,true)&&txt(p.action,180,true)&&typeof p.archived==='boolean')||!unique(plans))throw Error('Planos inválidos.');
 if(!attempts.every(a=>a&&txt(a.id,200,true)&&date(a.date)&&plans.some(p=>p.id===a.planId)&&['acted','restart'].includes(a.result))||!unique(attempts))throw Error('Registros de retomada inválidos.');
 return {targets,plans,attempts};
}
let state=empty(),ok=true;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('discipline-status').textContent=s;$('discipline-status').dataset.error=String(error);};
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const button=(text,fn,primary=false)=>{const b=node('button',primary?'button button-primary':'button button-ghost agenda-small',text);b.type='button';b.addEventListener('click',fn);return b;};
function save(next,msg){
 if(!ok){report('Dados locais indisponíveis. Nenhum registro foi sobrescrito.',true);return false;}
 try{const checked=validate(next);window.impulsoStorage.write(key,JSON.stringify(checked));state=checked;render();document.dispatchEvent(new Event('impulso:data-changed'));report(msg);return true;}
 catch(e){report('Não foi possível salvar: '+e.message,true);return false;}
}
function targets(){for(const k of Object.keys(defaults))if(k!=='consistencia')$('target-'+k).value=state.targets[k];}
$('attribute-target-form').addEventListener('submit',e=>{
 e.preventDefault();const next={...defaults};
 for(const k of Object.keys(defaults))if(k!=='consistencia')next[k]=$('target-'+k).valueAsNumber;
 if(save({...state,targets:next},'Referências atualizadas. As comparações usam as mesmas metas.')){$('target-status').textContent='Referências salvas.';targets();}else $('target-status').textContent='Não foi possível salvar. Confira os valores.';
});
$('target-defaults').addEventListener('click',()=>{if(save({...state,targets:{...defaults}},'Referências padrão restauradas.')){targets();$('target-status').textContent='Referências padrão restauradas.';}});
$('discipline-form').addEventListener('submit',e=>{
 e.preventDefault();const trigger=$('discipline-trigger').value.trim(),action=$('discipline-action').value.trim();
 if(!trigger||!action)return;
 if(save({...state,plans:[...state.plans,{id:uid(),trigger,action,archived:false}]},'Plano salvo. Use quando precisar.'))$('discipline-form').reset();
});
function render(){
 const active=state.plans.filter(p=>!p.archived);
 $('discipline-active').textContent=active.length;
 $('discipline-today').textContent=state.attempts.filter(a=>a.date===day()&&a.result==='acted').length;
 $('discipline-restarts').textContent=state.attempts.filter(a=>a.result==='restart').length;
 $('discipline-empty').hidden=state.plans.length>0;
 const list=$('discipline-plans');list.replaceChildren();
 for(const p of state.plans){
  const card=node('li','discipline-plan'),copy=node('div','discipline-plan-copy');
  copy.append(node('span','agenda-kicker',p.archived?'ARQUIVADO':'SE ISTO ACONTECER'),node('h3','',p.trigger),node('span','agenda-kicker','ENTÃO VOU'),node('p','',p.action));card.append(copy);
  const count=state.attempts.filter(a=>a.planId===p.id&&a.result==='acted').length;
  card.append(node('p','card-kicker',count+' vezes que coloquei este plano em prática'));
  const actions=node('div','study-actions');
  if(!p.archived){
   actions.append(button('Coloquei em prática',()=>record(p,'acted'),true),button('Quero retomar',()=>record(p,'restart')));
  }
  actions.append(button(p.archived?'Reativar':'Arquivar',()=>save({...state,plans:state.plans.map(x=>x.id===p.id?{...x,archived:!x.archived}:x)},p.archived?'Plano reativado.':'Plano arquivado; registros preservados.')));
  card.append(actions);list.append(card);
 }
 const history=$('discipline-history');history.replaceChildren();
 for(const a of [...state.attempts].reverse().slice(0,12)){
  const p=state.plans.find(p=>p.id===a.planId),row=node('li','study-log'),copy=node('div','');
  copy.append(node('strong','',a.result==='acted'?'Plano praticado':'Retomada escolhida'),node('p','study-course-meta',a.date.split('-').reverse().join('/')+' · '+p.trigger));
  row.append(copy,button('Excluir',()=>{if(confirm('Excluir este registro?'))save({...state,attempts:state.attempts.filter(x=>x.id!==a.id)},'Registro excluído.');}));history.append(row);
 }
 $('discipline-history-empty').hidden=state.attempts.length>0;
}
function record(p,result){
 const item={id:uid(),planId:p.id,date:day(),result};
 if(save({...state,attempts:[...state.attempts,item]},result==='acted'?'Você colocou seu plano em prática. Reconheça esse passo.':'Retomar faz parte. Escolha uma ação possível agora.')&&result==='restart'){
  window.impulsoNavigate?.('sprint-toggle');
 }
}
window.impulsoDisciplineSnapshot=()=>JSON.parse(JSON.stringify(state));
window.impulsoDisciplineValidate=validate;
window.impulsoAttributeTargets=()=>({...state.targets});
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;targets();render();document.dispatchEvent(new Event('impulso:data-changed'));}catch{ok=false;report('Falha ao ler dados de outra aba.',true);}});
let shown=day();window.impulsoClock.every(()=>{if(shown!==day()){shown=day();render();}},60000);
targets();render();if(!ok)report('Não foi possível ler os dados de disciplina; eles não serão sobrescritos.',true);
})();