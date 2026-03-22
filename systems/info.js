/**
 * =============================================================================
 *  systems/info.js — معلومات الأعضاء والسيرفر
 * =============================================================================
 */
"use strict";

const { ts, COLORS, sanitize, sanitizeForEmbed, buildEmbed } = require("../utils.js");

async function handleCommand(message) {
  const content = message.content.trim();

  if (content.startsWith("-معلومات")) { await cmdUserInfo(message); return true; }
  if (content === "-سيرفر")          { await cmdServerInfo(message); return true; }

  return false;
}

// ── -معلومات [@مستخدم] ──────────────────────────────────────────────────

async function cmdUserInfo(message) {
  const target = message.mentions.members.first() || message.member;
  const user   = target.user;

  const roles = target.roles.cache
    .filter(r => r.id !== message.guild.id)
    .sort((a, b) => b.position - a.position)
    .map(r => `<@&${r.id}>`)
    .slice(0, 10)
    .join(" ") || "لا يوجد";

  const badges = [];
  const flags  = user.flags?.toArray() || [];
  if (flags.includes("Staff"))             badges.push("👨‍💼 Staff");
  if (flags.includes("Partner"))           badges.push("🤝 Partner");
  if (flags.includes("Hypesquad"))         badges.push("🏠 HypeSquad");
  if (flags.includes("BugHunterLevel1"))   badges.push("🐛 Bug Hunter");
  if (flags.includes("VerifiedDeveloper")) badges.push("🔧 Developer");
  if (flags.includes("ActiveDeveloper"))   badges.push("⚡ Active Dev");
  if (user.bot)                            badges.push("🤖 Bot");

  const embed = buildEmbed({
    color: target.displayHexColor || 0x5865f2,
    title: `📋 معلومات ${user.username}`,
    thumbnail: user.displayAvatarURL({ size: 256 }),
    fields: [
      { name: "🆔 الـ ID",           value: user.id, inline: true },
      { name: "🏷️ الاسم",            value: user.tag, inline: true },
      { name: "🎭 الاسم المستعار",    value: target.nickname || "لا يوجد", inline: true },
      { name: "📅 تاريخ إنشاء الحساب", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`, inline: false },
      { name: "📅 تاريخ الانضمام",    value: target.joinedAt ? `<t:${Math.floor(target.joinedTimestamp / 1000)}:F>` : "غير معروف", inline: false },
      { name: `🎭 الرتب (${target.roles.cache.size - 1})`, value: roles },
    ],
    timestamp: true,
    footer:    `Requested by ${message.author.tag}`,
  });

  if (badges.length) embed.fields.push({ name: "🏅 الشارات", value: badges.join(" | ") });
  if (target.voice?.channel) embed.fields.push({ name: "🎙️ في قناة صوتية", value: `<#${target.voice.channel.id}>`, inline: true });

  await message.reply({ embeds: [embed] });
}

// ── -سيرفر ───────────────────────────────────────────────────────────────

async function cmdServerInfo(message) {
  const guild  = message.guild;
  const owner  = await guild.fetchOwner().catch(() => null);

  const totalChannels = guild.channels.cache.size;
  const textChannels  = guild.channels.cache.filter(c => c.type === 0).size;
  const voiceChannels = guild.channels.cache.filter(c => c.type === 2).size;
  const categories    = guild.channels.cache.filter(c => c.type === 4).size;
  const onlineMembers = guild.members.cache.filter(m => m.presence?.status !== "offline").size;
  const botCount      = guild.members.cache.filter(m => m.user.bot).size;

  const embed = buildEmbed({
    color: COLORS.primary,
    title: `📊 معلومات ${guild.name}`,
    thumbnail: guild.iconURL({ size: 256 }),
    fields: [
      { name: "🆔 الـ ID",          value: guild.id, inline: true },
      { name: "👑 المالك",           value: owner ? `<@${owner.id}>` : "غير معروف", inline: true },
      { name: "📅 تاريخ الإنشاء",   value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:F>`, inline: false },
      { name: "👥 الأعضاء",         value: `${guild.memberCount} (بوتات: ${botCount})`, inline: true },
      { name: "🌐 متصل الآن",        value: String(onlineMembers), inline: true },
      { name: "📁 القنوات",          value: `${totalChannels} (نص: ${textChannels} | صوت: ${voiceChannels} | فئات: ${categories})`, inline: false },
      { name: "🎭 الرتب",            value: String(guild.roles.cache.size), inline: true },
      { name: "😀 الإيموجيات",       value: String(guild.emojis.cache.size), inline: true },
      { name: "🔒 مستوى التحقق",    value: String(guild.verificationLevel), inline: true },
      { name: "🌟 مستوى Boost",     value: `${guild.premiumTier} (${guild.premiumSubscriptionCount || 0} boost)`, inline: true },
    ],
    timestamp: true,
    footer:    `Requested by ${message.author.tag}`,
  });

  if (guild.description) embed.description = guild.description;

  await message.reply({ embeds: [embed] });
}

module.exports = { handleCommand };
