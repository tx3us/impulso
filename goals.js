(() => {
  'use strict';

  const storageKey = 'impulso-goals-v1';
  const byId = (id) => document.getElementById(id);
  const ui = {
    form: byId('goals-form'),
    formTitle: byId('goals-form-title'),
    name: byId('goal-name'),
    target: byId('goal-target'),
    unit: byId('goal-unit'),
    deadline: byId('goal-deadline'),
    next: byId('goal-next'),
    submit: byId('goal-submit'),
    cancel: byId('goal-cancel'),
    list: byId('goal-list'),
    empty: byId('goals-empty'),
    status: byId('goal-status'),
    select: byId('goal-select'),
    chart: byId('goal-chart'),
    chartEmpty: byId('goal-chart-empty'),
    chartSummary: byId('goal-chart-summary'),
    recordForm: byId('goal-record-form'),
    recordValue: byId('goal-value'),
    recordHelp: byId('goal-record-help'),
    periods: [...byId('goal-period').querySelectorAll('[data-goal-days]')],
  };

  const numberFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 12 });
  const scientificFormat = new Intl.NumberFormat('pt-BR', { notation: 'scientific', maximumFractionDigits: 4 });
  const shortDateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
  const fullDateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' });
  const deadlineFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

  let storageReadable = true;
  let storageWritable = true;
  let state = load();
  let editingId = null;
  let confirmDeleteId = null;
  let renderedDay = dayKey(new Date());

  function dayKey(date) {
    const year = String(date.getFullYear()).padStart(4, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function dateForKey(key) {
    return new Date(key + 'T12:00:00');
  }

  function validDateKey(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
    const date = dateForKey(key);
    return Number.isFinite(date.valueOf()) && dayKey(date) === key;
  }

  function read(raw) {
    let source;
    try {
      source = JSON.parse(raw);
    } catch {
      throw Error("Metas inválidas.");
    }

    if(raw && (!source || !Array.isArray(source.goals)))throw Error("Metas incompletas.");
    const goals = [];
    const seen = new Set();
    for (const item of Array.isArray(source?.goals) ? source.goals : []) {
      if (typeof item?.id !== 'string' || seen.has(item.id) || typeof item.name !== 'string' || !item.name.trim() ||
          typeof item.unit !== 'string' || !item.unit.trim() || !Number.isFinite(item.target) || item.target <= 0) continue;
      const records = new Map();
      for (const record of Array.isArray(item.records) ? item.records : []) {
        if (validDateKey(record?.date) && Number.isFinite(record.value) && record.value >= 0) {
          records.set(record.date, record.value);
        }
      }
      goals.push({
        id: item.id,
        name: item.name,
        target: item.target,
        unit: item.unit,
        deadline: validDateKey(item.deadline) ? item.deadline : '',
        next: typeof item.next === 'string' ? item.next : '',
        records: [...records].map(([date, value]) => ({ date, value })).sort(compareRecords),
      });
      seen.add(item.id);
    }
    return {
      goals,
      selectedId: seen.has(source?.selectedId) ? source.selectedId : goals[0]?.id ?? null,
      range: source?.range === 30 ? 30 : 7,
    };
  }

  function load() {
    try {
      return read(window.impulsoStorage.read(storageKey));
    } catch {
      storageReadable = false;window.impulsoStorage.invalid(storageKey);
      return read(null);
    }
  }

  function persist() {
    if(!storageReadable)return;
    try {
      window.impulsoStorage.write(storageKey, JSON.stringify(state),true);document.dispatchEvent(new Event("impulso:data-changed"));
      storageReadable = true;
      storageWritable = true;
    } catch {
      storageWritable = false;document.dispatchEvent(new Event("impulso:data-changed"));
    }
  }

  function report(message) {
    ui.status.textContent = storageWritable && storageReadable
      ? message
      : (message ? message + ' ' : '') + 'O navegador não conseguiu salvar as metas. Os dados ficam disponíveis nesta aba.';
  }

  function compareRecords(a, b) {
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  }

  function selectedGoal() {
    return state.goals.find((goal) => goal.id === state.selectedId);
  }

  function latestValue(goal) {
    return goal.records.at(-1)?.value ?? 0;
  }

  function formatNumber(value) {
    if (value !== 0 && (Math.abs(value) < 1e-9 || Math.abs(value) >= 1e10)) {
      return scientificFormat.format(value);
    }
    return numberFormat.format(value);
  }

  function amount(value, unit) {
    return unit === 'R$' || unit.toUpperCase() === 'BRL'
      ? 'R$ ' + formatNumber(value)
      : formatNumber(value) + ' ' + unit;
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function action(label, role, goal, handler) {
    const button = node('button', 'task-action', label);
    button.type = 'button';
    button.dataset.action = role;
    button.setAttribute('aria-label', label + ' — ' + goal.name);
    button.addEventListener('click', handler);
    return button;
  }

  function renderGoal(goal) {
    const current = latestValue(goal);
    const complete = current >= goal.target;
    const row = node('li', 'goal-item');
    row.dataset.goalId = goal.id;
    row.classList.toggle('is-complete', complete);
    const name = node('h3', 'goal-item-title', goal.name);
    const meta = node('p', 'goal-card-meta', amount(current, goal.unit) + ' de ' + amount(goal.target, goal.unit));
    const progress = node('progress', 'goal-progress');
    progress.max = goal.target;
    progress.value = Math.min(current, goal.target);
    progress.setAttribute('aria-label', 'Progresso de ' + goal.name);
    row.append(name, meta, progress);
    if (complete) row.append(node('p', 'goal-card-meta', 'Meta alcançada'));
    if (goal.deadline) {
      const expired = !complete && goal.deadline < renderedDay;
      const deadlineLabel = expired ? 'Prazo encerrado em ' : 'Prazo até ';
      row.append(node('p', 'goal-card-meta', deadlineLabel + deadlineFormat.format(dateForKey(goal.deadline))));
    }
    if (goal.next) row.append(node('p', 'goal-step', 'Próximo passo: ' + goal.next));

    const controls = node('div', 'goal-actions');
    if (confirmDeleteId === goal.id) {
      row.append(node('p', 'goal-card-meta', 'Excluir esta meta e o histórico de progresso?'));
      controls.append(
        action('Confirmar exclusão', 'delete-confirm', goal, () => deleteGoal(goal.id)),
        action('Cancelar exclusão', 'delete-cancel', goal, () => setDeleteConfirmation(null, goal.id)),
      );
    } else {
      const show = action('Ver evolução', 'view', goal, () => {
        setSelected(goal.id);
        ui.recordValue.focus();
      });
      show.setAttribute('aria-pressed', String(state.selectedId === goal.id));
      controls.append(
        show,
        action('Editar', 'edit', goal, () => editGoal(goal.id)),
        action('Excluir', 'delete', goal, () => setDeleteConfirmation(goal.id, goal.id)),
      );
      if (goal.next && !complete) {
        const planStep = action('Planejar passo', 'plan-step', goal, () => {
          document.dispatchEvent(new CustomEvent('impulso:plan-goal-step', {
            detail: { title: goal.name, step: goal.next },
          }));
        });
        controls.prepend(planStep);
      }
    }
    row.append(controls);
    return row;
  }

  function renderList() {
    ui.empty.hidden = state.goals.length > 0;
    ui.list.hidden = state.goals.length === 0;
    ui.list.replaceChildren(...state.goals.map(renderGoal));
  }

  function chartPoints(goal, range) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - range + 1);
    const points = [];
    let recordIndex = 0;
    let value = 0;
    for (let index = 0; index < range; index += 1) {
      const key = dayKey(date);
      while (recordIndex < goal.records.length && goal.records[recordIndex].date <= key) {
        value = goal.records[recordIndex].value;
        recordIndex += 1;
      }
      points.push({ date: new Date(date), key, value });
      date.setDate(date.getDate() + 1);
    }
    return points;
  }

  function chartBar(point, max, showDetails, goal) {
    const bar = node('li', 'goal-chart-day');
    const isToday = point.key === renderedDay;
    bar.classList.toggle('is-today', isToday);
    const exact = fullDateFormat.format(point.date) + ', ' + amount(point.value, goal.unit);
    bar.title = exact;
    const count = node('span', 'goal-chart-count', showDetails ? formatNumber(point.value) : '');
    count.setAttribute('aria-hidden', 'true');
    const track = node('span', 'goal-chart-track');
    track.setAttribute('aria-hidden', 'true');
    const fill = node('span', 'goal-chart-fill');
    fill.style.setProperty('--goal-ratio', (point.value / max * 100) + '%');
    track.append(fill);
    const label = node('span', 'goal-chart-label', showDetails ? shortDateFormat.format(point.date) : '');
    label.setAttribute('aria-hidden', 'true');
    bar.append(node('span', 'sr-only', exact), count, track, label);
    return bar;
  }

  function renderChart({ syncRecord = true } = {}) {
    const goal = selectedGoal();
    ui.select.replaceChildren(...state.goals.map((item) => {
      const option = node('option', '', item.name);
      option.value = item.id;
      return option;
    }));
    ui.select.disabled = !goal;
    ui.recordForm.hidden = !goal;
    ui.periods.forEach((button) => {
      button.disabled = !goal;
      button.setAttribute('aria-pressed', String(Number(button.dataset.goalDays) === state.range));
    });
    if (!goal) {
      ui.select.append(node('option', '', 'Escolha uma meta'));
      ui.chart.replaceChildren();
      ui.chart.hidden = true;
      ui.chartEmpty.hidden = false;
      ui.chartEmpty.textContent = 'Crie uma meta para acompanhar sua evolução.';
      ui.chartSummary.textContent = '';
      return;
    }

    ui.select.value = goal.id;
    const current = latestValue(goal);
    const todayRecord = goal.records.find((record) => record.date === renderedDay);
    if (syncRecord) {
      ui.recordValue.value = todayRecord ? String(todayRecord.value) : '';
      ui.recordValue.placeholder = String(current);
      ui.recordValue.setCustomValidity('');
    }
    ui.recordHelp.textContent = todayRecord
      ? 'Um novo registro substitui o total de hoje.'
      : 'Informe o total acumulado até hoje.';
    ui.chartEmpty.hidden = goal.records.length > 0;
    ui.chartEmpty.textContent = 'Registre seu primeiro total para montar o gráfico.';
    ui.chart.hidden = goal.records.length === 0;

    const points = chartPoints(goal, state.range);
    const max = Math.max(0, ...points.map((point) => point.value)) || 1;
    ui.chart.dataset.days = String(state.range);
    ui.chart.style.setProperty('--goal-days', String(state.range));
    ui.chart.replaceChildren(...points.map((point, index) => {
      const showDetails = state.range === 7 || [0, 9, 19, 29].includes(index);
      return chartBar(point, max, showDetails, goal);
    }));
    if (goal.records.length === 0) {
      ui.chartSummary.textContent = 'Alvo de ' + amount(goal.target, goal.unit) + '.';
      return;
    }

    const delta = points.at(-1).value - points[0].value;
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
    ui.chartSummary.textContent = 'Total atual de ' + amount(current, goal.unit) + ' de ' + amount(goal.target, goal.unit) +
      '. Variação de ' + sign + amount(Math.abs(delta), goal.unit) + ' entre o primeiro e o último dia exibido.';
  }

  function render(options) {
    renderedDay = dayKey(new Date());
    renderList();
    renderChart(options);
  }

  function focusAction(id, actionName) {
    const row = [...ui.list.children].find((child) => child.dataset.goalId === id);
    (row?.querySelector('[data-action="' + actionName + '"]') ?? ui.name).focus();
  }

  function resetForm() {
    ui.form.reset();
    ui.name.setCustomValidity('');
    ui.unit.setCustomValidity('');
    ui.target.setCustomValidity('');
    ui.formTitle.textContent = 'Nova meta';
    ui.submit.textContent = 'Criar meta';
    ui.cancel.hidden = true;
    editingId = null;
  }

  function editGoal(id) {
    const goal = state.goals.find((item) => item.id === id);
    if (!goal) return;
    resetForm();
    editingId = goal.id;
    ui.formTitle.textContent = 'Editar meta';
    ui.name.value = goal.name;
    ui.target.value = String(goal.target);
    ui.unit.value = goal.unit;
    ui.deadline.value = goal.deadline;
    ui.next.value = goal.next;
    ui.submit.textContent = 'Salvar meta';
    ui.cancel.hidden = false;
    ui.name.focus();
  }

  function createId() {
    return window.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2);
  }

  function saveGoal(event) {
    event.preventDefault();
    const name = ui.name.value.trim();
    const unit = ui.unit.value.trim();
    const target = ui.target.valueAsNumber;
    for (const [input, invalid, message] of [
      [ui.name, !name, 'Dê um nome para sua meta.'],
      [ui.target, !Number.isFinite(target) || target <= 0, 'Escolha um alvo maior que zero.'],
      [ui.unit, !unit, 'Indique a unidade da meta.'],
    ]) {
      input.setCustomValidity(invalid ? message : '');
      if (invalid) {
        input.reportValidity();
        return;
      }
    }
    const existing = state.goals.find((goal) => goal.id === editingId);
    const goal = {
      id: existing?.id ?? createId(),
      name,
      target,
      unit,
      deadline: ui.deadline.value,
      next: ui.next.value.trim(),
      records: existing?.records ?? [],
    };
    if (existing) {
      state.goals[state.goals.indexOf(existing)] = goal;
    } else {
      state.goals.unshift(goal);
    }
    state.selectedId = goal.id;
    confirmDeleteId = null;
    resetForm();
    persist();
    render();
    report(existing ? 'Meta atualizada.' : 'Meta criada. Registre o primeiro avanço quando quiser.');
    if (existing) focusAction(goal.id, 'edit');
    else ui.recordValue.focus();
  }

  function setSelected(id) {
    if (!state.goals.some((goal) => goal.id === id)) return;
    state.selectedId = id;
    persist();
    render();
  }

  function setDeleteConfirmation(deleteId, focusId) {
    confirmDeleteId = deleteId;
    renderList();
    focusAction(focusId, deleteId ? 'delete-confirm' : 'delete');
  }

  function deleteGoal(id) {
    if (confirmDeleteId !== id) return;
    state.goals = state.goals.filter((goal) => goal.id !== id);
    if (editingId === id) resetForm();
    if (state.selectedId === id) state.selectedId = state.goals[0]?.id ?? null;
    confirmDeleteId = null;
    persist();
    render();
    report('Meta e histórico excluídos.');
    if (state.selectedId) focusAction(state.selectedId, 'view');
    else ui.name.focus();
  }

  function recordProgress(event) {
    event.preventDefault();
    const goal = selectedGoal();
    if (!goal) return;
    const value = ui.recordValue.valueAsNumber;
    if (!Number.isFinite(value) || value < 0) {
      ui.recordValue.setCustomValidity('Informe um total igual ou maior que zero.');
      ui.recordValue.reportValidity();
      return;
    }

    const today = dayKey(new Date());
    const oldIndex = goal.records.findIndex((record) => record.date === today);
    const wasComplete = latestValue(goal) >= goal.target;
    if (oldIndex >= 0) goal.records[oldIndex].value = value;
    else goal.records.push({ date: today, value });
    goal.records.sort(compareRecords);
    persist();
    render();
    report(!wasComplete && latestValue(goal) >= goal.target ? 'Meta alcançada.' : 'Progresso registrado.');
  }

  ui.form.addEventListener('submit', saveGoal);
  for (const input of [ui.name, ui.target, ui.unit, ui.recordValue]) {
    input.addEventListener('input', () => input.setCustomValidity(''));
  }
  ui.cancel.addEventListener('click', () => {
    const id = editingId;
    resetForm();
    focusAction(id, 'edit');
  });
  ui.select.addEventListener('change', () => setSelected(ui.select.value));
  ui.recordForm.addEventListener('submit', recordProgress);
  ui.periods.forEach((button) => button.addEventListener('click', () => {
    state.range = Number(button.dataset.goalDays);
    persist();
    renderChart({ syncRecord: false });
  }));
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey) return;
    if(window.impulsoStorage.hasPending(storageKey))return;try{state=read(event.newValue);}catch{storageReadable=false;window.impulsoStorage.invalid(storageKey);return;}
    if (editingId && !state.goals.some((goal) => goal.id === editingId)) resetForm();
    confirmDeleteId = null;
    render();
  });
  function refreshDay() {
    if (renderedDay !== dayKey(new Date())) render();
  }
  window.addEventListener('focus', refreshDay);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshDay();
  });

  window.impulsoGoalSnapshot = () => JSON.parse(JSON.stringify(state));
  render();
  if (!storageReadable) report('');
})();
