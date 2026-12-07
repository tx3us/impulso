(() => {
'use strict';
const $=id=>document.getElementById(id),key='impulso-preferences-v1';
const themes={dark:'Escuro',light:'Claro',violet:'Legado',ocean:'Legado',forest:'Legado',graphite:'Legado'};
const favorites={ritual:['Meu dia','☀'],agenda:['Agenda','◷'],rotina:['Hábitos','✓'],estudos:['Estudos','▤'],carreira:['Carreira','↗'],conhecimento:['Conhecimento','▤'],academia:['Academia','◇'],recuperacao:['Recuperação','☾'],financas:['Finanças','$'],diario:['Diário','▧'],autocuidado:['Autocuidado','◈'],disciplina:['Disciplina','◎'],desafios:['Desafios','★'],lembretes:['Lembretes','◴'],mapa:['Mapa da vida','↗'],reflexao:['Reflexão','✦']};
const panels={reflexao:'Palavra do dia',disciplina:'Planos de disciplina',compromisso:'Compromisso pessoal',autocuidado:'Alimentação e hidratação'};
const defaults=()=>({theme:'dark',density:'comfortable',motion:true,favorites:['agenda','estudos','academia','autocuidado'],collapsed:[]});
function validate(data){
 if(data==null)return defaults();
 if(!data||!Object.hasOwn(themes,data.theme)||!['comfortable','compact'].includes(data.density)||typeof data.motion!=='boolean'||!Array.isArray(data.favorites)||data.favorites.length>6||!data.favorites.every(x=>Object.hasOwn(favorites,x))||new Set(data.favorites).size!==data.favorites.length||!Array.isArray(data.collapsed)||!data.collapsed.every(x=>Object.hasOwn(panels,x))||new Set(data.collapsed).size!==data.collapsed.length)throw Error('Preferências inválidas.');
 return {theme:data.theme==='light'?'light':'dark',density:data.density,motion:data.motion,favorites:[...data.favorites],collapsed:[...data.collapsed]};
}
let state=defaults(),ok=true;
try{state=validate(JSON.parse(window.impulsoStorage.read(key)||'null'));}catch{ok=false;window.impulsoStorage.invalid(key);}
const report=(s,error=false)=>{$('pref-status').textContent=s;$('pref-status').dataset.error=String(error);};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
function save(next){if(!ok){report('Preferências anteriores indisponíveis. Nenhum dado foi sobrescrito.',true);return false;}try{const v=validate(next);window.impulsoStorage.write(key,JSON.stringify(v));state=v;apply();report('Preferências salvas neste dispositivo.');return true;}catch(e){report(e.message,true);return false;}}
const wrappers=new Map();
for(const [id,label] of Object.entries(panels)){
 const section=$(id);const inner=el('div','pref-panel-body');const toggle=el('button','pref-panel-toggle','');toggle.type='button';toggle.setAttribute('aria-controls','pref-body-'+id);inner.id='pref-body-'+id;
 while(section.firstChild)inner.append(section.firstChild);
 section.append(toggle,inner);wrappers.set(id,{section,inner,toggle,label});
 toggle.addEventListener('click',()=>{const collapsed=inner.hidden?state.collapsed.filter(x=>x!==id):[...new Set([...state.collapsed,id])];save({...state,collapsed});});
}
function revealPanel(id){const target=$(id);if(!target)return;for(const [name,w] of wrappers)if(w.section===target||w.section.contains(target)){w.inner.hidden=false;w.toggle.setAttribute('aria-expanded','true');w.toggle.textContent='Recolher · '+w.label;break;}}
window.impulsoRevealPanel=revealPanel;
function apply(){
 const root=document.documentElement;root.dataset.theme=state.theme;root.dataset.density=state.density;root.dataset.motion=state.motion?'on':'off';
 for(const b of $('pref-themes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.theme===state.theme));
 $('pref-density').value=state.density;$('pref-motion').checked=state.motion;
 for(const input of $('pref-favorite-list').querySelectorAll('input'))input.checked=state.favorites.includes(input.value);
 const quick=$('favorite-links');quick.replaceChildren();$('favorite-panel').hidden=!state.favorites.length||document.documentElement.dataset.landing!=='true';
 for(const id of state.favorites){const [label,symbol]=favorites[id],a=el('a','favorite-link');a.href='#'+id;const icon=el('span','favorite-icon',symbol);icon.setAttribute('aria-hidden','true');a.append(icon,el('span','',label));quick.append(a);}
 for(const [id,w] of wrappers){const collapsed=state.collapsed.includes(id);w.inner.hidden=collapsed;w.toggle.setAttribute('aria-expanded',String(!collapsed));w.toggle.textContent=(collapsed?'Abrir · ':'Recolher · ')+w.label;}
 for(const input of $('pref-panel-list').querySelectorAll('input'))input.checked=state.collapsed.includes(input.value);
}
function buildChecks(parent,items,handler){for(const [id,label] of items){const labelEl=el('label','pref-check'),input=el('input','');input.type='checkbox';input.value=id;input.addEventListener('change',()=>handler(input));labelEl.append(input,el('span','',label));parent.append(labelEl);}}
buildChecks($('pref-favorite-list'),Object.entries(favorites).map(([k,v])=>[k,v[0]]),input=>{
 const list=input.checked?[...state.favorites,input.value]:state.favorites.filter(x=>x!==input.value);
 if(list.length>6){input.checked=false;report('Escolha até seis favoritos.',true);return;}if(!save({...state,favorites:list}))input.checked=state.favorites.includes(input.value);
});
buildChecks($('pref-panel-list'),Object.entries(panels),input=>{const list=input.checked?[...state.collapsed,input.value]:state.collapsed.filter(x=>x!==input.value);if(!save({...state,collapsed:list}))input.checked=state.collapsed.includes(input.value);});
$('pref-themes').addEventListener('click',e=>{const b=e.target.closest('button[data-theme]');if(b)save({...state,theme:b.dataset.theme});});
$('pref-density').addEventListener('change',e=>{if(!save({...state,density:e.target.value}))apply();});
$('pref-motion').addEventListener('change',e=>{if(!save({...state,motion:e.target.checked}))apply();});
$('pref-reset').addEventListener('click',()=>{if(confirm('Restaurar apenas as preferências visuais e de navegação? Seus registros não serão alterados.'))save(defaults());});
document.addEventListener('impulso:view-changed',()=>{$('favorite-panel').hidden=!state.favorites.length||document.documentElement.dataset.landing!=='true';});
window.impulsoPreferencesSnapshot=()=>JSON.parse(JSON.stringify(state));window.impulsoPreferencesValidate=validate;
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=validate(JSON.parse(e.newValue||'null'));ok=true;apply();}catch{ok=false;report('Falha ao ler preferências.',true);}});
apply();if(!ok)report('Não foi possível ler preferências anteriores.',true);
})();