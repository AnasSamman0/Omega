/**
 * =============================================================================
 *  Mobile Detector
 *  Device detection and mobile identification
 * =============================================================================
 */

"use strict";

const { logger } = require('../shared/logger');

class MobileDetector {
  constructor() {
    this.devices = new Map(); // userAgent -> device info
    this.cache = new Map(); // cache key -> device info
    this.patterns = {
      mobile: [
        /Mobile|iP(hone|od)|Android|BlackBerry|IEMobile|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/,
        /(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino/i,
        /1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bmp|bn(me|ms)|bw|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_| a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i
      ],
      tablet: [
        /iPad|Android(?!.*Mobile)|Tablet|Kindle|Silk|Nexus (7|9|10)|SM-T|GT-P|SCH-P|Xoom|Transformer|PadFone|Nexus 9|Nexus 10|Surface|PlayBook|BlackBerry(?!.*Mobile)|BB10|Windows Phone|IEMobile|Opera Mini|Opera Mobi|Mobile Safari/i,
        /(android|bb\d+|meego).+silk|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino/i
      ]
    };
    this.config = {
      enabled: true,
      cacheEnabled: true,
      cacheTimeout: 300000, // 5 minutes
      maxCacheSize: 1000
    };
  }

  /**
   * Initialize mobile detector
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Mobile detector initialized');
    } catch (error) {
      logger.error('Failed to initialize mobile detector:', error);
      throw error;
    }
  }

  /**
   * Load detector configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = require('../core/services').getService('jsonStore');
      const config = await jsonStore.read('mobile_detector_config', {
        enabled: true,
        cacheEnabled: true,
        cacheTimeout: 300000,
        maxCacheSize: 1000,
        detection: {
          userAgent: true,
          viewport: true,
          touch: true,
          orientation: true,
          connection: true
        },
        devices: {
          mobile: true,
          tablet: true,
          desktop: true,
          smartTV: false,
          console: false,
          wearable: false
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Mobile detector configuration loaded');
    } catch (error) {
      logger.error('Error loading mobile detector configuration:', error);
    }
  }

  /**
   * Detect device from user agent
   * @param {string} userAgent - User agent string
   * @returns {object} Device information
   */
  detectDevice(userAgent) {
    try {
      if (!this.config.enabled) {
        return this.getDefaultDeviceInfo();
      }

      // Check cache first
      if (this.config.cacheEnabled) {
        const cacheKey = this.generateCacheKey(userAgent);
        const cached = this.cache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < this.config.cacheTimeout) {
          return cached.device;
        }
      }

      const device = this.analyzeUserAgent(userAgent);
      
      // Cache result
      if (this.config.cacheEnabled) {
        const cacheKey = this.generateCacheKey(userAgent);
        this.cache.set(cacheKey, {
          device,
          timestamp: Date.now()
        });
        
        // Limit cache size
        if (this.cache.size > this.config.maxCacheSize) {
          const firstKey = this.cache.keys().next().value;
          this.cache.delete(firstKey);
        }
      }

      return device;

    } catch (error) {
      logger.error('Error detecting device:', error);
      return this.getDefaultDeviceInfo();
    }
  }

  /**
   * Analyze user agent string
   * @param {string} userAgent - User agent string
   * @returns {object} Device information
   */
  analyzeUserAgent(userAgent) {
    const ua = userAgent.toLowerCase();
    
    // Detect device type
    const isMobile = this.patterns.mobile.some(pattern => pattern.test(ua));
    const isTablet = this.patterns.tablet.some(pattern => pattern.test(ua));
    
    let deviceType = 'desktop';
    if (isTablet) {
      deviceType = 'tablet';
    } else if (isMobile) {
      deviceType = 'mobile';
    }

    // Detect operating system
    const os = this.detectOS(ua);
    
    // Detect browser
    const browser = this.detectBrowser(ua);
    
    // Detect specific device models
    const deviceModel = this.detectDeviceModel(ua);
    
    // Detect capabilities
    const capabilities = this.detectCapabilities(ua, deviceType);

    return {
      type: deviceType,
      isMobile: deviceType === 'mobile',
      isTablet: deviceType === 'tablet',
      isDesktop: deviceType === 'desktop',
      os,
      browser,
      model: deviceModel,
      capabilities,
      userAgent: userAgent,
      detectedAt: Date.now()
    };
  }

  /**
   * Detect operating system
   * @param {string} userAgent - User agent string
   * @returns {object} OS information
   */
  detectOS(userAgent) {
    const ua = userAgent.toLowerCase();
    
    // Windows
    if (ua.includes('windows')) {
      if (ua.includes('windows phone')) {
        return { name: 'Windows Phone', version: this.extractVersion(ua, 'windows phone') };
      }
      if (ua.includes('windows nt')) {
        return { name: 'Windows', version: this.extractVersion(ua, 'windows nt') };
      }
    }
    
    // macOS
    if (ua.includes('mac os x')) {
      return { name: 'macOS', version: this.extractVersion(ua, 'mac os x') };
    }
    
    // iOS
    if (ua.includes('iphone')) {
      return { name: 'iOS', version: this.extractVersion(ua, 'iphone os') };
    }
    if (ua.includes('ipad')) {
      return { name: 'iOS', version: this.extractVersion(ua, 'cpu os') };
    }
    
    // Android
    if (ua.includes('android')) {
      return { name: 'Android', version: this.extractVersion(ua, 'android') };
    }
    
    // Linux
    if (ua.includes('linux')) {
      return { name: 'Linux', version: 'unknown' };
    }
    
    // Chrome OS
    if (ua.includes('cros')) {
      return { name: 'Chrome OS', version: 'unknown' };
    }
    
    return { name: 'Unknown', version: 'unknown' };
  }

  /**
   * Detect browser
   * @param {string} userAgent - User agent string
   * @returns {object} Browser information
   */
  detectBrowser(userAgent) {
    const ua = userAgent.toLowerCase();
    
    // Chrome
    if (ua.includes('chrome') && !ua.includes('edg')) {
      return { name: 'Chrome', version: this.extractVersion(ua, 'chrome') };
    }
    
    // Edge
    if (ua.includes('edg')) {
      return { name: 'Edge', version: this.extractVersion(ua, 'edg') };
    }
    
    // Firefox
    if (ua.includes('firefox')) {
      return { name: 'Firefox', version: this.extractVersion(ua, 'firefox') };
    }
    
    // Safari
    if (ua.includes('safari') && !ua.includes('chrome')) {
      return { name: 'Safari', version: this.extractVersion(ua, 'version') };
    }
    
    // Opera
    if (ua.includes('opera')) {
      return { name: 'Opera', version: this.extractVersion(ua, 'opera') };
    }
    
    // Internet Explorer
    if (ua.includes('msie') || ua.includes('trident')) {
      return { name: 'Internet Explorer', version: this.extractVersion(ua, 'msie') || this.extractVersion(ua, 'rv') };
    }
    
    return { name: 'Unknown', version: 'unknown' };
  }

  /**
   * Detect specific device model
   * @param {string} userAgent - User agent string
   * @returns {string} Device model
   */
  detectDeviceModel(userAgent) {
    const ua = userAgent.toLowerCase();
    
    // iPhone models
    if (ua.includes('iphone')) {
      if (ua.includes('iphone14')) return 'iPhone 14';
      if (ua.includes('iphone13')) return 'iPhone 13';
      if (ua.includes('iphone12')) return 'iPhone 12';
      if (ua.includes('iphone11')) return 'iPhone 11';
      if (ua.includes('iphone x')) return 'iPhone X';
      return 'iPhone';
    }
    
    // iPad models
    if (ua.includes('ipad')) {
      if (ua.includes('ipad pro')) return 'iPad Pro';
      if (ua.includes('ipad air')) return 'iPad Air';
      if (ua.includes('ipad mini')) return 'iPad Mini';
      return 'iPad';
    }
    
    // Android devices
    if (ua.includes('android')) {
      if (ua.includes('samsung')) return 'Samsung';
      if (ua.includes('pixel')) return 'Google Pixel';
      if (ua.includes('huawei')) return 'Huawei';
      if (ua.includes('xiaomi')) return 'Xiaomi';
      if (ua.includes('oneplus')) return 'OnePlus';
      return 'Android';
    }
    
    return 'Unknown';
  }

  /**
   * Detect device capabilities
   * @param {string} userAgent - User agent string
   * @param {string} deviceType - Device type
   * @returns {object} Capabilities
   */
  detectCapabilities(userAgent, deviceType) {
    const ua = userAgent.toLowerCase();
    
    const capabilities = {
      touch: false,
      geolocation: false,
      localStorage: false,
      sessionStorage: false,
      webGL: false,
      webWorkers: false,
      serviceWorkers: false,
      pushNotifications: false,
      offlineMode: false,
      camera: false,
      microphone: false,
      bluetooth: false,
      nfc: false
    };
    
    // Touch capability
    if (deviceType === 'mobile' || deviceType === 'tablet') {
      capabilities.touch = true;
    }
    
    // Geolocation (most modern browsers)
    if (ua.includes('gecko') || ua.includes('webkit') || ua.includes('trident')) {
      capabilities.geolocation = true;
    }
    
    // Local storage
    if (ua.includes('gecko') || ua.includes('webkit') || ua.includes('trident')) {
      capabilities.localStorage = true;
      capabilities.sessionStorage = true;
    }
    
    // WebGL
    if (ua.includes('webkit') || ua.includes('gecko')) {
      capabilities.webGL = true;
    }
    
    // Web workers
    if (ua.includes('webkit') || ua.includes('gecko')) {
      capabilities.webWorkers = true;
    }
    
    // Service workers (modern browsers)
    if (ua.includes('chrome') || ua.includes('firefox') || ua.includes('edge')) {
      capabilities.serviceWorkers = true;
      capabilities.pushNotifications = true;
      capabilities.offlineMode = true;
    }
    
    // Camera and microphone (mobile devices)
    if (deviceType === 'mobile' || deviceType === 'tablet') {
      capabilities.camera = true;
      capabilities.microphone = true;
    }
    
    // Bluetooth (mainly mobile devices)
    if (deviceType === 'mobile' && (ua.includes('android') || ua.includes('iphone'))) {
      capabilities.bluetooth = true;
    }
    
    // NFC (mainly Android)
    if (deviceType === 'mobile' && ua.includes('android')) {
      capabilities.nfc = true;
    }
    
    return capabilities;
  }

  /**
   * Extract version from user agent
   * @param {string} userAgent - User agent string
   * @param {string} pattern - Pattern to search for
   * @returns {string} Version string
   */
  extractVersion(userAgent, pattern) {
    const regex = new RegExp(pattern + '[\\/\\s]([\\d\\.]+)', 'i');
    const match = userAgent.match(regex);
    return match ? match[1] : 'unknown';
  }

  /**
   * Generate cache key
   * @param {string} userAgent - User agent string
   * @returns {string} Cache key
   */
  generateCacheKey(userAgent) {
    // Create a hash of the user agent for cache key
    let hash = 0;
    for (let i = 0; i < userAgent.length; i++) {
      const char = userAgent.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return `device_${Math.abs(hash)}`;
  }

  /**
   * Get default device info
   * @returns {object} Default device information
   */
  getDefaultDeviceInfo() {
    return {
      type: 'desktop',
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      os: { name: 'Unknown', version: 'unknown' },
      browser: { name: 'Unknown', version: 'unknown' },
      model: 'Unknown',
      capabilities: {
        touch: false,
        geolocation: false,
        localStorage: false,
        sessionStorage: false,
        webGL: false,
        webWorkers: false,
        serviceWorkers: false,
        pushNotifications: false,
        offlineMode: false,
        camera: false,
        microphone: false,
        bluetooth: false,
        nfc: false
      },
      userAgent: '',
      detectedAt: Date.now()
    };
  }

  /**
   * Detect device from request
   * @param {object} req - Express request
   * @returns {object} Device information
   */
  detectFromRequest(req) {
    try {
      const userAgent = req.get('User-Agent') || '';
      const device = this.detectDevice(userAgent);
      
      // Add request-specific information
      device.ip = req.ip;
      device.headers = req.headers;
      
      return device;
    } catch (error) {
      logger.error('Error detecting device from request:', error);
      return this.getDefaultDeviceInfo();
    }
  }

  /**
   * Check if device supports feature
   * @param {object} device - Device information
   * @param {string} feature - Feature name
   * @returns {boolean} True if supported
   */
  supportsFeature(device, feature) {
    return device?.capabilities?.[feature] || false;
  }

  /**
   * Get device-specific CSS classes
   * @param {object} device - Device information
   * @returns {string} CSS classes
   */
  getDeviceClasses(device) {
    const classes = [];
    
    classes.push(`device-${device.type}`);
    
    if (device.isMobile) classes.push('mobile');
    if (device.isTablet) classes.push('tablet');
    if (device.isDesktop) classes.push('desktop');
    
    if (device.capabilities.touch) classes.push('touch-enabled');
    if (device.capabilities.geolocation) classes.push('geolocation-enabled');
    if (device.capabilities.webGL) classes.push('webgl-enabled');
    if (device.capabilities.serviceWorkers) classes.push('service-workers-enabled');
    
    // OS-specific classes
    const osName = device.os.name.toLowerCase().replace(/\s+/g, '-');
    classes.push(`os-${osName}`);
    
    // Browser-specific classes
    const browserName = device.browser.name.toLowerCase().replace(/\s+/g, '-');
    classes.push(`browser-${browserName}`);
    
    return classes.join(' ');
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    // Clean up expired cache entries every 5 minutes
    setInterval(() => {
      this.cleanupCache();
    }, 5 * 60 * 1000);
  }

  /**
   * Clean up expired cache entries
   */
  cleanupCache() {
    try {
      const now = Date.now();
      const expiredKeys = [];
      
      for (const [key, value] of this.cache.entries()) {
        if (now - value.timestamp > this.config.cacheTimeout) {
          expiredKeys.push(key);
        }
      }
      
      for (const key of expiredKeys) {
        this.cache.delete(key);
      }
      
      if (expiredKeys.length > 0) {
        logger.debug(`Cleaned up ${expiredKeys.length} expired device cache entries`);
      }
      
    } catch (error) {
      logger.error('Error cleaning up device cache:', error);
    }
  }

  /**
   * Get detector statistics
   * @returns {object} Detector statistics
   */
  getStatistics() {
    return {
      cacheSize: this.cache.size,
      devices: this.devices.size,
      config: this.config
    };
  }
}

module.exports = { MobileDetector };
