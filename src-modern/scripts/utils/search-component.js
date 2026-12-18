import { dashboardTools } from './dashboard-tools.js';
import { searchRecords } from './dashboard-records.js';
import { t } from './record-storage.js';

// ==========================================================================
// Search component factory — shared shell for the navbar search input.
// Each page passes a `getResults(query)` callback that returns the page's
// matched items (sync or async). Common state (query/results/isLoading)
// and a small simulated-delay are handled here.
// ==========================================================================

const shortcuts = [
  ['Dashboard', 'index.html'],
  ['Users', 'users.html'],
  ['Settings', 'settings.html'],
  ['Analytics', 'analytics.html'],
  ['My items', 'index.html#quick-items'],
  ...dashboardTools.map(({ title, href }) => [title, href]),
  ['Calendar', 'calendar.html'],
  ['Reports', 'reports.html'],
  ['Orders', 'orders.html'],
  ['Messages', 'messages.html'],
  ['Files', 'files.html'],
];

// Page-specific results can use legacy root-relative links. Keep them
// inside this template when deployed at a subdirectory.
function normalize(url) {
  if (url === '/') return 'index.html';
  const page = /^\/([a-z0-9-]+)(?:\.html)?$/i.exec(url);
  return page ? page[1] + '.html' : url;
}

const DEFAULT_MIN_LENGTH = 2;
const DEFAULT_DELAY_MS = 200;

export function createSearchComponent({
  getResults,
  minLength = DEFAULT_MIN_LENGTH,
  delayMs = DEFAULT_DELAY_MS,
} = {}) {
  return () => ({
    query: '',
    results: [],
    isLoading: false,

    showMenu: false,
    get recordsLabel() {
      return t('Search records and pins', 'Buscar registros y favoritos', 'البحث في السجلات والمفضلة');
    },

    closeSearch() {
      this.showMenu = false;
      this.results = [];
    },

    openRecords() {
      this.closeSearch();
      window.dashboardFlows.open(this.query.trim());
    },

    choose() {
      if (this.results.length) {
        window.location.href = this.results[0].url;
      } else {
        this.openRecords();
      }
    },

    async search() {
      const query = this.query.trim();
      this.closeSearch();
      if (!query) return;
      this.showMenu = true;
      if (query.length < minLength) return;
      this.isLoading = true;
      try {
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        if (!this.showMenu || query !== this.query.trim()) return;
        const [items, rows] = await Promise.all([
          getResults ? getResults(query) : [],
          searchRecords(query),
        ]);
        if (!this.showMenu || query !== this.query.trim()) return;
        const matches = shortcuts
          .filter(([title]) => title.toLowerCase().includes(query.toLowerCase()))
          .map(([title, url]) => ({ title, url, type: 'page' }));
        const local = Array.isArray(items)
          ? items.map((item) => ({ ...item, url: normalize(item.url) }))
          : [];
        const pages = [...new Map([...matches, ...local].map((item) => [item.title, item])).values()];
        const records = rows.slice(0, 5).map(row => ({
          title: row.title + ' · ' + row.detail.slice(0, 72),
          url: row.href,
          type: row.group,
        }));
        this.results = [...pages, ...records];
      } finally {
        this.isLoading = false;
      }
    },
  });
}
