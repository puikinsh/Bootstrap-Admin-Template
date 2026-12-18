import { csv, details } from '../utils/actions.js';
import Alpine from 'alpinejs';
import Swal from 'sweetalert2';
import { createSearchComponent } from '../utils/search-component.js';

document.addEventListener('alpine:init', () => {
  Alpine.data('settingsComponent', () => ({
    // UI State
    sidebarVisible: false,
    activeSection: 'general',
    
    // Storage Information
    storageUsed: 47.3,
    storageTotal: 100,
    
    // Settings Data
    settings: {
      // General Settings
      language: 'en',
      timezone: 'America/New_York',
      dateFormat: 'MM/DD/YYYY',
      autoSave: true,
      
      // Appearance Settings
      theme: 'light',
      collapsedSidebar: false,
      animations: true,
      highContrast: false,
      
      // Notifications Settings
      notifications: {
        desktop: true,
        email: true,
        sound: false,
        marketing: false
      },
      
      // Privacy Settings
      privacy: {
        analytics: true,
        performance: true,
        activityHistory: true
      },
      
      // Storage Settings
      storage: {
        autoCleanup: true,
        cacheLimit: '1000'
      }
    },
    
    // Navigation Sections
    sections: [
      {
        id: 'general',
        name: 'General',
        icon: 'bi-gear'
      },
      {
        id: 'appearance',
        name: 'Appearance',
        icon: 'bi-palette'
      },
      {
        id: 'notifications',
        name: 'Notifications',
        icon: 'bi-bell'
      },
      {
        id: 'privacy',
        name: 'Privacy',
        icon: 'bi-shield-check'
      },
      {
        id: 'storage',
        name: 'Storage',
        icon: 'bi-hdd'
      }
    ],

    init() {
      this.loadSettings();
      this.storageUsed = Number(localStorage.getItem('metis.demo.storage')) || this.storageUsed;
      this.settings.theme = document.documentElement.dataset.themeMode;
      let currentLanguage = document.documentElement.lang;
      this.settings.language = currentLanguage;
      window.addEventListener('legacychange', ({ detail }) => {
        if (detail.lang !== currentLanguage) {
          this.settings.language = detail.lang;
          currentLanguage = detail.lang;
        }
      });
      document.addEventListener('metis:theme', event => {
        this.settings.theme = event.detail.mode;
      });
    },

    // Computed Properties
    get storagePercentage() {
      return (this.storageUsed / this.storageTotal) * 100;
    },

    get storageRemaining() {
      return (this.storageTotal - this.storageUsed).toFixed(1);
    },

    // Settings Management
    loadSettings() {
      const savedSettings = localStorage.getItem('appSettings');
      if (!savedSettings) return;
      try {
        const parsed = JSON.parse(savedSettings);
        if (!parsed || typeof parsed !== 'object') throw new Error('not an object');
        // Only merge keys that already exist on this.settings with matching primitive type.
        // Skip 'theme' to preserve the value applied in init().
        const merged = { ...this.settings };
        for (const key of Object.keys(this.settings)) {
          if (key === 'theme') continue;
          if (key in parsed && typeof parsed[key] === typeof this.settings[key]) {
            merged[key] = parsed[key];
          }
        }
        this.settings = merged;
      } catch (error) {
        console.warn('Failed to load saved settings:', error);
        localStorage.removeItem('appSettings');
      }
    },

    saveSettings() {
      try {
        localStorage.setItem('appSettings', JSON.stringify(this.settings));
        this.showNotification('Settings saved successfully!', 'success');
        
        document.dispatchEvent(new CustomEvent('metis:theme-request', { detail: this.settings.theme }));
        window.legacyPreferences.setLanguage(this.settings.language);
      } catch (error) {
        this.showNotification('Failed to save settings', 'error');
        console.error('Failed to save settings:', error);
      }
    },

    resetSettings() {
      if (confirm('Are you sure you want to reset all settings to their default values? This action cannot be undone.')) {
        // Reset to default values
        this.settings = {
          language: 'en',
          timezone: 'America/New_York',
          dateFormat: 'MM/DD/YYYY',
          autoSave: true,
          theme: 'light',
          collapsedSidebar: false,
          animations: true,
          highContrast: false,
          notifications: {
            desktop: true,
            email: true,
            sound: false,
            marketing: false
          },
          privacy: {
            analytics: true,
            performance: true,
            activityHistory: true
          },
          storage: {
            autoCleanup: true,
            cacheLimit: '1000'
          }
        };
        
        // Clear localStorage
        localStorage.removeItem('appSettings');
        
        // Apply default theme
        document.dispatchEvent(new CustomEvent('metis:theme-request', { detail: 'light' }));
        window.legacyPreferences.setLanguage('en');
        
        this.showNotification('Settings reset to defaults', 'success');
      }
    },

    // Navigation
    setActiveSection(sectionId) {
      this.activeSection = sectionId;
    },

    toggleSidebar() {
      this.sidebarVisible = !this.sidebarVisible;
    },

    // Theme Management
    setTheme(theme) {
      this.settings.theme = theme;
      
      // Save immediately for theme changes
      this.saveSettings();
    },

    // Storage Management
    clearCache() {
      // The template only has a simulated storage quota.
      localStorage.setItem('metis.demo.storage',String(Math.max(this.storageUsed-5,30)));
      this.showNotification('Demo cache cleared', 'success');
      
      // Simulate storage reduction
      this.storageUsed = Math.max(this.storageUsed - 5, 30);
    },

    optimizeStorage() {
      localStorage.setItem('metis.demo.storage',String(Math.max(this.storageUsed-2,35)));
      this.showNotification('Demo storage optimized', 'success');
      
      // Simulate storage reduction
      this.storageUsed = Math.max(this.storageUsed - 2, 35);
    },

    // Data Export
    exportData(format) {
      const exportData = {
        settings: this.settings,
        exportDate: new Date().toISOString(),
        format: format
      };
      
      let content, mimeType, filename;
      
      switch (format) {
        case 'json':
          content = JSON.stringify(exportData, null, 2);
          mimeType = 'application/json';
          filename = 'settings-export.json';
          break;
        case 'csv':
          content = this.convertToCSV(exportData);
          mimeType = 'text/csv';
          filename = 'settings-export.csv';
          break;
        case 'pdf':
          details('Settings',[JSON.stringify(this.settings,null,2)],true);
          return;
        case 'xml':
          content = this.convertToXML(exportData);
          mimeType = 'application/xml';
          filename = 'settings-export.xml';
          break;
        default:
          this.showNotification('Unsupported export format', 'error');
          return;
      }
      
      // Create and trigger download
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      this.showNotification(`Data exported as ${format.toUpperCase()}`, 'success');
    },

    convertToCSV(data) {
      const rows = [];
      rows.push(['Setting','Value']);
      
      const flattenObject = (obj, prefix = '') => {
        for (const key in obj) {
          if (typeof obj[key] === 'object' && obj[key] !== null) {
            flattenObject(obj[key], prefix + key + '.');
          } else {
            rows.push([prefix+key,obj[key]]);
          }
        }
      };
      
      flattenObject(data.settings);
      return csv(rows);
    },

    convertToXML(data) {
      const convertObjectToXML = (obj, indent = 0) => {
        let xml = '';
        const indentStr = '  '.repeat(indent);
        
        for (const key in obj) {
          if (typeof obj[key] === 'object' && obj[key] !== null) {
            xml += `${indentStr}<${key}>\n`;
            xml += convertObjectToXML(obj[key], indent + 1);
            xml += `${indentStr}</${key}>\n`;
          } else {
            xml += `${indentStr}<${key}>${obj[key]}</${key}>\n`;
          }
        }
        
        return xml;
      };
      
      return `<?xml version="1.0" encoding="UTF-8"?>\n<export>\n${convertObjectToXML(data, 1)}</export>`;
    },

    // Utility Methods
    showNotification(message, type = 'info') {
      if (typeof Swal !== 'undefined') {
        Swal.fire({
          title: message,
          icon: type === 'success' ? 'success' : type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'info',
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 3000
        });
      } else {
        alert(message);
      }
    }
  }));

  // Search component for header
  Alpine.data('searchComponent', createSearchComponent({ getResults: () => [] }));
});
