/**
 * =============================================================================
 *  Branding Manager
 *  Logo management, branding customization, and visual identity
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class BrandingManager {
  constructor() {
    this.branding = new Map(); // brandingId -> branding configuration
    this.activeBranding = new Map(); // serverId -> active branding
    this.assets = new Map(); // assetId -> asset data
    this.config = {
      enabled: true,
      defaultBranding: 'default',
      allowCustomBranding: true,
      maxCustomBranding: 10,
      maxAssetSize: 5242880, // 5MB
      supportedFormats: ['png', 'jpg', 'jpeg', 'svg', 'gif', 'ico'],
      cacheEnabled: true,
      cacheTimeout: 3600000 // 1 hour
    };
  }

  /**
   * Initialize branding manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load branding
      await this.loadBranding();
      
      // Load active branding
      await this.loadActiveBranding();
      
      // Load assets
      await this.loadAssets();
      
      // Setup default branding
      this.setupDefaultBranding();
      
      // Setup asset management
      this.setupAssetManagement();
      
      logger.info('Branding manager initialized');
    } catch (error) {
      logger.error('Failed to initialize branding manager:', error);
      throw error;
    }
  }

  /**
   * Load branding configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('branding_manager_config', {
        enabled: true,
        defaultBranding: 'default',
        allowCustomBranding: true,
        maxCustomBranding: 10,
        maxAssetSize: 5242880,
        supportedFormats: ['png', 'jpg', 'jpeg', 'svg', 'gif', 'ico'],
        cacheEnabled: true,
        cacheTimeout: 3600000,
        features: {
          logos: true,
          colors: true,
          fonts: true,
          metadata: true,
          customCSS: true,
          assets: true
        },
        branding: {
          default: true,
          custom: true,
          server: true,
          user: true
        },
        assets: {
          upload: true,
          resize: true,
          optimize: true,
          validate: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Branding manager configuration loaded');
    } catch (error) {
      logger.error('Error loading branding manager configuration:', error);
    }
  }

  /**
   * Load branding
   */
  async loadBranding() {
    try {
      const jsonStore = getService('jsonStore');
      const branding = await jsonStore.read('branding_manager_branding', {});
      
      for (const [brandingId, brandingData] of Object.entries(branding)) {
        this.branding.set(brandingId, brandingData);
      }
      
      logger.debug(`Loaded ${this.branding.size} branding configurations`);
    } catch (error) {
      logger.error('Error loading branding:', error);
    }
  }

  /**
   * Load active branding
   */
  async loadActiveBranding() {
    try {
      const jsonStore = getService('jsonStore');
      const activeBranding = await jsonStore.read('active_branding', {});
      
      for (const [serverId, brandingId] of Object.entries(activeBranding)) {
        this.activeBranding.set(serverId, brandingId);
      }
      
      logger.debug(`Loaded ${this.activeBranding.size} active branding configurations`);
    } catch (error) {
      logger.error('Error loading active branding:', error);
    }
  }

  /**
   * Load assets
   */
  async loadAssets() {
    try {
      const jsonStore = getService('jsonStore');
      const assets = await jsonStore.read('branding_assets', {});
      
      for (const [assetId, assetData] of Object.entries(assets)) {
        this.assets.set(assetId, assetData);
      }
      
      logger.debug(`Loaded ${this.assets.size} branding assets`);
    } catch (error) {
      logger.error('Error loading branding assets:', error);
    }
  }

  /**
   * Setup default branding
   */
  setupDefaultBranding() {
    // Default branding
    this.registerBranding('default', {
      name: 'Default',
      displayName: 'Default Branding',
      description: 'Default branding configuration',
      type: 'builtin',
      enabled: true,
      logo: {
        primary: {
          url: '/assets/logo.png',
          width: 200,
          height: 60,
          alt: 'Discord Bot Logo'
        },
        secondary: {
          url: '/assets/logo-secondary.png',
          width: 150,
          height: 45,
          alt: 'Discord Bot Logo (Secondary)'
        },
        favicon: {
          url: '/assets/favicon.ico',
          size: 32,
          type: 'ico'
        },
        icon: {
          url: '/assets/icon.png',
          size: 192,
          type: 'png'
        }
      },
      colors: {
        primary: '#007bff',
        secondary: '#6c757d',
        accent: '#17a2b8',
        success: '#28a745',
        warning: '#ffc107',
        danger: '#dc3545',
        light: '#f8f9fa',
        dark: '#343a40'
      },
      fonts: {
        heading: {
          family: 'Inter, system-ui, sans-serif',
          weight: '600',
          size: '1.5rem'
        },
        body: {
          family: 'Inter, system-ui, sans-serif',
          weight: '400',
          size: '1rem'
        },
        mono: {
          family: 'Fira Code, Monaco, monospace',
          weight: '400',
          size: '0.875rem'
        }
      },
      metadata: {
        title: 'Discord Bot Dashboard',
        description: 'Manage your Discord bot with ease',
        author: 'Discord Bot Team',
        keywords: 'discord, bot, dashboard, management',
        url: 'https://discord-bot.example.com',
        ogImage: '/assets/og-image.png'
      },
      customCSS: '',
      created: Date.now,
      updated: Date.now
    });

    logger.debug('Setup default branding');
  }

  /**
   * Setup asset management
   */
  setupAssetManagement() {
    // This would setup asset management logic
    // In a real implementation, this would handle file uploads, validation, etc.
  }

  /**
   * Register branding
   * @param {string} brandingId - Branding ID
   * @param {object} branding - Branding configuration
   */
  registerBranding(brandingId, branding) {
    try {
      const brandingData = {
        id: brandingId,
        name: branding.name,
        displayName: branding.displayName,
        description: branding.description,
        type: branding.type || 'custom',
        enabled: branding.enabled !== false,
        logo: branding.logo || {},
        colors: branding.colors || {},
        fonts: branding.fonts || {},
        metadata: branding.metadata || {},
        customCSS: branding.customCSS || '',
        created: branding.created || Date.now,
        updated: Date.now
      };

      this.branding.set(brandingId, brandingData);
      logger.info(`Registered branding: ${brandingId}`);

    } catch (error) {
      logger.error('Error registering branding:', error);
    }
  }

  /**
   * Switch branding
   * @param {string} serverId - Server ID
   * @param {string} brandingId - Branding ID
   * @returns {object} Switch result
   */
  async switchBranding(serverId, brandingId) {
    try {
      const branding = this.branding.get(brandingId);
      
      if (!branding) {
        return { success: false, error: 'Branding not found' };
      }

      if (!branding.enabled) {
        return { success: false, error: 'Branding not enabled' };
      }

      // Apply branding
      this.activeBranding.set(serverId, brandingId);
      await this.applyBranding(serverId, branding);

      logger.info(`Switched branding for server ${serverId} to ${brandingId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error switching branding:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Apply branding
   * @param {string} serverId - Server ID
   * @param {object} branding - Branding configuration
   */
  async applyBranding(serverId, branding) {
    try {
      // Apply metadata
      this.applyBrandingMetadata(branding);

      // Apply logos
      this.applyBrandingLogos(branding);

      // Apply colors
      this.applyBrandingColors(branding);

      // Apply fonts
      this.applyBrandingFonts(branding);

      // Apply custom CSS
      if (branding.customCSS) {
        this.applyBrandingCSS(branding.customCSS, branding.id);
      }

      // Save active branding
      await this.saveActiveBranding(serverId, branding.id);

    } catch (error) {
      logger.error('Error applying branding:', error);
    }
  }

  /**
   * Apply branding metadata
   * @param {object} branding - Branding configuration
   */
  applyBrandingMetadata(branding) {
    try {
      if (!branding.metadata) {
        return;
      }

      // Update page title
      if (branding.metadata.title) {
        document.title = branding.metadata.title;
      }

      // Update meta description
      let descriptionMeta = document.querySelector('meta[name="description"]');
      if (descriptionMeta && branding.metadata.description) {
        descriptionMeta.content = branding.metadata.description;
      }

      // Update meta keywords
      let keywordsMeta = document.querySelector('meta[name="keywords"]');
      if (keywordsMeta && branding.metadata.keywords) {
        keywordsMeta.content = branding.metadata.keywords;
      }

      // Update Open Graph meta tags
      if (branding.metadata.title) {
        let ogTitle = document.querySelector('meta[property="og:title"]');
        if (!ogTitle) {
          ogTitle = document.createElement('meta');
          ogTitle.setAttribute('property', 'og:title');
          document.head.appendChild(ogTitle);
        }
        ogTitle.content = branding.metadata.title;
      }

      if (branding.metadata.description) {
        let ogDescription = document.querySelector('meta[property="og:description"]');
        if (!ogDescription) {
          ogDescription = document.createElement('meta');
          ogDescription.setAttribute('property', 'og:description');
          document.head.appendChild(ogDescription);
        }
        ogDescription.content = branding.metadata.description;
      }

      if (branding.metadata.ogImage) {
        let ogImage = document.querySelector('meta[property="og:image"]');
        if (!ogImage) {
          ogImage = document.createElement('meta');
          ogImage.setAttribute('property', 'og:image');
          document.head.appendChild(ogImage);
        }
        ogImage.content = branding.metadata.ogImage;
      }

    } catch (error) {
      logger.error('Error applying branding metadata:', error);
    }
  }

  /**
   * Apply branding logos
   * @param {object} branding - Branding configuration
   */
  applyBrandingLogos(branding) {
    try {
      if (!branding.logo) {
        return;
      }

      // Update favicon
      if (branding.logo.favicon) {
        let favicon = document.querySelector('link[rel="icon"]');
        if (!favicon) {
          favicon = document.createElement('link');
          favicon.rel = 'icon';
          document.head.appendChild(favicon);
        }
        favicon.href = branding.logo.favicon.url;
      }

      // Update primary logo
      const primaryLogos = document.querySelectorAll('.branding-logo-primary');
      primaryLogos.forEach(logo => {
        if (branding.logo.primary) {
          logo.src = branding.logo.primary.url;
          logo.alt = branding.logo.primary.alt || '';
          if (branding.logo.primary.width) {
            logo.width = branding.logo.primary.width;
          }
          if (branding.logo.primary.height) {
            logo.height = branding.logo.primary.height;
          }
        }
      });

      // Update secondary logo
      const secondaryLogos = document.querySelectorAll('.branding-logo-secondary');
      secondaryLogos.forEach(logo => {
        if (branding.logo.secondary) {
          logo.src = branding.logo.secondary.url;
          logo.alt = branding.logo.secondary.alt || '';
          if (branding.logo.secondary.width) {
            logo.width = branding.logo.secondary.width;
          }
          if (branding.logo.secondary.height) {
            logo.height = branding.logo.secondary.height;
          }
        }
      });

    } catch (error) {
      logger.error('Error applying branding logos:', error);
    }
  }

  /**
   * Apply branding colors
   * @param {object} branding - Branding configuration
   */
  applyBrandingColors(branding) {
    try {
      if (!branding.colors) {
        return;
      }

      // Create or update branding CSS
      let brandingCSS = document.getElementById('branding-colors');
      if (!brandingCSS) {
        brandingCSS = document.createElement('style');
        brandingCSS.id = 'branding-colors';
        document.head.appendChild(brandingCSS);
      }

      let css = '/* Branding Colors */\n';
      css += ':root {\n';

      // Add color variables
      for (const [key, value] of Object.entries(branding.colors)) {
        const cssVar = `--branding-color-${key}`;
        css += `  ${cssVar}: ${value};\n`;
      }

      css += '}\n\n';

      // Add utility classes
      css += '.branding-bg-primary { background-color: var(--branding-color-primary); }\n';
      css += '.branding-bg-secondary { background-color: var(--branding-color-secondary); }\n';
      css += '.branding-bg-accent { background-color: var(--branding-color-accent); }\n';
      css += '.branding-bg-success { background-color: var(--branding-color-success); }\n';
      css += '.branding-bg-warning { background-color: var(--branding-color-warning); }\n';
      css += '.branding-bg-danger { background-color: var(--branding-color-danger); }\n';
      css += '.branding-bg-light { background-color: var(--branding-color-light); }\n';
      css += '.branding-bg-dark { background-color: var(--branding-color-dark); }\n';

      css += '.branding-text-primary { color: var(--branding-color-primary); }\n';
      css += '.branding-text-secondary { color: var(--branding-color-secondary); }\n';
      css += '.branding-text-accent { color: var(--branding-color-accent); }\n';
      css += '.branding-text-success { color: var(--branding-color-success); }\n';
      css += '.branding-text-warning { color: var(--branding-color-warning); }\n';
      css += '.branding-text-danger { color: var(--branding-color-danger); }\n';
      css += '.branding-text-light { color: var(--branding-color-light); }\n';
      css += '.branding-text-dark { color: var(--branding-color-dark); }\n';

      brandingCSS.textContent = css;

    } catch (error) {
      logger.error('Error applying branding colors:', error);
    }
  }

  /**
   * Apply branding fonts
   * @param {object} branding - Branding configuration
   */
  applyBrandingFonts(branding) {
    try {
      if (!branding.fonts) {
        return;
      }

      // Create or update branding CSS
      let brandingCSS = document.getElementById('branding-fonts');
      if (!brandingCSS) {
        brandingCSS = document.createElement('style');
        brandingCSS.id = 'branding-fonts';
        document.head.appendChild(brandingCSS);
      }

      let css = '/* Branding Fonts */\n';

      // Add font classes
      if (branding.fonts.heading) {
        css += `.branding-heading {\n`;
        css += `  font-family: ${branding.fonts.heading.family};\n`;
        css += `  font-weight: ${branding.fonts.heading.weight};\n`;
        css += `  font-size: ${branding.fonts.heading.size};\n`;
        css += `}\n\n`;
      }

      if (branding.fonts.body) {
        css += `.branding-body {\n`;
        css += `  font-family: ${branding.fonts.body.family};\n`;
        css += `  font-weight: ${branding.fonts.body.weight};\n`;
        css += `  font-size: ${branding.fonts.body.size};\n`;
        css += `}\n\n`;
      }

      if (branding.fonts.mono) {
        css += `.branding-mono {\n`;
        css += `  font-family: ${branding.fonts.mono.family};\n`;
        css += `  font-weight: ${branding.fonts.mono.weight};\n`;
        css += `  font-size: ${branding.fonts.mono.size};\n`;
        css += `}\n\n`;
      }

      brandingCSS.textContent = css;

    } catch (error) {
      logger.error('Error applying branding fonts:', error);
    }
  }

  /**
   * Apply branding CSS
   * @param {string} css - CSS to apply
   * @param {string} brandingId - Branding ID
   */
  applyBrandingCSS(css, brandingId) {
    try {
      // Remove existing branding CSS
      this.removeBrandingCSS();

      // Create style element
      const styleElement = document.createElement('style');
      styleElement.id = `branding-css-${brandingId}`;
      styleElement.textContent = css;
      
      // Add to head
      document.head.appendChild(styleElement);

    } catch (error) {
      logger.error('Error applying branding CSS:', error);
    }
  }

  /**
   * Remove branding CSS
   */
  removeBrandingCSS() {
    try {
      const existingCSS = document.querySelectorAll('style[id^="branding-css-"]');
      existingCSS.forEach(css => css.remove());
    } catch (error) {
      logger.error('Error removing branding CSS:', error);
    }
  }

  /**
   * Get server's active branding
   * @param {string} serverId - Server ID
   * @returns {object|null} Active branding
   */
  getServerBranding(serverId) {
    const brandingId = this.activeBranding.get(serverId);
    return brandingId ? this.branding.get(brandingId) : null;
  }

  /**
   * Get all branding
   * @param {object} filters - Branding filters
   * @returns {Array} Array of branding configurations
   */
  getAllBranding(filters = {}) {
    let branding = Array.from(this.branding.values());

    // Apply filters
    if (filters.type) {
      branding = branding.filter(b => b.type === filters.type);
    }

    if (filters.enabled !== undefined) {
      branding = branding.filter(b => b.enabled === filters.enabled);
    }

    return branding;
  }

  /**
   * Create custom branding
   * @param {string} brandingId - Branding ID
   * @param {object} brandingData - Branding data
   * @returns {object} Creation result
   */
  async createCustomBranding(brandingId, brandingData) {
    try {
      if (!this.config.allowCustomBranding) {
        return { success: false, error: 'Custom branding not allowed' };
      }

      const customBranding = Array.from(this.branding.values())
        .filter(b => b.type === 'custom');

      if (customBranding.length >= this.config.maxCustomBranding) {
        return { success: false, error: 'Maximum custom branding reached' };
      }

      // Register custom branding
      this.registerBranding(brandingId, {
        ...brandingData,
        type: 'custom',
        enabled: true
      });

      await this.saveBranding(brandingId, this.getBranding(brandingId));

      logger.info(`Created custom branding: ${brandingId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error creating custom branding:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Update branding
   * @param {string} brandingId - Branding ID
   * @param {object} updates - Branding updates
   * @returns {object} Update result
   */
  async updateBranding(brandingId, updates) {
    try {
      const branding = this.branding.get(brandingId);
      
      if (!branding) {
        return { success: false, error: 'Branding not found' };
      }

      const updatedBranding = {
        ...branding,
        ...updates,
        updated: Date.now
      };

      this.branding.set(brandingId, updatedBranding);
      await this.saveBranding(brandingId, updatedBranding);

      // Reapply branding for active servers
      for (const [serverId, activeBrandingId] of this.activeBranding.entries()) {
        if (activeBrandingId === brandingId) {
          await this.applyBranding(serverId, updatedBranding);
        }
      }

      logger.info(`Updated branding: ${brandingId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error updating branding:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Delete branding
   * @param {string} brandingId - Branding ID
   * @returns {object} Delete result
   */
  async deleteBranding(brandingId) {
    try {
      const branding = this.branding.get(brandingId);
      
      if (!branding) {
        return { success: false, error: 'Branding not found' };
      }

      if (branding.type === 'builtin') {
        return { success: false, error: 'Cannot delete builtin branding' };
      }

      // Remove branding
      this.branding.delete(brandingId);
      await this.saveBranding(brandingId, null);

      // Reset servers using this branding to default
      for (const [serverId, activeBrandingId] of this.activeBranding.entries()) {
        if (activeBrandingId === brandingId) {
          await this.switchBranding(serverId, this.config.defaultBranding);
        }
      }

      logger.info(`Deleted branding: ${brandingId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error deleting branding:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Upload asset
   * @param {object} asset - Asset data
   * @returns {object} Upload result
   */
  async uploadAsset(asset) {
    try {
      // Validate asset
      const validation = this.validateAsset(asset);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // Create asset record
      const assetId = this.generateAssetId();
      const assetData = {
        id: assetId,
        name: asset.name,
        type: asset.type,
        size: asset.size,
        format: asset.format,
        url: asset.url,
        metadata: asset.metadata || {},
        uploadedAt: Date.now
      };

      this.assets.set(assetId, assetData);
      await this.saveAsset(assetId, assetData);

      logger.info(`Uploaded asset: ${assetId}`);
      return { success: true, assetId };

    } catch (error) {
      logger.error('Error uploading asset:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Validate asset
   * @param {object} asset - Asset data
   * @returns {object} Validation result
   */
  validateAsset(asset) {
    try {
      // Check format
      if (!this.config.supportedFormats.includes(asset.format)) {
        return { valid: false, error: `Unsupported format: ${asset.format}` };
      }

      // Check size
      if (asset.size > this.config.maxAssetSize) {
        return { valid: false, error: `Asset size exceeds maximum limit` };
      }

      return { valid: true };

    } catch (error) {
      logger.error('Error validating asset:', error);
      return { valid: false, error: 'Validation failed' };
    }
  }

  /**
   * Get asset
   * @param {string} assetId - Asset ID
   * @returns {object|null} Asset data
   */
  getAsset(assetId) {
    return this.assets.get(assetId) || null;
  }

  /**
   * Get all assets
   * @param {object} filters - Asset filters
   * @returns {Array} Array of assets
   */
  getAllAssets(filters = {}) {
    let assets = Array.from(this.assets.values());

    // Apply filters
    if (filters.type) {
      assets = assets.filter(a => a.type === filters.type);
    }

    if (filters.format) {
      assets = assets.filter(a => a.format === filters.format);
    }

    return assets;
  }

  /**
   * Generate branding HTML
   * @param {string} brandingId - Branding ID
   * @returns {object} Generated HTML elements
   */
  generateBrandingHTML(brandingId) {
    try {
      const branding = this.getBranding(brandingId);
      
      if (!branding) {
        return {};
      }

      const html = {
        title: branding.metadata?.title || 'Discord Bot Dashboard',
        description: branding.metadata?.description || 'Manage your Discord bot with ease',
        favicon: branding.logo?.favicon?.url || '/assets/favicon.ico',
        logo: branding.logo?.primary?.url || '/assets/logo.png',
        logoSecondary: branding.logo?.secondary?.url || '/assets/logo-secondary.png'
      };

      return html;

    } catch (error) {
      logger.error('Error generating branding HTML:', error);
      return {};
    }
  }

  /**
   * Generate asset ID
   * @returns {string} Asset ID
   */
  generateAssetId() {
    return `asset_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Get branding
   * @param {string} brandingId - Branding ID
   * @returns {object|null} Branding configuration
   */
  getBranding(brandingId) {
    return this.branding.get(brandingId) || null;
  }

  /**
   * Save branding to database
   */
  async saveBranding(brandingId, branding) {
    try {
      const jsonStore = getService('jsonStore');
      const brandingConfigs = await jsonStore.read('branding_manager_branding', {});
      
      if (branding) {
        brandingConfigs[brandingId] = branding;
      } else {
        delete brandingConfigs[brandingId];
      }
      
      await jsonStore.write('branding_manager_branding', brandingConfigs);
    } catch (error) {
      logger.error('Error saving branding:', error);
    }
  }

  /**
   * Save active branding to database
   */
  async saveActiveBranding(serverId, brandingId) {
    try {
      const jsonStore = getService('jsonStore');
      const activeBranding = await jsonStore.read('active_branding', {});
      
      activeBranding[serverId] = brandingId;
      
      await jsonStore.write('active_branding', activeBranding);
    } catch (error) {
      logger.error('Error saving active branding:', error);
    }
  }

  /**
   * Save asset to database
   */
  async saveAsset(assetId, asset) {
    try {
      const jsonStore = getService('jsonStore');
      const assets = await jsonStore.read('branding_assets', {});
      
      if (asset) {
        assets[assetId] = asset;
      } else {
        delete assets[assetId];
      }
      
      await jsonStore.write('branding_assets', assets);
    } catch (error) {
      logger.error('Error saving asset:', error);
    }
  }

  /**
   * Get branding manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalBranding: this.branding.size,
      enabledBranding: Array.from(this.branding.values()).filter(b => b.enabled).length,
      builtinBranding: Array.from(this.branding.values()).filter(b => b.type === 'builtin').length,
      customBranding: Array.from(this.branding.values()).filter(b => b.type === 'custom').length,
      activeBranding: this.activeBranding.size,
      totalAssets: this.assets.size,
      config: this.config
    };
  }
}

module.exports = { BrandingManager };
