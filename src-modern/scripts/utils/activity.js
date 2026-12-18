// The same three updates appear on each dashboard page.
export function bindActivity() {
  const panel = document.querySelector('.admin-header [data-activity]');
  if (!panel) return;
  const menu = panel.closest('.dropdown');
  const links = [...menu.querySelectorAll('[data-activity]')];
  const mark = menu.querySelector('[data-mark-read]');
  const badge = menu.querySelector('.badge');
  const key = 'metis.notifications.v1';
  const read = new Set();

  function render() {
    for (const link of links) {
      link.classList.toggle('fw-semibold', !read.has(link.dataset.activity));
    }
    const count = links.filter((link) => !read.has(link.dataset.activity)).length;
    badge.textContent = String(count);
    badge.hidden = count === 0;
    mark.disabled = count === 0;
    mark.textContent = count ? 'Mark all read' : 'All read';
  }
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      read.clear();
      if (Array.isArray(data)) data.forEach((value) => read.add(value));
    } catch {
      /* Current visit only */
    }
    render();
  }
  function markRead(items) {
    items.forEach((item) => read.add(item.dataset.activity));
    try {
      localStorage.setItem(key, JSON.stringify([...read]));
    } catch {
      /* Current visit only */
    }
    render();
  }
  menu.querySelector('button').setAttribute('aria-label', 'Notifications');
  mark.addEventListener('click', () => markRead(links));
  for (const link of links) link.addEventListener('click', () => markRead([link]));
  window.addEventListener('storage', (event) => {
    if (!event.key || event.key === key) load();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) load();
  });
  load();
}
