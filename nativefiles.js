(() => {
'use strict';
const $=id=>document.getElementById(id),bridge=window.ImpulsoAndroid;
if(!bridge)return;
let pending=null;
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
function request(start){
 if(pending)return Promise.reject(Error('Aguarde a operação de arquivo atual.'));
 return new Promise((resolve,reject)=>{
  const id=uid();pending={id,resolve,reject};
  try{start(id);}catch(e){pending=null;reject(e);}
 });
}
window.impulsoNativeResult=(id,ok,msg)=>{
 if(pending?.id!==id)return;
 const p=pending;pending=null;
 if(ok)p.resolve(msg);else p.reject(Error(msg));
};
window.impulsoNativeFiles=Object.freeze({
 save:(text,name)=>request(id=>{
  bridge.beginExport(id,name);
  for(let i=0;i<text.length;i+=32768)bridge.appendExport(id,text.slice(i,i+32768));
  bridge.finishExport(id);
 }),
 open:async()=>{
  const path=await request(id=>bridge.requestImport(id));
  if(!/^\/import\/[a-zA-Z0-9-]{1,100}$/.test(path))throw Error('Resposta inválida do seletor.');
  const response=await fetch(path,{cache:'no-store',credentials:'omit'});
  if(!response.ok)throw Error('Não foi possível ler o arquivo.');
  return response.blob();
 }
});
$('backup-file').closest('label').hidden=true;
$('backup-native-open').hidden=false;
$('backup-native-open').addEventListener('click',async()=>{
 const button=$('backup-native-open');if(!window.impulsoBeginNativeImport?.())return;button.disabled=true;
 try{
  const blob=await window.impulsoNativeFiles.open();
  const dt=new DataTransfer();dt.items.add(new File([blob],'backup.json',{type:'application/json'}));
  $('backup-file').files=dt.files;$('backup-file').dispatchEvent(new Event('change'));
 }catch(e){$('backup-status').textContent=e.message;$('backup-status').dataset.error='true';}
 finally{button.disabled=false;}
});
})();