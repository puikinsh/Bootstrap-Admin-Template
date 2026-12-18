import { validDay, localDate } from './calendar-store.js';

export const NATIVE_KEY = 'metis.quick-items.v1';

// Keep a single record in the original dashboard. Extra board fields travel
// with that record so deleting it in either view cannot leave a stale copy.
function readSource() {
  const raw = localStorage.getItem(NATIVE_KEY);
  const state = raw === null ? [] : JSON.parse(raw);
  const rows = state;
  if (!Array.isArray(rows)) throw new Error('Unable to access dashboard tasks.');
  return { rows, state };
}

function toTask(row) {
  if (!Number.isSafeInteger(row?.id) || row.id < 3 || row.type !== 'task') return;
  const title = row.title;
  if (typeof title !== 'string' || !title.trim() || title.length > 160) return;
  const saved = row.projectTask || {};
  const completed = row.done === true;
  const priority = String(row.priority || saved.priority || '').toLowerCase();
  const due = validDay(row.dueDate) ? row.dueDate : saved.dueDate;
  const dueDate = validDay(due)
    ? due
    : localDate(new Date(row.id > 1000000000000 && row.id < 4102444800000 ? row.id : Date.now()));
  const start = saved.startDate;
  return {
    id: `task-native-${row.id}`,
    title,
    assigneeId: saved.assigneeId || '',
    dueDate,
    completed,
    notes: saved.notes ?? row.description ?? '',
    projectId: saved.projectId || 'project-website',
    stage: completed ? 'done' : ['doing', 'review'].includes(saved.stage) ? saved.stage : 'todo',
    priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
    milestone: Boolean(saved.milestone),
    ...(saved.source ? { source: saved.source } : {}),
    startDate: !saved.milestone && validDay(start) && start <= dueDate ? start : dueDate,
  };
}

export function nativeTasks(validate) {
  const records = [];
  try {
    for (const row of readSource().rows) {
      try {
        const task = toTask(row);
        if (!task) continue;
        validate(task);
        records.push(task);
      } catch {
        /* Skip just the damaged record. */
      }
    }
  } catch {
    /* Local examples still work with storage disabled. */
  }
  return records;
}

export function saveNative(original, task) {
  const { rows, state } = readSource();
  const id = Number((original || task).id.slice('task-native-'.length));
  const index = rows.findIndex((row) => row?.id === id);
  const latest = index >= 0 ? toTask(rows[index]) : null;
  if (JSON.stringify(original ?? null) !== JSON.stringify(latest)) {
    throw new Error('This task changed. Reopen it to use the latest version.');
  }
  if (task) {
    if (!task.projectId) throw new Error('Choose a project.');
    const entry = {
      ...rows[index],
      id,
      type: 'task',
      title: task.title,
      done: task.completed,
      priority: task.priority,
      description: task.notes,
      assignee: rows[index]?.assignee || '',
      dateTime: rows[index]?.dateTime || '',
      dueDate: task.dueDate,
      projectTask: task,
    };
    if (index < 0) rows.unshift(entry);
    else rows[index] = entry;
  } else {
    rows.splice(index, 1);
  }
  try {
    localStorage.setItem(NATIVE_KEY, JSON.stringify(state));
  } catch {
    throw new Error('Unable to save this task in browser storage.');
  }
  window.dispatchEvent(new CustomEvent('dashboard-tasks-changed'));
  return task ? toTask(rows[index < 0 ? 0 : index]) : null;
}
