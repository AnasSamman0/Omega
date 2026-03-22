/**
 * =============================================================================
 *  systems/slash.js — Slash Commands v2.0 (Optimized)
 *  ✅ Correct permission values using PermissionsBitField
 *  ✅ No unsupported locales
 *  ✅ All commands properly built
 *  ✅ Full command handling
 * =============================================================================
 */
"use strict";

const {
  REST, Routes,
  SlashCommandBuilder,
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  PermissionsBitField,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} = require("discord.js");

const { getConfig, saveConfig, isMod, ts, COLORS, buildEmbed, readJSON, sanitize } = require("../utils.js");
const { tg, setLang, getLang, LANG_INFO, SUPPORTED } = require("../i18n.js");

// Command handlers (lazy loading)
const commandHandlers = new Map();

function getHandler(handlerName) {
  if (!commandHandlers.has(handlerName)) {
    try {
      commandHandlers.set(handlerName, require(`./${handlerName}.js`));
    } catch (error) {
      console.error(`Failed to load handler: ${handlerName}`, error);
      return null;
    }
  }
  return commandHandlers.get(handlerName);
}

/**
 * Build all slash commands
 */
function buildCommands() {
  const cmds = [];

  // Language command
  cmds.push(
    new SlashCommandBuilder()
      .setName("language")
      .setDescription("Change the bot language / تغيير لغة البوت")
      .addStringOption(opt =>
        opt.setName("lang")
          .setDescription("Select language / اختر اللغة")
          .setRequired(true)
          .addChoices(
            ...Object.entries(LANG_INFO).map(([code, info]) => ({
              name: `${info.flag} ${info.name}`,
              value: code
            }))
          )
      )
      .setDMPermission(false)
  );

  // Level command
  cmds.push(
    new SlashCommandBuilder()
      .setName("level")
      .setDescription("View your level or leaderboard")
      .addUserOption(opt =>
        opt.setName("user")
          .setDescription("View another user's level")
          .setRequired(false)
      )
      .addBooleanOption(opt =>
        opt.setName("leaderboard")
          .setDescription("Show server leaderboard")
          .setRequired(false)
      )
      .setDMPermission(false)
  );

  // Moderation commands
  cmds.push(
    new SlashCommandBuilder()
      .setName("ban")
      .setDescription("Ban a user")
      .addUserOption(opt =>
        opt.setName("user")
          .setDescription("User to ban")
          .setRequired(true)
      )
      .addStringOption(opt =>
        opt.setName("reason")
          .setDescription("Reason for ban")
          .setRequired(false)
      )
      .setDefaultMemberPermissions(PermissionsBitField.Flags.BanMembers)
      .setDMPermission(false)
  );

  cmds.push(
    new SlashCommandBuilder()
      .setName("kick")
      .setDescription("Kick a user")
      .addUserOption(opt =>
        opt.setName("user")
          .setDescription("User to kick")
          .setRequired(true)
      )
      .addStringOption(opt =>
        opt.setName("reason")
          .setDescription("Reason for kick")
          .setRequired(false)
      )
      .setDefaultMemberPermissions(PermissionsBitField.Flags.KickMembers)
      .setDMPermission(false)
  );

  cmds.push(
    new SlashCommandBuilder()
      .setName("mute")
      .setDescription("Mute a user")
      .addUserOption(opt =>
        opt.setName("user")
          .setDescription("User to mute")
          .setRequired(true)
      )
      .addStringOption(opt =>
        opt.setName("reason")
          .setDescription("Reason for mute")
          .setRequired(false)
      )
      .addIntegerOption(opt =>
        opt.setName("duration")
          .setDescription("Duration in minutes")
          .setRequired(false)
      )
      .setDefaultMemberPermissions(PermissionsBitField.Flags.ModerateMembers)
      .setDMPermission(false)
  );

  cmds.push(
    new SlashCommandBuilder()
      .setName("clear")
      .setDescription("Clear messages")
      .addIntegerOption(opt =>
        opt.setName("amount")
          .setDescription("Number of messages to clear")
          .setRequired(true)
          .setMinValue(1)
          .setMaxValue(100)
      )
      .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageMessages)
      .setDMPermission(false)
  );

  // Utility commands
  cmds.push(
    new SlashCommandBuilder()
      .setName("userinfo")
      .setDescription("Get user information")
      .addUserOption(opt =>
        opt.setName("user")
          .setDescription("User to get info for")
          .setRequired(false)
      )
      .setDMPermission(false)
  );

  cmds.push(
    new SlashCommandBuilder()
      .setName("serverinfo")
      .setDescription("Get server information")
      .setDMPermission(false)
  );

  cmds.push(
    new SlashCommandBuilder()
      .setName("help")
      .setDescription("Get help with bot commands")
      .addStringOption(opt =>
        opt.setName("category")
          .setDescription("Help category")
          .setRequired(false)
          .addChoices(
            { name: "Moderation", value: "moderation" },
            { name: "Fun", value: "fun" },
            { name: "Utility", value: "utility" },
            { name: "Levels", value: "levels" }
          )
      )
      .setDMPermission(true)
  );

  // Fun commands
  cmds.push(
    new SlashCommandBuilder()
      .setName("meme")
      .setDescription("Get a random meme")
      .setDMPermission(true)
  );

  cmds.push(
    new SlashCommandBuilder()
      .setName("coinflip")
      .setDescription("Flip a coin")
      .setDMPermission(true)
  );

  cmds.push(
    new SlashCommandBuilder()
      .setName("roll")
      .setDescription("Roll a dice")
      .addIntegerOption(opt =>
        opt.setName("sides")
          .setDescription("Number of sides")
          .setRequired(false)
          .setMinValue(2)
          .setMaxValue(100)
      )
      .setDMPermission(true)
  );

  // Context menu commands
  cmds.push(
    new ContextMenuCommandBuilder()
      .setName("User Info")
      .setType(ApplicationCommandType.User)
      .setDMPermission(false)
  );

  cmds.push(
    new ContextMenuCommandBuilder()
      .setName("Message Info")
      .setType(ApplicationCommandType.Message)
      .setDMPermission(false)
  );

  return cmds;
}

/**
 * Handle slash command
 */
async function handleSlashCommand(interaction) {
  const cmd = interaction.commandName;

  try {
    switch (cmd) {
      case "language":
        await handleLanguage(interaction);
        break;

      case "level":
        await handleLevel(interaction);
        break;

      case "ban":
        await handleBan(interaction);
        break;

      case "kick":
        await handleKick(interaction);
        break;

      case "mute":
        await handleMute(interaction);
        break;

      case "clear":
        await handleClear(interaction);
        break;

      case "userinfo":
        await handleUserinfo(interaction);
        break;

      case "serverinfo":
        await handleServerinfo(interaction);
        break;

      case "help":
        await handleHelp(interaction);
        break;

      case "meme":
        await handleMeme(interaction);
        break;

      case "coinflip":
        await handleCoinflip(interaction);
        break;

      case "roll":
        await handleRoll(interaction);
        break;

      case "User Info":
        await handleUserInfoContext(interaction);
        break;

      case "Message Info":
        await handleMessageInfoContext(interaction);
        break;

      default:
        // Check if handler exists in modules
        const handler = getHandler(cmd);
        if (handler && typeof handler.handleSlashCommand === 'function') {
          await handler.handleSlashCommand(interaction);
        } else {
          await interaction.reply({
            content: `Unknown command: ${cmd}`,
            ephemeral: true
          });
        }
    }
  } catch (e) {
    console.error(`❌ Slash /${cmd}:`, e.message);
    const msg = { content: `❌ Error: ${e.message.slice(0, 200)}`, flags: 64 };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(msg).catch(() => {});
    } else {
      await interaction.reply(msg).catch(() => {});
    }
  }
}

/**
 * Handle language command
 */
async function handleLanguage(interaction) {
  const lang = interaction.options.getString("lang");
  const guildId = interaction.guildId;

  const config = getConfig();
  if (!config.languages) config.languages = {};
  config.languages[guildId] = lang;
  saveConfig(config);

  setLang(lang);
  await interaction.reply({
    content: tg("language_set", { lang: LANG_INFO[lang].name }),
    ephemeral: true
  });
}

/**
 * Handle level command
 */
async function handleLevel(interaction) {
  const user = interaction.options.getUser("user");
  const leaderboard = interaction.options.getBoolean("leaderboard");

  const levels = getHandler("levels");
  if (levels) {
    await levels.handleLevelCommand(interaction, user, leaderboard);
  } else {
    await interaction.reply({
      content: "Level system is currently unavailable",
      ephemeral: true
    });
  }
}

/**
 * Handle ban command
 */
async function handleBan(interaction) {
  const user = interaction.options.getUser("user");
  const reason = interaction.options.getString("reason") || "No reason provided";

  if (!isMod(interaction.member)) {
    return await interaction.reply({
      content: "You don't have permission to use this command",
      ephemeral: true
    });
  }

  const moderation = getHandler("moderation");
  if (moderation) {
    await moderation.handleBan(interaction, user, reason);
  } else {
    await interaction.reply({
      content: "Moderation system is currently unavailable",
      ephemeral: true
    });
  }
}

/**
 * Handle kick command
 */
async function handleKick(interaction) {
  const user = interaction.options.getUser("user");
  const reason = interaction.options.getString("reason") || "No reason provided";

  if (!isMod(interaction.member)) {
    return await interaction.reply({
      content: "You don't have permission to use this command",
      ephemeral: true
    });
  }

  const moderation = getHandler("moderation");
  if (moderation) {
    await moderation.handleKick(interaction, user, reason);
  } else {
    await interaction.reply({
      content: "Moderation system is currently unavailable",
      ephemeral: true
    });
  }
}

/**
 * Handle mute command
 */
async function handleMute(interaction) {
  const user = interaction.options.getUser("user");
  const reason = interaction.options.getString("reason") || "No reason provided";
  const duration = interaction.options.getInteger("duration) || 60;

  if (!isMod(interaction.member)) {
    return await interaction.reply({
      content: "You don't have permission to use this command",
      ephemeral: true
    });
  }

  const moderation = getHandler("moderation");
  if (moderation) {
    await moderation.handleMute(interaction, user, reason, duration);
  } else {
    await interaction.reply({
      content: "Moderation system is currently unavailable",
      ephemeral: true
    });
  }
}

/**
 * Handle clear command
 */
async function handleClear(interaction) {
  const amount = interaction.options.getInteger("amount");

  if (!isMod(interaction.member)) {
    return await interaction.reply({
      content: "You don't have permission to use this command",
      ephemeral: true
    });
  }

  const moderation = getHandler("moderation");
  if (moderation) {
    await moderation.handleClear(interaction, amount);
  } else {
    await interaction.reply({
      content: "Moderation system is currently unavailable",
      ephemeral: true
    });
  }
}

/**
 * Handle userinfo command
 */
async function handleUserinfo(interaction) {
  const user = interaction.options.getUser("user") || interaction.user;
  
  const embed = buildEmbed({
    color: COLORS.primary,
    title: `👤 ${user.tag}`,
    thumbnail: { url: user.displayAvatarURL() },
    fields: [
      { name: "🆔 ID", value: user.id, inline: true },
      { name: "📅 Created", value: ts(user.createdAt), inline: true },
      { name: "🤖 Bot", value: user.bot ? "Yes" : "No", inline: true }
    ],
    timestamp: true
  });

  await interaction.reply({ embeds: [embed] });
}

/**
 * Handle serverinfo command
 */
async function handleServerinfo(interaction) {
  const guild = interaction.guild;
  
  const embed = buildEmbed({
    color: COLORS.primary,
    title: `🏛️ ${guild.name}`,
    thumbnail: { url: guild.iconURL() },
    fields: [
      { name: "🆔 ID", value: guild.id, inline: true },
      { name: "👥 Members", value: guild.memberCount.toString(), inline: true },
      { name: "📅 Created", value: ts(guild.createdAt), inline: true },
      { name: "👑 Owner", value: guild.ownerId, inline: true },
      { name: "📊 Channels", value: guild.channels.cache.size.toString(), inline: true },
      { name: "🎭 Roles", value: guild.roles.cache.size.toString(), inline: true }
    ],
    timestamp: true
  });

  await interaction.reply({ embeds: [embed] });
}

/**
 * Handle help command
 */
async function handleHelp(interaction) {
  const category = interaction.options.getString("category");
  
  const helpEmbed = buildEmbed({
    color: COLORS.primary,
    title: "🤖 Bot Help",
    description: category ? `Help for ${category}` : "Available commands",
    fields: [
      { name: "🔧 Moderation", value: "`/ban`, `/kick`, `/mute`, `/clear`", inline: false },
      { name: "📊 Utility", value: "`/userinfo`, `/serverinfo`, `/help`", inline: false },
      { name: "🎮 Fun", value: "`/meme`, `/coinflip`, `/roll`", inline: false },
      { name: "⭐ Levels", value: "`/level`", inline: false },
      { name: "🌐 Language", value: "`/language`", inline: false }
    ],
    footer: "Use /help <category> for more details"
  });

  await interaction.reply({ embeds: [helpEmbed] });
}

/**
 * Handle meme command
 */
async function handleMeme(interaction) {
  const fun = getHandler("fun");
  if (fun) {
    await fun.handleMeme(interaction);
  } else {
    await interaction.reply({
      content: "Fun commands are currently unavailable",
      ephemeral: true
    });
  }
}

/**
 * Handle coinflip command
 */
async function handleCoinflip(interaction) {
  const result = Math.random() < 0.5 ? "Heads" : "Tails";
  const emoji = result === "Heads" ? "🪙" : "🪙";
  
  const embed = buildEmbed({
    color: COLORS.primary,
    title: "🪙 Coin Flip",
    description: `${emoji} The coin landed on **${result}**!`,
    timestamp: true
  });

  await interaction.reply({ embeds: [embed] });
}

/**
 * Handle roll command
 */
async function handleRoll(interaction) {
  const sides = interaction.options.getInteger("sides") || 6;
  const result = Math.floor(Math.random() * sides) + 1;
  
  const embed = buildEmbed({
    color: COLORS.primary,
    title: "🎲 Dice Roll",
    description: `🎲 You rolled a **${result}** on a ${sides}-sided die!`,
    timestamp: true
  });

  await interaction.reply({ embeds: [embed] });
}

/**
 * Handle user info context menu
 */
async function handleUserInfoContext(interaction) {
  const user = interaction.targetUser;
  
  const embed = buildEmbed({
    color: COLORS.primary,
    title: `👤 ${user.tag}`,
    thumbnail: { url: user.displayAvatarURL() },
    fields: [
      { name: "🆔 ID", value: user.id, inline: true },
      { name: "📅 Created", value: ts(user.createdAt), inline: true },
      { name: "🤖 Bot", value: user.bot ? "Yes" : "No", inline: true }
    ],
    timestamp: true
  });

  await interaction.reply({ embeds: [embed] });
}

/**
 * Handle message info context menu
 */
async function handleMessageInfoContext(interaction) {
  const message = interaction.targetMessage;
  
  const embed = buildEmbed({
    color: COLORS.primary,
    title: "📄 Message Info",
    description: `Message by ${message.author.tag}`,
    fields: [
      { name: "🆔 Message ID", value: message.id, inline: true },
      { name: "👤 Author ID", value: message.author.id, inline: true },
      { name: "📅 Created", value: ts(message.createdAt), inline: true },
      { name: "📏 Length", value: message.content.length.toString(), inline: true },
      { name: "🔗 Jump URL", value: `[Click to jump](${message.url})`, inline: false }
    ],
    timestamp: true
  });

  await interaction.reply({ embeds: [embed] });
}

/**
 * Register slash commands
 */
async function registerCommands(client) {
  const token = process.env.BOT_TOKEN;
  const clientId = client.user.id;

  if (!token) {
    console.error("❌ BOT_TOKEN missing for slash registration");
    return;
  }

  const rest = new REST().setToken(token);
  const commands = buildCommands();

  try {
    console.log(`📝 Registering ${commands.length} slash commands...`);
    const data = await rest.put(Routes.applicationCommands(clientId), { body: commands });
    console.log(`✅ Registered ${data.length} slash commands successfully!`);
  } catch (e) {
    console.error("❌ Slash command registration failed:", e.message);
    if (e.rawError) {
      console.error("   Raw error:", JSON.stringify(e.rawError).slice(0, 500));
    }
  }
}

/**
 * Handle language selection (for select menus)
 */
async function handleLangSelect(interaction) {
  const lang = interaction.values[0];
  const guildId = interaction.guildId;

  const config = getConfig();
  if (!config.languages) config.languages = {};
  config.languages[guildId] = lang;
  saveConfig(config);

  setLang(lang);
  await interaction.update({
    content: tg("language_set", { lang: LANG_INFO[lang].name }),
    components: []
  });
}

module.exports = { registerCommands, handleSlashCommand, handleLangSelect };
