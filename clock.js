(() => {
'use strict';
// A single foreground clock. Coalesce the visibility/focus pair on resume.
const jobs=new Set();let timer=null,lastResume=-Infinity;
function pulse(force=false){
 if(document.hidden)return;
 const now=Date.now();
 for(const job of [...jobs])if(jobs.has(job)&&(force||now>=job.next)){job.next=now+job.ms;try{job.fn();}catch(e){queueMicrotask(()=>{throw e;});}}
}
function arm(){if(timer!==null)clearInterval(timer);timer=null;if(!document.hidden&&jobs.size)timer=setInterval(()=>pulse(),15000);}
function every(fn,ms){if(typeof fn!=='function'||![15000,30000,60000].includes(ms))throw Error('Intervalo inválido');const job={fn,ms,next:Date.now()+ms};jobs.add(job);if(timer===null)arm();return ()=>{jobs.delete(job);if(!jobs.size)arm();};}
function resume(){if(document.hidden)return;const now=performance.now();if(now-lastResume<250)return;lastResume=now;pulse(true);}
function visible(){arm();if(document.hidden)lastResume=-Infinity;else resume();}
document.addEventListener('visibilitychange',visible);window.addEventListener('focus',resume);
window.impulsoClock=Object.freeze({every,count:()=>jobs.size});
})();
