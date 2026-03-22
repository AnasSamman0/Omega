/**
 * =============================================================================
 *  systems/raid.js — الحماية من الـ Raid
 *
 *  المنطق:
 *  إذا دخل 10 أعضاء أو أكثر خلال 10 ثوانٍ:
 *  ✅ إيقاف الدخول (تقييد الجميع تلقائياً)
 *  ✅ إزالة رتبة الشخص الذي دعاهم
 *  ✅ إشعار المشرفين
 *  ✅ تخزين قائمة بالأعضاء المشتبه بهم
 * =============================================================================
 */
"use strict";

const { getConfig, ts, COLORS, buildEmbed, sanitize, sanitizeForEmbed } = require("../utils.js");

// ─── تتبع الدخول الأخير ──────────────────────────────────────────────────

const recentJoins = []; // { userId, timestamp, inviterId }
const RAID_THRESHOLD   = 10;
const RAID_WINDOW_MS   = 10 * 1000;

let raidActive = false;
let pendingMembers = []; // أعضاء انتظار الموافقة

// ─── معالجة دخول عضو جديد ────────────────────────────────────────────────

async function handleJoin(member, inviterId) {
  const config = getConfig();
  if (!config.raidProtection) return;

  const now = Date.now();
  recentJoins.push({ userId: member.id, timestamp: now, inviterId });

  // حذف الدخول القديمة
  while (recentJoins.length && now - recentJoins[0].timestamp > RAID_WINDOW_MS) {
    recentJoins.shift();
  }

  if (recentJoins.length >= RAID_THRESHOLD && !raidActive) {
    raidActive = true;
    await activateRaidMode(member.guild, recentJoins.map(j => ({ ...j })));
  }
}

// ─── تفعيل وضع الـ Raid ──────────────────────────────────────────────────

async function activateRaidMode(guild, suspects) {
  console.log(`🚨  RAID DETECTED in ${guild.name} — ${suspects.length} members joined`);

  const config     = getConfig();
  const logChannel = config.logChannelModId
    ? await guild.channels.fetch(config.logChannelModId).catch(() => null)
    : null;

  // تقييد جميع الأعضاء المشتبه بهم (10 دقائق)
  const timeoutDuration = 10 * 60 * 1000;
  const timedOut = [];

  for (const { userId } of suspects) {
    try {
      const m = await guild.members.fetch(userId).catch(() => null);
      if (m && m.moderatable) {
        await m.timeout(timeoutDuration, "🚨 حماية Raid تلقائية");
        timedOut.push(userId);
      }
    } catch {}
  }

  // إزالة رتب المُدعِين المشتبه بهم
  const inviterIds = [...new Set(suspects.map(s => s.inviterId).filter(Boolean))];
  for (const inviterId of inviterIds) {
    try {
      const inviter = await guild.members.fetch(inviterId).catch(() => null);
      if (inviter) {
        // إزالة جميع الرتب ما عدا @everyone
        const rolesToRemove = inviter.roles.cache.filter(r => r.id !== guild.id);
        for (const [, role] of rolesToRemove) {
          await inviter.roles.remove(role).catch(() => {});
        }
      }
    } catch {}
  }

  // إشعار المشرفين
  if (logChannel) {
    const embed = buildEmbed({
      color: COLORS.severe,
      title: "🚨 تحذير: هجوم Raid مكتشف!",
      description:
        `تم اكتشاف دخول **${suspects.length} عضو** خلال 10 ثوانٍ!\n\n` +
        `✅ تم تقييد الأعضاء المشتبه بهم تلقائياً لـ 10 دقائق.\n` +
        `❌ تم إزالة رتب الشخص المُدعي.\n\n` +
        `استخدم \`-رفع-raid\` لإنهاء وضع الـ Raid.`,
      fields: [
        { name: "👥 الأعضاء المشتبه بهم", value: timedOut.map(id => `<@${id}>`).join(" ") || "لا يوجد", },
        { name: "📨 المُدعِين", value: inviterIds.map(id => `<@${id}>`).join(" ") || "لا يوجد", },
        { name: "🕒 الوقت", value: `<t:${ts()}:F>`, inline: true },
      ],
      timestamp: true,
      footer:    "Raid protection activated",
    });

    await logChannel.send({ content: `@here 🚨 **RAID ALERT**`, embeds: [embed] }).catch(() => {});
  }

  pendingMembers = suspects.map(s => s.userId);
}

// ─── أوامر الـ Raid ───────────────────────────────────────────────────────

async function handleCommand(message) {
  const content = message.content.trim();
  const { isMod } = require("../utils.js");

  if (!isMod(message.member)) return false;

  if (content === "-رفع-raid") {
    raidActive     = false;
    pendingMembers = [];
    recentJoins.length = 0;
    await message.reply("✅ تم إنهاء وضع الـ Raid. السيرفر يعمل بشكل طبيعي الآن.");
    return true;
  }

  if (content === "-حالة-raid") {
    await message.reply(
      raidActive
        ? `🚨 وضع Raid **نشط** — ${pendingMembers.length} عضو في الانتظار.`
        : "✅ السيرفر آمن — لا يوجد Raid نشط."
    );
    return true;
  }

  return false;
}

module.exports = { handleJoin, handleCommand };
