(() => {
  'use strict';
  const key = 'impulso-routine-v1';
  const $ = id => document.getElementById(id);
  const dateKey = (offset = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  };
  const validDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
  let items = [];
  let readable = true;
  try {
    const raw = JSON.parse(window.impulsoStorage.read(key) || '[]');
    if (!Array.isArray(raw)) throw Error('invalid');
    items = raw.filter(x => x && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.days))
      .map(x => ({id:x.id,name:x.name,days:[...new Set(x.days.filter(validDay))]}));
  } catch { readable = false;window.impulsoStorage.invalid(key); }
  const report = msg => { $('routine-status').textContent = msg; };
  function save() {
    if (!readable) { report('Armazenamento indisponível. Faça um backup antes de fechar.'); return false; }
    try { window.impulsoStorage.write(key, JSON.stringify(items),true); document.dispatchEvent(new Event("impulso:data-changed")); return true; }
    catch { document.dispatchEvent(new Event('impulso:data-changed'));report('Não foi possível salvar a rotina. Exporte seu progresso.'); return false; }
  }
  const create = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  let shownDay;
  function render() {
    shownDay = dateKey();
    const list = $('routine-list');
    list.replaceChildren();
    $('routine-empty').hidden = items.length > 0;
    const done = items.filter(x => x.days.includes(shownDay)).length;
    $('routine-count').textContent = done + ' de ' + items.length + ' hoje';
    $('routine-progress').max = Math.max(1, items.length);
    $('routine-progress').value = done;
    for (const item of items) {
      const row = create('li', '', 'routine-item');
      const label = create('label', '', 'routine-label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = item.days.includes(shownDay);
      check.addEventListener('change', () => {
        const today = dateKey(), before = window.impulsoStatusXP?.();
        const completed = check.checked;
        item.days = check.checked ? [...new Set([...item.days, today])] : item.days.filter(d => d !== today);
        report(check.checked ? 'Hábito concluído hoje.' : 'Hábito desmarcado.');
        const saved=save(); render();
        window.impulsoHabitNotice?.(completed,saved,before);
        [...list.children].find(n => n.dataset.id === item.id)?.querySelector('input')?.focus();
      });
      label.append(check, create('span',item.name));
      const history = create('div', '', 'routine-history');
      history.setAttribute('aria-label','Últimos sete dias');
      for (let i=-6;i<=0;i++) {
        const day = dateKey(i), complete = item.days.includes(day);
        const dot = create('span', complete ? '✓' : '·', complete ? 'routine-day done' : 'routine-day');
        dot.title = day + (complete ? ' — concluído' : ' — pendente');
        dot.setAttribute('aria-label',dot.title);
        history.append(dot);
      }
      const remove = create('button', 'Excluir', 'button button-ghost');
      remove.type = 'button';
      remove.setAttribute('aria-label','Excluir hábito ' + item.name);
      remove.addEventListener('click', () => {
        if (!confirm('Excluir este hábito e seu histórico?')) return;
        items = items.filter(x => x.id !== item.id); save(); render();
        $('routine-name').focus();
      });
      row.dataset.id = item.id;
      row.append(label,history,remove);
      list.append(row);
    }
  }
  $('routine-form').addEventListener('submit', event => {
    event.preventDefault();
    const input = $('routine-name'), name = input.value.trim();
    if (!name) return;
    if (items.length >= 30) { report('Limite de 30 hábitos.'); return; }
    if (items.some(x => x.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) { report('Esse hábito já existe.'); return; }
    items.push({id: crypto.randomUUID?.() || Date.now() + '-' + Math.random(), name, days:[]});
    input.value = ''; report('Hábito adicionado.'); save(); render(); input.focus();
  });
  window.impulsoRoutineSnapshot = () => JSON.parse(JSON.stringify(items));
  window.addEventListener('storage', event => {
    if (event.key !== key || window.impulsoStorage.hasPending(key)) return;
    try { const next=JSON.parse(event.newValue || '[]'); if(Array.isArray(next)){items=next; render();} } catch {}
  });
  const refresh = () => { if (shownDay !== dateKey()) render(); };
  window.addEventListener('focus',refresh);
  window.impulsoClock.every(refresh,30000);
  render();
  if(!readable) report('Não foi possível ler a rotina salva. Os dados existentes não serão sobrescritos.');
})();
