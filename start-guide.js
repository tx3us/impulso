(() => {
'use strict';
const $=id=>document.getElementById(id);
const guide=$('start-guide');
function render(){
 const m=window.impulsoMissionSnapshot(),r=window.impulsoRoutineSnapshot();
 const values=[m.tasks.length>0,m.tasks.some(t=>Number.isFinite(t.completedAt)),m.sessions.length>0,r.length>0];
 values.forEach((done,i)=>{
  const row=guide.querySelector('[data-step="'+i+'"]');
  row.dataset.done=String(done);
  row.querySelector('.guide-mark').textContent=done?'Concluído':'Pendente';
 });
 const done=values.filter(Boolean).length;
 $('guide-progress').value=done;
 $('guide-count').textContent=done+' de 4 etapas';
}
$('guide-open').addEventListener('click',()=>{
 window.impulsoNavigate('mentor',{scroll:false});
 guide.open=true;guide.scrollIntoView({block:'start'});guide.querySelector('summary').focus({preventScroll:true});
});
let queued=false;
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;render();});}
for(const event of ['impulso:data-changed','impulso:status-changed','impulso:storage-written','impulso:view-changed'])document.addEventListener(event,schedule);
window.addEventListener('storage',schedule);
guide.addEventListener('toggle',()=>{if(guide.open)render();});
render();
})();
