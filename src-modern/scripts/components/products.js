import { linkedRow } from '../utils/dashboard-records.js';
import sampleProducts from '../data/products.js';
import { Modal } from 'bootstrap';
import { csv, details, download, importCsv, load, save, t } from '../utils/actions.js';
import Alpine from 'alpinejs';
import Swal from 'sweetalert2';
import { createChart, areaGradient, cartesianScales, sliceLabelsPlugin } from '../utils/charts.js';
import { categorical, accent, STATUS, onFillInk } from '../utils/chart-palette.js';
import { createSearchComponent } from '../utils/search-component.js';

document.addEventListener('alpine:init', () => {
  Alpine.data('productTable', () => {
    // Chart instances live outside Alpine's reactive state (see analytics.js).
    const charts = {};

    return {
    products: [],
    filteredProducts: [],
    selectedProducts: [],
    currentPage: 1,
    itemsPerPage: 10,
    searchQuery: '',
    categoryFilter: '',
    stockFilter: '',
    sortField: 'name',
    sortDirection: 'asc',
    isLoading: false,
    chartsInitialized: false,

    // Statistics
    stats: {
      total: 0,
      inStock: 0,
      lowStock: 0,
      totalValue: 0
    },

    categoryStats: [],

    init() {
      this.products = sampleProducts();
      this.products = load('products',this.products);
      const target = linkedRow('product', this.products);
      if (target) this.$nextTick(() => this.viewProduct(target));
      this.$watch('products', value => save('products',value));
      importCsv(['name','sku','category','price','stock','status'],rows => {
        const used = new Set(this.products.map(p => p.sku.toLowerCase()));
        let id = Math.max(Date.now(),...this.products.map(p => p.id));
        const products = rows.map(row => {
          const price = Number(row.price);
          const stock = Number(row.stock);
          if (!Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0 ||
              !['published','pending','draft'].includes(row.status) ||
              !['electronics','clothing','books','home'].includes(row.category) ||
              used.has(row.sku.toLowerCase())) throw new Error('Invalid product');
          used.add(row.sku.toLowerCase());
          return {...row,id:++id,price,stock,created:new Date().toISOString().slice(0,10),
            image:'./assets/images/product-placeholder.svg',description:''};
        });
        this.products.unshift(...products);
        this.filterProducts();
        this.calculateStats();
      });
      this.filterProducts();
      this.calculateStats();
      
      // Delay chart initialization to ensure DOM is fully ready
      setTimeout(() => {
        this.initCharts();
      }, 500);
    },

    calculateStats() {
      this.stats.total = this.products.length;
      this.stats.inStock = this.products.filter(p => p.stock > 20).length;
      this.stats.lowStock = this.products.filter(p => p.stock > 0 && p.stock <= 20).length;
      this.stats.totalValue = this.products.reduce((sum, p) => sum + (p.price * p.stock), 0);

      // Calculate category distribution
      const categories = {};
      this.products.forEach(product => {
        categories[product.category] = (categories[product.category] || 0) + 1;
      });

      this.categoryStats = Object.entries(categories).map(([name, count]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        count,
        percentage: Math.round((count / this.products.length) * 100),
        color: this.getCategoryColor(name)
      }));
      const chart = charts.category;
      if (chart) {
        const stats = this.categoryStats;
        chart.data.labels = stats.map(stat => stat.name);
        chart.data.datasets[0].data = stats.map(stat => stat.count);
        chart.data.datasets[0].backgroundColor = stats.map(stat => stat.color);
        chart.update();
      }
    },

    getCategoryColor(category) {
      const colors = {
        electronics: categorical(4)[0],
        clothing: categorical(4)[1],
        books: categorical(4)[2],
        home: categorical(4)[3]
      };
      return colors[category] || STATUS.neutral;
    },

    filterProducts() {
      this.filteredProducts = this.products.filter(product => {
        const matchesSearch = !this.searchQuery || 
          product.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
          product.sku.toLowerCase().includes(this.searchQuery.toLowerCase());
        
        const matchesCategory = !this.categoryFilter || product.category === this.categoryFilter;
        
        const matchesStock = !this.stockFilter || 
          (this.stockFilter === 'in-stock' && product.stock > 20) ||
          (this.stockFilter === 'low-stock' && product.stock > 0 && product.stock <= 20) ||
          (this.stockFilter === 'out-of-stock' && product.stock === 0);

        return matchesSearch && matchesCategory && matchesStock;
      });

      this.sortProducts();
      this.currentPage = 1;
    },

    sortProducts() {
      this.filteredProducts.sort((a, b) => {
        let aVal = a[this.sortField];
        let bVal = b[this.sortField];

        if (this.sortField === 'price' || this.sortField === 'stock') {
          aVal = parseFloat(aVal);
          bVal = parseFloat(bVal);
        } else if (this.sortField === 'created') {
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
      this.filterProducts();
    },

    toggleAll(checked) {
      if (checked) {
        this.selectedProducts = this.paginatedProducts.map(p => p.id);
      } else {
        this.selectedProducts = [];
      }
    },

    bulkAction(action) {
      if (this.selectedProducts.length === 0) return;

      const selectedProductObjects = this.products.filter(p => 
        this.selectedProducts.includes(p.id)
      );

      switch (action) {
        case 'publish':
          selectedProductObjects.forEach(product => {
            product.status = 'published';
          });
          this.showNotification('Products published successfully!', 'success');
          break;
        case 'unpublish':
          selectedProductObjects.forEach(product => {
            product.status = 'draft';
          });
          this.showNotification('Products unpublished successfully!', 'info');
          break;
        case 'delete':
          if (confirm(`Are you sure you want to delete ${this.selectedProducts.length} product(s)?`)) {
            this.products = this.products.filter(p => 
              !this.selectedProducts.includes(p.id)
            );
            this.filterProducts();
            this.calculateStats();
            this.showNotification('Products deleted successfully!', 'success');
          }
          break;
      }

      this.selectedProducts = [];
    },

    editProduct(product) {
      const form = Alpine.$data(document.querySelector('[x-data="productForm"]'));
      form.form = {...product};
      const modal = document.getElementById('productModal');
      modal.querySelector('.modal-title').textContent = t('Edit product','Editar producto','تعديل المنتج');
      Modal.getOrCreateInstance(modal).show();
    },

    viewProduct(product) {
      details(product.name,[product.sku,product.category,product.status,'$'+product.price+' × '+product.stock,product.description]);
    },

    duplicateProduct(product) {
      const newProduct = {
        ...product,
        id: Math.max(Date.now(),...this.products.map(p => p.id)) + 1,
        name: product.name + ' (Copy)',
        sku: product.sku + '-COPY',
        status: 'draft',
        created: new Date().toISOString().split('T')[0]
      };
      while (this.products.some(item => item.sku === newProduct.sku)) newProduct.sku += '-COPY';
      this.products.unshift(newProduct);
      this.filterProducts();
      this.calculateStats();
      this.showNotification('Product duplicated successfully!', 'success');
    },

    deleteProduct(product) {
      if (confirm(`Are you sure you want to delete "${product.name}"?`)) {
        this.products = this.products.filter(p => p.id !== product.id);
        this.filterProducts();
        this.calculateStats();
        this.showNotification('Product deleted successfully!', 'success');
      }
    },

    exportProducts() {
      download('products.csv',csv([
        ['Name','SKU','Category','Price','Stock','Status','Created'],
        ...this.filteredProducts.map(p => [p.name,p.sku,p.category,p.price,p.stock,p.status,p.created])
      ]),'text/csv');
    },

    showNotification(message, type = 'info') {
      // Integration with SweetAlert2 or browser notification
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

      this.initSalesChart();
      this.initCategoryChart();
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

    generateSalesData(count) {
      return Array.from({ length: count }, () => Math.floor(Math.random() * 60) + 50);
    },

    initPeriodSelector() {
      const map = { sales7d: 7, sales30d: 30, sales90d: 90 };
      document.querySelectorAll('input[name="salesPeriod"]').forEach(input => {
        input.addEventListener('change', (e) => {
          const count = map[e.target.id];
          const chart = charts.sales;
          if (!count || !chart) return;
          chart.data.labels = this.buildDayLabels(count);
          chart.data.datasets[0].data = this.generateSalesData(count);
          chart.update();
        });
      });
    },

    initSalesChart() {
      const salesChart = document.getElementById('salesChart');
      if (!salesChart) {
        console.warn('Sales chart element not found');
        return;
      }

      try {
        charts.sales = createChart(salesChart, {
          type: 'line',
          data: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [{
              label: 'Sales',
              data: [65, 78, 85, 92, 88, 95, 102],
              borderColor: () => accent(),
              backgroundColor: areaGradient(() => accent(), 0.5, 0.1),
              pointBackgroundColor: () => accent(),
              fill: true
            }]
          },
          options: {
            interaction: { mode: 'index', intersect: false },
            // Auto-ranged rather than pinned to zero, so the week's movement reads.
            scales: cartesianScales({ title: 'Sales ($1000s)', beginAtZero: false }),
            plugins: {
              legend: { position: 'bottom' },
              tooltip: { callbacks: { label: ctx => `Sales: $${ctx.parsed.y}k` } }
            }
          }
        }, { height: 300 });
      } catch (error) {
        console.error('Error rendering sales chart:', error);
      }
    },

    initCategoryChart() {
      const categoryChart = document.getElementById('categoryChart');
      if (!categoryChart) {
        console.warn('Category chart element not found');
        return;
      }

      try {
        const stats = this.categoryStats;
        charts.category = createChart(categoryChart, {
          type: 'doughnut',
          data: {
            labels: stats.map(cat => cat.name),
            datasets: [{
              label: 'Products',
              data: stats.map(cat => cat.count),
              // Re-resolved on a theme change, so the sequence follows the mode.
              backgroundColor: ctx => this.getCategoryColor(stats[ctx.dataIndex]?.name.toLowerCase())
            }]
          },
          options: {
            cutout: '70%',
            plugins: {
              legend: { display: false },
              tooltip: { callbacks: { label: ctx => `${ctx.label}: ${ctx.parsed} products` } },
              sliceLabels: { color: onFillInk() }
            }
          },
          plugins: [sliceLabelsPlugin]
        }, { height: 200 });
      } catch (error) {
        console.error('Error rendering category chart:', error);
      }
    },

    get paginatedProducts() {
      const start = (this.currentPage - 1) * this.itemsPerPage;
      const end = start + this.itemsPerPage;
      return this.filteredProducts.slice(start, end);
    },

    get totalPages() {
      return Math.ceil(this.filteredProducts.length / this.itemsPerPage);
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

  // Product form component for modals
  Alpine.data('productForm', () => ({
    form: {
      name: '',
      sku: '',
      category: '',
      price: '',
      stock: '',
      description: '',
      status: 'draft'
    },

    init() {
      const modal = document.getElementById('productModal');
      const heading = modal.querySelector('.modal-title');
      const title = heading.textContent;
      const defaults = {...this.form};
      modal.addEventListener('hidden.bs.modal', () => {
        heading.textContent = title;
        this.form = {...defaults};
        modal.querySelector('input[type=file]').value = '';
      });
    },

    async saveProduct() {
      const table = Alpine.$data(document.querySelector('[x-data="productTable"]'));
      const modal = document.getElementById('productModal');
      const file = modal.querySelector('input[type=file]').files[0];
      const data = {...this.form,name:this.form.name.trim(),sku:this.form.sku.trim(),
        price:Number(this.form.price),stock:Number(this.form.stock)};
      if (!data.name || !data.sku || table.products.some(p => p.id!==data.id && p.sku.toLowerCase()===data.sku.toLowerCase())) {
        return Swal.fire({text:t('Enter a name and a unique SKU','Introduce un nombre y un SKU único','أدخل الاسم ورمزًا فريدًا')});
      }
      if (file) {
        try {
          const image = await window.createImageBitmap(file,{resizeWidth:180,resizeHeight:180});
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 180;
          canvas.getContext('2d').drawImage(image,0,0);
          data.image = canvas.toDataURL('image/jpeg');
          image.close();
        } catch { return Swal.fire({text:t('Invalid image','Imagen inválida','صورة غير صالحة')}); }
      }
      if (data.id) Object.assign(table.products.find(p => p.id===data.id),data);
      else table.products.unshift({
        id:Math.max(Date.now(),...table.products.map(p => p.id))+1,
        image:'./assets/images/product-placeholder.svg',created:new Date().toISOString().slice(0,10),...data
      });
      table.searchQuery = table.categoryFilter = table.stockFilter = '';
      table.filterProducts();
      table.calculateStats();
      Modal.getInstance(modal)?.hide();
    }
  }));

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