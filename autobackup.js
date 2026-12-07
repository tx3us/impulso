(() => {
'use strict';
const $=id=>document.getElementById(id),dbName='impulso-recovery-v1',store='copies';
let dbPromise=null,timer=null,busy=false,requested=false,lastFingerprint=null,latest=null,previous=null,safety=null;
function db(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(Error('Cópias automáticas indisponíveis neste navegador.'));return;}
  const r=indexedDB.open(dbName,1);
  r.onupgradeneeded=()=>r.result.createObjectStore(store);
  r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();dbPromise=null;};resolve(d);};
  r.onerror=()=>reject(r.error||Error('Não foi possível abrir o armazenamento de recuperação.'));
  r.onblocked=()=>reject(Error('Armazenamento de recuperação ocupado em outra aba.'));
 }).catch(e=>{dbPromise=null;throw e;});return dbPromise;
}
async function transact(mode,work){
 const d=await db();
 return new Promise((resolve,reject)=>{
  const tx=d.transaction(store,mode),s=tx.objectStore(store);
  let result;try{work(s,v=>{result=v;});}catch(e){tx.abort();reject(e);return;}
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||Error('Falha na cópia automática.'));tx.onabort=()=>reject(tx.error||Error('Cópia cancelada.'));
 });
}
function describe(record){return record?new Date(record.at).toLocaleString('pt-BR'):'Ainda não disponível';}
function show(msg,error=false){
 $('auto-backup-latest').textContent=describe(latest);$('auto-backup-previous').textContent=describe(previous);$('auto-backup-safety').textContent=describe(safety);
 $('auto-backup-restore').disabled=!latest;$('auto-backup-restore-previous').disabled=!previous;$('auto-backup-restore-safety').disabled=!safety;
 $('auto-backup-status').textContent=msg;$('auto-backup-status').dataset.error=String(error);
}
async function refresh(){
 const all=await transact('readonly',(s,done)=>{const out={};let n=0;for(const k of ['latest','previous','safety']){const r=s.get(k);r.onsuccess=()=>{out[k]=r.result||null;if(++n===3)done(out);};}});
 latest=all.latest;previous=all.previous;safety=all.safety;
 if(lastFingerprint===null&&latest)lastFingerprint=latest.fingerprint;
 show(latest?'Cópias de recuperação disponíveis neste dispositivo.':'Aguardando a primeira alteração salva.');
}
function records(){return window.impulsoBackupRecords();}
async function fingerprint(raw){const bytes=new TextEncoder().encode(raw),hash=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');}
async function checkpoint(force=false){
 if(busy){requested=true;return;}
 if(window.impulsoStorage.hasFault()){show('Cópia pausada: há dados com falha de leitura ou gravação.',true);return;}
 busy=true;
 try{
  const source=records(),raw=JSON.stringify(source);if(raw==='{}')return;
  const hash=await fingerprint(raw);
  if(!force&&hash===lastFingerprint){if(latest?.fingerprint===hash)window.impulsoCloudOffer?.(latest);return;}
  if(latest?.keys?.some(k=>!Object.hasOwn(source,k))){if(!force){show('Cópia anterior preservada: faltam registros locais. Confira a recuperação antes de continuar.',true);return;}if(!confirm('Alguns registros anteriores não estão no armazenamento atual. Atualizar a cópia mesmo assim?'))return;}
  const data=window.impulsoBackupSnapshot();if(JSON.stringify(records())!==raw){requested=true;return;}
  const text=JSON.stringify(data);if(new Blob([text]).size>5*1024*1024)throw Error('Cópia excede 5 MiB. Exporte os dados e revise o armazenamento.');
  const record={at:Date.now(),fingerprint:hash,keys:Object.keys(source),text};
  await transact('readwrite',(s,done)=>{const r=s.get('latest');r.onsuccess=()=>{const old=r.result;if(old?.fingerprint===hash){done(false);return;}if(old)s.put(old,'previous');s.put(record,'latest');done(true);};});
  lastFingerprint=hash;await refresh();show('Cópia automática atualizada. Nenhum arquivo precisa ser baixado.');if(latest?.fingerprint===hash)window.impulsoCloudOffer?.(latest);
 }catch(e){show(e.message||'Cópia automática falhou.',true);}
 finally{busy=false;if(requested){requested=false;schedule();}}
}
function schedule(){clearTimeout(timer);timer=setTimeout(()=>checkpoint(),2000);}
async function protect(data){
 if(window.impulsoStorage.hasBlocked())throw Error('Há dados ilegíveis. Use o resgate técnico antes de restaurar.');
 const text=JSON.stringify(data);if(new Blob([text]).size>5*1024*1024)throw Error('Cópia de segurança excede 5 MiB.');
 await transact('readwrite',s=>s.put({at:Date.now(),fingerprint:'',text},'safety'));
}
function preview(record){
 if(!record)return;
 try{window.impulsoPreviewAutomatic(JSON.parse(record.text));}
 catch(e){show(e.message,true);}
}
window.impulsoAutomaticBackup=Object.freeze({protect,checkpoint,refresh});
$('auto-backup-restore').onclick=()=>preview(latest);
$('auto-backup-restore-previous').onclick=()=>preview(previous);
$('auto-backup-restore-safety').onclick=()=>preview(safety);
$('auto-backup-now').onclick=()=>checkpoint(true);
document.addEventListener('impulso:storage-written',schedule);
window.addEventListener('storage',e=>{if(e.key?.startsWith('impulso-'))schedule();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);checkpoint();}else refresh().catch(e=>show(e.message,true));});
window.addEventListener('pagehide',()=>{clearTimeout(timer);checkpoint();});
window.addEventListener('DOMContentLoaded',async()=>{try{await refresh();if(Object.keys(records()).length)schedule();}catch(e){show(e.message,true);}});
})();