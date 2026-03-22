/**
 * =============================================================================
 *  systems/welcome.js — الترحيب والوداع وتتبع الدعوات
 *
 *  الميزات:
 *  ✅ رسالة ترحيب embed عند دخول عضو جديد
 *  ✅ إعطاء رتبة تلقائية لكل عضو جديد
 *  ✅ رسالة وداع عند المغادرة
 *  ✅ تتبع الدعوات — من دعا من
 *  ✅ أمر -دعوات @مستخدم
 * =============================================================================
 */
"use strict";

const { getConfig, isMod, ts, COLORS, sanitize, sanitizeForEmbed, buildEmbed } = require("../utils.js");

// ─── تتبع الدعوات ────────────────────────────────────────────────────────
// نحفظ snapshot من الدعوات قبل دخول كل عضو ونقارن بعده
let inviteCache = new Map(); // guildId → Map(code → uses)

async function cacheInvites(guild) {
  try {
    const invites = await guild.invites.fetch();
    inviteCache.set(guild.id, new Map(invites.map(i => [i.code, i.uses])));
  } catch {}
}

async function detectInviter(guild) {
  try {
    const newInvites = await guild.invites.fetch();
    const oldCache   = inviteCache.get(guild.id) || new Map();
    let   inviter    = null;
    let   usedCode   = null;

    for (const [code, invite] of newInvites) {
      const oldUses = oldCache.get(code) || 0;
      if (invite.uses > oldUses) {
        inviter   = invite.inviter;
        usedCode  = code;
        break;
      }
    }

    inviteCache.set(guild.id, new Map(newInvites.map(i => [i.code, i.uses])));
    return { inviter, usedCode };
  } catch {
    return { inviter: null, usedCode: null };
  }
}

// ─── دخول عضو جديد ───────────────────────────────────────────────────────

async function handleMemberJoin(member) {
  const config = getConfig();
  const guild  = member.guild;

  // من دعاه؟
  const { inviter, usedCode } = await detectInviter(guild);

  // رتبة تلقائية
  if (config.autoRoleId) {
    try {
      await member.roles.add(config.autoRoleId);
    } catch (e) {
      console.error("❌  Auto role error:", e.message);
    }
  }

  // رسالة ترحيب
  const channelId = config.welcomeChannelId;
  if (!channelId) return;

  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel) return;

  const memberCount = guild.memberCount;
  const embed = buildEmbed({
    color: COLORS.success,
    title: `👋 مرحباً بـ ${member.user.username}!`,
    description:
      `أهلاً وسهلاً بك في **${guild.name}** 🎉\n\n` +
      `أنت العضو رقم **${memberCount}** في السيرفر!`,
    thumbnail: member.user.displayAvatarURL({ size: 256 }),
    fields: [
      { name: "👤 المستخدم",    value: `<@${member.id}>`, inline: true },
      { name: "📅 تاريخ الانضمام", value: `<t:${ts()}:R>`, inline: true },
      { name: "👥 عدد الأعضاء",  value: String(memberCount), inline: true },
    ],
    timestamp: true,
    footer:    inviter ? `دعاك: ${inviter.tag} (${usedCode})` : "مرحباً بك!",
  });

  await channel.send({ content: `<@${member.id}>`, embeds: [embed] }).catch(() => {});
}

// ─── مغادرة عضو ─────────────────────────────────────────────────────────

async function handleMemberLeave(member) {
  const config    = getConfig();
  const channelId = config.goodbyeChannelId;
  if (!channelId) return;

  const channel = await member.guild.channels.fetch(channelId).catch(() => null);
  if (!channel) return;

  const embed = buildEmbed({
    color: COLORS.danger,
    title: "👋 وداعاً!",
    description: `**${member.user.tag}** غادر السيرفر.`,
    thumbnail: member.user.displayAvatarURL(),
    fields: [
      { name: "📅 كان معنا منذ", value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`, inline: true },
      { name: "👥 عدد الأعضاء",  value: String(member.guild.memberCount), inline: true },
    ],
    timestamp: true,
    footer:    "Member left",
  });

  await channel.send({ embeds: [embed] }).catch(() => {});
}

// ─── أمر -دعوات ──────────────────────────────────────────────────────────

async function handleCommand(message) {
  const content = message.content.trim();
  if (!content.startsWith("-دعوات")) return false;

  const target = message.mentions.users.first() || message.author;

  try {
    const invites = await message.guild.invites.fetch();
    const userInvites = invites.filter(i => i.inviter?.id === target.id);
    const totalUses   = userInvites.reduce((sum, i) => sum + (i.uses || 0), 0);

    const embed = buildEmbed({
      color: COLORS.primary,
      title: `📨 دعوات ${target.username}`,
      fields: [
        { name: "🔗 الروابط النشطة", value: String(userInvites.size),  inline: true },
        { name: "👥 مجموع الدعوات",  value: String(totalUses),          inline: true },
      ],
      timestamp: true,
      footer:    `Requested by ${message.author.tag}`,
    });

    if (userInvites.size > 0) {
      const list = [...userInvites.values()]
        .map(i => `\`${i.code}\` — ${i.uses} استخدام — <#${i.channelId}>`)
        .slice(0, 10)
        .join("\n");
      embed.fields.push({ name: "📋 الروابط", value: list });
    }

    await message.reply({ embeds: [embed] });
  } catch (e) {
    await message.reply("❌ لا يمكن جلب بيانات الدعوات. تأكد أن البوت لديه صلاحية `Manage Guild`.");
  }

  return true;
}

module.exports = { handleMemberJoin, handleMemberLeave, cacheInvites, handleCommand };
