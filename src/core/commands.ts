import { Client, REST, Routes, ApplicationCommandType } from 'discord.js';
import { logger, DiscordLogger } from '@/utils/logger';
import { config } from '@/config';
import { ServiceContainer } from './services';

export interface Command {
  name: string;
  description: string;
  type?: ApplicationCommandType;
  options?: any[];
  execute: (...args: any[]) => Promise<void>;
}

export class CommandHandler {
  private client: Client;
  private services: ServiceContainer;
  private commands = new Map<string, Command>();
  private rest: REST;

  constructor(client: Client, services: ServiceContainer) {
    this.client = client;
    this.services = services;
    this.rest = new REST({ version: '10' }).setToken(config.discord.token);
  }

  public registerCommand(command: Command): void {
    if (this.commands.has(command.name)) {
      logger.warn(`Command ${command.name} already registered, overwriting`);
    }
    this.commands.set(command.name, command);
    logger.info(`Registered command: ${command.name}`);
  }

  public async registerCommands(): Promise<void> {
    try {
      const commands = Array.from(this.commands.values()).map(cmd => ({
        name: cmd.name,
        description: cmd.description,
        type: cmd.type || ApplicationCommandType.ChatInput,
        options: cmd.options || [],
      }));

      logger.info(`Registering ${commands.length} slash commands...`);

      // Register commands globally or for development guild
      if (config.app.isDev && config.discord.devGuildId) {
        await this.rest.put(
          Routes.applicationGuildCommands(config.discord.clientId!, config.discord.devGuildId),
          { body: commands }
        );
        logger.info(`Commands registered for development guild: ${config.discord.devGuildId}`);
      } else {
        await this.rest.put(
          Routes.applicationCommands(config.discord.clientId!),
          { body: commands }
        );
        logger.info('Commands registered globally');
      }
    } catch (error) {
      logger.error('Failed to register commands:', error);
      throw error;
    }
  }

  public async handleCommand(interaction: any): Promise<void> {
    const command = this.commands.get(interaction.commandName);
    
    if (!command) {
      logger.warn(`Unknown command: ${interaction.commandName}`);
      return;
    }

    const startTime = Date.now();

    try {
      // Log command execution
      DiscordLogger.command(
        interaction.commandName,
        interaction.user.id,
        interaction.guildId,
        undefined // Will be set after execution
      );

      // Execute command
      await command.execute(interaction, this.services);

      // Log completion
      const duration = Date.now() - startTime;
      DiscordLogger.command(interaction.commandName, interaction.user.id, interaction.guildId, duration);

    } catch (error) {
      const duration = Date.now() - startTime;
      
      // Log error
      DiscordLogger.interactionError(error as Error, {
        id: interaction.id,
        type: interaction.type,
        userId: interaction.user.id,
        guildId: interaction.guildId,
      });

      // Send error response
      const errorMessage = 'An error occurred while executing this command.';
      
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ 
          content: errorMessage, 
          ephemeral: true 
        }).catch(() => {});
      } else {
        await interaction.reply({ 
          content: errorMessage, 
          ephemeral: true 
        }).catch(() => {});
      }
    }
  }

  public getCommand(name: string): Command | undefined {
    return this.commands.get(name);
  }

  public getAllCommands(): Command[] {
    return Array.from(this.commands.values());
  }

  public hasCommand(name: string): boolean {
    return this.commands.has(name);
  }

  public async loadCommandsFromDirectory(directory: string): Promise<void> {
    // This would dynamically load commands from a directory
    // For now, we'll register basic commands manually
    this.registerBasicCommands();
  }

  private registerBasicCommands(): void {
    // Ping command
    this.registerCommand({
      name: 'ping',
      description: 'Check bot latency',
      execute: async (interaction: any) => {
        const latency = Date.now() - interaction.createdTimestamp;
        const apiLatency = this.client.ws.ping;

        await interaction.reply({
          content: `🏓 Pong! Latency: ${latency}ms | API Latency: ${apiLatency}ms`,
          ephemeral: true,
        });
      },
    });

    // Help command
    this.registerCommand({
      name: 'help',
      description: 'Show help information',
      execute: async (interaction: any) => {
        const commandList = this.getAllCommands()
          .filter(cmd => cmd.type === ApplicationCommandType.ChatInput)
          .map(cmd => `**/${cmd.name}** - ${cmd.description}`)
          .join('\n');

        await interaction.reply({
          embeds: [{
            title: '📚 Bot Commands',
            description: commandList || 'No commands available.',
            color: 0x5865F2,
            footer: {
              text: 'Enterprise Discord Bot',
            },
          }],
          ephemeral: true,
        });
      },
    });

    // Stats command
    this.registerCommand({
      name: 'stats',
      description: 'Show bot statistics',
      execute: async (interaction: any) => {
        const stats = await this.services.getService('cache').getClient().get('bot:stats');
        const health = await this.services.getService('cache').getClient().get('bot:health');

        const embed = {
          title: '📊 Bot Statistics',
          fields: [
            {
              name: 'Guilds',
              value: this.client.guilds.cache.size.toString(),
              inline: true,
            },
            {
              name: 'Users',
              value: this.client.guilds.cache.reduce((total: number, guild: any) => total + guild.memberCount, 0).toString(),
              inline: true,
            },
            {
              name: 'Uptime',
              value: this.formatUptime(this.client.uptime!),
              inline: true,
            },
            {
              name: 'Memory Usage',
              value: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
              inline: true,
            },
            {
              name: 'Commands',
              value: this.commands.size.toString(),
              inline: true,
            },
            {
              name: 'Health',
              value: health ? '✅ Healthy' : '⚠️ Issues detected',
              inline: true,
            },
          ],
          color: 0x5865F2,
          footer: {
            text: 'Enterprise Discord Bot',
          },
          timestamp: new Date().toISOString(),
        };

        await interaction.reply({ embeds: [embed], ephemeral: true });
      },
    });

    // Config command (admin only)
    this.registerCommand({
      name: 'config',
      description: 'Manage bot configuration',
      options: [
        {
          name: 'set',
          description: 'Set a configuration value',
          type: 1, // SUB_COMMAND
          options: [
            {
              name: 'key',
              description: 'Configuration key',
              type: 3, // STRING
              required: true,
              choices: [
                { name: 'Prefix', value: 'prefix' },
                { name: 'Language', value: 'language' },
                { name: 'Log Channel', value: 'logChannelId' },
              ],
            },
            {
              name: 'value',
              description: 'Configuration value',
              type: 3, // STRING
              required: true,
            },
          ],
        },
        {
          name: 'get',
          description: 'Get current configuration',
          type: 1, // SUB_COMMAND
        },
      ],
      execute: async (interaction: any) => {
        // Check if user has admin permissions
        if (!interaction.member.permissions.has('Administrator')) {
          await interaction.reply({
            content: '❌ You need administrator permissions to use this command.',
            ephemeral: true,
          });
          return;
        }

        const subCommand = interaction.options.getSubcommand();

        if (subCommand === 'get') {
          // Get current config
          const guildConfig = await this.services.getService('cache').getClient().get(`guild:${interaction.guildId}:config`);
          
          await interaction.reply({
            embeds: [{
              title: '⚙️ Current Configuration',
              fields: guildConfig ? Object.entries(guildConfig).map(([key, value]) => ({
                name: key,
                value: String(value),
                inline: true,
              })) : [{ name: 'No configuration set', value: 'Use /config set to configure the bot.' }],
              color: 0x5865F2,
            }],
            ephemeral: true,
          });
        } else if (subCommand === 'set') {
          const key = interaction.options.getString('key');
          const value = interaction.options.getString('value');

          // Update config
          const currentConfig = await this.services.getService('cache').getClient().get(`guild:${interaction.guildId}:config`) || {};
          currentConfig[key] = value;

          await this.services.getService('cache').getClient().set(`guild:${interaction.guildId}:config`, currentConfig, 3600);

          await interaction.reply({
            content: `✅ Configuration updated: **${key}** = **${value}**`,
            ephemeral: true,
          });
        }
      },
    });
  }

  private formatUptime(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours % 24 > 0) parts.push(`${hours % 24}h`);
    if (minutes % 60 > 0) parts.push(`${minutes % 60}m`);
    if (seconds % 60 > 0) parts.push(`${seconds % 60}s`);

    return parts.join(' ') || '0s';
  }
}
