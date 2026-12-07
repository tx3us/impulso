const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const profile=path.join(__dirname,'profile-cdp');
const chrome='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const child=spawn(chrome,['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=390,844','about:blank'],{stdio:'ignore',windowsHide:true});
(async()=>{
 let ws;
 try{
  const portFile=path.join(profile,'DevToolsActivePort');
  for(let i=0;i<60&&!fs.existsSync(portFile);i++)await sleep(200);
  if(!fs.existsSync(portFile))throw Error('Chrome CDP unavailable');
  const port=fs.readFileSync(portFile,'utf8').split(/\r?\n/)[0];
  const targets=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());
  ws=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
  let id=0;const pending=new Map(),errors=[];
  ws.addEventListener('message',event=>{const msg=JSON.parse(event.data);if(msg.method==="Runtime.exceptionThrown")errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);if(pending.has(msg.id)){const {resolve,reject}=pending.get(msg.id);pending.delete(msg.id);msg.error?reject(Error(msg.error.message)):resolve(msg.result);}});
  const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  await call('Page.enable');await call('Runtime.enable');await call('Emulation.setDeviceMetricsOverride',{width:Number(process.env.IMPULSO_TEST_WIDTH||390),height:844,deviceScaleFactor:1,mobile:Number(process.env.IMPULSO_TEST_WIDTH||390)<=835});
  await call('Page.navigate',{url:pathToFileURL(path.join(__dirname,'index.html')).href});
  for(let i=0;i<60;i++){
    await sleep(200);
    try{
      const r=await call('Runtime.evaluate',{expression:"document.querySelector('#test-result')?.textContent || ''",returnByValue:true});
      if(r.result.value){if(errors.length){console.log('FAIL: excecoes JS '+errors.join(' | '));process.exitCode=1;break;}console.log(r.result.value);if(!r.result.value.startsWith('PASS'))process.exitCode=1;break;}
      if(i===59){console.log('FAIL: no test marker');process.exitCode=1;}
    }catch(e){if(i===59)throw e;}
  }
  await call('Browser.close').catch(()=>{});
 }catch(e){console.log('FAIL: '+e.message);process.exitCode=1;}
 finally{ws?.close();child.kill();}
})();