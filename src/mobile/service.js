/**
 * =============================================================================
 *  Mobile Service
 *  Main mobile optimization and responsive design service
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class MobileService {
  constructor() {
    this.devices = new Map(); // deviceId -> device info
    this.breakpoints = new Map(); // breakpoint name -> size
    this.layouts = new Map(); // layout type -> configuration
    this.config = {
      enabled: true,
      defaultBreakpoint: 'desktop',
      touchThreshold: 10,
      swipeThreshold: 50,
      doubleTapThreshold: 300,
      longPressThreshold: 500,
      viewportMeta: true,
      responsiveImages: true,
      lazyLoading: true,
      performanceOptimization: true
    };
  }

  /**
   * Initialize mobile service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load breakpoints
      await this.loadBreakpoints();
      
      // Load layouts
      await this.loadLayouts();
      
      // Setup device detection
      await this.setupDeviceDetection();
      
      // Setup responsive design
      await this.setupResponsiveDesign();
      
      // Setup performance optimization
      await this.setupPerformanceOptimization();
      
      logger.info('Mobile service initialized');
    } catch (error) {
      logger.error('Failed to initialize mobile service:', error);
      throw error;
    }
  }

  /**
   * Load mobile configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('mobile_config', {
        enabled: true,
        defaultBreakpoint: 'desktop',
        touchThreshold: 10,
        swipeThreshold: 50,
        doubleTapThreshold: 300,
        longPressThreshold: 500,
        viewportMeta: true,
        responsiveImages: true,
        lazyLoading: true,
        performanceOptimization: true,
        features: {
          touchGestures: true,
          swipeNavigation: true,
          pullToRefresh: true,
          infiniteScroll: true,
          offlineSupport: true,
          pushNotifications: true
        },
        breakpoints: {
          mobile: 320,
          tablet: 768,
          desktop: 1024,
          wide: 1440
        },
        performance: {
          imageOptimization: true,
          codeMinification: true,
          caching: true,
          compression: true,
          criticalCSS: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Mobile configuration loaded');
    } catch (error) {
      logger.error('Error loading mobile configuration:', error);
    }
  }

  /**
   * Load breakpoints
   */
  async loadBreakpoints() {
    try {
      const jsonStore = getService('jsonStore');
      const breakpoints = await jsonStore.read('mobile_breakpoints', {
        mobile: { min: 0, max: 767 },
        tablet: { min: 768, max: 1023 },
        desktop: { min: 1024, max: 1439 },
        wide: { min: 1440, max: 9999 }
      });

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
      const layouts = await jsonStore.read('mobile_layouts', {
        mobile: {
          columns: 1,
          sidebar: false,
          navigation: 'bottom',
          widgets: 'stacked',
          padding: 'compact',
          fontSize: 'small'
        },
        tablet: {
          columns: 2,
          sidebar: true,
          navigation: 'top',
          widgets: 'grid',
          padding: 'normal',
          fontSize: 'medium'
        },
        desktop: {
          columns: 3,
          sidebar: true,
          navigation: 'top',
          widgets: 'flexible',
          padding: 'normal',
          fontSize: 'medium'
        },
        wide: {
          columns: 4,
          sidebar: true,
          navigation: 'top',
          widgets: 'flexible',
          padding: 'spacious',
          fontSize: 'large'
        }
      });

      for (const [type, config] of Object.entries(layouts)) {
        this.layouts.set(type, config);
      }

      logger.debug(`Loaded ${this.layouts.size} layouts`);
    } catch (error) {
      logger.error('Error loading layouts:', error);
    }
  }

  /**
   * Setup device detection
   */
  async setupDeviceDetection() {
    try {
      const mobileDetector = getService('mobileDetector');
      await mobileDetector.initialize();
      
      logger.debug('Device detection setup completed');
    } catch (error) {
      logger.error('Error setting up device detection:', error);
    }
  }

  /**
   * Setup responsive design
   */
  async setupResponsiveDesign() {
    try {
      const responsiveDesign = getService('responsiveDesign');
      await responsiveDesign.initialize();
      
      logger.debug('Responsive design setup completed');
    } catch (error) {
      logger.error('Error setting up responsive design:', error);
    }
  }

  /**
   * Setup performance optimization
   */
  async setupPerformanceOptimization() {
    try {
      const mobilePerformance = getService('mobilePerformance');
      await mobilePerformance.initialize();
      
      logger.debug('Performance optimization setup completed');
    } catch (error) {
      logger.error('Error setting up performance optimization:', error);
    }
  }

  /**
   * Detect device type
   * @param {string} userAgent - User agent string
   * @returns {object} Device information
   */
  detectDevice(userAgent) {
    try {
      const mobileDetector = getService('mobileDetector');
      return mobileDetector.detectDevice(userAgent);
    } catch (error) {
      logger.error('Error detecting device:', error);
      return {
        type: 'desktop',
        isMobile: false,
        isTablet: false,
        os: 'unknown',
        browser: 'unknown'
      };
    }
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
   * Get layout configuration
   * @param {string} breakpoint - Current breakpoint
   * @returns {object} Layout configuration
   */
  getLayout(breakpoint) {
    return this.layouts.get(breakpoint) || this.layouts.get(this.config.defaultBreakpoint);
  }

  /**
   * Generate viewport meta tag
   * @returns {string} Viewport meta tag HTML
   */
  generateViewportMeta() {
    if (!this.config.viewportMeta) {
      return '';
    }

    return '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">';
  }

  /**
   * Generate responsive CSS
   * @returns {string} Responsive CSS
   */
  generateResponsiveCSS() {
    let css = '';

    // Generate breakpoint CSS
    for (const [name, config] of this.breakpoints.entries()) {
      css += `
        @media (min-width: ${config.min}px) and (max-width: ${config.max}px) {
          .breakpoint-${name} {
            display: block;
          }
        }
      `;
    }

    // Generate layout CSS
    for (const [breakpoint, layout] of this.layouts.entries()) {
      const [minWidth, maxWidth] = this.getBreakpointRange(breakpoint);
      
      css += `
        @media (min-width: ${minWidth}px)${maxWidth ? ` and (max-width: ${maxWidth}px)` : ''} {
          .layout-${breakpoint} {
            --columns: ${layout.columns};
            --sidebar: ${layout.sidebar ? 'block' : 'none'};
            --navigation: ${layout.navigation};
            --widget-layout: ${layout.widgets};
            --padding: ${layout.padding};
            --font-size: ${layout.fontSize};
          }
          
          .layout-${breakpoint} .dashboard-grid {
            grid-template-columns: repeat(${layout.columns}, 1fr);
          }
          
          .layout-${breakpoint} .sidebar {
            display: ${layout.sidebar ? 'block' : 'none'};
          }
          
          .layout-${breakpoint} .navigation-${layout.navigation} {
            display: block;
          }
        }
      `;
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
   * Optimize image for mobile
   * @param {string} imageUrl - Image URL
   * @param {string} breakpoint - Current breakpoint
   * @returns {string} Optimized image URL
   */
  optimizeImage(imageUrl, breakpoint) {
    if (!this.config.responsiveImages) {
      return imageUrl;
    }

    const layout = this.getLayout(breakpoint);
    
    // Add size parameters based on breakpoint
    const sizeMap = {
      mobile: 'small',
      tablet: 'medium',
      desktop: 'large',
      wide: 'xlarge'
    };

    const size = sizeMap[breakpoint] || 'medium';
    
    // This would integrate with an image optimization service
    if (imageUrl.includes('?')) {
      return `${imageUrl}&size=${size}&format=webp`;
    } else {
      return `${imageUrl}?size=${size}&format=webp`;
    }
  }

  /**
   * Generate touch-friendly CSS
   * @returns {string} Touch-friendly CSS
   */
  generateTouchCSS() {
    return `
      .touch-target {
        min-height: 44px;
        min-width: 44px;
        padding: 8px;
        margin: 4px;
      }
      
      .touch-button {
        padding: 12px 24px;
        font-size: 16px;
        border-radius: 8px;
        min-height: 44px;
        min-width: 44px;
      }
      
      .touch-input {
        font-size: 16px;
        padding: 12px;
        min-height: 44px;
        border-radius: 8px;
      }
      
      .touch-link {
        padding: 8px;
        display: inline-block;
      }
      
      .swipe-container {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        scroll-snap-type: x mandatory;
      }
      
      .swipe-item {
        scroll-snap-align: start;
        flex-shrink: 0;
      }
      
      .pull-to-refresh {
        position: relative;
        padding-top: 60px;
        margin-top: -60px;
        transition: margin-top 0.3s ease;
      }
      
      .pull-to-refresh.pulling {
        margin-top: 0;
      }
    `;
  }

  /**
   * Generate mobile-specific JavaScript
   * @returns {string} Mobile JavaScript
   */
  generateMobileJS() {
    return `
      // Mobile touch handling
      let touchStartX = 0;
      let touchStartY = 0;
      let touchEndX = 0;
      let touchEndY = 0;
      let longPressTimer = null;

      document.addEventListener('touchstart', function(e) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        
        // Long press detection
        longPressTimer = setTimeout(function() {
          document.dispatchEvent(new CustomEvent('longpress', {
            detail: { x: touchStartX, y: touchStartY }
          }));
        }, ${this.config.longPressThreshold});
      });

      document.addEventListener('touchmove', function(e) {
        clearTimeout(longPressTimer);
        touchEndX = e.touches[0].clientX;
        touchEndY = e.touches[0].clientY;
      });

      document.addEventListener('touchend', function(e) {
        clearTimeout(longPressTimer);
        
        const deltaX = touchEndX - touchStartX;
        const deltaY = touchEndY - touchStartY;
        
        // Swipe detection
        if (Math.abs(deltaX) > ${this.config.swipeThreshold}) {
          const direction = deltaX > 0 ? 'right' : 'left';
          document.dispatchEvent(new CustomEvent('swipe', {
            detail: { direction, deltaX, deltaY }
          }));
        }
        
        // Vertical swipe
        if (Math.abs(deltaY) > ${this.config.swipeThreshold}) {
          const direction = deltaY > 0 ? 'down' : 'up';
          document.dispatchEvent(new CustomEvent('swipe', {
            detail: { direction, deltaX, deltaY }
          }));
        }
      });

      // Pull to refresh
      let pullStartY = 0;
      let isPulling = false;

      document.addEventListener('touchstart', function(e) {
        if (window.scrollY === 0) {
          pullStartY = e.touches[0].clientY;
          isPulling = true;
        }
      });

      document.addEventListener('touchmove', function(e) {
        if (isPulling) {
          const pullY = e.touches[0].clientY - pullStartY;
          if (pullY > 0 && pullY < 100) {
            e.preventDefault();
            document.querySelector('.pull-to-refresh').style.marginTop = pullY + 'px';
          }
        }
      });

      document.addEventListener('touchend', function(e) {
        if (isPulling) {
          const pullY = e.changedTouches[0].clientY - pullStartY;
          if (pullY > 60) {
            document.dispatchEvent(new CustomEvent('refresh'));
          }
          document.querySelector('.pull-to-refresh').style.marginTop = '-60px';
          isPulling = false;
        }
      });

      // Infinite scroll
      let isLoading = false;
      
      window.addEventListener('scroll', function() {
        if (isLoading) return;
        
        const scrollPosition = window.innerHeight + window.scrollY;
        const documentHeight = document.documentElement.offsetHeight;
        
        if (scrollPosition >= documentHeight - 100) {
          isLoading = true;
          document.dispatchEvent(new CustomEvent('loadmore'));
        }
      });

      // Viewport height fix for mobile browsers
      function setViewportHeight() {
        const vh = window.innerHeight * 0.01;
        document.documentElement.style.setProperty('--vh', vh + 'px');
      }

      setViewportHeight();
      window.addEventListener('resize', setViewportHeight);
      window.addEventListener('orientationchange', setViewportHeight);
    `;
  }

  /**
   * Generate mobile meta tags
   * @returns {string} Mobile meta tags HTML
   */
  generateMobileMetaTags() {
    let metaTags = '';

    // Viewport meta
    metaTags += this.generateViewportMeta();

    // Apple touch icon
    metaTags += '<link rel="apple-touch-icon" href="/apple-touch-icon.png">';

    // Mobile specific meta tags
    metaTags += '<meta name="mobile-web-app-capable" content="yes">';
    metaTags += '<meta name="apple-mobile-web-app-capable" content="yes">';
    metaTags += '<meta name="apple-mobile-web-app-status-bar-style" content="default">';
    metaTags += '<meta name="format-detection" content="telephone=no">';

    // Theme color
    metaTags += '<meta name="theme-color" content="#007bff">';

    return metaTags;
  }

  /**
   * Generate mobile manifest
   * @returns {object} Web app manifest
   */
  generateMobileManifest() {
    return {
      name: 'Discord Bot Dashboard',
      short_name: 'Bot Dashboard',
      description: 'Mobile-optimized Discord bot dashboard',
      start_url: '/dashboard',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: '#007bff',
      orientation: 'portrait',
      icons: [
        {
          src: '/icons/icon-72x72.png',
          sizes: '72x72',
          type: 'image/png'
        },
        {
          src: '/icons/icon-96x96.png',
          sizes: '96x96',
          type: 'image/png'
        },
        {
          src: '/icons/icon-128x128.png',
          sizes: '128x128',
          type: 'image/png'
        },
        {
          src: '/icons/icon-144x144.png',
          sizes: '144x144',
          type: 'image/png'
        },
        {
          src: '/icons/icon-152x152.png',
          sizes: '152x152',
          type: 'image/png'
        },
        {
          src: '/icons/icon-192x192.png',
          sizes: '192x192',
          type: 'image/png'
        },
        {
          src: '/icons/icon-384x384.png',
          sizes: '384x384',
          type: 'image/png'
        },
        {
          src: '/icons/icon-512x512.png',
          sizes: '512x512',
          type: 'image/png'
        }
      ]
    };
  }

  /**
   * Check if device is mobile
   * @param {object} device - Device information
   * @returns {boolean} True if mobile
   */
  isMobile(device) {
    return device?.isMobile || false;
  }

  /**
   * Check if device is tablet
   * @param {object} device - Device information
   * @returns {boolean} True if tablet
   */
  isTablet(device) {
    return device?.isTablet || false;
  }

  /**
   * Get mobile-specific features
   * @param {object} device - Device information
   * @returns {object} Mobile features
   */
  getMobileFeatures(device) {
    const isMobile = this.isMobile(device);
    const isTablet = this.isTablet(device);
    
    return {
      touchGestures: this.config.features.touchGestures && (isMobile || isTablet),
      swipeNavigation: this.config.features.swipeNavigation && isMobile,
      pullToRefresh: this.config.features.pullToRefresh && isMobile,
      infiniteScroll: this.config.features.infiniteScroll,
      offlineSupport: this.config.features.offlineSupport,
      pushNotifications: this.config.features.pushNotifications && (isMobile || isTablet),
      responsiveImages: this.config.responsiveImages,
      lazyLoading: this.config.lazyLoading,
      performanceOptimization: this.config.performanceOptimization
    };
  }

  /**
   * Get mobile service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      breakpoints: this.breakpoints.size,
      layouts: this.layouts.size,
      devices: this.devices.size,
      config: this.config
    };
  }
}

module.exports = { MobileService };
