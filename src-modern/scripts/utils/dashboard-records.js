import { load, t } from './record-storage.js';

// Component pages import only their own starter data. Search loads it on demand.
export function messageHref({ kind, threadId, messageId }) {
  if (kind !== 'chat') return null;
  const query = new URLSearchParams({ thread: threadId, message: messageId });
  return 'messages.html?' + query;
}

export async function searchRecords(query = '') {
  const datasets = await Promise.all([
    import('../data/orders.js'),
    import('../data/products.js'),
    import('../data/users.js'),
    import('../data/messages.js'),
  ]);
  const [orders, products, users, threads] = ['orders', 'products', 'users', 'messages']
    .map((key, i) => load(key, null) ?? datasets[i].default());
  const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const terms = normalize(query.trim()).split(/\s+/);
  const records = [];
  function add(group, title, parts, href) {
    const detail = parts.filter(Boolean).join(' · ');
    const text = normalize([title, detail, group].join(' '));
    if (terms.every(term => text.includes(term))) {
      records.push({ group, title, detail, href });
    }
  }

  for (const order of orders) {
    add(t('Orders', 'Pedidos', 'الطلبات'), order.orderNumber,
      [order.customer.name, order.customer.email, order.status, ...order.items.map(item => item.name)],
      'orders.html?order=' + encodeURIComponent(order.id));
  }
  for (const product of products) {
    if (product.status === 'draft') continue;
    add(t('Products', 'Productos', 'المنتجات'), product.name,
      [product.sku, product.category, product.description],
      'products.html?product=' + encodeURIComponent(product.id));
  }
  for (const user of users) {
    add(t('Users', 'Usuarios', 'المستخدمون'), user.name,
      [user.email, user.department, user.role], 'users.html?user=' + encodeURIComponent(user.id));
  }
  for (const thread of threads) {
    for (const message of [...thread.messages].reverse()) {
      add(t('Messages', 'Mensajes', 'الرسائل'), thread.name,
        [message.text, message.time],
        messageHref({ kind: 'chat', threadId: thread.id, messageId: message.id }));
    }
  }
  return records;
}

export function linkedRow(type, rows) {
  const id = new URLSearchParams(location.search).get(type);
  return rows.find(row => String(row.id) === id);
}

window.dashboardRecords = searchRecords;
window.dashboardMessageHref = messageHref;
