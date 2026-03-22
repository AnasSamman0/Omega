/**
 * =============================================================================
 *  Dashboard Components
 *  Reusable dashboard components and widgets
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DashboardComponents {
  constructor() {
    this.components = new Map(); // componentId -> component definition
    this.widgets = new Map(); // widgetId -> widget configuration
    this.templates = new Map(); // templateId -> template HTML
    this.config = {
      enabled: true,
      defaultTheme: 'light',
      cacheEnabled: true,
      cacheTimeout: 300000, // 5 minutes
      maxComponents: 100,
      maxWidgets: 50
    };
  }

  /**
   * Initialize dashboard components
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load components
      await this.loadComponents();
      
      // Load widgets
      await this.loadWidgets();
      
      // Load templates
      await this.loadTemplates();
      
      // Register default components
      this.registerDefaultComponents();
      
      // Register default widgets
      this.registerDefaultWidgets();
      
      logger.info('Dashboard components initialized');
    } catch (error) {
      logger.error('Failed to initialize dashboard components:', error);
      throw error;
    }
  }

  /**
   * Load component configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('dashboard_components_config', {
        enabled: true,
        defaultTheme: 'light',
        cacheEnabled: true,
        cacheTimeout: 300000,
        maxComponents: 100,
        maxWidgets: 50,
        features: {
          customComponents: true,
          customWidgets: true,
          componentLibrary: true,
          dragAndDrop: true,
          responsive: true
        },
        performance: {
          lazyLoading: true,
          virtualScrolling: false,
          componentCaching: true,
          widgetOptimization: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Dashboard components configuration loaded');
    } catch (error) {
      logger.error('Error loading dashboard components configuration:', error);
    }
  }

  /**
   * Load components
   */
  async loadComponents() {
    try {
      const jsonStore = getService('jsonStore');
      const components = await jsonStore.read('dashboard_components', {});
      
      for (const [componentId, componentData] of Object.entries(components)) {
        this.components.set(componentId, componentData);
      }
      
      logger.debug(`Loaded ${this.components.size} dashboard components`);
    } catch (error) {
      logger.error('Error loading dashboard components:', error);
    }
  }

  /**
   * Load widgets
   */
  async loadWidgets() {
    try {
      const jsonStore = getService('jsonStore');
      const widgets = await jsonStore.read('dashboard_widgets', {});
      
      for (const [widgetId, widgetData] of Object.entries(widgets)) {
        this.widgets.set(widgetId, widgetData);
      }
      
      logger.debug(`Loaded ${this.widgets.size} dashboard widgets`);
    } catch (error) {
      logger.error('Error loading dashboard widgets:', error);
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
   * Register default components
   */
  registerDefaultComponents() {
    // Register card component
    this.registerComponent('card', {
      name: 'Card',
      description: 'Basic card container component',
      category: 'layout',
      props: {
        title: { type: 'string', required: false },
        subtitle: { type: 'string', required: false },
        content: { type: 'string', required: false },
        variant: { type: 'string', default: 'default', options: ['default', 'primary', 'secondary', 'success', 'warning', 'danger'] },
        size: { type: 'string', default: 'medium', options: ['small', 'medium', 'large'] },
        padding: { type: 'boolean', default: true },
        shadow: { type: 'boolean', default: true }
      },
      template: this.getCardTemplate()
    });

    // Register button component
    this.registerComponent('button', {
      name: 'Button',
      description: 'Interactive button component',
      category: 'form',
      props: {
        text: { type: 'string', required: true },
        variant: { type: 'string', default: 'primary', options: ['primary', 'secondary', 'success', 'warning', 'danger', 'link'] },
        size: { type: 'string', default: 'medium', options: ['small', 'medium', 'large'] },
        disabled: { type: 'boolean', default: false },
        loading: { type: 'boolean', default: false },
        icon: { type: 'string', required: false },
        onClick: { type: 'function', required: false }
      },
      template: this.getButtonTemplate()
    });

    // Register input component
    this.registerComponent('input', {
      name: 'Input',
      description: 'Form input component',
      category: 'form',
      props: {
        type: { type: 'string', default: 'text', options: ['text', 'password', 'email', 'number', 'tel', 'url'] },
        placeholder: { type: 'string', required: false },
        value: { type: 'string', required: false },
        label: { type: 'string', required: false },
        required: { type: 'boolean', default: false },
        disabled: { type: 'boolean', default: false },
        error: { type: 'string', required: false },
        onChange: { type: 'function', required: false }
      },
      template: this.getInputTemplate()
    });

    // Register chart component
    this.registerComponent('chart', {
      name: 'Chart',
      description: 'Data visualization component',
      category: 'data',
      props: {
        type: { type: 'string', required: true, options: ['line', 'bar', 'pie', 'doughnut', 'radar', 'polarArea'] },
        data: { type: 'object', required: true },
        options: { type: 'object', required: false },
        height: { type: 'string', default: '300px' },
        responsive: { type: 'boolean', default: true },
        plugins: { type: 'array', required: false }
      },
      template: this.getChartTemplate()
    });

    // Register table component
    this.registerComponent('table', {
      name: 'Table',
      description: 'Data table component',
      category: 'data',
      props: {
        data: { type: 'array', required: true },
        columns: { type: 'array', required: true },
        pagination: { type: 'boolean', default: false },
        sortable: { type: 'boolean', default: true },
        filterable: { type: 'boolean', default: false },
        striped: { type: 'boolean', default: true },
        hover: { type: 'boolean', default: true }
      },
      template: this.getTableTemplate()
    });

    logger.debug('Registered default components');
  }

  /**
   * Register default widgets
   */
  registerDefaultWidgets() {
    // Register premium status widget
    this.registerWidget('premium_status', {
      name: 'Premium Status',
      description: 'Display premium subscription status',
      category: 'premium',
      component: 'card',
      size: { width: 2, height: 1 },
      refreshInterval: 60000, // 1 minute
      dataSource: 'premium',
      config: {
        showSubscription: true,
        showFeatures: true,
        showUsage: true
      },
      template: this.getPremiumStatusWidgetTemplate()
    });

    // Register level overview widget
    this.registerWidget('level_overview', {
      name: 'Level Overview',
      description: 'Display user level and XP information',
      category: 'levels',
      component: 'card',
      size: { width: 2, height: 1 },
      refreshInterval: 30000, // 30 seconds
      dataSource: 'levels',
      config: {
        showProgress: true,
        showRank: true,
        showNextLevel: true
      },
      template: this.getLevelOverviewWidgetTemplate()
    });

    // Register analytics chart widget
    this.registerWidget('analytics_chart', {
      name: 'Analytics Chart',
      description: 'Display analytics data in chart format',
      category: 'analytics',
      component: 'chart',
      size: { width: 3, height: 2 },
      refreshInterval: 300000, // 5 minutes
      dataSource: 'analytics',
      config: {
        chartType: 'line',
        timeframe: 'week',
        metrics: ['messages', 'commands', 'users']
      },
      template: this.getAnalyticsChartWidgetTemplate()
    });

    // Register leaderboard widget
    this.registerWidget('leaderboard', {
      name: 'Leaderboard',
      description: 'Display server leaderboard',
      category: 'levels',
      component: 'table',
      size: { width: 2, height: 2 },
      refreshInterval: 60000, // 1 minute
      dataSource: 'levels',
      config: {
        type: 'total',
        limit: 10,
        showRank: true,
        showProgress: true
      },
      template: this.getLeaderboardWidgetTemplate()
    });

    // Register activity feed widget
    this.registerWidget('activity_feed', {
      name: 'Activity Feed',
      description: 'Display recent activity',
      category: 'general',
      component: 'card',
      size: { width: 2, height: 2 },
      refreshInterval: 30000, // 30 seconds
      dataSource: 'activity',
      config: {
        limit: 20,
        showTimestamp: true,
        showUser: true,
        filterTypes: ['message', 'command', 'level_up']
      },
      template: this.getActivityFeedWidgetTemplate()
    });

    // Register revenue chart widget
    this.registerWidget('revenue_chart', {
      name: 'Revenue Chart',
      description: 'Display revenue analytics',
      category: 'premium',
      component: 'chart',
      size: { width: 3, height: 2 },
      refreshInterval: 300000, // 5 minutes
      dataSource: 'premium',
      config: {
        chartType: 'bar',
        timeframe: 'month',
        currency: 'USD'
      },
      template: this.getRevenueChartWidgetTemplate()
    });

    logger.debug('Registered default widgets');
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
        category: component.category,
        props: component.props || {},
        template: component.template || '',
        created: Date.now(),
        version: '1.0.0'
      };

      this.components.set(componentId, componentData);
      logger.debug(`Registered component: ${componentId}`);

    } catch (error) {
      logger.error('Error registering component:', error);
    }
  }

  /**
   * Register widget
   * @param {string} widgetId - Widget ID
   * @param {object} widget - Widget definition
   */
  registerWidget(widgetId, widget) {
    try {
      const widgetData = {
        id: widgetId,
        name: widget.name,
        description: widget.description,
        category: widget.category,
        component: widget.component,
        size: widget.size || { width: 1, height: 1 },
        refreshInterval: widget.refreshInterval || 60000,
        dataSource: widget.dataSource || null,
        config: widget.config || {},
        template: widget.template || '',
        created: Date.now(),
        version: '1.0.0'
      };

      this.widgets.set(widgetId, widgetData);
      logger.debug(`Registered widget: ${widgetId}`);

    } catch (error) {
      logger.error('Error registering widget:', error);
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
   * Get widget
   * @param {string} widgetId - Widget ID
   * @returns {object|null} Widget definition
   */
  getWidget(widgetId) {
    return this.widgets.get(widgetId) || null;
  }

  /**
   * Get all components
   * @param {object} filters - Component filters
   * @returns {Array} Array of components
   */
  getAllComponents(filters = {}) {
    let components = Array.from(this.components.values());

    // Apply filters
    if (filters.category) {
      components = components.filter(c => c.category === filters.category);
    }

    return components;
  }

  /**
   * Get all widgets
   * @param {object} filters - Widget filters
   * @returns {Array} Array of widgets
   */
  getAllWidgets(filters = {}) {
    let widgets = Array.from(this.widgets.values());

    // Apply filters
    if (filters.category) {
      widgets = widgets.filter(w => w.category === filters.category);
    }

    if (filters.dataSource) {
      widgets = widgets.filter(w => w.dataSource === filters.dataSource);
    }

    return widgets;
  }

  /**
   * Get component categories
   * @returns {Array} Array of categories
   */
  getComponentCategories() {
    const categories = new Set();
    
    for (const component of this.components.values()) {
      categories.add(component.category);
    }

    return Array.from(categories).sort();
  }

  /**
   * Get widget categories
   * @returns {Array} Array of categories
   */
  getWidgetCategories() {
    const categories = new Set();
    
    for (const widget of this.widgets.values()) {
      categories.add(widget.category);
    }

    return Array.from(categories).sort();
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
        return `<div class="error">Component not found: ${componentId}</div>`;
      }

      // Validate props against component definition
      const validatedProps = this.validateProps(component.props, props);
      
      // Render component template
      const html = this.renderTemplate(component.template, validatedProps);
      
      return html;

    } catch (error) {
      logger.error('Error rendering component:', error);
      return `<div class="error">Error rendering component: ${error.message}</div>`;
    }
  }

  /**
   * Render widget
   * @param {string} widgetId - Widget ID
   * @param {object} data - Widget data
   * @returns {string} Rendered HTML
   */
  async renderWidget(widgetId, data = {}) {
    try {
      const widget = this.getWidget(widgetId);
      
      if (!widget) {
        return `<div class="error">Widget not found: ${widgetId}</div>`;
      }

      // Get widget data if dataSource is specified
      let widgetData = data;
      if (widget.dataSource) {
        widgetData = await this.getWidgetData(widget.dataSource, widget.config);
      }

      // Render widget template
      const html = this.renderTemplate(widget.template, {
        widget,
        data: widgetData,
        config: widget.config
      });
      
      return html;

    } catch (error) {
      logger.error('Error rendering widget:', error);
      return `<div class="error">Error rendering widget: ${error.message}</div>`;
    }
  }

  /**
   * Get widget data
   * @param {string} dataSource - Data source
   * @param {object} config - Widget configuration
   * @returns {object} Widget data
   */
  async getWidgetData(dataSource, config = {}) {
    try {
      switch (dataSource) {
        case 'premium':
          return await this.getPremiumWidgetData(config);
        case 'levels':
          return await this.getLevelsWidgetData(config);
        case 'analytics':
          return await this.getAnalyticsWidgetData(config);
        case 'activity':
          return await this.getActivityWidgetData(config);
        default:
          return { message: 'Data source not implemented' };
      }
    } catch (error) {
      logger.error('Error getting widget data:', error);
      return { error: error.message };
    }
  }

  /**
   * Get premium widget data
   * @param {object} config - Widget configuration
   * @returns {object} Premium data
   */
  async getPremiumWidgetData(config) {
    const premiumService = getService('premiumService');
    const userId = config.userId || 'current_user';

    const isPremium = premiumService.isUserPremium(userId);
    const tier = premiumService.getUserTier(userId);
    const features = premiumService.getUserFeatures(userId);

    return {
      isPremium,
      tier,
      features,
      subscription: premiumService.getUserSubscription(userId)
    };
  }

  /**
   * Get levels widget data
   * @param {object} config - Widget configuration
   * @returns {object} Levels data
   */
  async getLevelsWidgetData(config) {
    const levelsService = getService('levelsService');
    const userId = config.userId || 'current_user';
    const guildId = config.guildId;

    const userStats = await levelsService.getUserStats(userId, guildId);

    return {
      level: userStats?.level || 1,
      xp: userStats?.xp || 0,
      progress: userStats?.progress,
      rank: config.type === 'total' ? 1 : 1, // This would be calculated
      nextLevel: userStats?.level + 1
    };
  }

  /**
   * Get analytics widget data
   * @param {object} config - Widget configuration
   * @returns {object} Analytics data
   */
  async getAnalyticsWidgetData(config) {
    const analyticsService = getService('analyticsService');
    const timeframe = config.timeframe || 'week';
    const metrics = config.metrics || ['messages'];

    const analytics = analyticsService.getOverview(timeframe);

    return {
      timeframe,
      metrics,
      data: analytics
    };
  }

  /**
   * Get activity widget data
   * @param {object} config - Widget configuration
   * @returns {object} Activity data
   */
  async getActivityWidgetData(config) {
    // This would get actual activity data
    return {
      activities: [
        { type: 'message', description: 'Recent message activity', timestamp: Date.now() - 3600000 },
        { type: 'command', description: 'Used command', timestamp: Date.now() - 7200000 },
        { type: 'level_up', description: 'Leveled up!', timestamp: Date.now() - 86400000 }
      ].slice(0, config.limit || 20)
    };
  }

  /**
   * Validate props against component definition
   * @param {object} propDefinition - Component prop definition
   * @param {object} props - Props to validate
   * @returns {object} Validated props
   */
  validateProps(propDefinition, props) {
    const validated = {};

    for (const [propName, propConfig] of Object.entries(propDefinition)) {
      const value = props[propName];
      
      if (propConfig.required && (value === undefined || value === null)) {
        continue; // Skip required props that aren't provided
      }

      if (value === undefined || value === null) {
        // Use default value
        validated[propName] = propConfig.default;
        continue;
      }

      // Type validation
      if (propConfig.type && typeof value !== propConfig.type) {
        continue; // Skip props with wrong type
      }

      // Options validation
      if (propConfig.options && !propConfig.options.includes(value)) {
        continue; // Skip props with invalid options
      }

      validated[propName] = value;
    }

    return validated;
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
    
    for (const [key, value] of Object.entries(data)) {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      html = html.replace(regex, this.escapeHtml(value));
    }

    return html;
  }

  /**
   * Escape HTML
   * @param {any} value - Value to escape
   * @returns {string} Escaped HTML
   */
  escapeHtml(value) {
    if (typeof value !== 'string') {
      value = String(value);
    }

    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Component templates
   */
  getCardTemplate() {
    return `
      <div class="card card-{{variant}} card-{{size}}" {{#if shadow}}with-shadow{{/if}}">
        {{#if title}}<div class="card-header"><h3 class="card-title">{{title}}</h3></div>{{/if}}
        <div class="card-body {{#if padding}}with-padding{{/if}}">
          {{#if subtitle}}<p class="card-subtitle">{{subtitle}}</p>{{/if}}
          {{#if content}}<div class="card-content">{{content}}</div>{{/if}}
        </div>
      </div>
    `;
  }

  getButtonTemplate() {
    return `
      <button class="btn btn-{{variant}} btn-{{size}}" {{#if disabled}}disabled{{/if}} {{#if loading}}loading{{/if}}">
        {{#if icon}}<i class="icon-{{icon}}"></i>{{/if}}
        {{#if loading}}<span class="loading-spinner"></span>{{/if}}
        <span class="btn-text">{{text}}</span>
      </button>
    `;
  }

  getInputTemplate() {
    return `
      <div class="form-group">
        {{#if label}}<label class="form-label" {{#if required}}required{{/if}}>{{label}}</label>{{/if}}
        <input 
          type="{{type}}" 
          class="form-input" 
          {{#if placeholder}}placeholder="{{placeholder}}"{{/if}}
          {{#if value}}value="{{value}}"{{/if}}
          {{#if disabled}}disabled{{/if}}
          {{#if error}}aria-invalid="true"{{/if}}
        />
        {{#if error}}<span class="form-error">{{error}}</span>{{/if}}
      </div>
    `;
  }

  getChartTemplate() {
    return `
      <div class="chart-container" style="height: {{height}}">
        <canvas id="chart-{{id}}" class="chart-{{type}}"></canvas>
      </div>
      <script>
        // Chart.js initialization would go here
        const ctx = document.getElementById('chart-{{id}}').getContext('2d');
        new Chart(ctx, {
          type: '{{type}}',
          data: {{data}},
          options: {{options}}
        });
      </script>
    `;
  }

  getTableTemplate() {
    return `
      <div class="table-container">
        <table class="table {{#if striped}}striped{{/if}} {{#if hover}}hover{{/if}}">
          <thead>
            <tr>
              {{#each columns}}
              <th>{{this.name}}</th>
              {{/each}}
            </tr>
          </thead>
          <tbody>
            {{#each data}}
            <tr>
              {{#each ../columns}}
              <td>{{lookup this ../this.key}}</td>
              {{/each}}
            </tr>
            {{/each}}
          </tbody>
        </table>
      </div>
    `;
  }

  /**
   * Widget templates
   */
  getPremiumStatusWidgetTemplate() {
    return `
      <div class="widget premium-status-widget">
        <div class="widget-header">
          <h3>{{widget.name}}</h3>
          <div class="widget-actions">
            <button class="btn btn-small" onclick="refreshWidget('{{widget.id}}')">Refresh</button>
          </div>
        </div>
        <div class="widget-content">
          {{#if data.isPremium}}
            <div class="premium-badge">
              <i class="icon-premium"></i>
              <span>{{data.tier}}</span>
            </div>
            <div class="premium-features">
              {{#each data.features}}
              {{#if this}}
              <div class="feature">
                <i class="icon-check"></i>
                <span>{{this}}</span>
              </div>
              {{/each}}
              {{/each}}
            </div>
          {{else}}
            <div class="free-badge">
              <i class="icon-free"></i>
              <span>Free Tier</span>
            </div>
            <div class="upgrade-prompt">
              <p>Upgrade to premium for more features!</p>
              <button class="btn btn-primary">Upgrade Now</button>
            </div>
          {{/if}}
        </div>
      </div>
    `;
  }

  getLevelOverviewWidgetTemplate() {
    return `
      <div class="widget level-overview-widget">
        <div class="widget-header">
          <h3>{{widget.name}}</h3>
          <div class="widget-actions">
            <button class="btn btn-small" onclick="refreshWidget('{{widget.id}}')">Refresh</button>
          </div>
        </div>
        <div class="widget-content">
          <div class="level-info">
            <div class="level-number">{{data.level}}</div>
            <div class="level-label">Level</div>
          </div>
          <div class="xp-progress">
            <div class="progress-bar">
              <div class="progress-fill" style="width: {{data.progress.percentage}}%"></div>
            </div>
            <div class="xp-text">{{data.progress.current}} / {{data.progress.required}} XP</div>
          </div>
          {{#if data.rank}}
          <div class="rank-info">
            <div class="rank-number">#{{data.rank}}</div>
            <div class="rank-label">Rank</div>
          </div>
          {{/if}}
        </div>
      </div>
    `;
  }

  getAnalyticsChartWidgetTemplate() {
    return `
      <div class="widget analytics-chart-widget">
        <div class="widget-header">
          <h3>{{widget.name}}</h3>
          <div class="widget-actions">
            <button class="btn btn-small" onclick="refreshWidget('{{widget.id}}')">Refresh</button>
          </div>
        </div>
        <div class="widget-content">
          <div class="chart-container" style="height: 200px;">
            <canvas id="chart-{{widget.id}}" class="chart-{{config.chartType}}"></canvas>
          </div>
          <script>
            // Analytics chart initialization
            const ctx = document.getElementById('chart-{{widget.id}}').getContext('2d');
            new Chart(ctx, {
              type: '{{config.chartType}}',
              data: {{data.data}},
              options: {
                responsive: true,
                maintainAspectRatio: false
              }
            });
          </script>
        </div>
      </div>
    `;
  }

  getLeaderboardWidgetTemplate() {
    return `
      <div class="widget leaderboard-widget">
        <div class="widget-header">
          <h3>{{widget.name}}</h3>
          <div class="widget-actions">
            <button class="btn btn-small" onclick="refreshWidget('{{widget.id}}')">Refresh</button>
          </div>
        </div>
        <div class="widget-content">
          <div class="leaderboard-list">
            {{#each data.leaderboard}}
            <div class="leaderboard-item">
              <div class="rank">{{this.rank}}</div>
              <div class="user-info">
                <div class="username">{{this.username}}</div>
                <div class="level">Level {{this.level}}</div>
              </div>
              <div class="xp">{{this.xp}} XP</div>
            </div>
            {{/each}}
          </div>
        </div>
      </div>
    `;
  }

  getActivityFeedWidgetTemplate() {
    return `
      <div class="widget activity-feed-widget">
        <div class="widget-header">
          <h3>{{widget.name}}</h3>
          <div class="widget-actions">
            <button class="btn btn-small" onclick="refreshWidget('{{widget.id}}')">Refresh</button>
          </div>
        </div>
        <div class="widget-content">
          <div class="activity-list">
            {{#each data.activities}}
            <div class="activity-item">
              <div class="activity-icon activity-{{this.type}}"></div>
              <div class="activity-content">
                <div class="activity-description">{{this.description}}</div>
                <div class="activity-timestamp">{{this.timestamp}}</div>
              </div>
            </div>
            {{/each}}
          </div>
        </div>
      </div>
    `;
  }

  getRevenueChartWidgetTemplate() {
    return `
      <div class="widget revenue-chart-widget">
        <div class="widget-header">
          <h3>{{widget.name}}</h3>
          <div class="widget-actions">
            <button class="btn btn-small" onclick="refreshWidget('{{widget.id}}')">Refresh</button>
          </div>
        </div>
        <div class="widget-content">
          <div class="revenue-summary">
            <div class="revenue-amount">{{config.currency}} {{data.total}}</div>
            <div class="revenue-period">{{config.timeframe}}</div>
          </div>
          <div class="chart-container" style="height: 150px;">
            <canvas id="chart-{{widget.id}}" class="chart-{{config.chartType}}"></canvas>
          </div>
          <script>
            // Revenue chart initialization
            const ctx = document.getElementById('chart-{{widget.id}}').getContext('2d');
            new Chart(ctx, {
              type: '{{config.chartType}}',
              data: {{data.data}},
              options: {
                responsive: true,
                maintainAspectRatio: false
              }
            });
          </script>
        </div>
      </div>
    `;
  }

  /**
   * Get components service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalComponents: this.components.size,
      totalWidgets: this.widgets.size,
      totalTemplates: this.templates.size,
      componentCategories: this.getComponentCategories().length,
      widgetCategories: this.getWidgetCategories().length,
      config: this.config
    };
  }
}

module.exports = { DashboardComponents };
