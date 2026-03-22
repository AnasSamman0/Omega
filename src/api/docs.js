/**
 * =============================================================================
 *  Documentation Service
 *  API documentation generation and management
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DocumentationService {
  constructor() {
    this.documentation = new Map();
    this.schemas = new Map();
    this.config = {
      enabled: true,
      version: 'v1',
      baseUrl: 'http://localhost:3001/api/v1',
      title: 'Discord Bot API',
      description: 'RESTful API for Discord bot management and analytics',
      contact: {
        name: 'API Support',
        email: 'support@example.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    };
  }

  /**
   * Initialize documentation service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Generate documentation
      await this.generateDocumentation();
      
      logger.info('Documentation service initialized');
    } catch (error) {
      logger.error('Failed to initialize documentation service:', error);
      throw error;
    }
  }

  /**
   * Load documentation configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('docs_config', {
        enabled: true,
        version: 'v1',
        baseUrl: 'http://localhost:3001/api/v1',
        title: 'Discord Bot API',
        description: 'RESTful API for Discord bot management and analytics',
        contact: {
          name: 'API Support',
          email: 'support@example.com'
        },
        license: {
          name: 'MIT',
          url: 'https://opensource.org/licenses/MIT'
        },
        servers: [
          {
            url: 'http://localhost:3001/api/v1',
            description: 'Development server'
          },
          {
            url: 'https://api.example.com/v1',
            description: 'Production server'
          }
        ]
      });

      this.config = { ...this.config, ...config };
      logger.debug('Documentation configuration loaded');
    } catch (error) {
      logger.error('Error loading documentation configuration:', error);
    }
  }

  /**
   * Generate complete API documentation
   */
  async generateDocumentation() {
    try {
      const apiService = getService('apiService');
      const endpoints = Array.from(apiService.endpoints.values());

      // Generate OpenAPI specification
      const openAPIDoc = {
        openapi: '3.0.0',
        info: {
          title: this.config.title,
          version: this.config.version,
          description: this.config.description,
          contact: this.config.contact,
          license: this.config.license
        },
        servers: this.config.servers || [
          {
            url: this.config.baseUrl,
            description: 'API Server'
          }
        ],
        paths: this.generatePaths(endpoints),
        components: {
          schemas: this.generateSchemas(),
          securitySchemes: this.generateSecuritySchemes()
        },
        tags: this.generateTags(endpoints)
      };

      this.documentation.set('openapi', openAPIDoc);

      // Generate Postman collection
      const postmanCollection = this.generatePostmanCollection(endpoints);
      this.documentation.set('postman', postmanCollection);

      // Generate markdown documentation
      const markdownDoc = this.generateMarkdownDocumentation(endpoints);
      this.documentation.set('markdown', markdownDoc);

      logger.debug('API documentation generated');

    } catch (error) {
      logger.error('Error generating documentation:', error);
    }
  }

  /**
   * Generate OpenAPI paths
   * @param {Array} endpoints - Array of endpoints
   * @returns {object} OpenAPI paths object
   */
  generatePaths(endpoints) {
    const paths = {};

    for (const endpoint of endpoints) {
      const path = endpoint.path.replace(/:(\w+)/g, '{$1}');
      
      if (!paths[path]) {
        paths[path] = {};
      }

      const operation = {
        tags: endpoint.tags,
        summary: endpoint.description,
        description: endpoint.description,
        parameters: this.generateParameters(endpoint),
        responses: endpoint.responses || this.generateDefaultResponses(),
        security: endpoint.auth ? [{ bearerAuth: [] }] : []
      };

      paths[path][endpoint.method.toLowerCase()] = operation;
    }

    return paths;
  }

  /**
   * Generate OpenAPI parameters
   * @param {object} endpoint - Endpoint data
   * @returns {Array} Array of parameters
   */
  generateParameters(endpoint) {
    const parameters = [];

    // Extract path parameters
    const pathParams = endpoint.path.match(/:(\w+)/g);
    if (pathParams) {
      for (const param of pathParams) {
        const name = param.substring(1);
        parameters.push({
          name,
          in: 'path',
          required: true,
          schema: { type: 'string' },
          description: `${name} parameter`
        });
      }
    }

    // Add query parameters based on endpoint
    if (endpoint.parameters) {
      parameters.push(...endpoint.parameters);
    }

    // Add common query parameters
    parameters.push(
      {
        name: 'guildId',
        in: 'query',
        required: false,
        schema: { type: 'string' },
        description: 'Guild ID for guild-specific data'
      },
      {
        name: 'timeframe',
        in: 'query',
        required: false,
        schema: { 
          type: 'string',
          enum: ['day', 'week', 'month', 'year']
        },
        description: 'Timeframe for analytics data'
      },
      {
        name: 'limit',
        in: 'query',
        required: false,
        schema: { 
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 10
        },
        description: 'Number of items to return'
      },
      {
        name: 'offset',
        in: 'query',
        required: false,
        schema: { 
          type: 'integer',
          minimum: 0,
          default: 0
        },
        description: 'Number of items to skip'
      }
    );

    return parameters;
  }

  /**
   * Generate default responses
   * @returns {object} Default responses
   */
  generateDefaultResponses() {
    return {
      '200': {
        description: 'Successful response',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/SuccessResponse' }
          }
        }
      },
      '400': {
        description: 'Bad request',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      },
      '401': {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      },
      '403': {
        description: 'Forbidden',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      },
      '404': {
        description: 'Not found',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      },
      '429': {
        description: 'Rate limit exceeded',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      },
      '500': {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      }
    };
  }

  /**
   * Generate OpenAPI schemas
   * @returns {object} OpenAPI schemas object
   */
  generateSchemas() {
    return {
      SuccessResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: true
          },
          data: {
            type: 'object',
            description: 'Response data'
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            example: '2023-01-01T00:00:00.000Z'
          },
          version: {
            type: 'string',
            example: 'v1'
          }
        }
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: false
          },
          error: {
            type: 'object',
            properties: {
              code: {
                type: 'integer',
                example: 400
              },
              message: {
                type: 'string',
                example: 'Bad request'
              },
              details: {
                type: 'string',
                nullable: true
              }
            }
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            example: '2023-01-01T00:00:00.000Z'
          },
          version: {
            type: 'string',
            example: 'v1'
          }
        }
      },
      User: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'User ID'
          },
          username: {
            type: 'string',
            description: 'Username'
          },
          email: {
            type: 'string',
            format: 'email',
            description: 'Email address'
          },
          roles: {
            type: 'array',
            items: { type: 'string' },
            description: 'User roles'
          },
          permissions: {
            type: 'array',
            items: { type: 'string' },
            description: 'User permissions'
          }
        }
      },
      Guild: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Guild ID'
          },
          name: {
            type: 'string',
            description: 'Guild name'
          },
          icon: {
            type: 'string',
            nullable: true,
            description: 'Guild icon URL'
          },
          memberCount: {
            type: 'integer',
            description: 'Number of members'
          }
        }
      },
      PremiumTier: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Tier ID'
          },
          name: {
            type: 'string',
            description: 'Tier name'
          },
          description: {
            type: 'string',
            description: 'Tier description'
          },
          price: {
            type: 'number',
            description: 'Monthly price'
          },
          currency: {
            type: 'string',
            description: 'Currency code'
          },
          features: {
            type: 'object',
            description: 'Available features'
          },
          limits: {
            type: 'object',
            description: 'Usage limits'
          }
        }
      },
      Level: {
        type: 'object',
        properties: {
          userId: {
            type: 'string',
            description: 'User ID'
          },
          guildId: {
            type: 'string',
            description: 'Guild ID'
          },
          level: {
            type: 'integer',
            description: 'Current level'
          },
          xp: {
            type: 'integer',
            description: 'Current XP'
          },
          progress: {
            type: 'object',
            properties: {
              current: { type: 'integer' },
              required: { type: 'integer' },
              percentage: { type: 'number' }
            }
          }
        }
      }
    };
  }

  /**
   * Generate OpenAPI security schemes
   * @returns {object} Security schemes object
   */
  generateSecuritySchemes() {
    return {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'API key for authentication'
      }
    };
  }

  /**
   * Generate OpenAPI tags
   * @param {Array} endpoints - Array of endpoints
   * @returns {Array} Array of tags
   */
  generateTags(endpoints) {
    const tagSet = new Set();
    
    for (const endpoint of endpoints) {
      for (const tag of endpoint.tags) {
        tagSet.add(tag);
      }
    }

    return Array.from(tagSet).map(tag => ({
      name: tag,
      description: `${tag.charAt(0).toUpperCase() + tag.slice(1)} operations`
    }));
  }

  /**
   * Generate Postman collection
   * @param {Array} endpoints - Array of endpoints
   * @returns {object} Postman collection
   */
  generatePostmanCollection(endpoints) {
    const collection = {
      info: {
        name: this.config.title,
        description: this.config.description,
        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
      },
      auth: {
        type: 'bearer',
        bearer: [
          {
            key: 'token',
            value: '{{apiKey}}',
            type: 'string'
          }
        ]
      },
      variable: [
        {
          key: 'baseUrl',
          value: this.config.baseUrl
        },
        {
          key: 'apiKey',
          value: 'your-api-key-here'
        }
      ],
      item: []
    };

    // Group endpoints by tags
    const tagGroups = {};
    for (const endpoint of endpoints) {
      for (const tag of endpoint.tags) {
        if (!tagGroups[tag]) {
          tagGroups[tag] = [];
        }
        tagGroups[tag].push(endpoint);
      }
    }

    // Create folders for each tag
    for (const [tag, tagEndpoints] of Object.entries(tagGroups)) {
      const folder = {
        name: tag.charAt(0).toUpperCase() + tag.slice(1),
        item: []
      };

      for (const endpoint of tagEndpoints) {
        const request = {
          name: `${endpoint.method} ${endpoint.path}`,
          request: {
            method: endpoint.method,
            header: [
              {
                key: 'Authorization',
                value: 'Bearer {{apiKey}}',
                type: 'text'
              },
              {
                key: 'Content-Type',
                value: 'application/json',
                type: 'text'
              }
            ],
            url: {
              raw: '{{baseUrl}}' + endpoint.path,
              host: ['{{baseUrl}}'],
              path: endpoint.path.split('/').filter(p => p)
            },
            description: endpoint.description
          }
        };

        folder.item.push(request);
      }

      collection.item.push(folder);
    }

    return collection;
  }

  /**
   * Generate markdown documentation
   * @param {Array} endpoints - Array of endpoints
   * @returns {string} Markdown documentation
   */
  generateMarkdownDocumentation(endpoints) {
    let markdown = `# ${this.config.title}\n\n`;
    markdown += `${this.config.description}\n\n`;
    markdown += `**Version:** ${this.config.version}\n\n`;
    markdown += `**Base URL:** ${this.config.baseUrl}\n\n`;

    // Table of contents
    markdown += `## Table of Contents\n\n`;
    const tagSet = new Set();
    for (const endpoint of endpoints) {
      for (const tag of endpoint.tags) {
        tagSet.add(tag);
      }
    }

    for (const tag of Array.from(tagSet).sort()) {
      markdown += `- [${tag.charAt(0).toUpperCase() + tag.slice(1)}](#${tag.toLowerCase()})\n`;
    }
    markdown += `\n`;

    // Authentication
    markdown += `## Authentication\n\n`;
    markdown += `All API requests require authentication using a Bearer token. Include your API key in the Authorization header:\n\n`;
    markdown += `\`\`\`\`\nAuthorization: Bearer your-api-key-here\n\`\`\`\n\n`;

    // Group endpoints by tags
    const tagGroups = {};
    for (const endpoint of endpoints) {
      for (const tag of endpoint.tags) {
        if (!tagGroups[tag]) {
          tagGroups[tag] = [];
        }
        tagGroups[tag].push(endpoint);
      }
    }

    // Generate documentation for each tag
    for (const [tag, tagEndpoints] of Object.entries(tagGroups)) {
      markdown += `## ${tag.charAt(0).toUpperCase() + tag.slice(1)}\n\n`;

      for (const endpoint of tagEndpoints) {
        markdown += `### ${endpoint.method} ${endpoint.path}\n\n`;
        markdown += `${endpoint.description}\n\n`;

        // Parameters
        if (endpoint.parameters && endpoint.parameters.length > 0) {
          markdown += `**Parameters:**\n\n`;
          markdown += `| Name | Type | Required | Description |\n`;
          markdown += `|------|------|----------|-------------|\n`;
          
          for (const param of endpoint.parameters) {
            const required = param.required ? 'Yes' : 'No';
            markdown += `| ${param.name} | ${param.type || 'string'} | ${required} | ${param.description || ''} |\n`;
          }
          markdown += `\n`;
        }

        // Responses
        markdown += `**Responses:**\n\n`;
        const responses = endpoint.responses || this.generateDefaultResponses();
        
        for (const [code, response] of Object.entries(responses)) {
          markdown += `**${code}** - ${response.description}\n\n`;
        }

        markdown += `---\n\n`;
      }
    }

    return markdown;
  }

  /**
   * Get documentation by format
   * @param {string} format - Documentation format
   * @returns {object} Documentation data
   */
  getDocumentation(format = 'openapi') {
    return this.documentation.get(format) || null;
  }

  /**
   * Get all documentation formats
   * @returns {object} All documentation formats
   */
  getAllDocumentation() {
    const docs = {};
    for (const [format, data] of this.documentation.entries()) {
      docs[format] = data;
    }
    return docs;
  }

  /**
   * Generate API key documentation
   * @returns {string} API key documentation
   */
  generateAPIKeyDocumentation() {
    return `
# API Keys

## Getting Started

1. **Generate an API Key**
   - Use the POST /api/v1/keys endpoint
   - Provide a name for your key
   - Choose appropriate permissions

2. **Include API Key in Requests**
   - Add the key to the Authorization header
   - Format: \`Authorization: Bearer your-api-key\`

## API Key Security

- **Keep your API key secret** - Never share it publicly
- **Use environment variables** - Don't hardcode keys in your application
- **Rotate keys regularly** - Generate new keys periodically
- **Monitor usage** - Check your API usage statistics

## Permissions

API keys can be scoped with specific permissions:

- \`premium.read\` - Read premium data
- \`premium.write\` - Modify premium data
- \`levels.read\` - Read level data
- \`levels.write\` - Modify level data
- \`analytics.read\` - Read analytics data
- \`levels.admin\` - Administrative level operations

## Rate Limits

API requests are rate limited to ensure fair usage:

- **Default**: 60 requests per minute
- **Premium**: 120 requests per minute
- **Rate limit headers** are included in responses

## Example Request

\`\`\`bash
curl -X GET "${this.config.baseUrl}/premium/status" \\
  -H "Authorization: Bearer your-api-key-here" \\
  -H "Content-Type: application/json"
\`\`\`
    `.trim();
  }

  /**
   * Save documentation to file
   * @param {string} format - Documentation format
   * @param {string} filename - Output filename
   */
  async saveDocumentation(format, filename) {
    try {
      const fs = require('fs').promises;
      const path = require('path');
      
      const docsDir = path.join(process.cwd(), 'docs');
      await fs.mkdir(docsDir, { recursive: true });

      const filePath = path.join(docsDir, filename);
      const documentation = this.getDocumentation(format);

      if (!documentation) {
        throw new Error(`Documentation format '${format}' not found`);
      }

      if (format === 'openapi') {
        await fs.writeFile(filePath, JSON.stringify(documentation, null, 2));
      } else {
        await fs.writeFile(filePath, documentation);
      }

      logger.info(`Documentation saved to ${filePath}`);

    } catch (error) {
      logger.error('Error saving documentation:', error);
    }
  }

  /**
   * Get documentation service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      documentationFormats: this.documentation.size,
      schemas: this.schemas.size,
      config: this.config
    };
  }
}

module.exports = { DocumentationService };
