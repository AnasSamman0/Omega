/**
 * =============================================================================
 *  Dashboard Pages
 *  Dashboard page definitions and rendering
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DashboardPages {
  constructor() {
    this.pages = new Map(); // pageId -> page definition
    this.routes = new Map(); // route -> pageId
    this.templates = new Map(); // templateId -> template HTML
    this.config = {
      enabled: true,
      defaultTheme: 'light',
      cacheEnabled: true,
      cacheTimeout: 300000, // 5 minutes
      maxPages: 50,
      defaultLayout: 'default'
    };
  }

  /**
   * Initialize dashboard pages
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load pages
      await this.loadPages();
      
      // Load routes
      await this.loadRoutes();
      
      // Load templates
      await this.loadTemplates();
      
      // Register default pages
      this.registerDefaultPages();
      
      logger.info('Dashboard pages initialized');
    } catch (error) {
      logger.error('Failed to initialize dashboard pages:', error);
      throw error;
    }
  }

  /**
   * Load page configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('dashboard_pages_config', {
        enabled: true,
        defaultTheme: 'light',
        cacheEnabled: true,
        cacheTimeout: 300000,
        maxPages: 50,
        defaultLayout: 'default',
        features: {
          customPages: true,
          pageBuilder: true,
          pageTemplates: true,
          responsive: true,
          seoOptimization: true
        },
        navigation: {
          showSidebar: true,
          showTopBar: true,
          showBreadcrumb: true,
          showFooter: true
        },
        performance: {
          lazyLoading: true,
          codeSplitting: true,
          pageCaching: true,
          minification: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Dashboard pages configuration loaded');
    } catch (error) {
      logger.error('Error loading dashboard pages configuration:', error);
    }
  }

  /**
   * Load pages
   */
  async loadPages() {
    try {
      const jsonStore = getService('jsonStore');
      const pages = await jsonStore.read('dashboard_pages', {});
      
      for (const [pageId, pageData] of Object.entries(pages)) {
        this.pages.set(pageId, pageData);
      }
      
      logger.debug(`Loaded ${this.pages.size} dashboard pages`);
    } catch (error) {
      logger.error('Error loading dashboard pages:', error);
    }
  }

  /**
   * Load routes
   */
  async loadRoutes() {
    try {
      const jsonStore = getService('jsonStore');
      const routes = await jsonStore.read('dashboard_routes', {});
      
      for (const [route, pageId] of Object.entries(routes)) {
        this.routes.set(route, pageId);
      }
      
      logger.debug(`Loaded ${this.routes.size} dashboard routes`);
    } catch (error) {
      logger.error('Error loading dashboard routes:', error);
    }
  }

  /**
   * Load templates
   */
  async loadTemplates() {
    try {
      const jsonStore = getService('jsonStore');
      const templates = await jsonStore.read('dashboard_templates', {});
      
      for (const [templateId, templateData] of Object.entries(templates)) {
        this.templates.set(templateId, templateData);
      }
      
      logger.debug(`Loaded ${this.templates.size} dashboard templates`);
    } catch (error) {
      logger.error('Error loading dashboard templates:', error);
    }
  }

  /**
   * Register default pages
   */
  registerDefaultPages() {
    // Register dashboard home page
    this.registerPage('dashboard', {
      name: 'Dashboard',
      description: 'Main dashboard page',
      route: '/dashboard',
      template: 'dashboard',
      layout: 'default',
      title: 'Dashboard',
      meta: {
        description: 'Main dashboard with widgets and analytics',
        keywords: 'dashboard, analytics, widgets',
        robots: 'index,follow'
      },
      sections: [
        'header',
        'sidebar',
        'main',
        'widgets',
        'footer'
      ],
      widgets: [
        'premium_status',
        'level_overview',
        'analytics_chart',
        'leaderboard',
        'activity_feed'
      ],
      permissions: ['dashboard.view'],
      auth: true,
      cacheable: true
    });

    // Register analytics page
    this.registerPage('analytics', {
      name: 'Analytics',
      description: 'Analytics and reporting page',
      route: '/analytics',
      template: 'analytics',
      layout: 'default',
      title: 'Analytics',
      meta: {
        description: 'Detailed analytics and reporting',
        keywords: 'analytics, reports, metrics',
        robots: 'index,follow'
      },
      sections: [
        'header',
        'sidebar',
        'main',
        'charts',
        'tables',
        'footer'
      ],
      widgets: [
        'analytics_overview',
        'revenue_chart',
        'user_activity',
        'performance_metrics'
      ],
      permissions: ['analytics.view'],
      auth: true,
      cacheable: false
    });

    // Register premium page
    this.registerPage('premium', {
      name: 'Premium',
      description: 'Premium subscription management',
      route: '/premium',
      template: 'premium',
      layout: 'default',
      title: 'Premium',
      meta: {
        description: 'Manage your premium subscription',
        keywords: 'premium, subscription, billing',
        robots: 'noindex,nofollow'
      },
      sections: [
        'header',
        'sidebar',
        'main',
        'subscription',
        'billing',
        'features',
        'footer'
      ],
      widgets: [
        'premium_status',
        'subscription_details',
        'billing_history',
        'usage_stats'
      ],
      permissions: ['premium.view'],
      auth: true,
      cacheable: false
    });

    // Register levels page
    this.registerPage('levels', {
      name: 'Levels',
      description: 'Level system and XP management',
      route: '/levels',
      template: 'levels',
      layout: 'default',
      title: 'Levels',
      meta: {
        description: 'View levels, XP, and leaderboards',
        keywords: 'levels, xp, leaderboard',
        robots: 'index,follow'
      },
      sections: [
        'header',
        'sidebar',
        'main',
        'level_info',
        'leaderboard',
        'rewards',
        'footer'
      ],
      widgets: [
        'level_overview',
        'leaderboard',
        'level_progress',
        'rewards_status'
      ],
      permissions: ['levels.view'],
      auth: true,
      cacheable: true
    });

    // Register settings page
    this.registerPage('settings', {
      name: 'Settings',
      description: 'Dashboard and user settings',
      route: '/settings',
      template: 'settings',
      layout: 'default',
      title: 'Settings',
      meta: {
        description: 'Manage your dashboard settings',
        keywords: 'settings, preferences, configuration',
        robots: 'noindex,nofollow'
      },
      sections: [
        'header',
        'sidebar',
        'main',
        'user_settings',
        'dashboard_settings',
        'theme_settings',
        'footer'
      ],
      widgets: [
        'user_profile',
        'preferences',
        'theme_selector'
      ],
      permissions: ['settings.view'],
      auth: true,
      cacheable: false
    });

    // Register help page
    this.registerPage('help', {
      name: 'Help',
      description: 'Help and documentation',
      route: '/help',
      template: 'help',
      layout: 'default',
      title: 'Help',
      meta: {
        description: 'Help documentation and support',
        keywords: 'help, documentation, support',
        robots: 'index,follow'
      },
      sections: [
        'header',
        'sidebar',
        'main',
        'documentation',
        'faq',
        'support',
        'footer'
      ],
      widgets: [
        'help_topics',
        'quick_links',
        'contact_support'
      ],
      permissions: [],
      auth: false,
      cacheable: true
    });

    logger.debug('Registered default pages');
  }

  /**
   * Register page
   * @param {string} pageId - Page ID
   * @param {object} page - Page definition
   */
  registerPage(pageId, page) {
    try {
      const pageData = {
        id: pageId,
        name: page.name,
        description: page.description,
        route: page.route,
        template: page.template,
        layout: page.layout || this.config.defaultLayout,
        title: page.title,
        meta: page.meta || {},
        sections: page.sections || [],
        widgets: page.widgets || [],
        permissions: page.permissions || [],
        auth: page.auth !== false,
        cacheable: page.cacheable !== false,
        created: Date.now(),
        version: '1.0.0'
      };

      this.pages.set(pageId, pageData);
      this.routes.set(page.route, pageId);
      
      logger.debug(`Registered page: ${pageId} (${page.route})`);

    } catch (error) {
      logger.error('Error registering page:', error);
    }
  }

  /**
   * Get page by ID
   * @param {string} pageId - Page ID
   * @returns {object|null} Page definition
   */
  getPage(pageId) {
    return this.pages.get(pageId) || null;
  }

  /**
   * Get page by route
   * @param {string} route - Route path
   * @returns {object|null} Page definition
   */
  getPageByRoute(route) {
    const pageId = this.routes.get(route);
    return pageId ? this.getPage(pageId) : null;
  }

  /**
   * Get all pages
   * @param {object} filters - Page filters
   * @returns {Array} Array of pages
   */
  getAllPages(filters = {}) {
    let pages = Array.from(this.pages.values());

    // Apply filters
    if (filters.auth !== undefined) {
      pages = pages.filter(p => p.auth === filters.auth);
    }

    if (filters.cacheable !== undefined) {
      pages = pages.filter(p => p.cacheable === filters.cacheable);
    }

    if (filters.permissions) {
      pages = pages.filter(p => 
        filters.permissions.every(perm => p.permissions.includes(perm))
      );
    }

    return pages;
  }

  /**
   * Render page
   * @param {string} pageId - Page ID
   * @param {object} data - Page data
   * @returns {string} Rendered HTML
   */
  async renderPage(pageId, data = {}) {
    try {
      const page = this.getPage(pageId);
      
      if (!page) {
        return this.renderErrorPage(404, 'Page not found');
      }

      // Check permissions
      if (page.auth && !data.user) {
        return this.renderErrorPage(401, 'Authentication required');
      }

      if (page.permissions && page.permissions.length > 0) {
        const hasPermission = page.permissions.some(perm => 
          data.user?.permissions?.includes(perm)
        );
        
        if (!hasPermission) {
          return this.renderErrorPage(403, 'Insufficient permissions');
        }
      }

      // Get page template
      const template = this.getTemplate(page.template);
      if (!template) {
        return this.renderErrorPage(500, 'Template not found');
      }

      // Get layout template
      const layout = this.getTemplate(page.layout);
      if (!layout) {
        return this.renderErrorPage(500, 'Layout not found');
      }

      // Prepare page data
      const pageData = {
        page,
        user: data.user,
        theme: data.theme || this.config.defaultTheme,
        config: this.config,
        sections: {},
        widgets: {},
        meta: page.meta,
        ...data
      };

      // Render sections
      for (const section of page.sections) {
        pageData.sections[section] = await this.renderSection(section, pageData);
      }

      // Render widgets
      for (const widgetId of page.widgets) {
        pageData.widgets[widgetId] = await this.renderWidget(widgetId, pageData);
      }

      // Render page content
      const pageContent = this.renderTemplate(template, pageData);
      
      // Render layout with page content
      const layoutData = {
        ...pageData,
        content: pageContent
      };

      const html = this.renderTemplate(layout, layoutData);

      return html;

    } catch (error) {
      logger.error('Error rendering page:', error);
      return this.renderErrorPage(500, 'Internal server error');
    }
  }

  /**
   * Render section
   * @param {string} sectionId - Section ID
   * @param {object} data - Section data
   * @returns {string} Rendered HTML
   */
  async renderSection(sectionId, data) {
    try {
      const sectionTemplate = this.getSectionTemplate(sectionId);
      
      if (!sectionTemplate) {
        return `<div class="section">Section not found: ${sectionId}</div>`;
      }

      return this.renderTemplate(sectionTemplate, data);

    } catch (error) {
      logger.error('Error rendering section:', error);
      return `<div class="section">Error rendering section: ${error.message}</div>`;
    }
  }

  /**
   * Render widget
   * @param {string} widgetId - Widget ID
   * @param {object} data - Widget data
   * @returns {string} Rendered HTML
   */
  async renderWidget(widgetId, data) {
    try {
      const dashboardComponents = getService('dashboardComponents');
      
      return await dashboardComponents.renderWidget(widgetId, data);

    } catch (error) {
      logger.error('Error rendering widget:', error);
      return `<div class="widget">Error rendering widget: ${error.message}</div>`;
    }
  }

  /**
   * Get template
   * @param {string} templateId - Template ID
   * @returns {object|null} Template definition
   */
  getTemplate(templateId) {
    return this.templates.get(templateId) || null;
  }

  /**
   * Get section template
   * @param {string} sectionId - Section ID
   * @returns {string} Section template HTML
   */
  getSectionTemplate(sectionId) {
    const sectionTemplates = {
      header: `
        <header class="dashboard-header">
          <div class="header-left">
            <h1 class="page-title">{{page.title}}</h1>
            {{#if page.meta.description}}
            <p class="page-description">{{page.meta.description}}</p>
            {{/if}}
          </div>
          <div class="header-right">
            {{#if user}}
            <div class="user-menu">
              <div class="user-avatar">
                <img src="{{user.avatar}}" alt="{{user.username}}">
              </div>
              <div class="user-info">
                <div class="user-name">{{user.username}}</div>
                <div class="user-role">{{user.role}}</div>
              </div>
            </div>
            {{/if}}
          </div>
        </header>
      `,
      
      sidebar: `
        <aside class="dashboard-sidebar">
          <nav class="sidebar-nav">
            <ul class="nav-list">
              <li class="nav-item">
                <a href="/dashboard" class="nav-link {{#if page.route "/dashboard"}}active{{/if}}">
                  <i class="icon-dashboard"></i>
                  <span>Dashboard</span>
                </a>
              </li>
              <li class="nav-item">
                <a href="/analytics" class="nav-link {{#if page.route "/analytics"}}active{{/if}}">
                  <i class="icon-analytics"></i>
                  <span>Analytics</span>
                </a>
              </li>
              <li class="nav-item">
                <a href="/premium" class="nav-link {{#if page.route "/premium"}}active{{/if}}">
                  <i class="icon-premium"></i>
                  <span>Premium</span>
                </a>
              </li>
              <li class="nav-item">
                <a href="/levels" class="nav-link {{#if page.route "/levels"}}active{{/if}}">
                  <i class="icon-levels"></i>
                  <span>Levels</span>
                </a>
              </li>
              <li class="nav-item">
                <a href="/settings" class="nav-link {{#if page.route "/settings"}}active{{/if}}">
                  <i class="icon-settings"></i>
                  <span>Settings</span>
                </a>
              </li>
            </ul>
          </nav>
        </aside>
      `,
      
      main: `
        <main class="dashboard-main">
          {{#if sections.header}}
          {{sections.header}}
          {{/if}}
          <div class="main-content">
            {{content}}
          </div>
        </main>
      `,
      
      footer: `
        <footer class="dashboard-footer">
          <div class="footer-content">
            <div class="footer-left">
              <p>&copy; {{year}} Discord Bot Dashboard. All rights reserved.</p>
            </div>
            <div class="footer-right">
              <a href="/help">Help</a>
              <a href="/privacy">Privacy</a>
              <a href="/terms">Terms</a>
            </div>
          </div>
        </footer>
      `
    };

    return sectionTemplates[sectionId] || '';
  }

  /**
   * Render error page
   * @param {number} code - Error code
   * @param {string} message - Error message
   * @returns {string} Error page HTML
   */
  renderErrorPage(code, message) {
    const errorTemplate = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Error ${code} - Discord Bot Dashboard</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 0;
            background: #f5f5f5;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
          }
          .error-container {
            text-align: center;
            background: white;
            padding: 2rem;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            max-width: 400px;
          }
          .error-code {
            font-size: 4rem;
            font-weight: bold;
            color: #dc3545;
            margin: 0;
          }
          .error-message {
            font-size: 1.2rem;
            color: #666;
            margin: 1rem 0;
          }
          .error-actions {
            margin-top: 2rem;
          }
          .btn {
            display: inline-block;
            padding: 0.75rem 1.5rem;
            background: #007bff;
            color: white;
            text-decoration: none;
            border-radius: 4px;
            margin: 0 0.5rem;
          }
          .btn:hover {
            background: #0056b3;
          }
        </style>
      </head>
      <body>
        <div class="error-container">
          <div class="error-code">${code}</div>
          <div class="error-message">${message}</div>
          <div class="error-actions">
            <a href="/dashboard" class="btn">Go to Dashboard</a>
            <a href="/help" class="btn">Get Help</a>
          </div>
        </div>
      </body>
      </html>
    `;

    return errorTemplate;
  }

  /**
   * Render template
   * @param {string} template - Template string
   * @param {object} data - Template data
   * @returns {string} Rendered HTML
   */
  renderTemplate(template, data) {
    // Simple template rendering - in production, this would use a proper template engine
    let html = template;
    
    // Replace simple variables
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'string' || typeof value === 'number') {
        const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
        html = html.replace(regex, value);
      }
    }

    // Handle if blocks
    html = html.replace(/{{#if (\w+)}}([\s\S]*?){{\/if}}/g, (match, condition, content) => {
      const value = this.getNestedValue(data, condition);
      return value ? content : '';
    });

    // Handle unless blocks
    html = html.replace(/{{#unless (\w+)}}([\s\S]*?){{\/unless}}/g, (match, condition, content) => {
      const value = this.getNestedValue(data, condition);
      return !value ? content : '';
    });

    // Handle each blocks
    html = html.replace(/{{#each (\w+)}}([\s\S]*?){{\/each}}/g, (match, arrayName, content) => {
      const array = this.getNestedValue(data, arrayName);
      if (!Array.isArray(array)) return '';
      
      return array.map((item, index) => {
        let itemContent = content;
        
        // Replace {{this}} with current item
        itemContent = itemContent.replace(/{{this}}/g, item);
        
        // Replace {{@index}} with current index
        itemContent = itemContent.replace(/{{@index}}/g, index);
        
        // Replace item properties
        for (const [key, value] of Object.entries(item)) {
          if (typeof value === 'string' || typeof value === 'number') {
            const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
            itemContent = itemContent.replace(regex, value);
          }
        }
        
        return itemContent;
      }).join('');
    });

    return html;
  }

  /**
   * Get nested value from object
   * @param {object} obj - Object
   * @param {string} path - Dot-separated path
   * @returns {any} Nested value
   */
  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current && current[key], obj);
  }

  /**
   * Get page statistics
   * @returns {object} Page statistics
   */
  getStatistics() {
    return {
      totalPages: this.pages.size,
      totalRoutes: this.routes.size,
      totalTemplates: this.templates.size,
      cachedPages: 0, // This would track cached pages
      config: this.config
    };
  }
}

module.exports = { DashboardPages };
