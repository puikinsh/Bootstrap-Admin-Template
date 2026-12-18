// ==========================================================================
// Sidebar Manager - Handle sidebar toggle and state
// Desktop: toggle between full and collapsed sidebar
// Mobile (<992px): toggle overlay sidebar with backdrop
// ==========================================================================

import { MOBILE_BREAKPOINT_PX, RESIZE_DEBOUNCE_MS } from '../utils/constants.js';
import { dashboardTools } from '../utils/dashboard-tools.js';

function populateTools(sidebar) {
  const menu = sidebar.querySelector('#toolsSubmenu');
  if (!menu) return;
  const list = menu.querySelector('ul');
  const current = new URLSearchParams(location.search).get('tool');
  for (const tool of dashboardTools) {
    const item = document.createElement('li');
    item.className = 'nav-item';
    const link = document.createElement('a');
    link.className = 'nav-link';
    link.href = tool.href;
    const icon = document.createElement('i');
    icon.className = 'bi bi-' + tool.icon;
    icon.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = tool.title;
    link.append(icon, label);
    if (tool.id === current) {
      sidebar.querySelector('.nav-link.active')?.classList.remove('active');
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
      menu.classList.add('show');
      menu.previousElementSibling.setAttribute('aria-expanded', 'true');
    }
    item.append(link);
    list.append(item);
  }
}

export class SidebarManager {
  constructor() {
    this.wrapper = document.getElementById('admin-wrapper');
    this.sidebar = document.getElementById('admin-sidebar');
    this.toggleButton = document.querySelector('[data-sidebar-toggle]');
    this.backdrop = document.querySelector('.sidebar-backdrop');

    if (!this.wrapper || !this.sidebar || !this.toggleButton) {
      console.warn('SidebarManager: Essential elements not found. Manager will be inactive.');
      return;
    }

    // Create backdrop if it doesn't exist in HTML
    if (!this.backdrop) {
      this.backdrop = document.createElement('div');
      this.backdrop.className = 'sidebar-backdrop';
      this.wrapper.appendChild(this.backdrop);
    }

    // Wire up ARIA on the toggle button
    if (this.sidebar.id) {
      this.toggleButton.setAttribute('aria-controls', this.sidebar.id);
    }

    populateTools(this.sidebar);
    this.init();
    this.bindEvents();
    this.syncAria();
  }

  syncAria() {
    const expanded = this.isMobile
      ? this.sidebar.classList.contains('show')
      : !this.wrapper.classList.contains('sidebar-collapsed');
    this.toggleButton.setAttribute('aria-expanded', String(expanded));
  }

  get isMobile() {
    return window.innerWidth < MOBILE_BREAKPOINT_PX;
  }

  init() {
    // Restore desktop collapsed state
    if (!this.isMobile) {
      const isCollapsed = localStorage.getItem('sidebar-collapsed') === 'true';
      if (isCollapsed) {
        this.wrapper.classList.add('sidebar-collapsed');
        this.toggleButton.classList.add('is-active');
      }
    }
  }

  bindEvents() {
    // Toggle button click
    this.toggleButton.addEventListener('click', () => this.toggle());

    // Close sidebar when backdrop is clicked
    this.backdrop.addEventListener('click', () => this.closeMobile());

    // Close mobile sidebar on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isMobile && this.sidebar.classList.contains('show')) {
        this.closeMobile();
      }
    });

    // Handle window resize: clean up mobile state when switching to desktop
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => this.handleResize(), RESIZE_DEBOUNCE_MS);
    });
  }

  toggle() {
    if (this.isMobile) {
      this.toggleMobile();
    } else {
      this.toggleDesktop();
    }
  }

  // --- Desktop behavior: collapse/expand sidebar ---
  toggleDesktop() {
    const isCurrentlyCollapsed = this.wrapper.classList.contains('sidebar-collapsed');
    if (isCurrentlyCollapsed) {
      this.expandDesktop();
    } else {
      this.collapseDesktop();
    }
  }

  collapseDesktop() {
    this.wrapper.classList.add('sidebar-collapsed');
    this.toggleButton.classList.add('is-active');
    localStorage.setItem('sidebar-collapsed', 'true');
    this.syncAria();
  }

  expandDesktop() {
    this.wrapper.classList.remove('sidebar-collapsed');
    this.toggleButton.classList.remove('is-active');
    localStorage.setItem('sidebar-collapsed', 'false');
    this.syncAria();
  }

  // --- Mobile behavior: overlay sidebar with backdrop ---
  toggleMobile() {
    if (this.sidebar.classList.contains('show')) {
      this.closeMobile();
    } else {
      this.openMobile();
    }
  }

  openMobile() {
    this.sidebar.classList.add('show');
    this.backdrop.classList.add('show');
    document.body.style.overflow = 'hidden'; // prevent background scroll
    this.syncAria();
  }

  closeMobile() {
    this.sidebar.classList.remove('show');
    this.backdrop.classList.remove('show');
    document.body.style.overflow = '';
    this.syncAria();
  }

  // Clean up when crossing the mobile/desktop breakpoint
  handleResize() {
    if (!this.isMobile) {
      // Switched to desktop: remove mobile overlay state
      this.sidebar.classList.remove('show');
      this.backdrop.classList.remove('show');
      document.body.style.overflow = '';

      // Restore desktop collapsed state
      const isCollapsed = localStorage.getItem('sidebar-collapsed') === 'true';
      if (isCollapsed) {
        this.wrapper.classList.add('sidebar-collapsed');
        this.toggleButton.classList.add('is-active');
      }
    } else {
      // Switched to mobile: ensure sidebar is hidden
      this.sidebar.classList.remove('show');
      this.backdrop.classList.remove('show');
      document.body.style.overflow = '';
    }
    this.syncAria();
  }
}
