import { all, choice, label, number, persist, read } from './report-tools.js';
import { readTasks } from './task-store.js';

const key = 'metis-desk-task-filter';
export const title = () => label('Operations board', 'Tablero de operaciones', 'لوحة العمليات');
export const question = () =>
  label(
    'How many team tasks are open?',
    '¿Cuántas tareas del equipo están abiertas?',
    'كم مهمة مفتوحة لدى الفريق؟'
  );
export const matches = (text) =>
  /^(?:how many |show |summarize )?(?:open |active |completed |team |high priority )*(?:tasks|todos)(?: are (?:left|open|done|complete))?[?.!]*$/i.test(
    text.trim()
  );

export function changeFilter(value) {
  return persist(key, value);
}

function dashboardRows() {
  return readTasks().filter(
    (task) => task.projectId === 'project-website' || task.id.startsWith('task-native-')
  );
}

export function report(filter) {
  const options = [
    ['all', all()],
    ['open', label('Open', 'Abiertas', 'مفتوحة')],
    ['done', label('Completed', 'Completadas', 'مكتملة')],
  ];
  const selected = choice(filter ?? read(key), options);
  const items = dashboardRows().filter(
    (task) => selected === 'all' || task.completed === (selected === 'done')
  );
  const open = items.filter((task) => !task.completed);
  const urgent = open.filter((task) => task.priority === 'high');
  const complete = items.length - open.length;
  const percent = items.length ? Math.round((100 * complete) / items.length) : 0;
  const board = items.filter((task) => task.projectId);
  const progress = label('Completion', 'Progreso', 'الإنجاز');
  const summary = label(
    `${open.length} open tasks, including ${urgent.length} high priority. ${complete} completed in this view.`,
    `${open.length} tareas abiertas, ${urgent.length} de prioridad alta. ${complete} completadas en esta vista.`,
    `المهام المفتوحة ${number(open.length)}، منها ${number(urgent.length)} بأولوية عالية. المكتملة ${number(complete)}.`
  );
  return {
    options,
    selected,
    summary,
    stats: [
      [options[1][1], number(open.length), label('Team tasks', 'Tareas del equipo', 'مهام الفريق')],
      [
        label('High priority', 'Prioridad alta', 'أولوية عالية'),
        number(urgent.length),
        options[1][1],
      ],
      [
        label('On the board', 'En el tablero', 'على اللوحة'),
        number(board.length),
        label('Project tasks', 'Tareas del proyecto', 'مهام المشروع'),
      ],
      [
        progress,
        items.length ? `${number(percent)}%` : '—',
        `${number(complete)} / ${number(items.length)}`,
      ],
    ],
    columns: [
      label('Task', 'Tarea', 'مهمة'),
      label('Due date', 'Vencimiento', 'تاريخ الاستحقاق'),
      label('Priority', 'Prioridad', 'الأولوية'),
      label('Status', 'Estado', 'الحالة'),
    ],
    rows: items.map((task) => ({
      cells: [
        task.title,
        task.dueDate || '—',
        {
          high: label('High', 'Alta', 'عالية'),
          medium: label('Medium', 'Media', 'متوسطة'),
          low: label('Low', 'Baja', 'منخفضة'),
        }[task.priority] || '—',
        options[task.completed ? 2 : 1][1],
      ],
      weight: task.completed ? 1 : 0,
      href: task.projectId
        ? `index.html?tool=projects&project=${task.projectId}&task=${task.id}`
        : 'index.html#tasks-title',
    })),
  };
}
