/**
 * =============================================================================
 *  Responsive Design
 *  Responsive design system and breakpoint management
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ResponsiveDesign {
  constructor() {
    this.breakpoints = new Map(); // breakpoint name -> configuration
    this.mediaQueries = new Map(); // breakpoint name -> media query
    this.layouts = new Map(); // breakpoint -> layout configuration
    this.components = new Map(); // component -> responsive configurations
    this.config = {
      enabled: true,
      defaultBreakpoint: 'desktop',
      minBreakpoint: 320,
      maxBreakpoint: 2560,
      fluidLayouts: true,
      containerQueries: true,
      responsiveImages: true,
      responsiveTypography: true,
      responsiveSpacing: true
    };
  }

  /**
   * Initialize responsive design
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load breakpoints
      await this.loadBreakpoints();
      
      // Load layouts
      await this.loadLayouts();
      
      // Load component configurations
      await this.loadComponents();
      
      // Generate media queries
      this.generateMediaQueries();
      
      // Setup responsive listeners
      this.setupResponsiveListeners();
      
      logger.info('Responsive design initialized');
    } catch (error) {
      logger.error('Failed to initialize responsive design:', error);
      throw error;
    }
  }

  /**
   * Load responsive configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('responsive_design_config', {
        enabled: true,
        defaultBreakpoint: 'desktop',
        minBreakpoint: 320,
        maxBreakpoint: 2560,
        fluidLayouts: true,
        containerQueries: true,
        responsiveImages: true,
        responsiveTypography: true,
        responsiveSpacing: true,
        features: {
          fluidGrid: true,
          containerQueries: true,
          responsiveImages: true,
          responsiveTypography: true,
          responsiveSpacing: true,
          adaptiveLayouts: true,
          progressiveEnhancement: true
        },
        breakpoints: {
          xs: { min: 0, max: 575, container: 100 },
          sm: { min: 576, max: 767, container: 540 },
          md: { min: 768, max: 991, container: 720 },
          lg: { min: 992, max: 1199, container: 960 },
          xl: { min: 1200, max: 1399, container: 1140 },
          xxl: { min: 1400, max: 2559, container: 1320 },
          ultra: { min: 2560, max: 9999, container: 1400 }
        },
        grid: {
          columns: 12,
          gutter: 16,
          maxWidth: 1200,
          fluid: true
        },
        typography: {
          baseFontSize: 16,
          scale: 1.2,
          lineHeight: 1.5,
          responsive: true
        },
        spacing: {
          base: 16,
          scale: 1.5,
          responsive: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Responsive design configuration loaded');
    } catch (error) {
      logger.error('Error loading responsive design configuration:', error);
    }
  }

  /**
   * Load breakpoints
   */
  async loadBreakpoints() {
    try {
      const jsonStore = getService('jsonStore');
      const breakpoints = await jsonStore.read('responsive_breakpoints', this.config.breakpoints);

      for (const [name, config] of Object.entries(breakpoints)) {
        this.breakpoints.set(name, config);
      }

      logger.debug(`Loaded ${this.breakpoints.size} breakpoints`);
    } catch (error) {
      logger.error('Error loading breakpoints:', error);
    }
  }

  /**
   * Load layouts
   */
  async loadLayouts() {
    try {
      const jsonStore = getService('jsonStore');
      const layouts = await jsonStore.read('responsive_layouts', {
        xs: {
          columns: 1,
          sidebar: false,
          navigation: 'bottom',
          widgets: 'stacked',
          container: 'fluid',
          padding: 'compact'
        },
        sm: {
          columns: 1,
          sidebar: false,
          navigation: 'bottom',
          widgets: 'stacked',
          container: 'fixed',
          padding: 'compact'
        },
        md: {
          columns: 2,
          sidebar: true,
          navigation: 'top',
          widgets: 'grid',
          container: 'fixed',
          padding: 'normal'
        },
        lg: {
          columns: 3,
          sidebar: true,
          navigation: 'top',
          widgets: 'flexible',
          container: 'fixed',
          padding: 'normal'
        },
        xl: {
          columns: 3,
          sidebar: true,
          navigation: 'top',
          widgets: 'flexible',
          container: 'fixed',
          padding: 'normal'
        },
        xxl: {
          columns: 4,
          sidebar: true,
          navigation: 'top',
          widgets: 'flexible',
          container: 'fixed',
          padding: 'spacious'
        },
        ultra: {
          columns: 4,
          sidebar: true,
          navigation: 'top',
          widgets: 'flexible',
          container: 'fixed',
          padding: 'spacious'
        }
      });

      for (const [breakpoint, layout] of Object.entries(layouts)) {
        this.layouts.set(breakpoint, layout);
      }

      logger.debug(`Loaded ${this.layouts.size} layouts`);
    } catch (error) {
      logger.error('Error loading layouts:', error);
    }
  }

  /**
   * Load component configurations
   */
  async loadComponents() {
    try {
      const jsonStore = getService('jsonStore');
      const components = await jsonStore.read('responsive_components', {
        dashboard: {
          xs: { columns: 1, widgetSize: 'full', sidebar: false },
          sm: { columns: 1, widgetSize: 'full', sidebar: false },
          md: { columns: 2, widgetSize: 'half', sidebar: true },
          lg: { columns: 3, widgetSize: 'third', sidebar: true },
          xl: { columns: 3, widgetSize: 'third', sidebar: true },
          xxl: { columns: 4, widgetSize: 'quarter', sidebar: true },
          ultra: { columns: 4, widgetSize: 'quarter', sidebar: true }
        },
        widget: {
          xs: { size: 'full', padding: 'compact', fontSize: 'small' },
          sm: { size: 'full', padding: 'compact', fontSize: 'small' },
          md: { size: 'half', padding: 'normal', fontSize: 'medium' },
          lg: { size: 'third', padding: 'normal', fontSize: 'medium' },
          xl: { size: 'third', padding: 'normal', fontSize: 'medium' },
          xxl: { size: 'quarter', padding: 'spacious', fontSize: 'large' },
          ultra: { size: 'quarter', padding: 'spacious', fontSize: 'large' }
        },
        navigation: {
          xs: { type: 'bottom', position: 'fixed', items: 'compact' },
          sm: { type: 'bottom', position: 'fixed', items: 'compact' },
          md: { type: 'top', position: 'static', items: 'full' },
          lg: { type: 'top', position: 'static', items: 'full' },
          xl: { type: 'top', position: 'static', items: 'full' },
          xxl: { type: 'top', position: 'static', items: 'full' },
          ultra: { type: 'top', position: 'static', items: 'full' }
        },
        sidebar: {
          xs: { visible: false, width: 'full', overlay: true },
          sm: { visible: false, width: 'full', overlay: true },
          md: { visible: true, width: '250px', overlay: false },
          lg: { visible: true, width: '280px', overlay: false },
          xl: { visible: true, width: '300px', overlay: false },
          xxl: { visible: true, width: '320px', overlay: false },
          ultra: { visible: true, width: '350px', overlay: false }
        }
      });

      for (const [component, config] of Object.entries(components)) {
        this.components.set(component, config);
      }

      logger.debug(`Loaded ${this.components.size} component configurations`);
    } catch (error) {
      logger.error('Error loading component configurations:', error);
    }
  }

  /**
   * Generate media queries
   */
  generateMediaQueries() {
    for (const [name, config] of this.breakpoints.entries()) {
      let mediaQuery = '';
      
      if (config.min === 0) {
        // Max-width only
        mediaQuery = `(max-width: ${config.max}px)`;
      } else if (config.max === 9999) {
        // Min-width only
        mediaQuery = `(min-width: ${config.min}px)`;
      } else {
        // Both min and max width
        mediaQuery = `(min-width: ${config.min}px) and (max-width: ${config.max}px)`;
      }
      
      this.mediaQueries.set(name, mediaQuery);
    }
  }

  /**
   * Setup responsive listeners
   */
  setupResponsiveListeners() {
    // This would setup window resize listeners and breakpoint change detection
    // In a real implementation, this would be handled client-side
  }

  /**
   * Get current breakpoint
   * @param {number} width - Screen width
   * @returns {string} Current breakpoint
   */
  getBreakpoint(width) {
    for (const [name, config] of this.breakpoints.entries()) {
      if (width >= config.min && width <= config.max) {
        return name;
      }
    }
    return this.config.defaultBreakpoint;
  }

  /**
   * Get layout for breakpoint
   * @param {string} breakpoint - Breakpoint name
   * @returns {object} Layout configuration
   */
  getLayout(breakpoint) {
    return this.layouts.get(breakpoint) || this.layouts.get(this.config.defaultBreakpoint);
  }

  /**
   * Get component configuration
   * @param {string} component - Component name
   * @param {string} breakpoint - Breakpoint name
   * @returns {object} Component configuration
   */
  getComponentConfig(component, breakpoint) {
    const componentConfig = this.components.get(component);
    if (!componentConfig) {
      return {};
    }
    
    return componentConfig[breakpoint] || componentConfig[this.config.defaultBreakpoint] || {};
  }

  /**
   * Generate responsive CSS
   * @returns {string} Responsive CSS
   */
  generateResponsiveCSS() {
    let css = '';

    // CSS variables for breakpoints
    css += ':root {\n';
    for (const [name, config] of this.breakpoints.entries()) {
      css += `  --breakpoint-${name}: ${config.min}px;\n`;
      css += `  --breakpoint-${name}-max: ${config.max}px;\n`;
    }
    css += '}\n\n';

    // Container queries
    if (this.config.containerQueries) {
      css += this.generateContainerCSS();
    }

    // Grid system
    css += this.generateGridCSS();

    // Responsive typography
    if (this.config.responsiveTypography) {
      css += this.generateTypographyCSS();
    }

    // Responsive spacing
    if (this.config.responsiveSpacing) {
      css += this.generateSpacingCSS();
    }

    // Component-specific responsive styles
    css += this.generateComponentCSS();

    // Utility classes
    css += this.generateUtilityCSS();

    return css;
  }

  /**
   * Generate container CSS
   * @returns {string} Container CSS
   */
  generateContainerCSS() {
    let css = '';

    for (const [name, config] of this.breakpoints.entries()) {
      const [minWidth, maxWidth] = this.getBreakpointRange(name);
      
      css += `@container (min-width: ${minWidth}px)${maxWidth ? ` and (max-width: ${maxWidth}px)` : ''} {\n`;
      css += `  .container-${name} {\n`;
      css += `    max-width: ${config.container}px;\n`;
      css += `    margin: 0 auto;\n`;
      css += `    padding: 0 16px;\n`;
      css += `  }\n`;
      css += '}\n\n';
    }

    return css;
  }

  /**
   * Generate grid CSS
   * @returns {string} Grid CSS
   */
  generateGridCSS() {
    let css = '';

    // Base grid container
    css += '.grid {\n';
    css += '  display: grid;\n';
    css += '  gap: var(--grid-gutter, 16px);\n';
    css += '  grid-template-columns: repeat(var(--grid-columns, 12), 1fr);\n';
    css += '}\n\n';

    // Responsive grid columns
    for (const [name, layout] of this.layouts.entries()) {
      const [minWidth, maxWidth] = this.getBreakpointRange(name);
      
      css += `@media (min-width: ${minWidth}px)${maxWidth ? ` and (max-width: ${maxWidth}px)` : ''} {\n`;
      css += `  .grid-${name} {\n`;
      css += `    grid-template-columns: repeat(${layout.columns}, 1fr);\n`;
      css += `  }\n`;
      css += '}\n\n';
    }

    // Column utilities
    for (let i = 1; i <= 12; i++) {
      css += `.col-${i} {\n`;
      css += `  grid-column: span ${i};\n`;
      css += '}\n';
    }

    // Responsive column utilities
    for (const [name, layout] of this.layouts.entries()) {
      const [minWidth, maxWidth] = this.getBreakpointRange(name);
      
      for (let i = 1; i <= layout.columns; i++) {
        css += `@media (min-width: ${minWidth}px)${maxWidth ? ` and (max-width: ${maxWidth}px)` : ''} {\n`;
        css += `  .col-${name}-${i} {\n`;
        css += `    grid-column: span ${i};\n`;
        css += `  }\n`;
        css += '}\n';
      }
    }

    return css;
  }

  /**
   * Generate typography CSS
   * @returns {string} Typography CSS
   */
  generateTypographyCSS() {
    let css = '';

    // Base typography
    css += ':root {\n';
    css += '  --font-size-base: 16px;\n';
    css += '  --font-size-scale: 1.2;\n';
    css += '  --line-height-base: 1.5;\n';
    css += '}\n\n';

    // Responsive font sizes
    const fontSizes = {
      xs: 0.75,
      sm: 0.875,
      md: 1,
      lg: 1.125,
      xl: 1.25,
      xxl: 1.5,
      ultra: 1.75
    };

    for (const [name, size] of Object.entries(fontSizes)) {
      const [minWidth, maxWidth] = this.getBreakpointRange(name);
      
      css += `@media (min-width: ${minWidth}px)${maxWidth ? ` and (max-width: ${maxWidth}px)` : ''} {\n`;
      css += `  :root {\n`;
      css += `    --font-size-base: ${16 * size}px;\n`;
      css += `  }\n`;
      css += '}\n\n';
    }

    // Typography scale
    for (let i = 1; i <= 6; i++) {
      const fontSize = Math.pow(this.config.typography.scale, 6 - i);
      css += `.h${i} {\n`;
      css += `  font-size: calc(var(--font-size-base) * ${fontSize});\n`;
      css += `  line-height: var(--line-height-base);\n`;
      css += `  font-weight: 600;\n`;
      css += '}\n';
    }

    return css;
  }

  /**
   * Generate spacing CSS
   * @returns {string} Spacing CSS
   */
  generateSpacingCSS() {
    let css = '';

    // Base spacing
    css += ':root {\n';
    css += '  --spacing-base: 16px;\n';
    css += '  --spacing-scale: 1.5;\n';
    css += '}\n\n';

    // Spacing scale
    const spacingScale = [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8];
    const spacingNames = ['xs', 'sm', 'base', 'md', 'lg', 'xl', 'xxl', 'xxxl', 'xxxxl'];

    for (let i = 0; i < spacingScale.length; i++) {
      const size = spacingScale[i];
      const name = spacingNames[i];
      
      // Margin utilities
      css += `.m-${name} { margin: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.mt-${name} { margin-top: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.mr-${name} { margin-right: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.mb-${name} { margin-bottom: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.ml-${name} { margin-left: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.mx-${name} { margin-left: calc(var(--spacing-base) * ${size}); margin-right: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.my-${name} { margin-top: calc(var(--spacing-base) * ${size}); margin-bottom: calc(var(--spacing-base) * ${size}); }\n`;
      
      // Padding utilities
      css += `.p-${name} { padding: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.pt-${name} { padding-top: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.pr-${name} { padding-right: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.pb-${name} { padding-bottom: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.pl-${name} { padding-left: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.px-${name} { padding-left: calc(var(--spacing-base) * ${size}); padding-right: calc(var(--spacing-base) * ${size}); }\n`;
      css += `.py-${name} { padding-top: calc(var(--spacing-base) * ${size}); padding-bottom: calc(var(--spacing-base) * ${size}); }\n`;
    }

    return css;
  }

  /**
   * Generate component CSS
   * @returns {string} Component CSS
   */
  generateComponentCSS() {
    let css = '';

    for (const [component, configs] of this.components.entries()) {
      for (const [breakpoint, config] of Object.entries(configs)) {
        const [minWidth, maxWidth] = this.getBreakpointRange(breakpoint);
        
        css += `@media (min-width: ${minWidth}px)${maxWidth ? ` and (max-width: ${maxWidth}px)` : ''} {\n`;
        css += `  .${component}-${breakpoint} {\n`;
        
        // Generate component-specific styles based on configuration
        if (config.columns) {
          css += `    --component-columns: ${config.columns};\n`;
        }
        
        if (config.size) {
          css += `    --component-size: ${config.size};\n`;
        }
        
        if (config.padding) {
          css += `    --component-padding: var(--padding-${config.padding});\n`;
        }
        
        if (config.fontSize) {
          css += `    --component-font-size: var(--font-size-${config.fontSize});\n`;
        }
        
        if (config.visible !== undefined) {
          css += `    display: ${config.visible ? 'block' : 'none'};\n`;
        }
        
        if (config.width) {
          css += `    width: ${config.width};\n`;
        }
        
        if (config.position) {
          css += `    position: ${config.position};\n`;
        }
        
        css += '  }\n';
        css += '}\n\n';
      }
    }

    return css;
  }

  /**
   * Generate utility CSS
   * @returns {string} Utility CSS
   */
  generateUtilityCSS() {
    let css = '';

    // Display utilities
    const displays = ['block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid', 'inline-grid', 'none'];
    for (const display of displays) {
      css += `.d-${display} { display: ${display}; }\n`;
    }

    // Responsive display utilities
    for (const [name] of this.breakpoints.entries()) {
      for (const display of displays) {
        const [minWidth, maxWidth] = this.getBreakpointRange(name);
        css += `@media (min-width: ${minWidth}px)${maxWidth ? ` and (max-width: ${maxWidth}px)` : ''} {\n`;
        css += `  .d-${name}-${display} { display: ${display}; }\n`;
        css += '}\n';
      }
    }

    // Flex utilities
    css += '.flex { display: flex; }\n';
    css += '.flex-column { flex-direction: column; }\n';
    css += '.flex-row { flex-direction: row; }\n';
    css += '.flex-wrap { flex-wrap: wrap; }\n';
    css += '.flex-nowrap { flex-wrap: nowrap; }\n';
    css += '.justify-start { justify-content: flex-start; }\n';
    css += '.justify-center { justify-content: center; }\n';
    css += '.justify-end { justify-content: flex-end; }\n';
    css += '.justify-between { justify-content: space-between; }\n';
    css += '.justify-around { justify-content: space-around; }\n';
    css += '.align-start { align-items: flex-start; }\n';
    css += '.align-center { align-items: center; }\n';
    css += '.align-end { align-items: flex-end; }\n';
    css += '.align-stretch { align-items: stretch; }\n';

    // Text utilities
    css += '.text-left { text-align: left; }\n';
    css += '.text-center { text-align: center; }\n';
    css += '.text-right { text-align: right; }\n';
    css += '.text-justify { text-align: justify; }\n';

    // Visibility utilities
    for (const [name] of this.breakpoints.entries()) {
      const [minWidth, maxWidth] = this.getBreakpointRange(name);
      css += `@media (min-width: ${minWidth}px)${maxWidth ? ` and (max-width: ${maxWidth}px)` : ''} {\n`;
      css += `  .visible-${name} { display: block !important; }\n`;
      css += `  .hidden-${name} { display: none !important; }\n`;
      css += '}\n';
    }

    return css;
  }

  /**
   * Get breakpoint range
   * @param {string} breakpoint - Breakpoint name
   * @returns {Array} [minWidth, maxWidth]
   */
  getBreakpointRange(breakpoint) {
    const config = this.breakpoints.get(breakpoint);
    if (!config) {
      return [0, null];
    }
    return [config.min, config.max === 9999 ? null : config.max];
  }

  /**
   * Generate responsive image attributes
   * @param {string} src - Image source
   * @param {object} options - Image options
   * @returns {object} Responsive image attributes
   */
  generateResponsiveImage(src, options = {}) {
    if (!this.config.responsiveImages) {
      return { src, alt: options.alt || '' };
    }

    const attributes = {
      src,
      alt: options.alt || '',
      loading: options.loading || 'lazy',
      decoding: options.decoding || 'async'
    };

    // Generate srcset for different breakpoints
    const srcset = [];
    for (const [name, config] of this.breakpoints.entries()) {
      const size = options.sizes?.[name] || config.container;
      srcset.push(`${src}?w=${size} ${config.min}w`);
    }

    if (srcset.length > 0) {
      attributes.srcset = srcset.join(', ');
      
      // Generate sizes attribute
      const sizes = [];
      for (const [name, config] of this.breakpoints.entries()) {
        sizes.push(`(min-width: ${config.min}px) ${config.container}px`);
      }
      attributes.sizes = sizes.join(', ');
    }

    return attributes;
  }

  /**
   * Get responsive class names
   * @param {object} classes - Class configuration
   * @param {string} breakpoint - Current breakpoint
   * @returns {string} Responsive class names
   */
  getResponsiveClasses(classes, breakpoint) {
    const responsiveClasses = [];
    
    for (const [property, value] of Object.entries(classes)) {
      if (typeof value === 'object') {
        // Responsive object
        const breakpointValue = value[breakpoint] || value[this.config.defaultBreakpoint];
        if (breakpointValue) {
          responsiveClasses.push(`${property}-${breakpointValue}`);
        }
      } else {
        // Static class
        responsiveClasses.push(`${property}-${value}`);
      }
    }
    
    return responsiveClasses.join(' ');
  }

  /**
   * Check if breakpoint should use mobile layout
   * @param {string} breakpoint - Breakpoint name
   * @returns {boolean} True if mobile layout
   */
  isMobileLayout(breakpoint) {
    const layout = this.getLayout(breakpoint);
    return layout.columns <= 1 || !layout.sidebar;
  }

  /**
   * Get responsive design statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      breakpoints: this.breakpoints.size,
      mediaQueries: this.mediaQueries.size,
      layouts: this.layouts.size,
      components: this.components.size,
      config: this.config
    };
  }
}

module.exports = { ResponsiveDesign };
