(() => {
'use strict';
const $=id=>document.getElementById(id),bridge=window.ImpulsoAndroid;
const sandbox=typeof bridge?.isSandbox==='function'&&bridge.isSandbox();
const releaseDisabled=typeof bridge?.cloudAvailable==='function'&&!bridge.cloudAvailable();
const native=!sandbox&&!releaseDisabled&&!!bridge&&['cloudStatus','cloudConnect','cloudBegin','cloudAppend','cloudCommit','cloudDownload','cloudAdopt','cloudKeepLocal','cloudDisconnect','cloudSyncNow'].every(k=>typeof bridge[k]==='function');
let status={connected:false,copies:[],signature:''},fingerprint=null,pending=null,offered=null,downloading=null,signature='',accountEpoch=0;
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
const say=(msg,error=false)=>{$('cloud-message').textContent=msg;$('cloud-message').dataset.error=String(error);};
const date=t=>{const d=new Date(t);return Number.isFinite(+d)?d.toLocaleString('pt-BR'):'—';};
const states={disconnected:'Não conectada',ready:'Conectada',waiting:'Aguardando envio',syncing:'Sincronizando',synced:'Atualizada',conflict:'Escolha necessária',auth:'Autorize novamente'};
function render(){
 $('cloud-availability').textContent=sandbox?'Sincronização desativada na edição de teste.':releaseDisabled?'Google Drive indisponível nesta edição. Use os backups locais ou exporte um arquivo protegido.':native?'Backup automático pelo Google Drive.':'Disponível na versão Android, após configurar a integração Google.';
 $('cloud-state').textContent=states[status.state]||'Não conectada';
 $('cloud-account').textContent=status.connected?status.email:'Nenhuma conta';
 $('cloud-last').textContent=status.last?date(status.last):'Nenhuma sincronização confirmada';
 $('cloud-connect').disabled=!native;$('cloud-connect').hidden=status.connected&&status.state!=='auth';
 $('cloud-connect').textContent=status.connected?'Autorizar novamente':'Conectar conta Google';
 $('cloud-sync').hidden=!status.connected;$('cloud-disconnect').hidden=!status.connected;
 $('cloud-keep').hidden=!status.connected||status.state!=='conflict'||!status.signature;
 $('cloud-copy-list').hidden=!status.connected||!status.copies?.length;
 $('cloud-list-title').hidden=$('cloud-copy-list').hidden;
 $('cloud-pending').textContent=status.pending?'Há alterações aguardando envio.':'';
 const sig=JSON.stringify([status.signature,status.copies,status.connected]);if(signature===sig)return;signature=sig;
 const list=$('cloud-copy-list');list.replaceChildren();
 for(const c of (status.copies||[]).slice(0,20)){
  if(!/^[A-Za-z0-9_-]{1,200}$/.test(c.id))continue;
  const li=document.createElement('li');li.className='study-log';const text=document.createElement('div'),strong=document.createElement('strong'),detail=document.createElement('p'),b=document.createElement('button');
  strong.textContent=date(c.date);detail.className='card-kicker';detail.textContent=Math.ceil(c.size/1024)+' KB · versão preservada';text.append(strong,detail);
  b.type='button';b.className='button button-ghost';b.textContent='Conferir';b.onclick=()=>retrieve(c.id);li.append(text,b);list.append(li);
 }
}
function offer(record){
 if(!native||!status.connected||!record||window.impulsoStorage.hasFault())return;
 if(typeof record.text!=='string'||!record.fingerprint)return;
 offered=record;if(pending||fingerprint===record.fingerprint)return;
 const id=uid();pending={id,fingerprint:record.fingerprint};
 try{bridge.cloudBegin(id);for(let i=0;i<record.text.length;i+=16384)bridge.cloudAppend(id,record.text.slice(i,i+16384));bridge.cloudCommit(id);}
 catch{pending=null;say('Não foi possível preparar a fila. A cópia local está preservada.',true);}
}
window.impulsoCloudOffer=offer;
window.impulsoCloudQueueResult=(id,ok)=>{
 if(pending?.id!==id)return;
 if(ok)fingerprint=pending.fingerprint;else say('Fila de sincronização não confirmada. Tente novamente quando possível.',true);
 pending=null;
 if(ok&&offered?.fingerprint!==fingerprint)offer(offered);
};
window.impulsoCloudStatus=s=>{
 if(!native||!s||typeof s.connected!=='boolean')return;
 const changed=status.connected!==s.connected||status.email!==s.email;status=s;
 if(changed){accountEpoch++;fingerprint=null;pending=null;offered=null;if(!s.connected)downloading=null;}
 render();say(s.message||'');
 if(s.connected&&changed)window.impulsoAutomaticBackup?.checkpoint();
};
window.impulsoCloudMessage=msg=>say(msg,true);
function retrieve(file){
 if(!native||!status.connected||downloading)return;
 const id=uid(),sig=status.signature;
 if(!sig)return;
 downloading={id,file,sig,epoch:accountEpoch};say('Conferindo a cópia no Google Drive…');
 try{bridge.cloudDownload(id,file,sig);}catch{downloading=null;say('Não foi possível solicitar a cópia.',true);}
}
window.impulsoCloudDownloadResult=async(id,ok,message)=>{
 if(downloading?.id!==id)return;const request=downloading;
 try{
  if(!ok)throw Error(message);
  if(message!=='/cloud/'+id)throw Error('Resposta inválida.');
  const r=await fetch(message,{cache:'no-store',credentials:'omit'});
  if(!r.ok)throw Error('Não foi possível ler a cópia.');
  const text=await r.text();if(new Blob([text]).size>5*1024*1024)throw Error('Cópia muito grande.');
  if(!status.connected||downloading!==request||request.epoch!==accountEpoch||request.sig!==status.signature)throw Error('Operação cancelada. Confira a conta e a lista de cópias.');
  window.impulsoPreviewAutomatic(JSON.parse(text),async()=>{const confirmed=await bridge.cloudAdopt(request.sig,request.file);if(confirmed!==true)throw Error("Adoção não confirmada.");},()=>{if(!status.connected||request.epoch!==accountEpoch||request.sig!==status.signature)throw Error('A conta ou a lista de cópias mudou. Selecione o backup novamente.');});
  say('Cópia validada. Confira o resumo e confirme para restaurar.');
 }catch(e){say(e.message,true);}finally{if(downloading===request)downloading=null;}
};
$('cloud-connect').onclick=()=>{if(native)bridge.cloudConnect();};
$('cloud-sync').onclick=async()=>{if(native&&status.connected){fingerprint=null;await window.impulsoAutomaticBackup?.checkpoint();bridge.cloudSyncNow();say('Sincronização solicitada. A confirmação depende da conexão e do Android.');}};
$('cloud-disconnect').onclick=()=>{if(native)bridge.cloudDisconnect();};
$('cloud-keep').onclick=()=>{if(native&&status.connected&&status.signature)bridge.cloudKeepLocal(status.signature);};
document.addEventListener('impulso:view-changed',()=>{if(native&&!$('dados').hidden)bridge.cloudStatus();});
window.addEventListener('focus',()=>{if(native)bridge.cloudStatus();});
render();if(native)bridge.cloudStatus();const warning=sessionStorage.getItem("impulso-cloud-restore-warning");if(warning){sessionStorage.removeItem("impulso-cloud-restore-warning");alert(warning);}
})();