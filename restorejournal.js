/* Write-ahead restore journal. Recovery runs before module initialization. */
(()=>{
'use strict';
const KEY='impulso-restore-journal-v1';
const keys=Object.freeze(['impulso-v1','impulso-goals-v1','impulso-routine-v1','impulso-agenda-v1','impulso-study-v1','impulso-journey-v1','impulso-discipline-v1','impulso-gym-v1','impulso-lifemap-v1','impulso-challenges-v1','impulso-care-v1','impulso-nofap-v1','impulso-finance-v1','impulso-journal-v1','impulso-moneyplan-v1','impulso-reminders-v1','impulso-preferences-v1','impulso-career-v1','impulso-knowledge-v1','impulso-finance-coach-v1','impulso-financial-future-v1','impulso-spending-v1','impulso-recovery-v1','impulso-ritual-v1','impulso-spiritual-v1']);
const storage=()=>window.localStorage;
let failure=false, recovered=false, active=false;
const ensure=(ok,msg)=>{if(!ok)throw Error(msg);};
const value=v=>v===null||typeof v==='string';
const read=k=>storage().getItem(k);
function put(k,v){if(v===null)storage().removeItem(k);else storage().setItem(k,v);ensure(read(k)===v,'Falha ao conferir registro.');}
function parse(raw){
 const j=JSON.parse(raw);
 ensure(j&&j.version===1&&Array.isArray(j.changes)&&j.changes.length<=keys.length,'Diário de recuperação inválido.');
 const seen=new Set();
 for(const c of j.changes){ensure(c&&keys.includes(c.key)&&!seen.has(c.key)&&value(c.before)&&value(c.after)&&c.before!==c.after,'Diário de recuperação inválido.');seen.add(c.key);}
 return j;
}
function removeJournal(){storage().removeItem(KEY);ensure(read(KEY)===null,'Diário de recuperação não removido.');}
function rollback(j){
 // Refuse to overwrite unrelated changes, for example from another browser tab.
 for(const c of j.changes){const v=read(c.key);ensure(v===c.before||v===c.after,'Registros alterados fora da recuperação.');}
 // Remove newly created keys first to free space before restoring old values.
 for(const c of j.changes)if(c.before===null&&read(c.key)!==null)put(c.key,null);
 for(const c of j.changes)if(read(c.key)!==c.before)put(c.key,c.before);
 ensure(j.changes.every(c=>read(c.key)===c.before),'Recuperação não verificada.');
 removeJournal();
}
function recover(){
 try{const raw=read(KEY);if(raw===null)return true;rollback(parse(raw));failure=false;recovered=true;return true;}
 catch{failure=true;return false;}
}
function apply(originals,values){
 ensure(!failure&&!active&&read(KEY)===null,'Recuperação pendente. Reabra o Impulso antes de restaurar.');
 ensure(originals.length===keys.length&&values.length===keys.length,'Dados de recuperação inválidos.');
 ensure(keys.every((k,i)=>read(k)===originals[i]&&value(values[i])),'Dados alterados. Confirme novamente.');
 const j={version:1,changes:keys.map((key,i)=>({key,before:originals[i],after:values[i]})).filter(c=>c.before!==c.after)};
 if(!j.changes.length)return;
 const raw=JSON.stringify(j);active=true;
 try{
  // If quota is exhausted, no module has been changed.
  storage().setItem(KEY,raw);ensure(read(KEY)===raw,'Não foi possível proteger a restauração.');
  for(const c of j.changes){ensure(read(c.key)===c.before,'Registro alterado durante a restauração.');put(c.key,c.after);}
  ensure(j.changes.every(c=>read(c.key)===c.after),'Restauração não verificada.');
  removeJournal();
 }catch(e){
  try{if(read(KEY)!==null)rollback(parse(read(KEY)));}catch{failure=true;document.dispatchEvent(new Event('impulso:restore-blocked'));}
  throw e;
 }finally{active=false;}
}
recover();
window.impulsoRestoreJournal=Object.freeze({keys,key:KEY,apply,hasFailure:()=>failure,wasRecovered:()=>recovered,isActive:()=>active});
})();
