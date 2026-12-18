import { linkedRow } from '../utils/dashboard-records.js';
import sampleOrders from '../data/orders.js';
import { Modal } from 'bootstrap';
import { csv, details, download, load, save, t } from '../utils/actions.js';
import Alpine from 'alpinejs';
import Swal from 'sweetalert2';
import { createChart, areaGradient, sliceLabelsPlugin } from '../utils/charts.js';
import { categorical, STATUS, onFillInk } from '../utils/chart-palette.js';
import { createSearchComponent } from '../utils/search-component.js';

document.addEventListener('alpine:init', () => {
  Alpine.data('orderTable', () => {
    // Chart instances live outside Alpine's reactive state (see analytics.js).
    const charts = {};

    return {
    orders: [],
    filteredOrders: [],
    selectedOrders: [],
    currentPage: 1,
    itemsPerPage: 10,
    savedViews: [],
    viewName: '',
    searchQuery: '',
    statusFilter: '',
    dateFilter: '',
    sortField: 'orderNumber',
    sortDirection: 'desc',
    isLoading: false,
    chartsInitialized: false,

    // Statistics
    stats: {
      total: 0,
      pending: 0,
      shipped: 0,
      revenue: 0
    },

    statusStats: [],

    init() {
      this.savedViews = load('order-views',[]).filter(view =>
        typeof view?.name === 'string' && typeof view.query === 'string').slice(0,30);
      this.restoreFilters(location.search);
      this.orders = sampleOrders();
      this.orders.forEach((order,i) => {
        order.orderDate = new Date(Date.now() - i*86400000).toISOString().slice(0,10);
      });
      this.orders = load('orders',this.orders);
      const target = linkedRow('order', this.orders);
      if (target) this.$nextTick(() => this.viewOrder(target));
      this.$watch('orders', value => {
        save('orders',value);
        this.filterOrders();
        this.calculateStats();
      });
      const modal = document.getElementById('bulkUpdateModal');
      const [status,filter] = modal.querySelectorAll('select');
      status.required = true;
      modal.querySelector('.btn-primary').onclick = () => {
        if (!status.reportValidity()) return;
        this.orders.filter(order => !filter.value || order.status === filter.value)
          .forEach(order => {order.status = status.value;});
        this.selectedOrders = [];
        Modal.getInstance(modal)?.hide();
      };
      this.filterOrders();
      this.calculateStats();
      
      // Delay chart initialization to ensure DOM is fully ready
      setTimeout(() => {
        this.initCharts();
      }, 500);
    },

    calculateStats() {
      this.stats.total = this.orders.length;
      this.stats.pending = this.orders.filter(o => o.status === 'pending').length;
      this.stats.shipped = this.orders.filter(o => o.status === 'shipped').length;
      this.stats.revenue = this.orders
        .filter(o => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.total, 0);

      // Calculate status distribution
      const statuses = {};
      this.orders.forEach(order => {
        statuses[order.status] = (statuses[order.status] || 0) + 1;
      });

      this.statusStats = Object.entries(statuses).map(([name, count]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        count,
        percentage: Math.round((count / this.orders.length) * 100),
        color: this.getStatusColor(name)
      }));
      const chart = charts.status;
      if (chart) {
        const stats = this.statusStats;
        chart.data.labels = stats.map(stat => stat.name);
        chart.data.datasets[0].data = stats.map(stat => stat.count);
        chart.data.datasets[0].backgroundColor = stats.map(stat => stat.color);
        chart.update();
      }
    },

    getStatusColor(status) {
      // Order state is a status, not an identity — these come from the reserved
      // status slots, not the categorical sequence.
      const colors = {
        pending: STATUS.warning,
        processing: STATUS.info,
        shipped: STATUS.info,
        delivered: STATUS.success,
        cancelled: STATUS.danger
      };
      return colors[status] || STATUS.neutral;
    },

    restoreFilters(query) {
      const view = new URLSearchParams(query);
      this.searchQuery = (view.get('q') || '').slice(0,150);
      this.statusFilter = ['pending','processing','shipped','delivered','cancelled'].includes(view.get('status')) ? view.get('status') : '';
      this.dateFilter = ['today','week','month'].includes(view.get('date')) ? view.get('date') : '';
      this.sortField = ['orderNumber','total','orderDate'].includes(view.get('sort')) ? view.get('sort') : 'orderNumber';
      this.sortDirection = view.get('dir') === 'asc' ? 'asc' : 'desc';
      this.selectedOrders = [];
    },

    viewQuery() {
      return new URLSearchParams({
        q:this.searchQuery, status:this.statusFilter, date:this.dateFilter,
        sort:this.sortField, dir:this.sortDirection
      }).toString();
    },

    openView() {
      this.restoreFilters(this.savedViews.find(item => item.name === this.viewName)?.query || '');
      this.filterOrders();
      history.replaceState(null,'','?' + this.viewQuery());
    },

    async saveView() {
      const result = await Swal.fire({
        title:t('Save view','Guardar vista','حفظ العرض'), input:'text', showCancelButton:true,
        inputAttributes:{ maxlength:60 },
        inputValidator: value => !value.trim() || this.savedViews.some(item => item.name === value.trim()) ?
          t('Choose a unique name.','Elige un nombre único.','اختر اسمًا فريدًا.') : undefined
      });
      if (!result.isConfirmed || !result.value.trim()) return;
      this.viewName = result.value.trim();
      this.savedViews.push({name:this.viewName,query:this.viewQuery()});
      save('order-views',this.savedViews);
      this.openView();
    },

    async deleteView() {
      const result = await Swal.fire({title:t('Delete view','Eliminar vista','حذف العرض'),
        text:this.viewName,showCancelButton:true});
      if (!result.isConfirmed) return;
      this.savedViews = this.savedViews.filter(item => item.name !== this.viewName);
      save('order-views',this.savedViews);
      this.viewName = '';
    },

    async copyView() {
      const value = new URL('?' + this.viewQuery(),location.href).href;
      try {
        await navigator.clipboard.writeText(value);
        this.showNotification(t('View link copied.','Enlace copiado.','تم نسخ الرابط.'));
      } catch {
        Swal.fire({ input:'text', inputValue:value, inputAttributes:{ readonly:'readonly' } });
      }
    },

    filterOrders() {
      this.filteredOrders = this.orders.filter(order => {
        const matchesSearch = !this.searchQuery || 
          order.orderNumber.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
          order.customer.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
          order.customer.email.toLowerCase().includes(this.searchQuery.toLowerCase());
        
        const matchesStatus = !this.statusFilter || order.status === this.statusFilter;
        
        const matchesDate = !this.dateFilter || this.matchesDateFilter(order.orderDate);

        return matchesSearch && matchesStatus && matchesDate;
      });

      this.selectedOrders = this.selectedOrders.filter(id => this.filteredOrders.some(order => order.id === id));
      this.sortOrders();
      this.currentPage = 1;
    },

    matchesDateFilter(orderDate) {
      const today = new Date();
      const orderDateObj = new Date(orderDate);
      
      switch (this.dateFilter) {
        case 'today':
          return orderDateObj.toDateString() === today.toDateString();
        case 'week':
          const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
          return orderDateObj >= weekAgo;
        case 'month':
          const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
          return orderDateObj >= monthAgo;
        default:
          return true;
      }
    },

    sortOrders() {
      this.filteredOrders.sort((a, b) => {
        let aVal = a[this.sortField];
        let bVal = b[this.sortField];

        if (this.sortField === 'total') {
          aVal = parseFloat(aVal);
          bVal = parseFloat(bVal);
        } else if (this.sortField === 'orderDate') {
          aVal = new Date(aVal);
          bVal = new Date(bVal);
        } else {
          aVal = aVal.toString().toLowerCase();
          bVal = bVal.toString().toLowerCase();
        }

        if (this.sortDirection === 'asc') {
          return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        } else {
          return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
        }
      });
    },

    sortBy(field) {
      if (this.sortField === field) {
        this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
      } else {
        this.sortField = field;
        this.sortDirection = 'asc';
      }
      this.filterOrders();
    },

    toggleAll(checked) {
      if (checked) {
        this.selectedOrders = this.paginatedOrders.map(o => o.id);
      } else {
        this.selectedOrders = [];
      }
    },

    async bulkAction(action) {
      if (this.selectedOrders.length === 0) return;

      const selectedOrderObjects = this.orders.filter(o => 
        this.selectedOrders.includes(o.id)
      );

      const before = { processing: 'pending', shipped: 'processing', delivered: 'shipped' };
      const eligible = selectedOrderObjects.filter(order => order.status === before[action]);
      if (eligible.length) {
        const review = await Swal.fire({
          title:t('Review changes','Revisar cambios','مراجعة التغييرات'),
          text:eligible.map(order => order.orderNumber).join(', ') + ' → ' + action, showCancelButton:true
        });
        if (!review.isConfirmed) return;
      }
      eligible.forEach(order => { order.status = action; });
      this.showNotification(eligible.length + ' / ' + selectedOrderObjects.length + ' · ' + action, 'info');
      this.selectedOrders = [];
      this.calculateStats();
    },

    newOrder() {
      const element = document.getElementById('orderModal');
      const form = element.querySelector('form');
      const modal = Modal.getOrCreateInstance(element);
      form.onsubmit = event => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        const quantity = Number(data.quantity);
        const price = Number(data.price);
        const id = Math.max(0,...this.orders.map(order => order.id))+1;
        this.orders.unshift({
          id, orderNumber:'ORD-' + new Date().getFullYear() + '-' + String(id).padStart(3,'0'),
          customer:{name:data.name,email:data.email,avatar:'./assets/images/avatar-placeholder.svg'},
          items:[{name:data.product,quantity,price}],itemCount:quantity,total:Number((quantity*price).toFixed(2)),
          shippingAddress:data.address,status:'pending',orderDate:new Date().toISOString().slice(0,10)
        });
        this.searchQuery = this.statusFilter = this.dateFilter = '';
        form.reset();
        modal.hide();
      };
      modal.show();
    },

    orderDetails(order) {
      return [
        order.orderDate,order.customer.name,order.customer.email,order.shippingAddress,
        ...order.items.map(item => item.name+' · '+item.quantity+' × $'+item.price.toFixed(2)),
        '$'+order.total.toFixed(2)+' · '+order.status
      ];
    },

    viewOrder(order) {
      details(order.orderNumber,this.orderDetails(order));
    },

    trackOrder(order) {
      const stages = order.status === 'cancelled' ? ['pending','cancelled'] : ['pending','processing','shipped','delivered'];
      details(order.orderNumber,[order.shippingAddress,...stages.map((stage,i) =>
        (i <= stages.indexOf(order.status) ? '✓ ' : '○ ') + stage)]);
    },

    printInvoice(order) {
      details(order.orderNumber,this.orderDetails(order),true);
    },

    cancelOrder(order) {
      if (confirm(`Are you sure you want to cancel order ${order.orderNumber}?`)) {
        order.status = 'cancelled';
        this.calculateStats();
        this.showNotification('Order cancelled successfully!', 'success');
      }
    },

    exportOrders(selected = false) {
      const rows = selected ? this.filteredOrders.filter(o => this.selectedOrders.includes(o.id)) : this.filteredOrders;
      download('orders.csv',csv([
        ['Order Number','Customer','Email','Items','Total','Status','Date'],
        ...rows.map(o => [o.orderNumber,o.customer.name,o.customer.email,o.itemCount,o.total,o.status,o.orderDate])
      ]),'text/csv');
    },

    showNotification(message, type = 'info') {
      if (typeof Swal !== 'undefined') {
        Swal.fire({
          title: message,
          icon: type === 'success' ? 'success' : type === 'error' ? 'error' : 'info',
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 3000
        });
      } else {
        alert(message);
      }
    },

    initCharts() {
      // Prevent multiple chart initializations
      if (this.chartsInitialized) return;

      this.initOrderTrendsChart();
      this.initStatusChart();
      this.initPeriodSelector();
      this.chartsInitialized = true;
    },

    buildDayLabels(count) {
      const today = new Date();
      return Array.from({ length: count }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() - (count - 1 - i));
        return count <= 7
          ? d.toLocaleDateString('en-US', { weekday: 'short' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      });
    },

    generateTrendsData(count) {
      return {
        orders: Array.from({ length: count }, () => Math.floor(Math.random() * 30) + 8),
        revenue: Array.from({ length: count }, () => Math.floor(Math.random() * 3500) + 800),
      };
    },

    initPeriodSelector() {
      const map = { trends7d: 7, trends30d: 30, trends90d: 90 };
      document.querySelectorAll('input[name="trendsPeriod"]').forEach(input => {
        input.addEventListener('change', (e) => {
          const count = map[e.target.id];
          const chart = charts.orderTrends;
          if (!count || !chart) return;
          const { orders, revenue } = this.generateTrendsData(count);
          chart.data.labels = this.buildDayLabels(count);
          chart.data.datasets[0].data = orders;
          chart.data.datasets[1].data = revenue;
          chart.update();
        });
      });
    },

    initOrderTrendsChart() {
      const chartElement = document.getElementById('orderTrendsChart');
      if (!chartElement) {
        console.warn('Order trends chart element not found');
        return;
      }

      const series = (label, data, i, yAxisID) => ({
        label,
        data,
        yAxisID,
        borderColor: () => categorical(2)[i],
        backgroundColor: areaGradient(() => categorical(2)[i], 0.5, 0.1),
        pointBackgroundColor: () => categorical(2)[i],
        fill: true
      });

      try {
        charts.orderTrends = createChart(chartElement, {
          type: 'line',
          data: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [
              series('Orders', [12, 19, 15, 27, 24, 32, 28], 0, 'y'),
              series('Revenue', [1200, 1900, 1500, 2700, 2400, 3200, 2800], 1, 'y1')
            ]
          },
          options: {
            interaction: { mode: 'index', intersect: false },
            scales: {
              x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 12 } },
              // Auto-ranged rather than pinned to zero, so the week's movement reads.
              y: { grace: '10%', ticks: { maxTicksLimit: 6 }, title: { display: true, text: 'Orders' } },
              y1: {
                position: 'right',
                grace: '10%',
                grid: { display: false },
                ticks: { maxTicksLimit: 6 },
                title: { display: true, text: 'Revenue ($)' }
              }
            },
            plugins: {
              legend: { position: 'bottom' },
              tooltip: {
                callbacks: {
                  label: ctx => (ctx.datasetIndex === 0 ? `${ctx.parsed.y} orders` : `$${ctx.parsed.y}`)
                }
              }
            }
          }
        }, { height: 300 });
      } catch (error) {
        console.error('Error rendering order trends chart:', error);
      }
    },

    initStatusChart() {
      const chartElement = document.getElementById('statusChart');
      if (!chartElement) {
        console.warn('Status chart element not found');
        return;
      }

      try {
        charts.status = createChart(chartElement, {
          type: 'doughnut',
          data: {
            labels: this.statusStats.map(stat => stat.name),
            datasets: [{
              label: 'Orders',
              data: this.statusStats.map(stat => stat.count),
              backgroundColor: this.statusStats.map(stat => stat.color)
            }]
          },
          options: {
            cutout: '70%',
            plugins: {
              legend: { display: false },
              tooltip: { callbacks: { label: ctx => `${ctx.label}: ${ctx.parsed} orders` } },
              sliceLabels: { color: onFillInk() }
            }
          },
          plugins: [sliceLabelsPlugin]
        }, { height: 200 });
      } catch (error) {
        console.error('Error rendering status chart:', error);
      }
    },

    get paginatedOrders() {
      const start = (this.currentPage - 1) * this.itemsPerPage;
      const end = start + this.itemsPerPage;
      return this.filteredOrders.slice(start, end);
    },

    get totalPages() {
      return Math.ceil(this.filteredOrders.length / this.itemsPerPage);
    },

    get visiblePages() {
      if (this.totalPages <= 1) return [1];

      const pages = [];

      // Always show first page
      pages.push(1);
      
      if (this.totalPages <= 7) {
        // If total pages is small, show all
        for (let i = 2; i <= this.totalPages; i++) {
          pages.push(i);
        }
      } else {
        // Complex pagination logic
        if (this.currentPage <= 4) {
          // Near the beginning
          for (let i = 2; i <= 5; i++) {
            pages.push(i);
          }
          pages.push('...');
          pages.push(this.totalPages);
        } else if (this.currentPage >= this.totalPages - 3) {
          // Near the end
          pages.push('...');
          for (let i = this.totalPages - 4; i <= this.totalPages; i++) {
            pages.push(i);
          }
        } else {
          // In the middle
          pages.push('...');
          for (let i = this.currentPage - 1; i <= this.currentPage + 1; i++) {
            pages.push(i);
          }
          pages.push('...');
          pages.push(this.totalPages);
        }
      }
      
      return pages;
    },

    goToPage(page) {
      if (page >= 1 && page <= this.totalPages) {
        this.currentPage = page;
      }
    }
    };
  });

  // Search component for header
  Alpine.data('searchComponent', createSearchComponent({ getResults: () => [] }));

  // Theme switch component
  Alpine.data('themeSwitch', () => ({
    currentTheme: 'light',

    init() {
      this.currentTheme = localStorage.getItem('theme') || 'light';
      document.documentElement.setAttribute('data-bs-theme', this.currentTheme);
    },

    toggle() {
      this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-bs-theme', this.currentTheme);
      localStorage.setItem('theme', this.currentTheme);
    }
  }));
});