import {
  render as list,
  grid,
  metric,
  link,
  button,
  field,
  read,
  patch,
  t,
} from './focus-common.js';
import { money, record } from './data/report-tools.js';

// Short exception summaries correspond to the starter orders in src-modern/scripts/data/orders.js.
const seed = [
  {
    id: 1,
    orderNumber: 'ORD-2025-001',
    total: 999.99,
    customer: {
      name: 'John Smith',
    },
    status: 'pending',
  },
  {
    id: 2,
    orderNumber: 'ORD-2025-002',
    total: 1249.98,
    customer: {
      name: 'Sarah Johnson',
    },
    status: 'processing',
  },
  {
    id: 3,
    orderNumber: 'ORD-2025-003',
    total: 74.97,
    customer: {
      name: 'Mike Davis',
    },
    status: 'shipped',
  },
  {
    id: 4,
    orderNumber: 'ORD-2025-004',
    total: 84.98,
    customer: {
      name: 'Emily Brown',
    },
    status: 'delivered',
  },
  {
    id: 5,
    orderNumber: 'ORD-2025-005',
    total: 149.99,
    customer: {
      name: 'David Wilson',
    },
    status: 'cancelled',
  },
  {
    id: 6,
    orderNumber: 'ORD-2025-006',
    total: 279.95,
    customer: {
      name: 'Lisa Anderson',
    },
    status: 'processing',
  },
  {
    id: 7,
    orderNumber: 'ORD-2025-007',
    total: 899.99,
    customer: {
      name: 'Robert Martinez',
    },
    status: 'pending',
  },
  {
    id: 8,
    orderNumber: 'ORD-2025-008',
    total: 289.97,
    customer: {
      name: 'Jennifer Taylor',
    },
    status: 'shipped',
  },
  {
    id: 9,
    orderNumber: 'ORD-2025-009',
    total: 164.97,
    customer: {
      name: 'Christopher Lee',
    },
    status: 'delivered',
  },
  {
    id: 10,
    orderNumber: 'ORD-2025-010',
    total: 239.98,
    customer: {
      name: 'Amanda Clark',
    },
    status: 'processing',
  },
  {
    id: 11,
    orderNumber: 'ORD-2025-011',
    total: 249.99,
    customer: {
      name: 'Daniel Rodriguez',
    },
    status: 'pending',
  },
  {
    id: 12,
    orderNumber: 'ORD-2025-012',
    total: 209.97,
    customer: {
      name: 'Michelle White',
    },
    status: 'shipped',
  },
  {
    id: 13,
    orderNumber: 'ORD-2025-013',
    total: 1099.99,
    customer: {
      name: 'Kevin Thompson',
    },
    status: 'delivered',
  },
  {
    id: 14,
    orderNumber: 'ORD-2025-014',
    total: 159.97,
    customer: {
      name: 'Rachel Garcia',
    },
    status: 'processing',
  },
  {
    id: 15,
    orderNumber: 'ORD-2025-015',
    total: 79.99,
    customer: {
      name: 'Steven Hall',
    },
    status: 'pending',
  },
  {
    id: 16,
    orderNumber: 'ORD-2024-050',
    total: 299.98,
    customer: {
      name: 'Nicole Allen',
    },
    status: 'delivered',
  },
  {
    id: 17,
    orderNumber: 'ORD-2024-049',
    total: 124.95,
    customer: {
      name: 'Anthony Young',
    },
    status: 'shipped',
  },
  {
    id: 18,
    orderNumber: 'ORD-2024-048',
    total: 379.98,
    customer: {
      name: 'Patricia King',
    },
    status: 'processing',
  },
  {
    id: 19,
    orderNumber: 'ORD-2024-047',
    total: 279.98,
    customer: {
      name: 'Joshua Wright',
    },
    status: 'cancelled',
  },
  {
    id: 20,
    orderNumber: 'ORD-2024-046',
    total: 1199.99,
    customer: {
      name: 'Laura Lopez',
    },
    status: 'delivered',
  },
];
export function render(ctx) {
  const filters = field('Review', 'review', 'open', [
    ['open', 'Needs review'],
    ['closed', 'Reviewed'],
    ['', 'All'],
  ]);
  const model = {
    title: 'Order exceptions',
    columns: ['Order', 'Customer', 'Amount', 'Status', 'Review'],
    filters: [filters],
    rows() {
      const states = read('order-review', {});
      return record('metis.actions.v1.orders', seed)
        .filter((o) => ['cancelled', 'pending', 'refunded'].includes(o?.status))
        .map((o) => {
          const reviewed = states[o.id] === o.status;
          return {
            id: String(o.id),
            amount: Number(o.total),
            state: o.status,
            reviewed,
            cells: [
              o.orderNumber,
              o.customer.name,
              money(o.total),
              t(o.status),
              t(reviewed ? 'Reviewed' : 'Needs review'),
            ],
          };
        })
        .filter((r) => {
          const value = filters.querySelector('select').value;
          return !value || r.reviewed === (value === 'closed');
        });
    },
    summary: (rows) => [
      grid(
        metric('Orders', rows.length),
        metric('Order value', money(rows.reduce((n, r) => n + r.amount, 0))),
        metric('Needs review', rows.filter((r) => !r.reviewed).length)
      ),
    ],
    controls: ({ id, reviewed, state }) => [
      button(reviewed ? 'Reopen' : 'Mark reviewed', () =>
        model.update(() => patch('order-review', id, reviewed ? null : state))
      ),
      link('View order', 'orders.html?order=' + encodeURIComponent(id)),
    ],
  };
  list(ctx, model);
}
