(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const categories={trabalho:'Trabalho',estudos:'Estudos',treino:'Treino',pessoal:'Pessoal',descanso:'Descanso',financas:'Finanças'};
  const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const from=s=>new Date(s+'T12:00:00');
  const shift=(d,n)=>{const copy=new Date(d);copy.setDate(copy.getDate()+n);return copy;};
  const monday=d=>shift(d,-((d.getDay()+6)%7));
  const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  const duration=n=>Math.floor(n/60)?Math.floor(n/60)+'h'+(n%60?' '+n%60+'min':''):n+'min';
  const shortDate=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit'});
  const fullDate=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const weekday=new Intl.DateTimeFormat('pt-BR',{weekday:'short'});
  let start=monday(new Date()),dirty=true,renderedDay='',renderedWeek='';
  const current=()=>key(new Date());
  const occurs=(x,d)=>key(d)>=x.date&&(x.repeat==='daily'||(x.repeat==='weekdays'&&d.getDay()>=1&&d.getDay()<=5)||(x.repeat==='once'&&key(d)===x.date));
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  function render(){
    if($('semana').hidden||document.hidden)return;
    const today=current(),week=key(start);
    if(!dirty&&today===renderedDay&&week===renderedWeek)return;
    const agenda=window.impulsoAgendaSnapshot();
    const days=Array.from({length:7},(_,i)=>shift(start,i));
    const stats=days.map(d=>{
      const day=key(d),items=agenda.filter(x=>occurs(x,d));
      const planned=items.reduce((s,x)=>s+mins(x.end)-mins(x.start),0);
      const completed=items.filter(x=>x.done.includes(day));
      const worked=completed.reduce((s,x)=>s+mins(x.end)-mins(x.start),0);
      return {date:d,day,items,planned,completed,worked};
    });
    const total=stats.reduce((s,x)=>s+x.planned,0);
    const done=stats.reduce((s,x)=>s+x.worked,0);
    const blocks=stats.reduce((s,x)=>s+x.items.length,0);
    const doneBlocks=stats.reduce((s,x)=>s+x.completed.length,0);
    const elapsed=stats.filter(x=>x.day<=current());
    const elapsedBlocks=elapsed.reduce((s,x)=>s+x.items.length,0);
    $('week-range').textContent=shortDate.format(days[0])+' – '+shortDate.format(days[6])+' / '+days[6].getFullYear();
    $('week-planned').textContent=duration(total);
    $('week-done').textContent=duration(done);
    $('week-blocks').textContent=doneBlocks+' / '+blocks;
    $('week-rate').textContent=elapsedBlocks?Math.round(elapsed.reduce((s,x)=>s+x.completed.length,0)/elapsedBlocks*100)+'%':'—';
    const chart=$('week-days');chart.replaceChildren();
    const scale=Math.max(1,...stats.map(x=>x.planned));
    for(const s of stats){
      const b=el('button','week-day-button'+(s.day===current()?' is-today':''));b.type='button';
      b.setAttribute('aria-label',fullDate.format(s.date)+': '+duration(s.planned)+' planejados, '+duration(s.worked)+' concluídos. Abrir na agenda.');
      b.title=b.getAttribute('aria-label');
      const name=el('span','week-day-name',weekday.format(s.date).replace('.',''));
      const track=el('span','week-column-track');
      const planned=el('span','week-column-planned');
      planned.style.height=(100*s.planned/scale)+'%';
      const complete=el('span','week-column-done');
      complete.style.height=(s.planned?100*s.worked/s.planned:0)+'%';
      planned.append(complete);track.append(planned);
      b.append(name,track,el('span','week-day-duration',duration(s.planned)),el('span','week-day-date',shortDate.format(s.date)));
      b.addEventListener('click',()=>{
        window.impulsoNavigate?.("agenda", { scroll: false }); const input=$('agenda-date');input.value=s.day;input.dispatchEvent(new Event('change'));
        $('agenda').scrollIntoView({block:'start',behavior:'smooth'});input.focus({preventScroll:true});
      });
      chart.append(b);
    }
    const list=$('week-areas');list.replaceChildren();
    const areas=Object.entries(categories).map(([id,label])=>{
      let planned=0,done=0;
      for(const s of stats)for(const x of s.items)if(x.category===id){
        const m=mins(x.end)-mins(x.start);planned+=m;if(x.done.includes(s.day))done+=m;
      }
      return {id,label,planned,done};
    }).sort((a,b)=>b.planned-a.planned);
    for(const area of areas){
      const row=el('li','week-area-row');row.dataset.category=area.id;
      const heading=el('div','week-area-label');heading.append(el('strong','',area.label),el('span','',duration(area.done)+' / '+duration(area.planned)));
      const track=el('div','week-area-track');
      const bar=el('span','week-area-planned');bar.style.width=(total?100*area.planned/total:0)+'%';
      const fill=el('span','week-area-done');fill.style.width=(area.planned?100*area.done/area.planned:0)+'%';
      bar.append(fill);track.append(bar);row.append(heading,track);list.append(row);
    }
    dirty=false;renderedDay=today;renderedWeek=week;
    $('week-empty').hidden=blocks>0;
    $('week-note').textContent=blocks?'Os minutos concluídos correspondem à duração planejada dos blocos marcados, não ao tempo cronometrado. Atividades sobrepostas são somadas.':'Crie blocos na agenda para acompanhar sua semana. Nenhum horário foi preenchido automaticamente.';
  }
  $('week-prev').addEventListener('click',()=>{start=shift(start,-7);render();});
  $('week-next').addEventListener('click',()=>{start=shift(start,7);render();});
  $('week-current').addEventListener('click',()=>{start=monday(new Date());render();});
  document.addEventListener('impulso:agenda-changed',()=>{dirty=true;render();});
  document.addEventListener('impulso:view-changed',render);

  window.impulsoClock.every(render,60000);
  render();
})();