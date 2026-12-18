export const t = (en, es, ar) => ({ es, ar })[document.documentElement.lang] || en;
export const key = (name) => 'metis.actions.v1.' + name;
export function load(name, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key(name)));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}
