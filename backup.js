(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const keys = ['impulso-v1','impulso-goals-v1','impulso-routine-v1','impulso-agenda-v1','impulso-study-v1','impulso-journey-v1','impulso-discipline-v1','impulso-gym-v1','impulso-lifemap-v1','impulso-challenges-v1','impulso-care-v1','impulso-nofap-v1','impulso-finance-v1','impulso-journal-v1','impulso-moneyplan-v1','impulso-reminders-v1','impulso-preferences-v1','impulso-career-v1','impulso-knowledge-v1','impulso-finance-coach-v1','impulso-financial-future-v1','impulso-spending-v1','impulso-recovery-v1','impulso-ritual-v1','impulso-spiritual-v1'];
  const maxBytes = 5 * 1024 * 1024;
  const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const str = x => typeof x === 'string';
  const nonempty = x => str(x) && x.trim().length > 0;
  const num = x => Number.isFinite(x) && x >= 0;
  const stamp = x => num(x) && x <= 8640000000000000;
  const day = x => str(x) && /^\d{4}-\d{1,2}-\d{1,2}$/.test(x) && (() => {
    const [y,m,d] = x.split('-').map(Number), date = new Date(0);
    date.setFullYear(y,m-1,d);
    return date.getFullYear()===y && date.getMonth()===m-1 && date.getDate()===d;
  })();
  const padded = x => day(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
  const unique = a => new Set(a.map(x=>x.id)).size===a.length;
  const ensure = (ok,msg) => {if (!ok) throw Error(msg);};
  const nullable = (x,check) => x===null || check(x);
  // Bound imported structure before invoking individual module validators.
  function bounded(data){
    const stack=[[data,0]];let count=0;
    while(stack.length){const [v,depth]=stack.pop();ensure(++count<=250000&&depth<=32,'Backup complexo demais.');
      if(typeof v==='string'){ensure(v.length<=262144,'Texto excede o limite do backup.');continue;}
      if(v===null||typeof v!=='object')continue;
      const ks=Object.keys(v);ensure(ks.length<=20000,'Lista ou objeto excede o limite do backup.');
      for(const k of ks){ensure(k!=='__proto__'&&k!=='constructor'&&k!=='prototype','Chave de backup não permitida.');stack.push([v[k],depth+1]);}
    }
  }
  function validate(data) {
    bounded(data);
    ensure(obj(data) && data.format==='impulso-backup' && data.version===1 && str(data.exportedAt) && Number.isFinite(Date.parse(data.exportedAt)), 'Arquivo de backup incompatível.');
    const m=data.missions, g=data.goals, r=data.routine ?? [];
    ensure(obj(m) && Array.isArray(m.tasks) && Array.isArray(m.sessions) && obj(m.timer), 'Dados de missões incompletos.');
    ensure(m.tasks.length<=5000&&m.sessions.length<=20000,'Histórico de missões ou foco excede o limite.');
    ensure(m.tasks.every(x=>obj(x)&&nonempty(x.id)&&nonempty(x.title)&&str(x.nextStep)&&stamp(x.createdAt)&&nullable(x.completedAt,stamp)&&nullable(x.priorityDate,day)&&(x.quadrant===undefined||["inbox","do","plan","delegate","later"].includes(x.quadrant))&&(x.due===undefined||x.due===""||padded(x.due))&&(x.estimate===undefined||x.estimate===null||Number.isInteger(x.estimate)&&x.estimate>=1&&x.estimate<=1440))&&unique(m.tasks),'Missões inválidas ou repetidas.');
    ensure(m.sessions.every(x=>obj(x)&&nonempty(x.id)&&stamp(x.finishedAt)&&[15,25,45].includes(x.minutes))&&unique(m.sessions),'Sessões inválidas ou repetidas.');
    const t=m.timer;
    ensure(['focus','break'].includes(t.mode)&&[15,25,45].includes(t.focusMinutes)&&num(t.remaining)&&t.remaining<=(t.mode==='break'?5:t.focusMinutes)*60000&&t.endAt===null&&nullable(t.taskId,x=>m.tasks.some(a=>a.id===x)), 'Temporizador inválido.');
    ensure(obj(g)&&Array.isArray(g.goals)&&[7,30].includes(g.range),'Dados de metas incompletos.');
    ensure(g.goals.every(x=>obj(x)&&nonempty(x.id)&&nonempty(x.name)&&nonempty(x.unit)&&num(x.target)&&x.target>0&&str(x.next)&&(x.deadline===''||padded(x.deadline))&&Array.isArray(x.records)&&x.records.every(z=>obj(z)&&padded(z.date)&&num(z.value))&&new Set(x.records.map(z=>z.date)).size===x.records.length)&&unique(g.goals),'Metas ou registros inválidos.');
    ensure(nullable(g.selectedId,x=>g.goals.some(a=>a.id===x)), 'Meta selecionada inválida.');
    ensure(Array.isArray(r)&&r.length<=30&&r.every(x=>obj(x)&&nonempty(x.id)&&nonempty(x.name)&&x.name.length<=80&&Array.isArray(x.days)&&x.days.every(padded)&&new Set(x.days).size===x.days.length)&&unique(r),'Rotina inválida.');
    const agenda=window.impulsoAgendaValidate(data.agenda ?? []);
    const study=window.impulsoStudyValidate(data.study);
    const journey=window.impulsoJourneyValidate(data.journey);
    const discipline=window.impulsoDisciplineValidate(data.discipline);
    const gym=window.impulsoGymValidate(data.gym);
    const lifeMap=window.impulsoLifeMapValidate(data.lifeMap);
    const challenges=window.impulsoChallengeValidate(data.challenges), care=window.impulsoCareValidate(data.care);
    const nofap=data.nofap===undefined?undefined:window.impulsoNoFapValidate(data.nofap);
    const finance=data.finance===undefined?undefined:window.impulsoFinanceValidate(data.finance), journal=data.journal===undefined?undefined:window.impulsoJournalValidate(data.journal);
    const moneyPlan=data.moneyPlan===undefined?undefined:window.impulsoMoneyPlanValidate(data.moneyPlan), reminders=data.reminders===undefined?undefined:window.impulsoReminderValidate(data.reminders);
    const preferences=data.preferences===undefined?undefined:window.impulsoPreferencesValidate(data.preferences);
    const career=data.career===undefined?undefined:window.impulsoCareerValidate(data.career);
    const knowledge=data.knowledge===undefined?undefined:window.impulsoKnowledgeValidate(data.knowledge), financeCoach=data.financeCoach===undefined?undefined:window.impulsoFinanceCoachValidate(data.financeCoach);
    const financialFuture=data.financialFuture===undefined?undefined:window.impulsoFinancialFutureValidate(data.financialFuture);
    const spending=data.spending===undefined?undefined:window.impulsoSpendingValidate(data.spending);
    const recovery=data.recovery===undefined?undefined:window.impulsoRecoveryValidate(data.recovery);
    const ritual=data.ritual===undefined?undefined:window.impulsoRitualValidate(data.ritual);
    const spiritual=data.spiritual===undefined?undefined:window.impulsoSpiritualValidate(data.spiritual);
    return {...data,routine:data.routine===undefined?undefined:r,agenda:data.agenda===undefined?undefined:agenda,study:data.study===undefined?undefined:study,journey:data.journey===undefined?undefined:journey,discipline:data.discipline===undefined?undefined:discipline,gym:data.gym===undefined?undefined:gym,lifeMap:data.lifeMap===undefined?undefined:lifeMap,challenges:data.challenges===undefined?undefined:challenges,care:data.care===undefined?undefined:care,nofap,finance,journal,moneyPlan,reminders,preferences,career,knowledge,financeCoach,financialFuture,spending,recovery,ritual,spiritual};
  }
  const snapshot = (includePrivate=false,includeFinance=false,includeJournal=false,includeRecovery=false) => validate({format:'impulso-backup',version:1,exportedAt:new Date().toISOString(),missions:window.impulsoMissionSnapshot(),goals:window.impulsoGoalSnapshot(),routine:window.impulsoRoutineSnapshot(),agenda:window.impulsoAgendaSnapshot(),study:window.impulsoStudySnapshot(),journey:window.impulsoJourneySnapshot(),discipline:window.impulsoDisciplineSnapshot(),gym:window.impulsoGymSnapshot(),lifeMap:window.impulsoLifeMapSnapshot(),challenges:window.impulsoChallengeSnapshot(),care:window.impulsoCareSnapshot(),nofap:includePrivate?window.impulsoNoFapSnapshot():undefined,finance:includeFinance?window.impulsoFinanceSnapshot():undefined,journal:includeJournal?window.impulsoJournalSnapshot():undefined,moneyPlan:includeFinance?window.impulsoMoneyPlanSnapshot():undefined,reminders:window.impulsoReminderSnapshot(),preferences:window.impulsoPreferencesSnapshot(),career:window.impulsoCareerSnapshot(),knowledge:window.impulsoKnowledgeSnapshot(),financeCoach:includeFinance?window.impulsoFinanceCoachSnapshot():undefined,financialFuture:includeFinance?window.impulsoFinancialFutureSnapshot():undefined,spending:includeFinance?window.impulsoSpendingSnapshot():undefined,recovery:includeRecovery?window.impulsoRecoverySnapshot():undefined,ritual:includeJournal?window.impulsoRitualSnapshot():undefined,spiritual:includeJournal?window.impulsoSpiritualSnapshot():undefined});
  window.impulsoBackupSnapshot=()=>snapshot(true,true,true,true);
  window.impulsoBackupRecords=()=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null));
  const cryptoBackup=window.impulsoCrypto;
  function selectedPassword(){if(!$('backup-encrypt').checked)return null;const p=$('backup-password').value;ensure(cryptoBackup.passwordOK(p),'Escolha uma senha de 12 a 256 caracteres.');ensure(p===$('backup-password-confirm').value,'As senhas não coincidem.');return p;}
  function clearPasswords(){$('backup-password').value='';$('backup-password-confirm').value='';}
  async function download(data,prefix='impulso-backup',password=null) {
    let text=JSON.stringify(data,null,2);ensure(new Blob([text]).size<=maxBytes,'Backup excede 5 MB.');
    if(password!==null)text=await cryptoBackup.encrypt(text,password);
    const blob=new Blob([text],{type:'application/json'});
    ensure(blob.size<=(password===null?maxBytes:cryptoBackup.maxFile),'Backup excede o limite do arquivo.');
    const name=prefix+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    if(window.impulsoNativeFiles){return await window.impulsoNativeFiles.save(text,name);}
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url; a.download=name;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  const report=(msg,error=false)=>{$('backup-status').textContent=msg;$('backup-status').dataset.error=String(error);};
  let pending=null, revision=0, restoring=false, encrypted=null, importPassword=null, busy=false, automatic=false, restoreCallback=null, restoreGuard=null;
  function clear(){revision++;automatic=false;restoreCallback=null;restoreGuard=null;pending=null;encrypted=null;importPassword=null;$('backup-file').value='';$('backup-preview').hidden=true;$('backup-unlock').hidden=true;$('backup-import-password').value='';$('backup-restore').disabled=true;}
  window.impulsoBeginNativeImport=()=>{if(restoring||busy)return false;clear();return true;};
  $('backup-encrypt').addEventListener('change',()=>{const on=$('backup-encrypt').checked;$('backup-password-fields').hidden=!on;$('backup-protection-note').textContent=on?'O arquivo será protegido por AES-256-GCM. Os registros locais do aplicativo não serão criptografados.':'Sem proteção, o arquivo pode ser lido por qualquer pessoa que tenha acesso a ele.';if(!on)clearPasswords();});
  async function rescue(password=null){
    const records=Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null));
    let text=JSON.stringify({format:'impulso-raw-rescue',exportedAt:new Date().toISOString(),records},null,2);if(password!==null)text=await cryptoBackup.encrypt(text,password);
    if(window.impulsoNativeFiles){await window.impulsoNativeFiles.save(text,'impulso-resgate-local-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');return;}
    const blob=new Blob([text],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='impulso-resgate-local-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  $('backup-rescue').addEventListener('click',async()=>{if(busy||restoring)return;busy=true;try{const p=selectedPassword();if(!confirm('Exportar TODOS os registros locais, inclusive privados, '+(p===null?'sem criptografia':'com senha')+'? Esta cópia é para recuperação técnica, não é importável.'))return;await rescue(p);clearPasswords();report('Cópia bruta preparada. Guarde em local seguro.');}catch(e){report(e.message,true);}finally{busy=false;}});
  $('backup-download').addEventListener('click',async()=>{if(busy||restoring)return;busy=true;try{const p=selectedPassword();const confirmation=await download(snapshot($('backup-private').checked,$('backup-finance').checked,$('backup-journal').checked,$('backup-recovery').checked),'impulso-backup',p);clearPasswords();report(window.impulsoStorage.hasBlocked()?'Backup preparado, mas há dados ilegíveis que podem não estar incluídos. Preserve o arquivo original de resgate.':confirmation||'Backup preparado. Confira seus downloads.');}catch(e){report(e.message,true);}finally{busy=false;}});
  $('backup-file').addEventListener('change',async()=>{
    const file=$('backup-file').files?.[0], current=++revision;
    automatic=false;restoreCallback=null;restoreGuard=null;pending=null;encrypted=null;importPassword=null;$('backup-import-password').value='';$('backup-unlock').hidden=true;$('backup-preview').hidden=true;$('backup-restore').disabled=true;
    if(!file)return;
    try{
      ensure(file.size>0&&file.size<=cryptoBackup.maxFile,'Escolha um JSON de até 7 MB (5 MB de dados).');
      const raw=JSON.parse(await file.text());if(current!==revision)return;
      if(raw?.format===cryptoBackup.format){encrypted=raw;$('backup-unlock').hidden=false;report('Arquivo protegido. Informe a senha.');return;}
      ensure(file.size<=maxBytes,'Backup sem criptografia excede 5 MB.');preview(validate(raw));
    }catch(e){if(current===revision)report(e instanceof SyntaxError?'JSON inválido.':e.message,true);}
  });
  window.impulsoPreviewAutomatic=(data,onRestored=null,guard=null)=>{if(restoring||busy)throw Error('Aguarde a operação atual.');clear();automatic=true;restoreCallback=typeof onRestored==='function'?onRestored:null;restoreGuard=typeof guard==='function'?guard:null;preview(validate(data));$('backup-preview').scrollIntoView({block:'nearest'});};
  function preview(data){pending=data;
      $('backup-summary').textContent=new Date(data.exportedAt).toLocaleString('pt-BR')+' • '+data.missions.tasks.length+' missões, '+data.missions.sessions.length+' sessões, '+data.goals.goals.length+' metas e '+(data.routine?.length??0)+' hábitos, '+(data.agenda?.length??0)+' blocos ou séries, '+(data.study?.courses.length??0)+' trilhas de estudo, '+(data.journey?.projects.length??0)+' projetos, '+(data.journey?.wins.length??0)+' vitórias, '+(data.discipline?.plans.length??0)+' planos de disciplina, '+(data.gym?.plans.length??0)+' fichas e '+(data.gym?.logs.length??0)+' registros de treino, '+(data.lifeMap?.goals.length??0)+' objetivos no mapa, '+(data.challenges?.items.length??0)+' desafios. '+(data.nofap===undefined?'Contador pessoal preservado.':'Inclui contador pessoal.')+' '+(data.finance===undefined?'Finanças preservadas.':'Inclui finanças.')+' '+(data.journal===undefined?'Diário preservado.':'Inclui diário.')+' '+(data.recovery===undefined?'Recuperação preservada.':'Inclui recuperação.');
      $('backup-preview').hidden=false;$('backup-restore').disabled=false;report('Arquivo validado. Módulos ausentes no arquivo serão preservados. Confira antes de restaurar.');
  }
  $('backup-unlock-cancel').onclick=()=>{clear();report('Cancelado. Seus dados foram preservados.');};
  $('backup-unlock-button').onclick=async()=>{if(!encrypted||restoring||busy)return;const current=revision,p=$('backup-import-password').value;busy=true;$('backup-unlock-button').disabled=true;try{const raw=await cryptoBackup.decrypt(encrypted,p);if(current!==revision)return;const data=validate(JSON.parse(raw));importPassword=p;encrypted=null;$('backup-import-password').value='';$('backup-unlock').hidden=true;preview(data);}catch(e){if(current===revision)report(e.message,true);}finally{busy=false;$('backup-unlock-button').disabled=false;}};
  $('backup-cancel').addEventListener('click',()=>{clear();report('Cancelado. Seus dados foram preservados.');});
  $('backup-restore').addEventListener('click',async()=>{
    if(restoring||busy||!pending||!confirm('Substituir seus dados atuais por este backup? Uma cópia dos dados atuais será preparada antes.'))return;
    restoring=true;let originals,modified=false,changed=[];
    try {
      if(restoreGuard)restoreGuard();
      const data=validate(pending), current=snapshot(data.nofap!==undefined,data.finance!==undefined||data.moneyPlan!==undefined||data.financeCoach!==undefined||data.financialFuture!==undefined||data.spending!==undefined,data.journal!==undefined||data.ritual!==undefined||data.spiritual!==undefined,data.recovery!==undefined);
      const restoreRevision=revision,p=automatic?null:importPassword??selectedPassword();originals=keys.map(k=>localStorage.getItem(k));
      if(automatic&&!window.impulsoStorage.hasBlocked()){await window.impulsoAutomaticBackup.protect(window.impulsoBackupSnapshot());}else{if(window.impulsoStorage.hasBlocked()){if(!confirm('Há dados ilegíveis. Preparar também uma cópia bruta de todos os dados privados '+(p===null?'sem criptografia':'com senha')+' antes de restaurar?'))return;await rescue(p);}await download(current,'impulso-antes-de-restaurar',p);}
      ensure(revision===restoreRevision,'A restauração foi cancelada ou o arquivo mudou.');
      if(restoreGuard)restoreGuard();
      ensure(keys.every((k,i)=>localStorage.getItem(k)===originals[i]),'Os dados mudaram durante a exportação. Confirme a restauração novamente.');
      const values=[data.missions,data.goals,data.routine,data.agenda,data.study,data.journey,data.discipline,data.gym,data.lifeMap,data.challenges,data.care,data.nofap,data.finance,data.journal,data.moneyPlan,data.reminders,data.preferences,data.career,data.knowledge,data.financeCoach,data.financialFuture,data.spending,data.recovery,data.ritual,data.spiritual].map((x,i)=>x===undefined?originals[i]:JSON.stringify(x));
      modified=true;
      keys.forEach((k,i)=>{if(values[i]===originals[i])return;changed.push(i);if(values[i]===null)localStorage.removeItem(k);else localStorage.setItem(k,values[i]);});
      ensure(keys.every((k,i)=>localStorage.getItem(k)===values[i]),'Falha ao verificar restauração.');
      const done=restoreCallback;clear();if(done){try{await done();}catch{try{sessionStorage.setItem("impulso-cloud-restore-warning","Dados restaurados neste aparelho. A confirmação na nuvem não foi concluída; confira a conta antes de sincronizar.");}catch{}}}location.reload();
    } catch(e) {
      let recovered=true;
      if(modified&&originals){try{for(const i of changed.reverse()){try{if(localStorage.getItem(keys[i])===originals[i])continue;if(originals[i]===null)localStorage.removeItem(keys[i]);else localStorage.setItem(keys[i],originals[i]);}catch{recovered=false;}}recovered=recovered&&keys.every((k,i)=>localStorage.getItem(k)===originals[i]);}catch{recovered=false;}}
      report(recovered?'Restauração não concluída. Dados salvos preservados. '+e.message:'Falha na recuperação. Use o backup de segurança preparado.',true);
    }finally{restoring=false;}
  });
})();