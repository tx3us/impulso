'use strict';

const storageKey = 'impulso-v1';
const millisecondsPerMinute = 60_000;
const breakMinutes = 5;
const focusDurations = [15, 25, 45];
const maxPriorities = 3;
const taskXp = 25;
const focusXp = 15;
const levelXp = window.impulsoRanks.step;
const ranks = window.impulsoRanks.tiers;

const element = (id) => document.getElementById(id);
const ui = {
  date: element('today-date'),
  level: element('level-number'),
  xp: element('xp-current'),
  xpBar: element('xp-bar'),
  progressCaption: element('progress-caption'),
  rankLabel: element('rank-label'),
  rankNote: element('rank-note'),
  streak: element('streak-number'),
  weeklyBars: element('weekly-bars'),
  dailyProgressText: element('daily-progress-text'),
  dailyProgress: element('daily-progress'),
  dailyPlan: element('daily-plan'),
  dailyMission: element('daily-mission'),
  dailyFocus: element('daily-focus'),
  nextMissionName: element('next-mission-name'),
  nextMissionStep: element('next-mission-step'),
  nextMissionAction: element('next-mission-action'),
  priorities: element('priority-list'),
  priorityCount: element('priority-count'),
  priorityEmpty: element('priority-empty'),
  form: element('task-form'),
  formHeading: element('task-form-heading'),
  title: element('task-title'),
  nextStep: element('task-next'),
  taskPriority: element('task-priority'),
  taskSubmit: element('task-submit'),
  taskCancel: element('task-cancel'),
  filters: [...element('task-filters').querySelectorAll('[data-filter]')],
  tasks: element('task-list'),
  taskEmpty: element('task-empty'),
  taskEmptyTitle: element('task-empty-title'),
  taskEmptyText: element('task-empty-text'),
  doneToday: element('done-today'),
  focusToday: element('focus-today'),
  focusTask: element('focus-task'),
  timerDisplay: element('timer-display'),
  timerMode: element('timer-mode'),
  timerStatus: element('timer-status'),
  timerToggle: element('timer-toggle'),
  timerReset: element('timer-reset'),
  durations: [...element('timer-options').querySelectorAll('[data-minutes]')],
  timerBreak: element('timer-break'),
  notice: element('notice'),
  noticeText: element('notice-text'),
  noticeUndo: element('notice-undo'),
  noticeDismiss: element('notice-dismiss'),
};

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const weekdayFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });

let storageAvailable = true;
let state = loadState();
let currentDay = localDateKey();
let filter = 'open';
let editingId = null;
let undoNotice = null;
let noticeTimeout, noticeRevision = 0;

function localDateKey(time = Date.now()) {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

function defaultTimer(focusMinutes = 25, mode = 'focus', taskId = null) {
  const duration = mode === 'break' ? breakMinutes : focusMinutes;
  return { mode, focusMinutes, remaining: duration * millisecondsPerMinute, endAt: null, taskId };
}

function readState(raw) {
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    throw Error("Dados de missões inválidos.");
  }
  if(raw && (!data || !Array.isArray(data.tasks) || !Array.isArray(data.sessions) || !data.timer)) throw Error("Dados de missões incompletos.");
  const tasks = Array.isArray(data?.tasks)
    ? data.tasks.filter((task) => typeof task?.id === 'string' && typeof task.title === 'string')
    : [];
  const sessions = Array.isArray(data?.sessions)
    ? data.sessions.filter((session) => typeof session?.id === 'string' && Number.isFinite(session.finishedAt))
    : [];
  const storedTimer = data?.timer;
  const focusMinutes = focusDurations.includes(storedTimer?.focusMinutes) ? storedTimer.focusMinutes : 25;
  const mode = storedTimer?.mode === 'break' ? 'break' : 'focus';
  const taskId = tasks.some((task) => task.id === storedTimer?.taskId) ? storedTimer.taskId : null;
  const timer = defaultTimer(focusMinutes, mode, taskId);
  if (Number.isFinite(storedTimer?.remaining) && storedTimer.remaining > 0) {
    timer.remaining = Math.min(timer.remaining, storedTimer.remaining);
  }
  if (Number.isFinite(storedTimer?.endAt)) {
    timer.endAt = storedTimer.endAt;
  }
  return { tasks, sessions, timer };
}

function loadState() {
  try {
    return readState(window.impulsoStorage.read(storageKey));
  } catch {
    storageAvailable = false;window.impulsoStorage.invalid(storageKey);
    return readState(null);
  }
}

function persist() {
  if (!storageAvailable) { showNotice('Armazenamento indisponível. Registro ainda não salvo.'); return false; }
  try {
    window.impulsoStorage.write(storageKey, JSON.stringify(state),true);
    document.dispatchEvent(new Event("impulso:data-changed"));
    return true;
  } catch {
    document.dispatchEvent(new Event("impulso:data-changed"));
    showNotice('O navegador não conseguiu salvar as alterações. Elas continuam disponíveis nesta aba.');
    return false;
  }
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function makeAction(label, onClick, action) {
  const button = make('button', 'task-action', label);
  button.type = 'button';
  if (action) button.dataset.action = action;
  button.addEventListener('click', onClick);
  return button;
}

function showNotice(message, undo = null) {
  window.clearTimeout(noticeTimeout);
  noticeRevision++;
  delete ui.notice.dataset.reward;
  element('notice-reward').hidden = true;
  undoNotice = undo;
  ui.noticeText.textContent = message;
  ui.noticeUndo.hidden = !undo;
  ui.notice.hidden = false;
  noticeTimeout = window.setTimeout(hideNotice, undo ? 12_000 : 7_000);
}

function hideNotice() {
  window.clearTimeout(noticeTimeout);
  noticeRevision++;
  undoNotice = null;
  ui.notice.hidden = true;
}

function rewardNotice(kind, before, expected) {
  if (document.hidden || !window.impulsoStatusXP || !Number.isFinite(before) || expected <= 0) return;
  const revision = noticeRevision;
  queueMicrotask(() => {
    if (document.hidden || window.impulsoStorage.hasFault() || revision !== noticeRevision || (!ui.noticeUndo.hidden && !ui.notice.hidden)) return;
    const total = window.impulsoStatusXP();
    const gain = Math.min(expected, Math.max(0,total-before));
    if (!gain) return;
    const previous = window.impulsoRanks.fromXP(before), current = window.impulsoRanks.fromXP(total);
    const rankUp = current.tier.name !== previous.tier.name && current.level > previous.level;
    const levelUp = current.level > previous.level;
    const headline = rankUp ? 'Rank '+current.tier.name+' alcançado' : levelUp ? 'Nível '+current.level+' alcançado' : kind;
    const detail = '+'+gain+' XP · '+total+' XP total';
    if (element('focus-immersive-dialog').open) {
      setTimerStatus(headline+' · '+detail);
      return;
    }
    showNotice(headline+' · '+detail);
    ui.notice.dataset.reward = rankUp ? 'rank' : levelUp ? 'level' : 'xp';
    const mark=element('notice-reward');
    mark.textContent=rankUp?current.tier.name:levelUp?'↑':'+';
    mark.hidden=false;
  });
}
window.impulsoRewardNotice=rewardNotice;
window.impulsoHabitNotice=(completed,saved,before)=>{
  if(!ui.notice.hidden&&!ui.noticeUndo.hidden)return;
  showNotice(!saved?'Não foi possível salvar o hábito.':completed?'Hábito concluído hoje.':'Hábito desmarcado.');
  if(saved&&completed)rewardNotice('Hábito concluído',before,8);
};
function prioritiesFor(day) {
  return state.tasks.filter((task) => task.priorityDate === day);
}

function shiftedDate(date, offset) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12);
}

function activityByDay(completed, sessions) {
  const counts = new Map();
  for (const time of [...completed.map((task) => task.completedAt), ...sessions.map((session) => session.finishedAt)]) {
    const day = localDateKey(time);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return counts;
}

function renderRank(level) {
  const upcomingIndex = ranks.findIndex((rank) => rank.level > level);
  const currentRank = upcomingIndex === -1 ? ranks[ranks.length - 1] : ranks[upcomingIndex - 1];
  ui.rankLabel.textContent = 'Rank ' + currentRank.name;
  if (upcomingIndex === -1) {
    ui.rankNote.textContent = 'Patente máxima alcançada.';
    return;
  }
  const nextRank = ranks[upcomingIndex];
  ui.rankNote.textContent = 'Próxima patente: ' + nextRank.name + ' no nível ' + nextRank.level;
}

function renderStreak(dayCounts, today) {
  let dayOffset = dayCounts.has(currentDay) ? 0 : -1;
  let streak = 0;
  while (dayCounts.has(localDateKey(shiftedDate(today, dayOffset)))) {
    streak += 1;
    dayOffset -= 1;
  }
  ui.streak.textContent = String(streak);
}

function renderWeeklyBars(dayCounts, today) {
  const days = Array.from({ length: 7 }, (_, index) => shiftedDate(today, index - 6));
  const counts = days.map((day) => dayCounts.get(localDateKey(day)) ?? 0);
  const scale = Math.max(1, ...counts);
  ui.weeklyBars.replaceChildren(...days.map((day, index) => {
    const count = counts[index];
    const item = make('li', 'week-day');
    const isToday = index === days.length - 1;
    item.classList.toggle('is-today', isToday);
    if (isToday) item.setAttribute('aria-current', 'date');

    const label = make('span', 'week-label', weekdayFormatter.format(day).replace('.', ''));
    label.setAttribute('aria-hidden', 'true');
    const description = dateFormatter.format(day) + ', ' + count + (count === 1 ? ' atividade' : ' atividades');
    const track = make('span', 'week-track');
    track.setAttribute('aria-hidden', 'true');
    const bar = make('span', 'week-fill');
    bar.style.setProperty('--activity-ratio', (count / scale * 100) + '%');
    track.append(bar);

    if (count > 0) {
      const value = make('span', 'week-count', String(count));
      value.setAttribute('aria-hidden', 'true');
      item.append(value);
    }
    item.append(track, label, make('span', 'sr-only', description));
    return item;
  }));
}

function renderDailyGoals(doneToday, focusToday) {
  const objectives = [
    { item: ui.dailyPlan, complete: prioritiesFor(currentDay).length > 0 },
    { item: ui.dailyMission, complete: doneToday > 0 },
    { item: ui.dailyFocus, complete: focusToday > 0 },
  ];
  const completion = objectives.filter((objective) => objective.complete).length;
  ui.dailyProgress.max = objectives.length;
  ui.dailyProgress.value = completion;
  ui.dailyProgressText.textContent = completion + ' / ' + objectives.length;
  for (const { item, complete } of objectives) {
    item.classList.toggle('is-complete', complete);
    const icon = item.querySelector('.daily-check');
    icon.textContent = complete ? '✓' : '○';
    icon.setAttribute('aria-hidden', 'true');
    let status = item.querySelector('.daily-status');
    if (!status) {
      status = make('span', 'daily-status sr-only');
      item.append(status);
    }
    status.textContent = complete ? 'Concluído.' : 'Pendente.';
  }
}

function renderProgress() {
  const completed = state.tasks.filter((task) => Number.isFinite(task.completedAt));
  const xp = window.impulsoStatusXP?.() ?? (completed.length * taskXp + state.sessions.length * focusXp);
  const levelProgress = xp % levelXp;
  const level = 1 + Math.floor(xp / levelXp);
  ui.level.textContent = String(level);
  ui.xp.textContent = levelProgress + ' / ' + levelXp + ' XP';
  ui.xpBar.max = levelXp;
  ui.xpBar.value = levelProgress;
  ui.progressCaption.textContent = 'Faltam ' + (levelXp - levelProgress) + ' XP para o próximo nível.';
  const doneToday = completed.filter((task) => localDateKey(task.completedAt) === currentDay).length;
  const focusToday = state.sessions.filter((session) => localDateKey(session.finishedAt) === currentDay).length;
  ui.doneToday.textContent = String(doneToday);
  ui.focusToday.textContent = String(focusToday);
  renderRank(level);
  renderDailyGoals(doneToday, focusToday);
  const today = new Date();
  const dayCounts = activityByDay(completed, state.sessions);
  renderStreak(dayCounts, today);
  renderWeeklyBars(dayCounts, today);
}

function suggestMission(day = localDateKey()) {
  const open = state.tasks.filter((task) => !task.completedAt);
  open.sort((left, right) =>
    Number(right.priorityDate === day) - Number(left.priorityDate === day) ||
    Number(right.quadrant==='do') - Number(left.quadrant==='do') ||
    Number(Boolean(right.nextStep)) - Number(Boolean(left.nextStep)) ||
    right.createdAt - left.createdAt
  );
  return open[0];
}

function renderNextMission() {
  const mission = suggestMission(currentDay);
  ui.nextMissionName.textContent = mission?.title ?? 'Sua próxima missão começa aqui';
  ui.nextMissionStep.textContent = mission?.nextStep || (mission
    ? 'Comece com um passo pequeno e concreto para avançar nesta missão.'
    : 'Crie uma missão e escreva a primeira ação que você consegue fazer.');
  ui.nextMissionAction.textContent = mission ? 'Preparar foco' : 'Criar missão';
  ui.nextMissionAction.setAttribute('href', mission ? '#foco' : '#task-title');
}

function renderPriorities() {
  const priorities = prioritiesFor(currentDay);
  ui.priorityCount.textContent = priorities.length + ' / ' + maxPriorities;
  ui.priorityEmpty.hidden = priorities.length !== 0;
  ui.priorities.hidden = priorities.length === 0;
  ui.priorities.replaceChildren(...priorities.map((task) => {
    const item = make('li', 'priority-item');
    item.classList.toggle('is-done', Boolean(task.completedAt));
    const copy = make('div', 'priority-copy');
    copy.append(make('strong', 'task-title', task.title));
    if (task.nextStep) copy.append(make('span', 'task-next', task.nextStep));
    item.append(copy);
    if (task.completedAt) {
      item.append(make('span', 'priority-state', 'Concluída'));
    } else {
      const focus = makeAction('Preparar foco', () => prepareFocus(task));
      focus.setAttribute('aria-label', 'Preparar foco em ' + task.title);
      item.append(focus);
    }
    return item;
  }));
}

const emptyTaskCopy = {
  open: ['Nenhuma missão aberta', 'Adicione uma missão e defina uma ação que você possa começar agora.'],
  all: ['Nenhuma missão por aqui', 'Use o formulário para criar sua primeira missão.'],
  done: ['Nenhuma missão concluída', 'As missões concluídas aparecerão aqui.'],
};

function renderTasks() {
  const visibleTasks = state.tasks.filter((task) => {
    if (filter === 'all') return true;
    return filter === 'done' ? Boolean(task.completedAt) : !task.completedAt;
  });
  visibleTasks.sort((a, b) =>
    Number(Boolean(a.completedAt)) - Number(Boolean(b.completedAt)) ||
    Number(b.priorityDate === currentDay) - Number(a.priorityDate === currentDay) ||
    (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt)
  );
  ui.taskEmpty.hidden = visibleTasks.length > 0;
  ui.tasks.hidden = visibleTasks.length === 0;
  ui.taskEmptyTitle.textContent = emptyTaskCopy[filter][0];
  ui.taskEmptyText.textContent = emptyTaskCopy[filter][1];
  ui.tasks.replaceChildren(...visibleTasks.map(renderTask));
  ui.filters.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  });
}

function renderTask(task) {
  const done = Boolean(task.completedAt);
  const priority = task.priorityDate === currentDay;
  const item = make('li', 'task-item');
  item.dataset.taskId = task.id;
  item.classList.toggle('is-done', done);

  const check = make('button', 'task-check', done ? '✓' : '');
  check.type = 'button';
  check.dataset.action = 'complete';
  check.setAttribute('aria-pressed', String(done));
  check.setAttribute('aria-label', (done ? 'Reabrir missão ' : 'Concluir missão ') + task.title);
  check.addEventListener('click', () => toggleCompleted(task.id));

  const copy = make('div', 'task-content');
  copy.append(make('strong', 'task-title', task.title));
  if (task.nextStep) copy.append(make('span', 'task-next', task.nextStep));

  const actions = make('div', 'task-actions');
  const pin = makeAction(priority ? 'Prioridade' : 'Priorizar', () => togglePriority(task.id), 'priority');
  pin.setAttribute('aria-pressed', String(priority));
  pin.setAttribute('aria-label', (priority ? 'Remover prioridade de ' : 'Priorizar hoje ') + task.title);
  const edit = makeAction('Editar', () => startEdit(task), 'edit');
  edit.setAttribute('aria-label', 'Editar missão ' + task.title);
  const remove = makeAction('Excluir', () => deleteTask(task.id), 'delete');
  remove.setAttribute('aria-label', 'Excluir missão ' + task.title);

  actions.append(pin, edit, remove);
  item.append(check, copy, actions);
  return item;
}

function renderFocusChoices() {
  const option = make('option', '', 'Sem missão selecionada');
  option.value = '';
  const candidates = state.tasks.filter((task) => !task.completedAt || task.id === state.timer.taskId);
  ui.focusTask.replaceChildren(option, ...candidates.map((task) => {
    const choice = make('option', '', task.title);
    choice.value = task.id;
    return choice;
  }));
  ui.focusTask.value = state.timer.taskId ?? '';
}

function renderBoard() {
  currentDay = localDateKey();
  ui.date.dateTime = currentDay;
  ui.date.textContent = dateFormatter.format(new Date());
  renderProgress();
  renderNextMission();
  renderPriorities();
  renderTasks();
  renderFocusChoices();
  renderTimer();
}

function resetForm() {
  ui.form.reset();
  element('task-quadrant').closest('details').open=false;
  ui.title.setCustomValidity('');
  editingId = null;
  ui.formHeading.textContent = 'Nova missão';
  ui.taskSubmit.textContent = 'Adicionar missão';
  ui.taskCancel.hidden = false;
  element('mission-editor').querySelector('summary').textContent='Nova missão';
  element('mission-editor').open=false;
}

function startEdit(task) {
  const editingCurrent = state.tasks.find((candidate) => candidate.id === task.id);
  if (!editingCurrent) return;
  if (editingId===task.id) { element('mission-editor').open=true; ui.title.focus(); return; }
  if (editingId || ui.title.value.trim() || ui.nextStep.value.trim() || ui.taskPriority.checked || element('task-quadrant').value!=='inbox' || element('task-due').value || element('task-estimate').value) {
    showNotice('Salve ou cancele o rascunho antes de editar outra missão.');
    element('mission-editor').open=true; ui.title.focus(); return;
  }
  editingId = task.id;
  element('mission-editor').querySelector('summary').textContent='Editar missão';
  ui.title.setCustomValidity('');
  ui.title.value = editingCurrent.title;
  ui.nextStep.value = editingCurrent.nextStep ?? '';
  ui.taskPriority.checked = editingCurrent.priorityDate === localDateKey();
  element('task-quadrant').value = editingCurrent.quadrant || 'inbox';
  element('task-due').value = editingCurrent.due || '';
  element('task-estimate').value = editingCurrent.estimate || '';
  if(editingCurrent.quadrant && editingCurrent.quadrant!=='inbox' || editingCurrent.due || editingCurrent.estimate) element('task-quadrant').closest('details').open=true;
  ui.formHeading.textContent = 'Editar missão';
  ui.taskSubmit.textContent = 'Salvar missão';
  ui.taskCancel.hidden = false;
  element('mission-editor').open=true; ui.title.focus();
}

function returnToTaskAction(id, action) {
  const row = [...ui.tasks.children].find((item) => item.dataset.taskId === id);
  const fallback = ui.tasks.querySelector('[data-action="complete"]') ?? ui.title;
  const target=row?.querySelector('[data-action="' + action + '"]') ?? fallback;if(target===ui.title)element('mission-editor').open=true;target.focus();
}

function saveTask(event) {
  event.preventDefault();
  const title = ui.title.value.trim();
  if (!title) {
    ui.title.setCustomValidity('Escreva o nome da missão.');
    ui.title.reportValidity();
    return;
  }
  const day = localDateKey();
  const priority = ui.taskPriority.checked;
  if (priority && prioritiesFor(day).filter((task) => task.id !== editingId).length >= maxPriorities) {
    showNotice('Você já tem três prioridades hoje. Remova uma antes de escolher outra.');
    ui.taskPriority.focus();
    return;
  }
  const existingTask = state.tasks.find((task) => task.id === editingId);
  const task = {
    id: existingTask?.id ?? (window.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2)),
    title,
    nextStep: ui.nextStep.value.trim(),
    priorityDate: priority ? day : null,
    createdAt: existingTask?.createdAt ?? Date.now(),
    completedAt: existingTask?.completedAt ?? null,
    quadrant: element('task-quadrant').value,
    due: element('task-due').value,
    estimate: element('task-estimate').value ? element('task-estimate').valueAsNumber : null,
  };
  if (existingTask) {
    state.tasks[state.tasks.indexOf(existingTask)] = task;
  } else {
    state.tasks.unshift(task);
    if (filter === 'done') filter = 'open';
  }
  resetForm();
  renderBoard();
  showNotice(existingTask ? 'Missão atualizada.' : 'Missão adicionada.');
  persist();
  if (existingTask) returnToTaskAction(task.id, 'edit');
  else { window.impulsoNavigate?.("missoes", { scroll: false }); element('mission-editor').querySelector('summary').focus({preventScroll:true}); }
}

function toggleCompleted(id) {
  tick();
  const task = state.tasks.find((candidate) => candidate.id === id);
  if (!task) return;
  const before = window.impulsoStatusXP?.();
  task.completedAt = task.completedAt ? null : Date.now();
  if (task.completedAt && state.timer.taskId === id && !state.timer.endAt) state.timer.taskId = null;
  renderBoard();
  showNotice(task.completedAt ? 'Missão concluída.' : 'Missão reaberta.');
  if (persist() && task.completedAt) rewardNotice('Missão concluída', before, taskXp);
  returnToTaskAction(id, 'complete');
}

function togglePriority(id,returnFocus=true) {
  const task = state.tasks.find((candidate) => candidate.id === id);
  if (!task) return;
  const day = localDateKey();
  if (task.priorityDate !== day && prioritiesFor(day).length >= maxPriorities) {
    showNotice('Você já tem três prioridades hoje. Remova uma antes de escolher outra.');
    return;
  }
  task.priorityDate = task.priorityDate === day ? null : day;
  if (editingId === id) ui.taskPriority.checked = task.priorityDate === day;
  renderBoard();
  persist();
  if(returnFocus) returnToTaskAction(id, 'priority');
}

function deleteTask(id) {
  const index = state.tasks.findIndex((task) => task.id === id);
  if (index < 0) return;
  const [removed] = state.tasks.splice(index, 1);
  if (editingId === id) resetForm();
  if (state.timer.taskId === id) state.timer.taskId = null;
  renderBoard();
  showNotice('Missão excluída.', () => {
    const day = localDateKey();
    const priorityTaken = removed.priorityDate === day && prioritiesFor(day).length >= maxPriorities;
    if (priorityTaken) removed.priorityDate = null;
    state.tasks.splice(index, 0, removed);
    renderBoard();
    showNotice(priorityTaken ? 'Missão restaurada. As três prioridades de hoje já estão preenchidas.' : 'Missão restaurada.');
    persist();
    returnToTaskAction(id, 'delete');
  });
  persist();
  ui.noticeUndo.focus();
}

function timerDuration() {
  const minutes = state.timer.mode === 'break' ? breakMinutes : state.timer.focusMinutes;
  return minutes * millisecondsPerMinute;
}

let activeFocusClock=null;
function manageFocusClock(){
  const needed=state.timer.endAt!==null&&!document.hidden;
  if(needed&&activeFocusClock===null)activeFocusClock=setInterval(tick,500);
  else if(!needed&&activeFocusClock!==null){clearInterval(activeFocusClock);activeFocusClock=null;}
}
function renderTimer(now = Date.now()) {
  manageFocusClock();
  const { mode, remaining, endAt, focusMinutes } = state.timer;
  const running = endAt !== null;
  const isBreak = mode === 'break';
  const milliseconds = running ? Math.max(0, endAt - now) : remaining;
  const seconds = Math.ceil(milliseconds / 1000);
  const clock = [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
  if (ui.timerDisplay.textContent !== clock) ui.timerDisplay.textContent = clock;
  const modeLabel = isBreak ? 'Pausa' : 'Sessão de foco';
  if (ui.timerMode.textContent !== modeLabel) ui.timerMode.textContent = modeLabel;
  let toggleLabel = isBreak ? 'Iniciar pausa' : 'Iniciar foco';
  if (running) toggleLabel = 'Pausar';
  else if (remaining < timerDuration()) toggleLabel = 'Continuar';
  if (ui.timerToggle.textContent !== toggleLabel) ui.timerToggle.textContent = toggleLabel;
  ui.timerReset.disabled = !running && remaining === timerDuration();
  ui.focusTask.disabled = running && !isBreak;
  ui.timerBreak.disabled = running;
  ui.timerBreak.setAttribute('aria-pressed', String(isBreak));
  ui.durations.forEach((button) => {
    button.disabled = running;
    button.setAttribute('aria-pressed', String(!isBreak && Number(button.dataset.minutes) === focusMinutes));
  });
}

function setTimerStatus(message) {
  ui.timerStatus.textContent = message;
}

function tick() {
  const now = Date.now();
  const timer = state.timer;
  if (timer.endAt !== null && timer.endAt <= now) {
    const sessionWasFocus = timer.mode === 'focus';
    const sessionId = 'focus-' + timer.endAt;
    const before = window.impulsoStatusXP?.();
    const newSession = sessionWasFocus && !state.sessions.some((session) => session.id === sessionId);
    if (newSession) {
      state.sessions.push({ id: sessionId, finishedAt: timer.endAt, minutes: timer.focusMinutes });
    }
    const target = state.tasks.find((task) => task.id === timer.taskId && !task.completedAt);
    state.timer = defaultTimer(timer.focusMinutes, sessionWasFocus ? 'break' : 'focus', target?.id ?? null);
    renderBoard();
    setTimerStatus(sessionWasFocus ? 'Sessão de foco concluída.' : 'Pausa concluída.');
    if (ui.noticeUndo.hidden || ui.notice.hidden) {
      showNotice(sessionWasFocus ? 'Sessão de foco concluída. Faça uma pausa quando quiser.' : 'Pausa concluída. Seu próximo bloco de foco está pronto.');
    }
    if (persist() && newSession) rewardNotice('Sessão de foco concluída', before, focusXp);
  } else if (currentDay !== localDateKey(now)) {
    renderBoard();
    if (editingId) {
      const task = state.tasks.find((candidate) => candidate.id === editingId);
      ui.taskPriority.checked = task?.priorityDate === currentDay;
    }
  } else {
    renderTimer(now);
  }
}

function toggleTimer() {
  const previousTimer = state.timer;
  tick();
  if (state.timer !== previousTimer) return;
  const timer = state.timer;
  const now = Date.now();
  if (timer.endAt === null) {
    timer.endAt = now + timer.remaining;
    setTimerStatus(timer.mode === 'focus' ? 'Temporizador de foco em andamento.' : 'Temporizador de pausa em andamento.');
  } else {
    timer.remaining = Math.max(1, timer.endAt - now);
    timer.endAt = null;
    setTimerStatus('Temporizador pausado.');
  }
  renderTimer(now);
  persist();
}

function resetTimer() {
  const previousTimer = state.timer;
  tick();
  if (state.timer !== previousTimer) return;
  const timer = state.timer;
  state.timer = defaultTimer(timer.focusMinutes, timer.mode, timer.taskId);
  renderTimer();
  setTimerStatus('Temporizador reiniciado.');
  persist();
}

function chooseTimer(mode, focusMinutes = state.timer.focusMinutes) {
  const timer = state.timer;
  if (timer.endAt !== null || (timer.mode === mode && timer.focusMinutes === focusMinutes)) return;
  state.timer = defaultTimer(focusMinutes, mode, timer.taskId);
  renderTimer();
  setTimerStatus(mode === 'break' ? 'Pausa de cinco minutos selecionada.' : 'Foco de ' + focusMinutes + ' minutos selecionado.');
  persist();
}

function prepareFocus(task, suggestedMinutes = null) {
  window.impulsoNavigate?.("foco", { scroll: false });
  tick();
  if (state.timer.endAt !== null) {
    if (state.timer.taskId !== task.id || state.timer.mode !== 'focus') {
      showNotice('Pause ou reinicie o temporizador para preparar outro foco.');
    }
    ui.timerToggle.focus();
    return;
  }
  const timer = state.timer;
  const duration = focusDurations.includes(suggestedMinutes) ? suggestedMinutes : timer.focusMinutes;
  if (timer.taskId !== task.id || timer.mode !== 'focus' || timer.focusMinutes !== duration) {
    state.timer = defaultTimer(duration, 'focus', task.id);
  }
  ui.focusTask.value = task.id;
  renderTimer();
  setTimerStatus('Foco preparado para ' + task.title + '.');
  ui.timerToggle.focus();
  persist();
}

ui.form.addEventListener('submit', saveTask);
ui.title.addEventListener('input', () => ui.title.setCustomValidity(''));
document.addEventListener('impulso:plan-goal-step', ({ detail }) => {
  if (typeof detail?.title !== 'string' || typeof detail.step !== 'string') return;
  if (editingId || ui.title.value.trim() || ui.nextStep.value.trim() || ui.taskPriority.checked || element('task-quadrant').value!=='inbox' || element('task-due').value || element('task-estimate').value) {
    showNotice('Você já tem uma missão em edição. Termine ou cancele antes de planejar este passo.');
  } else {
    ui.title.value = detail.title;
    ui.nextStep.value = detail.step;
    ui.title.setCustomValidity('');
  }
  element('mission-editor').open=true; ui.title.focus();
});
ui.taskCancel.addEventListener('click', () => {
  const previousId = editingId;
  resetForm();
  if(previousId) returnToTaskAction(previousId, 'edit');
  else element('mission-editor').querySelector('summary').focus({preventScroll:true});
});
ui.nextMissionAction.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const mission = suggestMission();
  if (mission) prepareFocus(mission);
  else { window.impulsoNavigate?.("missoes", { scroll: false }); element('mission-editor').open=true; ui.title.focus(); }
});
ui.filters.forEach((button) => button.addEventListener('click', () => {
  filter = button.dataset.filter;
  renderTasks();
}));
ui.noticeUndo.addEventListener('click', () => {
  const undo = undoNotice;
  hideNotice();
  undo?.();
});
ui.noticeDismiss.addEventListener('click', hideNotice);
ui.focusTask.addEventListener('change', () => {
  state.timer.taskId = ui.focusTask.value || null;
  persist();
});
ui.timerToggle.addEventListener('click', toggleTimer);
ui.timerReset.addEventListener('click', resetTimer);
ui.durations.forEach((button) => button.addEventListener('click', () => chooseTimer('focus', Number(button.dataset.minutes))));
ui.timerBreak.addEventListener('click', () => chooseTimer('break'));

window.addEventListener('storage', (event) => {
  if (event.key !== storageKey) return;
  if(window.impulsoStorage.hasPending(storageKey))return;
  try{state = readState(event.newValue);}catch{storageAvailable=false;window.impulsoStorage.invalid(storageKey);return;}
  if (editingId && !state.tasks.some((task) => task.id === editingId)) resetForm();
  renderBoard();
  tick();
});
window.addEventListener('focus', tick);
document.addEventListener('visibilitychange', () => {
  manageFocusClock();if (!document.hidden) tick();
});

renderBoard();
tick();
if (!storageAvailable) showNotice('O armazenamento local está indisponível. As mudanças serão mantidas nesta aba.');
window.impulsoClock.every(tick,30000);

window.impulsoMissionSnapshot = () => {
  tick();
  const copy = JSON.parse(JSON.stringify(state));
  if (copy.timer.endAt !== null) {
    copy.timer.remaining = Math.max(1, Math.min(timerDuration(), copy.timer.endAt - Date.now()));
    copy.timer.endAt = null;
  }
  return copy;
};
window.impulsoRefreshProgress = renderProgress;
window.impulsoTaskActions = Object.freeze({
  focus(id, suggestedMinutes = null) {
    const task = state.tasks.find(t=>t.id===id&&!t.completedAt);
    if (task) prepareFocus(task, suggestedMinutes);
  },
  priority(id) {
    if (state.tasks.some(t=>t.id===id&&!t.completedAt)) togglePriority(id,false);
  },
  edit(id) {
    const task=state.tasks.find(t=>t.id===id);
    if (!task) return;
    window.impulsoNavigate?.('missoes');
    startEdit(task);
  }
});
window.impulsoTimerRunning = () => state.timer.endAt !== null && state.timer.endAt > Date.now();