(() => {
'use strict';
const $=id=>document.getElementById(id);
const faults=new Map(),pending=new Map(),blocked=new Set();
const validKey=k=>typeof k==='string'&&k.startsWith('impulso-');
function render(){
 const banner=$('storage-warning');if(!banner)return;
 banner.hidden=!faults.size;
 $('storage-warning-text').textContent=blocked.size?'Há dados locais que não puderam ser lidos. Os originais foram protegidos contra sobrescrita. Faça uma cópia de segurança antes de corrigir.':'Uma ou mais alterações não puderam ser gravadas. Não feche o app antes de tentar salvar novamente ou exportar seus dados.';
 $('storage-retry').disabled=!pending.size;
}
function flag(k,msg,block=false){faults.set(k,msg);if(block)blocked.add(k);render();}
function read(k){
 try{const raw=localStorage.getItem(k);if(raw!==null)JSON.parse(raw);return raw;}
 catch(e){flag(k,'Leitura indisponível',true);throw e;}
}
function write(k,value,retryable=false){
 if(blocked.has(k))throw Error('Dados anteriores protegidos; não sobrescreva.');
 let previous=null;try{
  previous=localStorage.getItem(k);localStorage.setItem(k,value);if(localStorage.getItem(k)!==value)throw Error('Falha ao conferir gravação');
  faults.delete(k);pending.delete(k);render();document.dispatchEvent(new CustomEvent('impulso:storage-written',{detail:{key:k}}));
 }catch(e){flag(k,'Gravação não concluída');if(retryable)pending.set(k,{value,previous});render();throw e;}
}
function invalid(k){flag(k,'Registro inválido',true);}
function retry(){
 for(const [k,p] of [...pending]){try{const current=localStorage.getItem(k);if(current!==p.previous&&current!==p.value){flag(k,"Alteração em outra aba; exporte antes de fechar.",true);continue;}write(k,p.value,true);}catch{}}
 if(!faults.size)document.dispatchEvent(new Event('impulso:data-changed'));
}
window.impulsoStorage=Object.freeze({read,write,invalid,retry,hasFault:()=>faults.size>0,hasPending:k=>k===undefined?pending.size>0:pending.has(k),hasBlocked:()=>blocked.size>0,isBlocked:k=>blocked.has(k)});
try{
 for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(validKey(k)){try{read(k);}catch{}}}
}catch{flag('storage','Armazenamento indisponível',true);}
$('storage-retry').addEventListener('click',retry);
$('storage-open-backup').addEventListener('click',()=>window.impulsoNavigate?.('dados'));
window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue='';}});
render();
})();