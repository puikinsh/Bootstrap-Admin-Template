// Reuse these destinations in the sidebar and every page's search menu.
export const dashboardTools = [
  ['analyst', 'AI analyst', 'graph-up'],
  ['projects', 'Projects', 'folder2-open'],
  ['sales', 'Sales', 'currency-dollar'],
  ['automations', 'Automations', 'clock-history'],
  ['team', 'Team settings', 'people'],
  ['billing', 'Billing', 'bag-check'],
  ['usage', 'Usage', 'speedometer2'],
  ['customize', 'Dashboard builder', 'grid'],
  ['templates', 'Page templates', 'file-earmark'],
  ['api-adapters', 'API adapters', 'key'],
  ['theme', 'Theme customizer', 'palette'],
  ['focus', 'Order exceptions', 'file-earmark-text'],
  ['report', 'Dashboard report', 'file-earmark-text'],
  ['email', 'Inbox', 'envelope'],
  ['compose', 'Compose', 'card-text'],
].map(([id, title, icon]) => ({ id, title, icon, href: 'index.html?tool=' + id }));
