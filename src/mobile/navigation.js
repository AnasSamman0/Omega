/**
 * =============================================================================
 *  Mobile Navigation
 *  Mobile-specific navigation and touch interactions
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class MobileNavigation {
  constructor() {
    this.navigations = new Map(); // navigationId -> navigation config
    this.gestures = new Map(); // gestureId -> gesture handler
    this.swipes = new Map(); // elementId -> swipe config
    this.config = {
      enabled: true,
      swipeThreshold: 50,
      tapThreshold: 10,
      longPressThreshold: 500,
      doubleTapThreshold: 300,
      animationDuration: 300,
      hapticFeedback: true,
      pullToRefresh: true,
      infiniteScroll: true
    };
  }

  /**
   * Initialize mobile navigation
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load navigations
      await this.loadNavigations();
      
      // Load gestures
      await this.loadGestures();
      
      // Setup gesture handlers
      this.setupGestureHandlers();
      
      // Setup navigation listeners
      this.setupNavigationListeners();
      
      logger.info('Mobile navigation initialized');
    } catch (error) {
      logger.error('Failed to initialize mobile navigation:', error);
      throw error;
    }
  }

  /**
   * Load navigation configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('mobile_navigation_config', {
        enabled: true,
        swipeThreshold: 50,
        tapThreshold: 10,
        longPressThreshold: 500,
        doubleTapThreshold: 300,
        animationDuration: 300,
        hapticFeedback: true,
        pullToRefresh: true,
        infiniteScroll: true,
        features: {
          swipeNavigation: true,
          touchGestures: true,
          pullToRefresh: true,
          infiniteScroll: true,
          hapticFeedback: true,
          animations: true,
          transitions: true
        },
        navigation: {
          bottomNav: true,
          sidebarNav: true,
          swipeNav: true,
          gestureNav: true
        },
        gestures: {
          tap: true,
          doubleTap: true,
          longPress: true,
          swipe: true,
          pinch: true,
          rotate: false
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Mobile navigation configuration loaded');
    } catch (error) {
      logger.error('Error loading mobile navigation configuration:', error);
    }
  }

  /**
   * Load navigations
   */
  async loadNavigations() {
    try {
      const jsonStore = getService('jsonStore');
      const navigations = await jsonStore.read('mobile_navigations', {});
      
      for (const [navId, navData] of Object.entries(navigations)) {
        this.navigations.set(navId, navData);
      }
      
      logger.debug(`Loaded ${this.navigations.size} mobile navigations`);
    } catch (error) {
      logger.error('Error loading mobile navigations:', error);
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
   * Setup gesture handlers
   */
  setupGestureHandlers() {
    // This would setup global gesture event handlers
    // In a real implementation, this would be handled client-side
  }

  /**
   * Setup navigation listeners
   */
  setupNavigationListeners() {
    // This would setup navigation event listeners
    // In a real implementation, this would be handled client-side
  }

  /**
   * Generate mobile navigation HTML
   * @param {object} config - Navigation configuration
   * @returns {string} Navigation HTML
   */
  generateNavigation(config) {
    const navigationType = config.type || 'bottom';
    
    switch (navigationType) {
      case 'bottom':
        return this.generateBottomNavigation(config);
      case 'sidebar':
        return this.generateSidebarNavigation(config);
      case 'swipe':
        return this.generateSwipeNavigation(config);
      case 'gesture':
        return this.generateGestureNavigation(config);
      default:
        return this.generateBottomNavigation(config);
    }
  }

  /**
   * Generate bottom navigation
   * @param {object} config - Navigation configuration
   * @returns {string} Bottom navigation HTML
   */
  generateBottomNavigation(config) {
    const items = config.items || [];
    const activeItem = config.activeItem || items[0]?.id;
    
    return `
      <nav class="mobile-bottom-nav" data-navigation="bottom">
        <div class="nav-container">
          <div class="nav-items">
            ${items.map(item => this.generateNavItem(item, item.id === activeItem)).join('')}
          </div>
        </div>
      </nav>
    `;
  }

  /**
   * Generate sidebar navigation
   * @param {object} config - Navigation configuration
   * @returns {string} Sidebar navigation HTML
   */
  generateSidebarNavigation(config) {
    const items = config.items || [];
    const activeItem = config.activeItem || items[0]?.id;
    
    return `
      <aside class="mobile-sidebar-nav" data-navigation="sidebar">
        <div class="sidebar-overlay"></div>
        <div class="sidebar-panel" data-gesture="swipe">
          <div class="sidebar-header">
            <div class="sidebar-title">${config.title || 'Menu'}</div>
            <button class="sidebar-close" data-action="close">
              <i class="icon-close"></i>
            </button>
          </div>
          <div class="sidebar-content">
            ${items.map(item => this.generateSidebarItem(item, item.id === activeItem)).join('')}
          </div>
        </div>
      </aside>
    `;
  }

  /**
   * Generate swipe navigation
   * @param {object} config - Navigation configuration
   * @returns {string} Swipe navigation HTML
   */
  generateSwipeNavigation(config) {
    const items = config.items || [];
    const currentIndex = config.currentIndex || 0;
    
    return `
      <div class="mobile-swipe-nav" data-navigation="swipe">
        <div class="swipe-container" data-gesture="swipe">
          <div class="swipe-indicator">
            ${items.map((item, index) => `
              <div class="indicator-dot ${index === currentIndex ? 'active' : ''}" data-index="${index}"></div>
            `).join('')}
          </div>
          <div class="swipe-content" data-current="${currentIndex}">
            ${items.map(item => `
              <div class="swipe-page" data-index="${item.id}">
                ${this.generatePageContent(item)}
              </div>
            `).join('')}
          </div>
          <div class="swipe-controls">
            <button class="swipe-prev" data-action="prev" ${currentIndex === 0 ? 'disabled' : ''}>
              <i class="icon-chevron-left"></i>
            </button>
            <button class="swipe-next" data-action="next" ${currentIndex === items.length - 1 ? 'disabled' : ''}>
              <i class="icon-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Generate gesture navigation
   * @param {object} config - Navigation configuration
   * @returns {string} Gesture navigation HTML
   */
  generateGestureNavigation(config) {
    const gestures = config.gestures || [];
    
    return `
      <div class="mobile-gesture-nav" data-navigation="gesture">
        <div class="gesture-area" data-gesture="tap,swipe,hold">
          <div class="gesture-hint">
            <div class="hint-text">Swipe to navigate</div>
            <div class="hint-icon">
              <i class="icon-swipe"></i>
            </div>
          </div>
          <div class="gesture-content">
            ${this.generatePageContent(config.currentPage)}
          </div>
        </div>
        <div class="gesture-indicators">
          ${gestures.map(gesture => `
            <div class="gesture-indicator ${gesture.active ? 'active' : ''}" data-gesture="${gesture.type}">
              <i class="icon-${gesture.icon}"></i>
              <span class="gesture-label">${gesture.label}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  /**
   * Generate navigation item
   * @param {object} item - Navigation item
   * @param {boolean} active - Whether item is active
   * @returns {string} Navigation item HTML
   */
  generateNavItem(item, active) {
    return `
      <a href="${item.url || '#'}" class="nav-item ${active ? 'active' : ''}" data-action="navigate" data-target="${item.id}">
        <div class="nav-icon">
          <i class="icon-${item.icon || 'home'}"></i>
          ${item.badge ? `<span class="nav-badge">${item.badge}</span>` : ''}
        </div>
        <div class="nav-label">${item.label || item.name}</div>
      </a>
    `;
  }

  /**
   * Generate sidebar item
   * @param {object} item - Sidebar item
   * @param {boolean} active - Whether item is active
   * @returns {string} Sidebar item HTML
   */
  generateSidebarItem(item, active) {
    return `
      <a href="${item.url || '#'}" class="sidebar-item ${active ? 'active' : ''}" data-action="navigate" data-target="${item.id}">
        <div class="sidebar-icon">
          <i class="icon-${item.icon || 'home'}"></i>
        </div>
        <div class="sidebar-content">
          <div class="sidebar-label">${item.label || item.name}</div>
          ${item.description ? `<div class="sidebar-description">${item.description}</div>` : ''}
        </div>
        ${item.badge ? `<span class="sidebar-badge">${item.badge}</span>` : ''}
      </a>
    `;
  }

  /**
   * Generate page content
   * @param {object} page - Page data
   * @returns {string} Page content HTML
   */
  generatePageContent(page) {
    return `
      <div class="page-content">
        <div class="page-header">
          <h1 class="page-title">${page.title || 'Page'}</h1>
          ${page.subtitle ? `<p class="page-subtitle">${page.subtitle}</p>` : ''}
        </div>
        <div class="page-body">
          ${page.content || '<p>Page content goes here</p>'}
        </div>
      </div>
    `;
  }

  /**
   * Generate mobile navigation CSS
   * @returns {string} Navigation CSS
   */
  generateNavigationCSS() {
    return `
      /* Bottom Navigation */
      .mobile-bottom-nav {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        background: var(--surface);
        border-top: 1px solid var(--border);
        z-index: 1000;
        padding: env(safe-area-inset-bottom, 0);
        backdrop-filter: blur(10px);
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
        min-height: 56px;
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
        position: relative;
      }
      
      .nav-item:active {
        transform: scale(0.95);
      }
      
      .nav-item.active {
        color: var(--primary);
      }
      
      .nav-icon {
        font-size: 20px;
        margin-bottom: 2px;
        position: relative;
      }
      
      .nav-badge {
        position: absolute;
        top: -2px;
        right: -4px;
        background: var(--danger);
        color: white;
        border-radius: 10px;
        padding: 2px 6px;
        font-size: 10px;
        font-weight: 600;
        min-width: 16px;
        text-align: center;
      }
      
      .nav-label {
        font-size: 11px;
        font-weight: 500;
      }
      
      /* Sidebar Navigation */
      .mobile-sidebar-nav {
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
        transition: opacity ${this.config.animationDuration}ms ease;
      }
      
      .sidebar-panel {
        position: absolute;
        top: 0;
        left: 0;
        bottom: 0;
        width: 280px;
        background: var(--surface);
        transform: translateX(-100%);
        transition: transform ${this.config.animationDuration}ms ease;
        pointer-events: auto;
        box-shadow: 2px 0 10px rgba(0, 0, 0, 0.1);
      }
      
      .mobile-sidebar-nav.open .sidebar-overlay {
        opacity: 1;
      }
      
      .mobile-sidebar-nav.open .sidebar-panel {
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
        transition: background 0.2s ease;
      }
      
      .sidebar-close:active {
        background: var(--hover-bg);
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
        position: relative;
      }
      
      .sidebar-item:active {
        background: var(--hover-bg);
      }
      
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
      
      .sidebar-content {
        flex: 1;
      }
      
      .sidebar-label {
        font-size: 14px;
        font-weight: 500;
        margin-bottom: 2px;
      }
      
      .sidebar-description {
        font-size: 12px;
        color: var(--text-secondary);
        line-height: 1.3;
      }
      
      .sidebar-badge {
        margin-left: auto;
        background: var(--danger);
        color: white;
        border-radius: 10px;
        padding: 2px 6px;
        font-size: 10px;
        font-weight: 600;
        min-width: 16px;
        text-align: center;
      }
      
      /* Swipe Navigation */
      .mobile-swipe-nav {
        position: relative;
        height: 100vh;
        overflow: hidden;
      }
      
      .swipe-container {
        height: 100%;
        position: relative;
        overflow: hidden;
      }
      
      .swipe-indicator {
        position: absolute;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        gap: 8px;
        padding: 8px 16px;
        background: rgba(0, 0, 0, 0.5);
        border-radius: 20px;
        z-index: 10;
      }
      
      .indicator-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.5);
        transition: all 0.3s ease;
      }
      
      .indicator-dot.active {
        background: white;
        transform: scale(1.2);
      }
      
      .swipe-content {
        height: 100%;
        display: flex;
        transition: transform ${this.config.animationDuration}ms ease;
      }
      
      .swipe-page {
        flex: 0 0 100%;
        height: 100%;
        overflow-y: auto;
        padding: 16px;
      }
      
      .swipe-controls {
        position: absolute;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        gap: 16px;
        z-index: 10;
      }
      
      .swipe-prev,
      .swipe-next {
        width: 40px;
        height: 40px;
        border: none;
        background: rgba(0, 0, 0, 0.5);
        color: white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
      }
      
      .swipe-prev:active,
      .swipe-next:active {
        transform: scale(0.9);
      }
      
      .swipe-prev[disabled],
      .swipe-next[disabled] {
        opacity: 0.5;
        pointer-events: none;
      }
      
      /* Gesture Navigation */
      .mobile-gesture-nav {
        height: 100vh;
        position: relative;
        overflow: hidden;
      }
      
      .gesture-area {
        height: 100%;
        position: relative;
        overflow: hidden;
      }
      
      .gesture-hint {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        text-align: center;
        opacity: 0.7;
        transition: opacity 0.3s ease;
        pointer-events: none;
      }
      
      .hint-text {
        font-size: 16px;
        color: var(--text-secondary);
        margin-bottom: 8px;
      }
      
      .hint-icon {
        font-size: 24px;
        color: var(--text-secondary);
      }
      
      .gesture-content {
        height: 100%;
        overflow-y: auto;
        padding: 16px;
      }
      
      .gesture-indicators {
        position: absolute;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        gap: 16px;
        z-index: 10;
      }
      
      .gesture-indicator {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 8px 12px;
        background: rgba(0, 0, 0, 0.5);
        border-radius: 8px;
        opacity: 0.7;
        transition: all 0.3s ease;
      }
      
      .gesture-indicator.active {
        opacity: 1;
        transform: scale(1.05);
      }
      
      .gesture-indicator i {
        font-size: 16px;
        color: white;
      }
      
      .gesture-label {
        font-size: 10px;
        color: white;
        font-weight: 500;
      }
      
      /* Page Content */
      .page-content {
        padding: 16px;
        max-width: 100%;
      }
      
      .page-header {
        margin-bottom: 24px;
      }
      
      .page-title {
        font-size: 24px;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 8px 0;
      }
      
      .page-subtitle {
        font-size: 16px;
        color: var(--text-secondary);
        margin: 0;
      }
      
      .page-body {
        color: var(--text);
        line-height: 1.5;
      }
      
      /* Responsive adjustments */
      @media (min-width: 768px) {
        .mobile-bottom-nav {
          max-width: 768px;
          left: 50%;
          transform: translateX(-50%);
        }
        
        .sidebar-panel {
          width: 320px;
        }
      }
      
      @media (min-width: 1024px) {
        .mobile-bottom-nav,
        .mobile-sidebar-nav {
          display: none;
        }
      }
      
      /* Animations */
      @keyframes slideInLeft {
        from {
          transform: translateX(-100%);
        }
        to {
          transform: translateX(0);
        }
      }
      
      @keyframes slideOutLeft {
        from {
          transform: translateX(0);
        }
        to {
          transform: translateX(-100%);
        }
      }
      
      @keyframes fadeIn {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
      
      @keyframes bounce {
        0%, 20%, 53%, 80%, 100% {
          transform: translate3d(0, 0, 0);
        }
        40%, 43% {
          transform: translate3d(0, -30px, 0);
        }
        70% {
          transform: translate3d(0, -15px, 0);
        }
        90% {
          transform: translate3d(0, -4px, 0);
        }
      }
    `;
  }

  /**
   * Generate navigation JavaScript
   * @returns {string} Navigation JavaScript
   */
  generateNavigationJS() {
    return `
      // Mobile Navigation Controller
      class MobileNavigation {
        constructor() {
          this.currentNavigation = null;
          this.currentItem = null;
          this.swipeIndex = 0;
          this.gestureState = {
            startX: 0,
            startY: 0,
            endX: 0,
            endY: 0,
            startTime: 0,
            longPressTimer: null,
            doubleTapTimer: null,
            tapCount: 0
          };
          
          this.init();
        }
        
        init() {
          this.setupEventListeners();
          this.setupGestureHandlers();
          this.setupNavigationHandlers();
        }
        
        setupEventListeners() {
          // Touch events for navigation
          document.addEventListener('touchstart', this.handleTouchStart.bind(this));
          document.addEventListener('touchmove', this.handleTouchMove.bind(this));
          document.addEventListener('touchend', this.handleTouchEnd.bind(this));
          
          // Click events as fallback
          document.addEventListener('click', this.handleClick.bind(this));
          
          // Keyboard navigation
          document.addEventListener('keydown', this.handleKeyDown.bind(this));
        }
        
        setupGestureHandlers() {
          // Setup gesture recognition
          this.gestureHandlers = {
            tap: this.handleTap.bind(this),
            doubleTap: this.handleDoubleTap.bind(this),
            longPress: this.handleLongPress.bind(this),
            swipe: this.handleSwipe.bind(this),
            pinch: this.handlePinch.bind(this)
          };
        }
        
        setupNavigationHandlers() {
          // Setup navigation event handlers
          this.navigationHandlers = {
            navigate: this.handleNavigate.bind(this),
            close: this.handleClose.bind(this),
            prev: this.handlePrevious.bind(this),
            next: this.handleNext.bind(this)
          };
        }
        
        handleTouchStart(e) {
          const touch = e.touches[0];
          this.gestureState.startX = touch.clientX;
          this.gestureState.startY = touch.clientY;
          this.gestureState.startTime = Date.now();
          
          // Clear existing timers
          clearTimeout(this.gestureState.longPressTimer);
          clearTimeout(this.gestureState.doubleTapTimer);
          
          // Start long press timer
          this.gestureState.longPressTimer = setTimeout(() => {
            this.triggerGesture('longpress', {
              x: this.gestureState.startX,
              y: this.gestureState.startY
            });
          }, ${this.config.longPressThreshold});
        }
        
        handleTouchMove(e) {
          const touch = e.touches[0];
          this.gestureState.endX = touch.clientX;
          this.gestureState.endY = touch.clientY;
          
          // Clear long press timer if moved
          const deltaX = Math.abs(this.gestureState.endX - this.gestureState.startX);
          const deltaY = Math.abs(this.gestureState.endY - this.gestureState.startY);
          
          if (deltaX > ${this.config.tapThreshold} || deltaY > ${this.config.tapThreshold}) {
            clearTimeout(this.gestureState.longPressTimer);
          }
        }
        
        handleTouchEnd(e) {
          const deltaX = this.gestureState.endX - this.gestureState.startX;
          const deltaY = this.gestureState.endY - this.gestureState.startY;
          const deltaTime = Date.now() - this.gestureState.startTime;
          
          // Clear long press timer
          clearTimeout(this.gestureState.longPressTimer);
          
          // Detect swipe
          if (Math.abs(deltaX) > ${this.config.swipeThreshold} && deltaTime < 500) {
            const direction = deltaX > 0 ? 'right' : 'left';
            this.triggerGesture('swipe', {
              direction,
              deltaX,
              deltaY,
              duration: deltaTime
            });
            return;
          }
          
          // Detect tap
          if (Math.abs(deltaX) < ${this.config.tapThreshold} && Math.abs(deltaY) < ${this.config.tapThreshold} && deltaTime < 200) {
            this.gestureState.tapCount++;
            
            if (this.gestureState.tapCount === 1) {
              this.gestureState.doubleTapTimer = setTimeout(() => {
                this.triggerGesture('tap', {
                  x: this.gestureState.startX,
                  y: this.gestureState.startY
                });
                this.gestureState.tapCount = 0;
              }, ${this.config.doubleTapThreshold});
            } else if (this.gestureState.tapCount === 2) {
              clearTimeout(this.gestureState.doubleTapTimer);
              this.triggerGesture('doubletap', {
                x: this.gestureState.startX,
                y: this.gestureState.startY
              });
              this.gestureState.tapCount = 0;
            }
          }
        }
        
        handleClick(e) {
          const target = e.target.closest('[data-action]');
          if (target) {
            const action = target.dataset.action;
            this.handleNavigationAction(action, target);
          }
        }
        
        handleKeyDown(e) {
          switch(e.key) {
            case 'ArrowLeft':
              this.handlePrevious();
              break;
            case 'ArrowRight':
              this.handleNext();
              break;
            case 'Escape':
              this.handleClose();
              break;
          }
        }
        
        handleTap(gestureData) {
          this.hapticFeedback('tap');
          console.log('Tap gesture detected:', gestureData);
        }
        
        handleDoubleTap(gestureData) {
          this.hapticFeedback('doubletap');
          console.log('Double tap gesture detected:', gestureData);
        }
        
        handleLongPress(gestureData) {
          this.hapticFeedback('longpress');
          console.log('Long press gesture detected:', gestureData);
        }
        
        handleSwipe(gestureData) {
          this.hapticFeedback('swipe');
          console.log('Swipe gesture detected:', gestureData);
          
          // Handle swipe navigation
          if (this.currentNavigation === 'swipe') {
            if (gestureData.direction === 'left') {
              this.handlePrevious();
            } else if (gestureData.direction === 'right') {
              this.handleNext();
            }
          }
        }
        
        handlePinch(gestureData) {
          this.hapticFeedback('pinch');
          console.log('Pinch gesture detected:', gestureData);
        }
        
        handleNavigate(target) {
          const targetId = target.dataset.target;
          const navItem = target.closest('.nav-item, .sidebar-item');
          
          if (navItem) {
            // Update active state
            document.querySelectorAll('.nav-item, .sidebar-item').forEach(item => {
              item.classList.remove('active');
            });
            navItem.classList.add('active');
            
            // Navigate to page
            this.navigateToPage(targetId);
          }
        }
        
        handleClose(target) {
          const sidebar = document.querySelector('.mobile-sidebar-nav');
          if (sidebar) {
            sidebar.classList.remove('open');
          }
        }
        
        handlePrevious() {
          if (this.currentNavigation === 'swipe') {
            this.swipeIndex = Math.max(0, this.swipeIndex - 1);
            this.updateSwipePosition();
          }
        }
        
        handleNext() {
          if (this.currentNavigation === 'swipe') {
            const pages = document.querySelectorAll('.swipe-page');
            this.swipeIndex = Math.min(pages.length - 1, this.swipeIndex + 1);
            this.updateSwipePosition();
          }
        }
        
        navigateToPage(pageId) {
          // This would handle actual page navigation
          console.log('Navigating to page:', pageId);
          
          // Update URL
          if (window.history && window.history.pushState) {
            window.history.pushState({}, '', pageId);
          }
        }
        
        updateSwipePosition() {
          const content = document.querySelector('.swipe-content');
          const indicators = document.querySelectorAll('.indicator-dot');
          
          if (content) {
            content.style.transform = \`translateX(-\${this.swipeIndex * 100}%)\`;
          }
          
          // Update indicators
          indicators.forEach((dot, index) => {
            dot.classList.toggle('active', index === this.swipeIndex);
          });
          
          // Update controls
          const prevBtn = document.querySelector('.swipe-prev');
          const nextBtn = document.querySelector('.swipe-next');
          
          if (prevBtn) {
            prevBtn.disabled = this.swipeIndex === 0;
          }
          
          if (nextBtn) {
            nextBtn.disabled = this.swipeIndex === indicators.length - 1;
          }
        }
        
        triggerGesture(type, data) {
          const event = new CustomEvent('gesture', {
            detail: { type, data }
          });
          document.dispatchEvent(event);
          
          // Call gesture handler if exists
          if (this.gestureHandlers[type]) {
            this.gestureHandlers[type](data);
          }
        }
        
        handleNavigationAction(action, target) {
          if (this.navigationHandlers[action]) {
            this.navigationHandlers[action](target);
          }
        }
        
        hapticFeedback(type) {
          if (${this.config.hapticFeedback} && navigator.vibrate) {
            switch (type) {
              case 'tap':
                navigator.vibrate(10);
                break;
              case 'doubletap':
                navigator.vibrate(20);
                break;
              case 'longpress':
                navigator.vibrate(50);
                break;
              case 'swipe':
                navigator.vibrate(30);
                break;
              case 'pinch':
                navigator.vibrate(40);
                break;
              default:
                navigator.vibrate(10);
            }
          }
        }
        
        // Public methods
        openSidebar() {
          const sidebar = document.querySelector('.mobile-sidebar-nav');
          if (sidebar) {
            sidebar.classList.add('open');
          }
        }
        
        closeSidebar() {
          const sidebar = document.querySelector('.mobile-sidebar-nav');
          if (sidebar) {
            sidebar.classList.remove('open');
          }
        }
        
        setNavigation(type) {
          this.currentNavigation = type;
        }
        
        setCurrentItem(itemId) {
          this.currentItem = itemId;
          
          // Update active state
          document.querySelectorAll('.nav-item, .sidebar-item').forEach(item => {
            item.classList.remove('active');
          });
          
          const activeItem = document.querySelector(\`[data-target="\${itemId}"]\`);
          if (activeItem) {
            activeItem.classList.add('active');
          }
        }
      }
      
      // Initialize mobile navigation
      const mobileNav = new MobileNavigation();
      
      // Make it globally available
      window.mobileNavigation = mobileNav;
    `;
  }

  /**
   * Get navigation service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      navigations: this.navigations.size,
      gestures: this.gestures.size,
      swipes: this.swipes.size,
      config: this.config
    };
  }
}

module.exports = { MobileNavigation };
