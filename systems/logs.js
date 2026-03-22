/**
 * =============================================================================
 *  systems/logs.js — سجل أحداث السيرفر
 *
 *  يسجل:
 *  ✅ حذف الرسائل
 *  ✅ تعديل الرسائل
 *  ✅ تغيير الرتب
 *  ✅ كيك وباند
 *  ✅ تغيير اسم العضو
 * =============================================================================
 */
"use strict";

const { getConfig, ts, COLORS, sanitize, sanitizeForEmbed, buildEmbed } = require("../utils.js");

async function getLogChannel(guild) {
  const config = getConfig();
  if (!config.logChannelId) return null;
  return guild.channels.fetch(config.logChannelId).catch(() => null);
}

// ─── حذف رسالة ───────────────────────────────────────────────────────────

async function logMessageDelete(message) {
  if (message.author?.bot) return;
  if (!message.guild)      return;

  const ch = await getLogChannel(message.guild);
  if (!ch) return;

  const embed = buildEmbed({
    color: 0xff6b6b,
    title: "🗑️ رسالة محذوفة",
    fields: [
      { name: "👤 المستخدم",  value: message.author ? `<@${message.author.id}>` : "غير معروف", inline: true },
      { name: "📌 القناة",    value: `<#${message.channelId}>`, inline: true },
      { name: "💬 المحتوى",   value: message.content?.slice(0, 1000) || "*لا محتوى نصي*" },
      { name: "🕒 الوقت",     value: `<t:${ts()}:F>` },
    ],
    timestamp: true,
    footer:    "Message deleted",
  });

  await ch.send({ embeds: [embed] }).catch(() => {});
}

// ─── تعديل رسالة ─────────────────────────────────────────────────────────

async function logMessageUpdate(oldMessage, newMessage) {
  if (newMessage.author?.bot) return;
  if (!newMessage.guild)      return;
  if (oldMessage.content === newMessage.content) return;

  const ch = await getLogChannel(newMessage.guild);
  if (!ch) return;

  const embed = buildEmbed({
    color: 0xffa500,
    title: "✏️ رسالة معدّلة",
    url: newMessage.url,
    fields: [
      { name: "👤 المستخدم",  value: `<@${newMessage.author.id}>`, inline: true },
      { name: "📌 القناة",    value: `<#${newMessage.channelId}>`, inline: true },
      { name: "📝 قبل",       value: (oldMessage.content || "*فارغ*").slice(0, 500) },
      { name: "📝 بعد",       value: (newMessage.content || "*فارغ*").slice(0, 500) },
      { name: "🕒 الوقت",     value: `<t:${ts()}:F>` },
    ],
    timestamp: true,
    footer:    "Message edited",
  });

  await ch.send({ embeds: [embed] }).catch(() => {});
}

// ─── تغيير رتب عضو ───────────────────────────────────────────────────────

async function logMemberRoleUpdate(oldMember, newMember) {
  const added   = newMember.roles.cache.filter(r => !oldMember.roles.cache.has(r.id));
  const removed = oldMember.roles.cache.filter(r => !newMember.roles.cache.has(r.id));

  if (!added.size && !removed.size) return;

  const ch = await getLogChannel(newMember.guild);
  if (!ch) return;

  const embed = buildEmbed({
    color: COLORS.primary,
    title: "🎭 تغيير رتبة",
    fields: [
      { name: "👤 المستخدم",     value: `<@${newMember.id}>`, inline: true },
      { name: "🕒 الوقت",        value: `<t:${ts()}:F>`, inline: true },
    ],
    timestamp: true,
    footer:    "Role change",
  });

  if (added.size)   embed.fields.push({ name: "✅ رتب مضافة",   value: [...added.values()].map(r => `<@&${r.id}>`).join(", ") });
  if (removed.size) embed.fields.push({ name: "❌ رتب محذوفة",  value: [...removed.values()].map(r => `<@&${r.id}>`).join(", ") });

  await ch.send({ embeds: [embed] }).catch(() => {});
}

// ─── تغيير اسم عضو ───────────────────────────────────────────────────────

async function logNicknameChange(oldMember, newMember) {
  if (oldMember.nickname === newMember.nickname) return;

  const ch = await getLogChannel(newMember.guild);
  if (!ch) return;

  const embed = buildEmbed({
    color: COLORS.purple,
    title: "📝 تغيير اسم مستعار",
    fields: [
      { name: "👤 المستخدم",     value: `<@${newMember.id}>`, inline: true },
      { name: "🕒 الوقت",        value: `<t:${ts()}:F>`, inline: true },
      { name: "📝 الاسم القديم", value: oldMember.nickname || "*لا يوجد*", inline: true },
      { name: "📝 الاسم الجديد", value: newMember.nickname || "*لا يوجد*", inline: true },
    ],
    timestamp: true,
    footer:    "Nickname change",
  });

  await ch.send({ embeds: [embed] }).catch(() => {});
}

// ─── طرد أو حظر ──────────────────────────────────────────────────────────

async function logMemberLeave(member) {
  const ch = await getLogChannel(member.guild);
  if (!ch) return;

  // نتحقق من الـ audit log لمعرفة إذا كان طرد أم مغادرة طوعية
  try {
    const audit = await member.guild.fetchAuditLogs({ type: AuditLogEvent.MemberKick, limit: 1 });
    const entry = audit.entries.first();
    if (entry && entry.target?.id === member.id && Date.now() - entry.createdTimestamp < 5000) {
      const embed = buildEmbed({
        color: 0xff4444,
        title: "👢 طرد",
        fields: [
          { name: "👤 المطرود",   value: `${member.user.tag}`, inline: true },
          { name: "🛡️ المشرف",   value: entry.executor ? `<@${entry.executor.id}>` : "غير معروف", inline: true },
          { name: "📝 السبب",    value: entry.reason || "لم يُذكر سبب" },
          { name: "🕒 الوقت",    value: `<t:${ts()}:F>` },
        ],
        timestamp: true,
        footer:    "Member kicked",
      });
      await ch.send({ embeds: [embed] }).catch(() => {});
    }
  } catch {}
}

async function logBan(ban) {
  const ch = await getLogChannel(ban.guild);
  if (!ch) return;

  const embed = buildEmbed({
    color: 0x990000,
    title: "🔨 حظر",
    fields: [
      { name: "👤 المحظور",  value: `${ban.user.tag} (<@${ban.user.id}>)` },
      { name: "📝 السبب",   value: ban.reason || "لم يُذكر سبب" },
      { name: "🕒 الوقت",   value: `<t:${ts()}:F>` },
    ],
    timestamp: true,
    footer:    "Member banned",
  });

  await ch.send({ embeds: [embed] }).catch(() => {});
}

async function logUnban(ban) {
  const ch = await getLogChannel(ban.guild);
  if (!ch) return;

  const embed = buildEmbed({
    color: 0x00cc44,
    title: "✅ رفع حظر",
    fields: [
      { name: "👤 المستخدم", value: `${ban.user.tag} (<@${ban.user.id}>)` },
      { name: "🕒 الوقت",    value: `<t:${ts()}:F>` },
    ],
    timestamp: true,
    footer:    "Member unbanned",
  });

  await ch.send({ embeds: [embed] }).catch(() => {});
}

module.exports = {
  logMessageDelete,
  logMessageUpdate,
  logMemberRoleUpdate,
  logNicknameChange,
  logMemberLeave,
  logBan,
  logUnban,
};
