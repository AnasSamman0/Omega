/**
 * =============================================================================
 *  Mobile Components
 *  Mobile-specific components and UI elements
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class MobileComponents {
  constructor() {
    this.components = new Map(); // componentId -> component definition
    this.templates = new Map(); // templateId -> template HTML
    this.gestures = new Map(); // gestureId -> gesture configuration
    this.config = {
      enabled: true,
      touchOptimized: true,
      gestureEnabled: true,
      swipeEnabled: true,
      pullToRefreshEnabled: true,
      infiniteScrollEnabled: true,
      defaultAnimationDuration: 300,
      touchThreshold: 10,
      swipeThreshold: 50,
      longPressThreshold: 500
    };
  }

  /**
   * Initialize mobile components
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load components
      await this.loadComponents();
      
      // Load templates
      await this.loadTemplates();
      
      // Load gestures
      await this.loadGestures();
      
      // Register default components
      this.registerDefaultComponents();
      
      // Setup gesture handlers
      this.setupGestureHandlers();
      
      logger.info('Mobile components initialized');
    } catch (error) {
      logger.error('Failed to initialize mobile components:', error);
      throw error;
    }
  }

  /**
   * Load component configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('mobile_components_config', {
        enabled: true,
        touchOptimized: true,
        gestureEnabled: true,
        swipeEnabled: true,
        pullToRefreshEnabled: true,
        infiniteScrollEnabled: true,
        defaultAnimationDuration: 300,
        touchThreshold: 10,
        swipeThreshold: 50,
        longPressThreshold: 500,
        features: {
          touchOptimized: true,
          gestureRecognition: true,
          swipeNavigation: true,
          pullToRefresh: true,
          infiniteScroll: true,
          animations: true,
          transitions: true,
          hapticFeedback: true
        },
        performance: {
          lazyLoading: true,
          virtualScrolling: true,
          componentCaching: true,
          imageOptimization: true,
          animationOptimization: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Mobile components configuration loaded');
    } catch (error) {
      logger.error('Error loading mobile components configuration:', error);
    }
  }

  /**
   * Load components
   */
  async loadComponents() {
    try {
      const jsonStore = getService('jsonStore');
      const components = await jsonStore.read('mobile_components', {});
      
      for (const [componentId, componentData] of Object.entries(components)) {
        this.components.set(componentId, componentData);
      }
      
      logger.debug(`Loaded ${this.components.size} mobile components`);
    } catch (error) {
      logger.error('Error loading mobile components:', error);
    }
  }

  /**
   * Load templates
   */
  async loadTemplates() {
    try {
      const jsonStore = getService('jsonStore');
      const templates = await jsonStore.read('mobile_templates', {});
      
      for (const [templateId, templateData] of Object.entries(templates)) {
        this.templates.set(templateId, templateData);
      }
      
      logger.debug(`Loaded ${this.templates.size} mobile templates`);
    } catch (error) {
      logger.error('Error loading mobile templates:', error);
    }
  }

  /**
   * Load gestures
   */
  async loadGestures() {
    try {
      const jsonStore = getService('jsonStore');
      const gestures = await jsonStore.read('mobile_gestures', {});
      
      for (const [gestureId, gestureData] of Object.entries(gestures)) {
        this.gestures.set(gestureId, gestureData);
      }
      
      logger.debug(`Loaded ${this.gestures.size} mobile gestures`);
    } catch (error) {
      logger.error('Error loading mobile gestures:', error);
    }
  }

  /**
   * Register default components
   */
  registerDefaultComponents() {
    // Mobile navigation component
    this.registerComponent('mobile_navigation', {
      name: 'Mobile Navigation',
      description: 'Touch-optimized navigation for mobile devices',
      type: 'navigation',
      touchOptimized: true,
      gestures: ['swipe', 'tap'],
      template: this.getMobileNavigationTemplate(),
      styles: this.getMobileNavigationStyles()
    });

    // Mobile sidebar component
    this.registerComponent('mobile_sidebar', {
      name: 'Mobile Sidebar',
      description: 'Slide-out sidebar for mobile devices',
      type: 'navigation',
      touchOptimized: true,
      gestures: ['swipe', 'tap'],
      template: this.getMobileSidebarTemplate(),
      styles: this.getMobileSidebarStyles()
    });

    // Mobile widget component
    this.registerComponent('mobile_widget', {
      name: 'Mobile Widget',
      description: 'Touch-optimized widget container',
      type: 'container',
      touchOptimized: true,
      gestures: ['tap', 'longpress'],
      template: this.getMobileWidgetTemplate(),
      styles: this.getMobileWidgetStyles()
    });

    // Mobile card component
    this.registerComponent('mobile_card', {
      name: 'Mobile Card',
      description: 'Touch-friendly card component',
      type: 'container',
      touchOptimized: true,
      gestures: ['tap', 'longpress'],
      template: this.getMobileCardTemplate(),
      styles: this.getMobileCardStyles()
    });

    // Mobile button component
    this.registerComponent('mobile_button', {
      name: 'Mobile Button',
      description: 'Touch-optimized button component',
      type: 'interactive',
      touchOptimized: true,
      gestures: ['tap'],
      template: this.getMobileButtonTemplate(),
      styles: this.getMobileButtonStyles()
    });

    // Mobile input component
    this.registerComponent('mobile_input', {
      name: 'Mobile Input',
      description: 'Mobile-optimized input component',
      type: 'form',
      touchOptimized: true,
      gestures: ['tap'],
      template: this.getMobileInputTemplate(),
      styles: this.getMobileInputStyles()
    });

    // Mobile list component
    this.registerComponent('mobile_list', {
      name: 'Mobile List',
      description: 'Touch-optimized list component',
      type: 'container',
      touchOptimized: true,
      gestures: ['swipe', 'tap', 'longpress'],
      template: this.getMobileListTemplate(),
      styles: this.getMobileListStyles()
    });

    // Mobile modal component
    this.registerComponent('mobile_modal', {
      name: 'Mobile Modal',
      description: 'Mobile-optimized modal component',
      type: 'overlay',
      touchOptimized: true,
      gestures: ['swipe', 'tap'],
      template: this.getMobileModalTemplate(),
      styles: this.getMobileModalStyles()
    });

    // Mobile pull-to-refresh component
    this.registerComponent('pull_to_refresh', {
      name: 'Pull to Refresh',
      description: 'Pull-to-refresh component',
      type: 'interaction',
      touchOptimized: true,
      gestures: ['pull'],
      template: this.getPullToRefreshTemplate(),
      styles: this.getPullToRefreshStyles()
    });

    // Mobile infinite scroll component
    this.registerComponent('infinite_scroll', {
      name: 'Infinite Scroll',
      description: 'Infinite scroll component',
      type: 'interaction',
      touchOptimized: true,
      gestures: ['scroll'],
      template: this.getInfiniteScrollTemplate(),
      styles: this.getInfiniteScrollStyles()
    });

    logger.debug('Registered default mobile components');
  }

  /**
   * Register component
   * @param {string} componentId - Component ID
   * @param {object} component - Component definition
   */
  registerComponent(componentId, component) {
    try {
      const componentData = {
        id: componentId,
        name: component.name,
        description: component.description,
        type: component.type,
        touchOptimized: component.touchOptimized || false,
        gestures: component.gestures || [],
        template: component.template || '',
        styles: component.styles || '',
        created: Date.now(),
        version: '1.0.0'
      };

      this.components.set(componentId, componentData);
      logger.debug(`Registered mobile component: ${componentId}`);

    } catch (error) {
      logger.error('Error registering mobile component:', error);
    }
  }

  /**
   * Get component
   * @param {string} componentId - Component ID
   * @returns {object|null} Component definition
   */
  getComponent(componentId) {
    return this.components.get(componentId) || null;
  }

  /**
   * Get all components
   * @param {object} filters - Component filters
   * @returns {Array} Array of components
   */
  getAllComponents(filters = {}) {
    let components = Array.from(this.components.values());

    // Apply filters
    if (filters.type) {
      components = components.filter(c => c.type === filters.type);
    }

    if (filters.touchOptimized !== undefined) {
      components = components.filter(c => c.touchOptimized === filters.touchOptimized);
    }

    return components;
  }

  /**
   * Render component
   * @param {string} componentId - Component ID
   * @param {object} props - Component props
   * @returns {string} Rendered HTML
   */
  renderComponent(componentId, props = {}) {
    try {
      const component = this.getComponent(componentId);
      
      if (!component) {
        return `<div class="error">Mobile component not found: ${componentId}</div>`;
      }

      // Add mobile-specific classes
      const mobileClasses = [
        'mobile-component',
        `mobile-${component.type}`,
        component.touchOptimized ? 'touch-optimized' : '',
        ...this.getGestureClasses(component.gestures)
      ].filter(Boolean).join(' ');

      // Render component template
      const html = this.renderTemplate(component.template, {
        ...props,
        mobileClasses,
        component,
        config: this.config
      });

      return html;

    } catch (error) {
      logger.error('Error rendering mobile component:', error);
      return `<div class="error">Error rendering mobile component: ${error.message}</div>`;
    }
  }

  /**
   * Get gesture classes
   * @param {Array} gestures - Array of gestures
   * @returns {Array} Gesture classes
   */
  getGestureClasses(gestures) {
    return gestures.map(gesture => `gesture-${gesture}`);
  }

  /**
   * Render template
   * @param {string} template - Template string
   * @param {object} data - Template data
   * @returns {string} Rendered HTML
   */
  renderTemplate(template, data) {
    // Simple template rendering
    let html = template;
    
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'string' || typeof value === 'number') {
        const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
        html = html.replace(regex, value);
      }
    }

    return html;
  }

  /**
   * Setup gesture handlers
   */
  setupGestureHandlers() {
    // This would setup global gesture event handlers
    // In a real implementation, this would be handled client-side
  }

  /**
   * Component templates
   */
  getMobileNavigationTemplate() {
    return `
      <nav class="mobile-navigation {{mobileClasses}}" data-gestures="{{gestures}}">
        <div class="nav-container">
          <div class="nav-items">
            {{#each items}}
            <a href="{{url}}" class="nav-item {{#if active}}active{{/if}}" data-action="tap">
              <div class="nav-icon">
                <i class="icon-{{icon}}"></i>
              </div>
              <div class="nav-label">{{label}}</div>
              {{#if badge}}
              <span class="nav-badge">{{badge}}</span>
              {{/if}}
            </a>
            {{/each}}
          </div>
        </div>
      </nav>
    `;
  }

  getMobileSidebarTemplate() {
    return `
      <aside class="mobile-sidebar {{mobileClasses}}" data-gestures="{{gestures}}">
        <div class="sidebar-overlay" data-action="tap"></div>
        <div class="sidebar-panel" data-gesture="swipe">
          <div class="sidebar-header">
            <div class="sidebar-title">{{title}}</div>
            <button class="sidebar-close" data-action="tap">
              <i class="icon-close"></i>
            </button>
          </div>
          <div class="sidebar-content">
            {{#each items}}
            <a href="{{url}}" class="sidebar-item {{#if active}}active{{/if}}" data-action="tap">
              <div class="sidebar-icon">
                <i class="icon-{{icon}}"></i>
              </div>
              <div class="sidebar-label">{{label}}</div>
              {{#if badge}}
              <span class="sidebar-badge">{{badge}}</span>
              {{/if}}
            </a>
            {{/each}}
          </div>
        </div>
      </aside>
    `;
  }

  getMobileWidgetTemplate() {
    return `
      <div class="mobile-widget {{mobileClasses}}" data-gestures="{{gestures}}">
        <div class="widget-header">
          <h3 class="widget-title">{{title}}</h3>
          <div class="widget-actions">
            {{#if refreshable}}
            <button class="widget-refresh" data-action="tap">
              <i class="icon-refresh"></i>
            </button>
            {{/if}}
            {{#if closable}}
            <button class="widget-close" data-action="tap">
              <i class="icon-close"></i>
            </button>
            {{/if}}
          </div>
        </div>
        <div class="widget-content">
          {{content}}
        </div>
        {{#if loading}}
        <div class="widget-loading">
          <div class="loading-spinner"></div>
        </div>
        {{/if}}
      </div>
    `;
  }

  getMobileCardTemplate() {
    return `
      <div class="mobile-card {{mobileClasses}}" data-gestures="{{gestures}}">
        <div class="card-content">
          {{#if image}}
          <div class="card-image">
            <img src="{{image}}" alt="{{alt}}" loading="lazy">
          </div>
          {{/if}}
          <div class="card-body">
            {{#if title}}
            <h3 class="card-title">{{title}}</h3>
            {{/if}}
            {{#if subtitle}}
            <p class="card-subtitle">{{subtitle}}</p>
            {{/if}}
            {{#if description}}
            <p class="card-description">{{description}}</p>
            {{/if}}
            {{#if actions}}
            <div class="card-actions">
              {{#each actions}}
              <button class="card-action" data-action="tap">{{label}}</button>
              {{/each}}
            </div>
            {{/if}}
          </div>
        </div>
      </div>
    `;
  }

  getMobileButtonTemplate() {
    return `
      <button class="mobile-button {{mobileClasses}} {{variant}} {{size}}" data-gestures="{{gestures}}" {{#if disabled}}disabled{{/if}}>
        {{#if icon}}
        <i class="button-icon icon-{{icon}}"></i>
        {{/if}}
        {{#if loading}}
        <div class="button-loading">
          <div class="loading-spinner"></div>
        </div>
        {{else}}
        <span class="button-text">{{text}}</span>
        {{/if}}
      </button>
    `;
  }

  getMobileInputTemplate() {
    return `
      <div class="mobile-input {{mobileClasses}}" data-gestures="{{gestures}}">
        {{#if label}}
        <label class="input-label" for="{{id}}">{{label}}</label>
        {{/if}}
        <div class="input-container">
          {{#if icon}}
          <i class="input-icon icon-{{icon}}"></i>
          {{/if}}
          <input 
            type="{{type}}" 
            id="{{id}}" 
            class="input-field" 
            placeholder="{{placeholder}}" 
            value="{{value}}"
            {{#if required}}required{{/if}}
            {{#if disabled}}disabled{{/if}}
            {{#if maxlength}}maxlength="{{maxlength}}"{{/if}}
          >
          {{#if clearable}}
          <button class="input-clear" data-action="tap">
            <i class="icon-clear"></i>
          </button>
          {{/if}}
        </div>
        {{#if error}}
        <div class="input-error">{{error}}</div>
        {{/if}}
      </div>
    `;
  }

  getMobileListTemplate() {
    return `
      <div class="mobile-list {{mobileClasses}}" data-gestures="{{gestures}}">
        <div class="list-container">
          {{#each items}}
          <div class="list-item {{#if active}}active{{/if}}" data-action="tap" data-id="{{id}}">
            {{#if image}}
            <div class="list-image">
              <img src="{{image}}" alt="{{alt}}" loading="lazy">
            </div>
            {{/if}}
            <div class="list-content">
              <div class="list-title">{{title}}</div>
              {{#if subtitle}}
              <div class="list-subtitle">{{subtitle}}</div>
              {{/if}}
              {{#if description}}
              <div class="list-description">{{description}}</div>
              {{/if}}
            </div>
            {{#if actions}}
            <div class="list-actions">
              {{#each actions}}
              <button class="list-action" data-action="tap" data-type="{{type}}">
                <i class="icon-{{icon}}"></i>
              </button>
              {{/each}}
            </div>
            {{/if}}
            {{#if swipeable}}
            <div class="list-swipe-actions">
              {{#each swipeActions}}
              <button class="swipe-action {{variant}}" data-action="tap" data-type="{{type}}">
                {{label}}
              </button>
              {{/each}}
            </div>
            {{/if}}
          </div>
          {{/each}}
        </div>
      </div>
    `;
  }

  getMobileModalTemplate() {
    return `
      <div class="mobile-modal {{mobileClasses}}" data-gestures="{{gestures}}">
        <div class="modal-overlay" data-action="tap"></div>
        <div class="modal-panel" data-gesture="swipe">
          <div class="modal-header">
            <div class="modal-title">{{title}}</div>
            <button class="modal-close" data-action="tap">
              <i class="icon-close"></i>
            </button>
          </div>
          <div class="modal-content">
            {{content}}
          </div>
          {{#if actions}}
          <div class="modal-actions">
            {{#each actions}}
            <button class="modal-action {{variant}}" data-action="tap">{{label}}</button>
            {{/each}}
          </div>
          {{/if}}
        </div>
      </div>
    `;
  }

  getPullToRefreshTemplate() {
    return `
      <div class="pull-to-refresh {{mobileClasses}}" data-gestures="{{gestures}}">
        <div class="refresh-indicator">
          <div class="refresh-icon">
            <i class="icon-refresh"></i>
          </div>
          <div class="refresh-text">{{text}}</div>
        </div>
      </div>
    `;
  }

  getInfiniteScrollTemplate() {
    return `
      <div class="infinite-scroll {{mobileClasses}}" data-gestures="{{gestures}}">
        <div class="scroll-container">
          {{content}}
        </div>
        <div class="loading-indicator">
          {{#if loading}}
          <div class="loading-spinner"></div>
          <div class="loading-text">{{loadingText}}</div>
          {{/if}}
          {{#if hasMore}}
          <div class="load-more">
            <button class="load-more-button" data-action="tap">{{loadMoreText}}</button>
          </div>
          {{else}}
          <div class="no-more">{{noMoreText}}</div>
          {{/if}}
        </div>
      </div>
    `;
  }

  /**
   * Component styles
   */
  getMobileNavigationStyles() {
    return `
      .mobile-navigation {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        background: var(--surface);
        border-top: 1px solid var(--border);
        z-index: 1000;
        padding: env(safe-area-inset-bottom, 0);
      }
      
      .nav-container {
        max-width: 100%;
        margin: 0 auto;
      }
      
      .nav-items {
        display: flex;
        justify-content: space-around;
        align-items: center;
        padding: 8px 0;
      }
      
      .nav-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-decoration: none;
        color: var(--text-secondary);
        min-width: 44px;
        min-height: 44px;
        padding: 4px;
        border-radius: 8px;
        transition: all 0.2s ease;
      }
      
      .nav-item.active {
        color: var(--primary);
        background: var(--primary-bg);
      }
      
      .nav-icon {
        font-size: 20px;
        margin-bottom: 2px;
      }
      
      .nav-label {
        font-size: 11px;
        font-weight: 500;
      }
      
      .nav-badge {
        position: absolute;
        top: 4px;
        right: 4px;
        background: var(--danger);
        color: white;
        border-radius: 10px;
        padding: 2px 6px;
        font-size: 10px;
        font-weight: 600;
      }
    `;
  }

  getMobileSidebarStyles() {
    return `
      .mobile-sidebar {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 1100;
        pointer-events: none;
      }
      
      .sidebar-overlay {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        pointer-events: auto;
        opacity: 0;
        transition: opacity 0.3s ease;
      }
      
      .sidebar-panel {
        position: absolute;
        top: 0;
        left: 0;
        bottom: 0;
        width: 280px;
        background: var(--surface);
        transform: translateX(-100%);
        transition: transform 0.3s ease;
        pointer-events: auto;
      }
      
      .mobile-sidebar.open .sidebar-overlay {
        opacity: 1;
      }
      
      .mobile-sidebar.open .sidebar-panel {
        transform: translateX(0);
      }
      
      .sidebar-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        border-bottom: 1px solid var(--border);
      }
      
      .sidebar-title {
        font-size: 18px;
        font-weight: 600;
        color: var(--text);
      }
      
      .sidebar-close {
        width: 32px;
        height: 32px;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .sidebar-content {
        flex: 1;
        overflow-y: auto;
        padding: 8px 0;
      }
      
      .sidebar-item {
        display: flex;
        align-items: center;
        padding: 12px 16px;
        text-decoration: none;
        color: var(--text);
        transition: background 0.2s ease;
      }
      
      .sidebar-item:hover,
      .sidebar-item.active {
        background: var(--primary-bg);
        color: var(--primary);
      }
      
      .sidebar-icon {
        width: 20px;
        height: 20px;
        margin-right: 12px;
        color: var(--text-secondary);
      }
      
      .sidebar-label {
        font-size: 14px;
        font-weight: 500;
      }
      
      .sidebar-badge {
        margin-left: auto;
        background: var(--danger);
        color: white;
        border-radius: 10px;
        padding: 2px 6px;
        font-size: 10px;
        font-weight: 600;
      }
    `;
  }

  getMobileWidgetStyles() {
    return `
      .mobile-widget {
        background: var(--card);
        border-radius: 12px;
        box-shadow: var(--shadow-md);
        margin: 8px;
        overflow: hidden;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }
      
      .mobile-widget:active {
        transform: scale(0.98);
        box-shadow: var(--shadow-sm);
      }
      
      .widget-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        border-bottom: 1px solid var(--border);
      }
      
      .widget-title {
        font-size: 16px;
        font-weight: 600;
        color: var(--text);
      }
      
      .widget-actions {
        display: flex;
        gap: 8px;
      }
      
      .widget-refresh,
      .widget-close {
        width: 32px;
        height: 32px;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .widget-content {
        padding: 16px;
      }
      
      .widget-loading {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(255, 255, 255, 0.8);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .loading-spinner {
        width: 24px;
        height: 24px;
        border: 2px solid var(--border);
        border-top: 2px solid var(--primary);
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }
      
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
  }

  getMobileCardStyles() {
    return `
      .mobile-card {
        background: var(--card);
        border-radius: 12px;
        box-shadow: var(--shadow-md);
        overflow: hidden;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }
      
      .mobile-card:active {
        transform: scale(0.98);
        box-shadow: var(--shadow-sm);
      }
      
      .card-image {
        position: relative;
        width: 100%;
        height: 200px;
        overflow: hidden;
      }
      
      .card-image img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      
      .card-body {
        padding: 16px;
      }
      
      .card-title {
        font-size: 16px;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 4px 0;
      }
      
      .card-subtitle {
        font-size: 14px;
        color: var(--text-secondary);
        margin: 0 0 8px 0;
      }
      
      .card-description {
        font-size: 14px;
        color: var(--text-secondary);
        line-height: 1.4;
        margin: 0 0 16px 0;
      }
      
      .card-actions {
        display: flex;
        gap: 8px;
        margin-top: 16px;
      }
      
      .card-action {
        flex: 1;
        padding: 8px 16px;
        border: 1px solid var(--border);
        background: transparent;
        color: var(--text);
        border-radius: 6px;
        font-size: 14px;
        font-weight: 500;
        transition: all 0.2s ease;
      }
      
      .card-action:active {
        background: var(--primary-bg);
        color: var(--primary);
        border-color: var(--primary);
      }
    `;
  }

  getMobileButtonStyles() {
    return `
      .mobile-button {
        min-height: 44px;
        min-width: 44px;
        padding: 12px 24px;
        border: none;
        border-radius: 8px;
        font-size: 16px;
        font-weight: 500;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: all 0.2s ease;
        position: relative;
        overflow: hidden;
      }
      
      .mobile-button:active {
        transform: scale(0.95);
      }
      
      .mobile-button.primary {
        background: var(--primary);
        color: white;
      }
      
      .mobile-button.secondary {
        background: var(--secondary);
        color: white;
      }
      
      .mobile-button.outline {
        background: transparent;
        border: 1px solid var(--primary);
        color: var(--primary);
      }
      
      .mobile-button:disabled {
        opacity: 0.5;
        pointer-events: none;
      }
      
      .button-icon {
        font-size: 18px;
      }
      
      .button-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
      }
      
      .button-text {
        font-weight: 500;
      }
    `;
  }

  getMobileInputStyles() {
    return `
      .mobile-input {
        margin-bottom: 16px;
      }
      
      .input-label {
        display: block;
        font-size: 14px;
        font-weight: 500;
        color: var(--text);
        margin-bottom: 8px;
      }
      
      .input-container {
        position: relative;
        display: flex;
        align-items: center;
      }
      
      .input-field {
        flex: 1;
        min-height: 44px;
        padding: 12px;
        border: 1px solid var(--border);
        border-radius: 8px;
        font-size: 16px;
        background: var(--surface);
        color: var(--text);
        transition: border-color 0.2s ease;
      }
      
      .input-field:focus {
        outline: none;
        border-color: var(--primary);
      }
      
      .input-icon {
        position: absolute;
        left: 12px;
        color: var(--text-secondary);
        font-size: 16px;
      }
      
      .input-field + .input-icon {
        left: auto;
        right: 12px;
      }
      
      .input-field:not(:placeholder-shown) + .input-icon {
        display: none;
      }
      
      .input-icon + .input-field {
        padding-left: 40px;
      }
      
      .input-field + .input-icon + .input-clear {
        margin-left: 8px;
      }
      
      .input-clear {
        width: 24px;
        height: 24px;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .input-error {
        font-size: 12px;
        color: var(--danger);
        margin-top: 4px;
      }
    `;
  }

  getMobileListStyles() {
    return `
      .mobile-list {
        background: var(--card);
        border-radius: 12px;
        overflow: hidden;
      }
      
      .list-item {
        display: flex;
        align-items: center;
        padding: 12px 16px;
        border-bottom: 1px solid var(--border);
        transition: background 0.2s ease;
        position: relative;
        overflow: hidden;
      }
      
      .list-item:last-child {
        border-bottom: none;
      }
      
      .list-item:active {
        background: var(--primary-bg);
      }
      
      .list-item.active {
        background: var(--primary-bg);
      }
      
      .list-image {
        width: 48px;
        height: 48px;
        border-radius: 8px;
        overflow: hidden;
        margin-right: 12px;
      }
      
      .list-image img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      
      .list-content {
        flex: 1;
      }
      
      .list-title {
        font-size: 16px;
        font-weight: 500;
        color: var(--text);
        margin-bottom: 2px;
      }
      
      .list-subtitle {
        font-size: 14px;
        color: var(--text-secondary);
        margin-bottom: 2px;
      }
      
      .list-description {
        font-size: 12px;
        color: var(--text-secondary);
        line-height: 1.3;
      }
      
      .list-actions {
        display: flex;
        gap: 8px;
      }
      
      .list-action {
        width: 32px;
        height: 32px;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .list-swipe-actions {
        position: absolute;
        top: 0;
        right: 0;
        bottom: 0;
        display: flex;
        transform: translateX(100%);
        transition: transform 0.3s ease;
      }
      
      .list-item.swiped .list-swipe-actions {
        transform: translateX(0);
      }
      
      .swipe-action {
        padding: 12px 16px;
        border: none;
        font-size: 14px;
        font-weight: 500;
        border-radius: 0;
      }
      
      .swipe-action.danger {
        background: var(--danger);
        color: white;
      }
      
      .swipe-action.primary {
        background: var(--primary);
        color: white;
      }
    `;
  }

  getMobileModalStyles() {
    return `
      .mobile-modal {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 1200;
        pointer-events: none;
      }
      
      .modal-overlay {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        pointer-events: auto;
        opacity: 0;
        transition: opacity 0.3s ease;
      }
      
      .modal-panel {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        background: var(--surface);
        border-radius: 16px 16px 0 0;
        transform: translateY(100%);
        transition: transform 0.3s ease;
        pointer-events: auto;
        max-height: 80vh;
        overflow-y: auto;
      }
      
      .mobile-modal.open .modal-overlay {
        opacity: 1;
      }
      
      .mobile-modal.open .modal-panel {
        transform: translateY(0);
      }
      
      .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        border-bottom: 1px solid var(--border);
      }
      
      .modal-title {
        font-size: 18px;
        font-weight: 600;
        color: var(--text);
      }
      
      .modal-close {
        width: 32px;
        height: 32px;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .modal-content {
        padding: 16px;
      }
      
      .modal-actions {
        display: flex;
        gap: 8px;
        padding: 16px;
        border-top: 1px solid var(--border);
      }
      
      .modal-action {
        flex: 1;
        padding: 12px;
        border: 1px solid var(--border);
        background: transparent;
        color: var(--text);
        border-radius: 8px;
        font-size: 16px;
        font-weight: 500;
        transition: all 0.2s ease;
      }
      
      .modal-action.primary {
        background: var(--primary);
        color: white;
        border-color: var(--primary);
      }
    `;
  }

  getPullToRefreshStyles() {
    return `
      .pull-to-refresh {
        position: relative;
        height: 60px;
        margin-top: -60px;
        transition: margin-top 0.3s ease;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .pull-to-refresh.pulling {
        margin-top: 0;
      }
      
      .refresh-indicator {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      
      .refresh-icon {
        width: 24px;
        height: 24px;
        color: var(--primary);
        transition: transform 0.3s ease;
      }
      
      .pull-to-refresh.pulling .refresh-icon {
        transform: rotate(180deg);
      }
      
      .refresh-text {
        font-size: 14px;
        color: var(--text-secondary);
      }
    `;
  }

  getInfiniteScrollStyles() {
    return `
      .infinite-scroll {
        position: relative;
      }
      
      .scroll-container {
        min-height: 200px;
      }
      
      .loading-indicator {
        padding: 16px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      
      .loading-spinner {
        width: 24px;
        height: 24px;
        border: 2px solid var(--border);
        border-top: 2px solid var(--primary);
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }
      
      .loading-text {
        font-size: 14px;
        color: var(--text-secondary);
      }
      
      .load-more {
        padding: 16px;
        text-align: center;
      }
      
      .load-more-button {
        padding: 12px 24px;
        border: 1px solid var(--primary);
        background: transparent;
        color: var(--primary);
        border-radius: 8px;
        font-size: 14px;
        font-weight: 500;
        transition: all 0.2s ease;
      }
      
      .load-more-button:active {
        background: var(--primary);
        color: white;
      }
      
      .no-more {
        padding: 16px;
        text-align: center;
        font-size: 14px;
        color: var(--text-secondary);
      }
    `;
  }

  /**
   * Get mobile components statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalComponents: this.components.size,
      totalTemplates: this.templates.size,
      totalGestures: this.gestures.size,
      config: this.config
    };
  }
}

module.exports = { MobileComponents };
