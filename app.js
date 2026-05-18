const STORAGE_KEY = 'task-time-calendar-v1';

const state = {
  entries: [],
  activeTask: null,
  selectedDate: startOfDay(new Date()),
  visibleMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  analyticsRange: 'day'
};

const els = {
  todayLabel: document.querySelector('#todayLabel'),
  taskForm: document.querySelector('#taskForm'),
  taskName: document.querySelector('#taskName'),
  currentTaskName: document.querySelector('#currentTaskName'),
  liveTimer: document.querySelector('#liveTimer'),
  stopBtn: document.querySelector('#stopBtn'),
  startBtn: document.querySelector('#startBtn'),
  runningBadge: document.querySelector('#runningBadge'),
  todayTotal: document.querySelector('#todayTotal'),
  todayTaskCount: document.querySelector('#todayTaskCount'),
  todayTopTask: document.querySelector('#todayTopTask'),
  todaySessions: document.querySelector('#todaySessions'),
  calendarTitle: document.querySelector('#calendarTitle'),
  calendarGrid: document.querySelector('#calendarGrid'),
  prevMonth: document.querySelector('#prevMonth'),
  nextMonth: document.querySelector('#nextMonth'),
  selectedDateTitle: document.querySelector('#selectedDateTitle'),
  selectedDaySummary: document.querySelector('#selectedDaySummary'),
  dayEntries: document.querySelector('#dayEntries'),
  rangeTabs: document.querySelector('#rangeTabs'),
  rangeLabel: document.querySelector('#rangeLabel'),
  taskBreakdown: document.querySelector('#taskBreakdown'),
  insights: document.querySelector('#insights'),
  exportBtn: document.querySelector('#exportBtn'),
  importInput: document.querySelector('#importInput'),
  clearBtn: document.querySelector('#clearBtn'),
  entryTemplate: document.querySelector('#entryTemplate')
};

init();

function init() {
  loadState();
  bindEvents();
  renderAll();
  setInterval(() => {
    renderLiveTracker();
    renderTodaySummary();
    renderCalendar();
    renderAnalytics();
  }, 1000);
}

function bindEvents() {
  els.taskForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = els.taskName.value.trim();
    if (!name || state.activeTask) return;
    state.activeTask = { id: crypto.randomUUID(), name, start: new Date().toISOString() };
    els.taskName.value = '';
    saveState();
    renderAll();
  });

  els.stopBtn.addEventListener('click', () => {
    if (!state.activeTask) return;
    state.entries.push({ ...state.activeTask, end: new Date().toISOString() });
    state.activeTask = null;
    saveState();
    renderAll();
  });

  els.prevMonth.addEventListener('click', () => {
    state.visibleMonth = new Date(state.visibleMonth.getFullYear(), state.visibleMonth.getMonth() - 1, 1);
    renderCalendar();
  });

  els.nextMonth.addEventListener('click', () => {
    state.visibleMonth = new Date(state.visibleMonth.getFullYear(), state.visibleMonth.getMonth() + 1, 1);
    renderCalendar();
  });

  els.rangeTabs.addEventListener('click', (event) => {
    if (!event.target.matches('button[data-range]')) return;
    state.analyticsRange = event.target.dataset.range;
    [...els.rangeTabs.children].forEach(btn => btn.classList.toggle('active', btn === event.target));
    renderAnalytics();
  });

  els.exportBtn.addEventListener('click', exportData);
  els.importInput.addEventListener('change', importData);
  els.clearBtn.addEventListener('click', () => {
    if (!confirm('Delete all tracked data? This cannot be undone unless you exported a backup.')) return;
    state.entries = [];
    state.activeTask = null;
    saveState();
    renderAll();
  });
}

function renderAll() {
  els.todayLabel.textContent = formatLongDate(new Date());
  renderLiveTracker();
  renderTodaySummary();
  renderCalendar();
  renderSelectedDay();
  renderAnalytics();
}

function renderLiveTracker() {
  if (!state.activeTask) {
    els.currentTaskName.textContent = 'Nothing running';
    els.liveTimer.textContent = '00:00:00';
    els.stopBtn.disabled = true;
    els.startBtn.disabled = false;
    els.runningBadge.textContent = 'Idle';
    els.runningBadge.className = 'badge idle';
    return;
  }

  els.currentTaskName.textContent = state.activeTask.name;
  els.liveTimer.textContent = formatClock(durationMs(state.activeTask.start, new Date().toISOString()));
  els.stopBtn.disabled = false;
  els.startBtn.disabled = true;
  els.runningBadge.textContent = 'Running';
  els.runningBadge.className = 'badge live';
}

function renderTodaySummary() {
  const todayEntries = entriesForDay(new Date(), true);
  const totals = totalsByTask(todayEntries);
  const totalMs = sumDurations(todayEntries);
  const topTask = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];

  els.todayTotal.textContent = formatDuration(totalMs);
  els.todayTaskCount.textContent = Object.keys(totals).length;
  els.todayTopTask.textContent = topTask ? topTask[0] : '—';
  els.todaySessions.textContent = todayEntries.length;
}

function renderCalendar() {
  const year = state.visibleMonth.getFullYear();
  const month = state.visibleMonth.getMonth();
  els.calendarTitle.textContent = state.visibleMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  els.calendarGrid.innerHTML = '';

  const first = new Date(year, month, 1);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());

  for (let i = 0; i < 42; i++) {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + i);
    const entries = entriesForDay(day, true);
    const total = sumDurations(entries);
    const cell = document.createElement('button');
    cell.className = 'day-cell';
    if (day.getMonth() !== month) cell.classList.add('outside');
    if (sameDay(day, new Date())) cell.classList.add('today');
    if (sameDay(day, state.selectedDate)) cell.classList.add('selected');
    cell.innerHTML = `
      <span class="day-number">${day.getDate()}</span>
      ${total ? `<span class="day-total">${formatDuration(total)}</span><span class="day-dot"></span>` : '<span></span><span></span>'}
    `;
    cell.addEventListener('click', () => {
      state.selectedDate = startOfDay(day);
      renderCalendar();
      renderSelectedDay();
      if (state.analyticsRange === 'day') renderAnalytics();
    });
    els.calendarGrid.appendChild(cell);
  }
}

function renderSelectedDay() {
  const entries = entriesForDay(state.selectedDate, true);
  els.selectedDateTitle.textContent = formatLongDate(state.selectedDate);
  els.selectedDaySummary.textContent = entries.length
    ? `${entries.length} session${entries.length === 1 ? '' : 's'} • ${formatDuration(sumDurations(entries))}`
    : 'No work tracked on this day yet.';
  els.dayEntries.innerHTML = '';

  if (!entries.length) {
    els.dayEntries.innerHTML = '<p class="empty-state">Your tracked sessions for this day will appear here.</p>';
    return;
  }

  entries
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .forEach(entry => {
      const node = els.entryTemplate.content.cloneNode(true);
      node.querySelector('.entry-name').textContent = entry.name;
      node.querySelector('.entry-time').textContent = `${formatTime(entry.start)} – ${formatTime(entry.end || new Date().toISOString())}`;
      node.querySelector('.entry-duration').textContent = formatDuration(durationMs(entry.start, entry.end || new Date().toISOString()));
      els.dayEntries.appendChild(node);
    });
}

function renderAnalytics() {
  const range = getRange(state.analyticsRange);
  const entries = entriesInRange(range.start, range.end, true);
  const totals = totalsByTask(entries);
  const grandTotal = sumDurations(entries);
  const rows = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  els.rangeLabel.textContent = `${range.label} • ${formatDuration(grandTotal)} tracked`;
  els.taskBreakdown.innerHTML = '';
  els.insights.innerHTML = '';

  if (!rows.length) {
    els.taskBreakdown.innerHTML = '<p class="empty-state">No data in this range yet.</p>';
    els.insights.innerHTML = '<li>Start tracking a few sessions and your patterns will begin to surface.</li>';
    return;
  }

  rows.forEach(([name, ms]) => {
    const pct = grandTotal ? Math.round((ms / grandTotal) * 100) : 0;
    const row = document.createElement('div');
    row.className = 'breakdown-row';
    row.innerHTML = `
      <div class="breakdown-head"><strong>${escapeHtml(name)}</strong><span>${formatDuration(ms)} • ${pct}%</span></div>
      <div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>
    `;
    els.taskBreakdown.appendChild(row);
  });

  const averageSession = grandTotal / entries.length;
  const top = rows[0];
  const activeDays = countActiveDays(entries);
  const avgPerActiveDay = grandTotal / activeDays;
  const longest = entries.reduce((best, item) => durationMs(item.start, item.end || new Date().toISOString()) > durationMs(best.start, best.end || new Date().toISOString()) ? item : best, entries[0]);

  [
    `${top[0]} took the largest share of time at ${Math.round((top[1] / grandTotal) * 100)}%.`,
    `Average session length was ${formatDuration(averageSession)}.`,
    `You tracked work on ${activeDays} day${activeDays === 1 ? '' : 's'}, averaging ${formatDuration(avgPerActiveDay)} on active days.`,
    `Longest session: ${longest.name} for ${formatDuration(durationMs(longest.start, longest.end || new Date().toISOString()))}.`
  ].forEach(text => {
    const li = document.createElement('li');
    li.textContent = text;
    els.insights.appendChild(li);
  });
}

function getRange(type) {
  const anchor = state.selectedDate;
  if (type === 'day') {
    return { start: startOfDay(anchor), end: endOfDay(anchor), label: formatLongDate(anchor) };
  }
  if (type === 'week') {
    const start = startOfDay(anchor);
    start.setDate(anchor.getDate() - anchor.getDay());
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start, end: endOfDay(end), label: `${formatShortDate(start)} – ${formatShortDate(end)}` };
  }
  if (type === 'month') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    return { start, end: endOfDay(end), label: start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) };
  }
  const start = new Date(anchor.getFullYear(), 0, 1);
  const end = new Date(anchor.getFullYear(), 11, 31);
  return { start, end: endOfDay(end), label: String(anchor.getFullYear()) };
}

function entriesForDay(date, includeActive = false) {
  return entriesInRange(startOfDay(date), endOfDay(date), includeActive);
}

function entriesInRange(start, end, includeActive = false) {
  const entries = includeActive && state.activeTask
    ? [...state.entries, { ...state.activeTask, end: new Date().toISOString() }]
    : [...state.entries];

  return entries
    .map(entry => clipEntry(entry, start, end))
    .filter(Boolean);
}

function clipEntry(entry, start, end) {
  const entryStart = new Date(entry.start);
  const entryEnd = new Date(entry.end);
  if (entryEnd < start || entryStart > end) return null;
  return {
    ...entry,
    start: new Date(Math.max(entryStart, start)).toISOString(),
    end: new Date(Math.min(entryEnd, end)).toISOString()
  };
}

function totalsByTask(entries) {
  return entries.reduce((acc, entry) => {
    acc[entry.name] = (acc[entry.name] || 0) + durationMs(entry.start, entry.end);
    return acc;
  }, {});
}

function sumDurations(entries) {
  return entries.reduce((sum, entry) => sum + durationMs(entry.start, entry.end), 0);
}

function countActiveDays(entries) {
  const days = new Set();
  entries.forEach(entry => days.add(startOfDay(new Date(entry.start)).toISOString()));
  return days.size || 1;
}

function durationMs(start, end) { return Math.max(0, new Date(end) - new Date(start)); }
function startOfDay(date) { return new Date(date.getFullYear(), date.getMonth(), date.getDate()); }
function endOfDay(date) { return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999); }
function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
function formatTime(value) { return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
function formatLongDate(date) { return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }); }
function formatShortDate(date) { return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
function formatDuration(ms) {
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return `${hours}h ${remaining}m`;
}
function formatClock(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}
function escapeHtml(value) {
  return value.replace(/[&<>'"]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: state.entries, activeTask: state.activeTask }));
}

function loadState() {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  state.entries = Array.isArray(saved.entries) ? saved.entries : [];
  state.activeTask = saved.activeTask || null;
}

function exportData() {
  const blob = new Blob([JSON.stringify({ entries: state.entries, activeTask: state.activeTask }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `task-time-backup-${new Date().toISOString().slice(0,10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data.entries)) throw new Error('Invalid backup file');
      state.entries = data.entries;
      state.activeTask = data.activeTask || null;
      saveState();
      renderAll();
    } catch (error) {
      alert('Could not import this file. Please choose a valid backup JSON file.');
    }
  };
  reader.readAsText(file);
}
