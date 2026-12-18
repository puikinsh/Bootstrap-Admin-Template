import { Modal } from 'bootstrap';

const storageKey = 'metis.quick-items.v1';
const types = ['task', 'note', 'event', 'reminder'];

function localTime() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export function readQuickItems() {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(saved)) return [];
  return saved.filter(
    (item) =>
      types.includes(item?.type) &&
      typeof item.title === 'string' &&
      Number.isSafeInteger(item.id)
  );
}

export function registerQuickItems(Alpine) {
  Alpine.store('quickItems', {
    items: [],
    temporary: false,

    init() {
      this.load();
      window.addEventListener('storage', (event) => {
        if (!event.key || event.key === storageKey) this.load();
      });
      window.addEventListener('pageshow', (event) => {
        if (event.persisted) this.load();
      });
    },

    load() {
      try {
        this.items = readQuickItems();
      } catch {
        this.temporary = true;
      }
    },

    save() {
      try {
        localStorage.setItem(storageKey, JSON.stringify(this.items));
        this.temporary = false;
      } catch {
        this.temporary = true;
      }
    },

    remove(id) {
      this.items = this.items.filter((item) => item.id !== id);
      this.save();
    },

    details(item) {
      const when = item.dateTime ? new Date(item.dateTime).toLocaleString() : '';
      return [item.type, item.priority, item.assignee, item.dueDate, when]
        .filter(Boolean)
        .join(' · ');
    },
  });

  Alpine.data('quickAddForm', () => ({
    itemType: 'task',
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
    dateTime: localTime(),
    assignee: '',

    saveItem() {
      const store = Alpine.store('quickItems');
      const task = this.itemType === 'task';
      const scheduled = ['event', 'reminder'].includes(this.itemType);
      if (!this.title.trim() || (scheduled && !this.dateTime)) return;
      const assignee = document.getElementById('assignTo').selectedOptions[0];
      store.items.unshift({
        id: Date.now(),
        type: this.itemType,
        title: this.title.trim(),
        description: this.description.trim(),
        priority: task ? this.priority : '',
        dueDate: task ? this.dueDate : '',
        dateTime: scheduled ? this.dateTime : '',
        assignee: task && this.assignee ? assignee.text : '',
        done: false,
      });
      store.save();
      const modal = document.getElementById('newItemModal');
      modal.addEventListener(
        'hidden.bs.modal',
        () => {
          document.getElementById('quick-items').focus();
          this.itemType = 'task';
          this.title = '';
          this.description = '';
          this.priority = 'medium';
          this.assignee = '';
          this.dueDate = '';
          this.dateTime = localTime();
        },
        { once: true }
      );
      Modal.getInstance(modal).hide();
    },
  }));
}
