// Dashboard pages and tools share an explicit theme. Missing mode follows the OS.
const key = 'metis-desk-theme';
const brandKey = 'metis-desk-appearance-v1';

export class ThemeManager {
  constructor() {
    this.system = window.matchMedia('(prefers-color-scheme: dark)');
    try {
      const legacy = localStorage.getItem('theme');
      if (
        !localStorage.getItem(key) &&
        !localStorage.getItem('metis.theme.migrated') &&
        ['dark', 'light'].includes(legacy)
      )
        window.legacyPreferences.setMode(legacy);
      localStorage.setItem('metis.theme.migrated', '1');
    } catch {
      /* The toggle still works for the current page. */
    }
    this.restore();
    window.addEventListener('legacychange', ({ detail }) => this.apply(detail.mode));
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) this.restore();
    });
    window.addEventListener('storage', (event) => {
      if (!event.key || event.key === key || event.key === brandKey) this.restore();
    });
    document.addEventListener('metis:theme-request', (event) => this.setTheme(event.detail));
  }
  restore() {
    const root = document.documentElement;
    root.style.removeProperty('--metis-accent');
    let mode;
    try {
      mode = localStorage.getItem(key);
      const accent = JSON.parse(localStorage.getItem(brandKey))?.accent;
      if (/^#[a-f0-9]{6}$/i.test(accent)) root.style.setProperty('--metis-accent', accent);
    } catch {
      /* Keep native colors */
    }
    this.apply(window.legacyPreferences?.mode ?? mode);
  }
  apply(mode) {
    this.mode = ['dark', 'light'].includes(mode) ? mode : 'auto';
    this.currentTheme = this.mode === 'auto' ? (this.system.matches ? 'dark' : 'light') : this.mode;
    document.documentElement.dataset.bsTheme = this.currentTheme;
    document.documentElement.dataset.themeMode = this.mode;
    document.dispatchEvent(
      new CustomEvent('metis:theme', { detail: { theme: this.currentTheme, mode: this.mode } })
    );
  }
  setTheme(mode) {
    window.legacyPreferences.setMode(mode === 'auto' ? 'system' : mode);
  }
  toggleTheme() {
    this.setTheme(this.currentTheme === 'light' ? 'dark' : 'light');
  }
  getCurrentTheme() {
    return this.currentTheme;
  }
}
