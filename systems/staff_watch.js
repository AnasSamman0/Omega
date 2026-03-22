/**
 * =============================================================================
 *  systems/staff_watch.js — نظام رقابة الإداريين v1.0
 *
 *  الميزات:
 *  ✅ مراجعة كل أمر إداري (kick, ban, timeout, nickname)
 *  ✅ تحليل السبب — واقعي أم لا
 *  ✅ عقوبة فورية على الإداري المخالف (خفض رتبة + تقييد)
 *  ✅ سجل كامل لكل إجراء إداري
 *  ✅ -رتبة @شخص @رتبة مع إشعار صلاحيات عند منح رتبة إدارية
 *  ✅ حماية من تغيير الأسماء المسيئة
 *  ✅ إشعار الأونر بكل إجراء
 * =============================================================================
 */
"use strict";

const { EmbedBuilder, PermissionsBitField } = require("discord.js");
const { getConfig, saveConfig, isMod, readJSON, writeJSON, ts, COLORS, buildEmbed, sanitize, sanitizeForEmbed } = require("../utils.js");
const { analyzeMessage } = require("../detector.js");

// ═══════════════════════════════════════════════════════════════════════════
//  Constants
// ═══════════════════════════════════════════════════════════════════════════

// أسباب واقعية — كلمات مفتاحية مقبولة
const VALID_REASON_KEYWORDS = [
  "سبة","شتيمة","إساءة","اساءة","مخالفة","سبام","إزعاج","ازعاج","تهديد",
  "نشر","روابط","إعلان","اعلان","عنصرية","تحرش","انتهاك","قوانين","rules",
  "spam","harassment","threats","inappropriate","offensive","advertising",
  "ban evasion","alt account","scam","raid","nsfw","غش","احتيال",
  "مشاجرة","خلاف","توبيخ","تكرار","عدم احترام","كلام خارج",
];

const MIN_REASON_LENGTH = 10; // أقل طول مقبول للسبب

// رتب الإدارة بترتيب تصاعدي
const ADMIN_ROLE_HIERARCHY = ["helper", "moderator", "senior_mod", "admin", "owner"];

// الصلاحيات والأوامر لكل رتبة
const ROLE_PERMISSIONS_GUIDE = {
  "🤝 مساعد": {
    canUse: ["-مساعدة", "-معلومات", "-سيرفر", "-دعوات"],
    cannotUse: ["-طرد", "-حظر", "-تقييد", "-مسح", "-رتبة"],
    description: "دورك هو الإرشاد والمساعدة فقط. لا صلاحيات عقابية.",
    warnings: [
      "⚠️ لا تستخدم صلاحياتك لأغراض شخصية",
      "⚠️ أي إجراء خاطئ سيُراقَب تلقائياً",
      "⚠️ تصرف دائماً بحيادية",
    ],
  },
  "🛡️ مشرف": {
    canUse: ["-تحذير", "-تقييد", "-مسح", "-سجل", "-مساعدة"],
    cannotUse: ["-طرد", "-حظر", "-رتبة"],
    description: "صلاحيات التحذير والتقييد المؤقت. كل أمر يحتاج سبباً واضحاً.",
    warnings: [
      "⚠️ كل أمر تنفذه يُسجَّل ويُراجَع",
      "⚠️ التقييد بدون سبب = خفض رتبة فوري",
      "⚠️ لا تستخدم صلاحياتك ضد أصدقائك أو أعدائك",
      "⚠️ الحياد شرط أساسي",
    ],
  },
  "⚔️ مشرف أول": {
    canUse: ["-تحذير", "-تقييد", "-طرد", "-مسح", "-سجل"],
    cannotUse: ["-حظر", "-رتبة"],
    description: "صلاحية الطرد إضافة للتقييد. الطرد يحتاج سبباً موثقاً.",
    warnings: [
      "⚠️ الطرد إجراء خطير — سيُراجَع كل طرد",
      "⚠️ طرد بدون سبب = سحب الرتبة + تقييد",
      "⚠️ وثّق دائماً بالسبب الكامل",
      "⚠️ لا تطرد أثناء النزاعات الشخصية",
    ],
  },
  "🌟 إداري": {
    canUse: ["-تحذير", "-تقييد", "-طرد", "-حظر", "-مسح", "-رتبة", "-سجل"],
    cannotUse: ["-إعداد", "-إعداد-رتب"],
    description: "صلاحيات إدارية كاملة. أعلى مستوى من المسؤولية.",
    warnings: [
      "⚠️ أنت تمثل الإدارة — تصرف بمسؤولية تامة",
      "⚠️ الحظر إجراء نهائي — تأكد من السبب",
      "⚠️ كل إجراء يصل للأونر فوراً",
      "⚠️ إساءة الصلاحيات = حظر فوري",
    ],
  },
  "👑 أونر": {
    canUse: ["جميع الأوامر"],
    cannotUse: [],
    description: "صلاحيات كاملة. أنت مسؤول عن كل شيء.",
    warnings: ["⚠️ أنت أعلى سلطة في السيرفر"],
  },
};

// ═══════════════════════════════════════════════════════════════════════════
//  Cleanup on shutdown
// ═══════════════════════════════════════════════════════════════════════════

function cleanup() {
  if (staffWatch._processed) {
    staffWatch._processed.clear();
  }
}

// Hook into process exit
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);

// ═══════════════════════════════════════════════════════════════════════════
//  Helpers
// ═══════════════════════════════════════════════════════════════════════════

function getLogChannel(guild, config) {
  const id = config.staffWatchChannelId || config.logChannelId;
  if (!id) return null;
  return guild.channels.fetch(id).catch(() => null);
}

function isValidReason(reason) {
  if (!reason || reason.trim().length < MIN_REASON_LENGTH) return false;
  const lower = reason.toLowerCase();
  return VALID_REASON_KEYWORDS.some(kw => lower.includes(kw));
}

function isAdminRole(member, rolesData) {
  const adminIds = Object.values(rolesData?.adminRoleIds || {});
  return adminIds.some(id => member.roles.cache.has(id));
}

function getStaffRoleKey(member, rolesData) {
  const adminRoleIds = rolesData?.adminRoleIds || {};
  // من الأعلى للأسفل — أعلى رتبة يملكها
  for (const key of [...ADMIN_ROLE_HIERARCHY].reverse()) {
    if (adminRoleIds[key] && member.roles.cache.has(adminRoleIds[key])) {
      return key;
    }
  }
  return null;
}

// سجل الإجراءات الإدارية
function getStaffLog()    { return readJSON("staff_log.json") || []; }
function saveStaffLog(d)  { writeJSON("staff_log.json", d); }

function addStaffLogEntry(entry) {
  const log = getStaffLog();
  log.unshift({ ...entry, timestamp: new Date().toISOString() });
  // احتفظ بآخر 500 إجراء فقط
  if (log.length > 500) log.splice(500);
  saveStaffLog(log);
}

// ═══════════════════════════════════════════════════════════════════════════
//  عقوبة الإداري المخالف
// ═══════════════════════════════════════════════════════════════════════════

async function punishStaff(guild, staffMember, reason, action, config, rolesData) {
  const results = [];

  try {
    // 1. خفض الرتبة — أزل أعلى رتبة إدارية يملكها
    const currentKey = getStaffRoleKey(staffMember, rolesData);
    if (currentKey) {
      const roleId = rolesData.adminRoleIds[currentKey];
      await staffMember.roles.remove(roleId).catch(() => {});
      results.push(`📉 تم خفض رتبة **${staffMember.user.tag}** (إزالة ${currentKey})`);
    }

    // 2. تقييد ساعة واحدة
    await staffMember.timeout(60 * 60 * 1000, `مخالفة إدارية: ${reason}`).catch(() => {});
    results.push(`⏱️ تم تقييد **${staffMember.user.tag}** لمدة ساعة`);

    // 3. إرسال DM للمخالف
    try {
      await staffMember.send(
        `🚨 **تحذير إداري — ${guild.name}**\n\n` +
        `تم رصد مخالفة في استخدام صلاحياتك.\n\n` +
        `📋 **الإجراء المخالف:** ${action}\n` +
        `📝 **السبب:** ${reason}\n\n` +
        `⚠️ تم خفض رتبتك وتقييدك لمدة ساعة.\n` +
        `تواصل مع الأونر إذا كان هذا خطأ.`
      );
    } catch {}

    // 4. إشعار الأونر
    if (config.ownerId) {
      try {
        const owner = await guild.client.users.fetch(config.ownerId);
        await owner.send(
          `🚨 **تنبيه رقابة — ${guild.name}**\n\n` +
          `الإداري **${staffMember.user.tag}** نفّذ إجراءً مخالفاً.\n\n` +
          `📋 **الإجراء:** ${action}\n` +
          `📝 **السبب:** ${reason}\n\n` +
          `✅ تم تطبيق العقوبة تلقائياً.`
        );
      } catch {}
    }
  } catch (e) {
    console.error("❌ punishStaff:", e.message);
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════
//  مراقبة Audit Log
// ═══════════════════════════════════════════════════════════════════════════

async function handleAuditLogEvent(guild, type, entry, config, rolesData) {
  if (!entry) return;

  const executor = entry.executor;
  if (!executor || executor.bot) return;

  // هل المنفذ إداري؟
  let staffMember;
  try { staffMember = await guild.members.fetch(executor.id); } catch { return; }
  if (!isAdminRole(staffMember, rolesData)) return;

  const target    = entry.target;
  const reason    = entry.reason || "";
  const reasonOk  = isValidReason(reason);
  const logCh     = await getLogChannel(guild, config);
  const actionKey = AuditLogEvent[type] || type;

  // ── KICK ──────────────────────────────────────────────────────────────
  if (type === "MemberKick") {
    addStaffLogEntry({
      type: "kick", executor: executor.tag, executorId: executor.id,
      target: target?.tag || target?.id, reason, valid: reasonOk,
    });

    if (!reasonOk) {
      // طرد بدون سبب واقعي → أزل رتبته واسكته حتى يُعالَج يدوياً
      const punishments = await punishForKick(guild, staffMember, reason, config, rolesData);
      if (logCh) await logCh.send({ embeds: [buildViolationEmbed(executor, target, "kick", reason, punishments)] });
    } else {
      if (logCh) await logCh.send({ embeds: [buildActionEmbed(executor, target, "kick", reason, "✅ سبب واقعي")] });
    }
    return;
  }

  // ── BAN ───────────────────────────────────────────────────────────────
  if (type === "MemberBanAdd") {
    addStaffLogEntry({
      type: "ban", executor: executor.tag, executorId: executor.id,
      target: target?.tag || target?.id, reason, valid: reasonOk,
    });

    if (!reasonOk) {
      const punishments = await punishStaff(guild, staffMember, reason || "بدون سبب", "حظر بدون سبب واقعي", config, rolesData);
      if (logCh) await logCh.send({ embeds: [buildViolationEmbed(executor, target, "ban", reason, punishments)] });
    } else {
      if (logCh) await logCh.send({ embeds: [buildActionEmbed(executor, target, "ban", reason, "✅ سبب واقعي")] });
    }
    return;
  }

  // ── TIMEOUT ───────────────────────────────────────────────────────────
  if (type === "MemberUpdate") {
    // نتحقق إذا كان تقييد (timeout)
    const oldTimeout = entry.changes?.find(c => c.key === "communication_disabled_until")?.old;
    const newTimeout = entry.changes?.find(c => c.key === "communication_disabled_until")?.new;
    if (!newTimeout) return; // ليس تقييد

    addStaffLogEntry({
      type: "timeout", executor: executor.tag, executorId: executor.id,
      target: target?.tag || target?.id, reason, valid: reasonOk,
    });

    if (!reasonOk) {
      const punishments = await punishStaff(guild, staffMember, reason || "بدون سبب", "تقييد بدون سبب واقعي", config, rolesData);
      if (logCh) await logCh.send({ embeds: [buildViolationEmbed(executor, target, "timeout", reason, punishments)] });
    } else {
      if (logCh) await logCh.send({ embeds: [buildActionEmbed(executor, target, "timeout", reason, "✅ سبب واقعي")] });
    }
    return;
  }

  // ── NICKNAME CHANGE ───────────────────────────────────────────────────
  if (type === "MemberNickUpdate") {
    const newNick = entry.changes?.find(c => c.key === "nick")?.new || "";

    addStaffLogEntry({
      type: "nickname", executor: executor.tag, executorId: executor.id,
      target: target?.tag || target?.id, newNick, valid: true,
    });

    // فحص الاسم الجديد بالـ detector
    if (newNick) {
      const result = analyzeMessage(newNick);
      if (result.found) {
        // اسم مسيء — أزل الاسم المستعار وعاقب الإداري
        try {
          const targetMember = await guild.members.fetch(target.id);
          await targetMember.setNickname(null, "إزالة اسم مسيء تلقائياً");
        } catch {}

        const punishments = await punishStaff(guild, staffMember, `اسم مسيء: ${newNick}`, "تغيير اسم لمحتوى مسيء", config, rolesData);
        if (logCh) await logCh.send({ embeds: [buildViolationEmbed(executor, target, "nickname", `اسم مسيء: ${newNick}`, punishments)] });
        return;
      }
    }

    if (logCh) await logCh.send({ embeds: [buildActionEmbed(executor, target, "nickname", newNick || "حذف الاسم", "✅ اسم مقبول")] });
    return;
  }
}

// ── عقوبة خاصة للـ kick — إزالة الرتبة + إسكات دائم حتى مراجعة يدوية ─────

async function punishForKick(guild, staffMember, reason, config, rolesData) {
  const results = [];

  try {
    // أزل كل الرتب الإدارية
    const adminIds = Object.values(rolesData?.adminRoleIds || {});
    for (const roleId of adminIds) {
      if (staffMember.roles.cache.has(roleId)) {
        await staffMember.roles.remove(roleId).catch(() => {});
      }
    }
    results.push(`📉 تم إزالة جميع الرتب الإدارية`);

    // إسكات حتى مراجعة يدوية (28 يوم = أقصى مدة في Discord)
    await staffMember.timeout(28 * 24 * 60 * 60 * 1000, "طرد بدون سبب — انتظار مراجعة يدوية").catch(() => {});
    results.push(`🔇 تم إسكات المستخدم حتى مراجعتك اليدوية`);

    try {
      await staffMember.send(
        `🚨 **إجراء طارئ — ${guild.name}**\n\n` +
        `استخدمت أمر الطرد بدون سبب واقعي.\n\n` +
        `❌ تم إزالة جميع رتبك الإدارية\n` +
        `🔇 تم إسكاتك حتى مراجعة الأونر\n\n` +
        `تواصل مع الإدارة للاعتراض.`
      );
    } catch {}

    if (config.ownerId) {
      try {
        const owner = await guild.client.users.fetch(config.ownerId);
        await owner.send(
          `🚨 **طرد مشبوه — ${guild.name}**\n\n` +
          `**${staffMember.user.tag}** استخدم الطرد بدون سبب واقعي.\n\n` +
          `✅ تم إزالة رتبه وإسكاته.\n` +
          `📋 **السبب المُعطى:** ${reason || "لا يوجد"}\n\n` +
          `راجع يدوياً وقرر إذا تريد رفع الإسكات.`
        );
      } catch {}
    }
  } catch (e) {
    console.error("❌ punishForKick:", e.message);
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════
//  Embed Builders
// ═══════════════════════════════════════════════════════════════════════════

function buildViolationEmbed(executor, target, type, reason, punishments) {
  const typeLabels = {
    kick:     "👢 طرد",
    ban:      "🔨 حظر",
    timeout:  "⏱️ تقييد",
    nickname: "📝 تغيير اسم",
  };

  return buildEmbed({
    color: COLORS.severe,
    title: `🚨 مخالفة إدارية — ${typeLabels[type] || type}`,
    fields: [
      { name: "🛡️ المنفذ",       value: `<@${executor.id}> (${executor.tag})`, inline: true },
      { name: "👤 الهدف",         value: target ? `<@${target.id}>` : "غير معروف", inline: true },
      { name: "📝 السبب المُعطى", value: reason || "❌ لا يوجد سبب", inline: false },
      { name: "⚖️ السبب رُفض",   value: "السبب غير واقعي أو مفقود", inline: false },
      { name: "🔨 العقوبة المُنفَّذة", value: punishments.join("\n") || "لا يوجد", inline: false },
    ],
    timestamp: true,
    footer: { text: `By ${executor.tag}` }
  });
}

function buildActionEmbed(executor, target, type, reason, status) {
  const typeLabels = {
    kick:     "👢 طرد",
    ban:      "🔨 حظر",
    timeout:  "⏱️ تقييد",
    nickname: "📝 تغيير اسم",
  };

  return buildEmbed({
    color: COLORS.success,
    title: `📋 إجراء إداري — ${typeLabels[type] || type}`,
    fields: [
      { name: "🛡️ المنفذ",  value: `<@${executor.id}> (${executor.tag})`, inline: true },
      { name: "👤 الهدف",   value: target ? `<@${target.id}>` : "غير معروف", inline: true },
      { name: "📝 السبب",   value: reason || "—", inline: false },
      { name: "✅ الحالة",  value: status, inline: false },
    ],
    timestamp: true,
    footer: { text: `By ${executor.tag}` }
  });
}

// ═══════════════════════════════════════════════════════════════════════════
//  أمر -رتبة @شخص @رتبة
// ═══════════════════════════════════════════════════════════════════════════

async function cmdGiveRole(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return true; }

  const targetUser = message.mentions.users.first();
  const role       = message.mentions.roles.first();

  if (!targetUser || !role) {
    await message.reply("ℹ️ الاستخدام: `-رتبة @شخص @رتبة`");
    return true;
  }

  const targetMember = await message.guild.members.fetch(targetUser.id).catch(() => null);
  if (!targetMember) { await message.reply("❌ العضو غير موجود."); return true; }

  // هل الرتبة إدارية؟
  const config    = getConfig();
  const rolesData = getRolesDataSafe();
  const adminIds  = Object.values(rolesData.adminRoleIds || {});
  const isAdmin   = adminIds.includes(role.id);

  // تحقق أن من يعطي الرتبة أعلى من الرتبة
  const giverKey  = getStaffRoleKey(message.member, rolesData);
  const targetKey = Object.entries(rolesData.adminRoleIds || {}).find(([, id]) => id === role.id)?.[0];
  const giverIdx  = ADMIN_ROLE_HIERARCHY.indexOf(giverKey);
  const targetIdx = ADMIN_ROLE_HIERARCHY.indexOf(targetKey);

  if (targetKey && giverIdx <= targetIdx) {
    await message.reply("⛔ لا يمكنك منح رتبة مساوية أو أعلى من رتبتك.");
    return true;
  }

  // إضافة الرتبة
  try {
    await targetMember.roles.add(role.id);
  } catch (e) {
    await message.reply(`❌ فشل إضافة الرتبة: ${e.message}`);
    return true;
  }

  // تسجيل
  addStaffLogEntry({
    type: "role_given", executor: message.author.tag, executorId: message.author.id,
    target: targetUser.tag, targetId: targetUser.id, role: role.name, roleId: role.id,
  });

  // إشعار ناجح
  const embed = buildEmbed({
    color: COLORS.success,
    title: "🎭 تم منح الرتبة",
    fields: [
      { name: "👤 العضو",    value: `<@${targetUser.id}>`, inline: true },
      { name: "🎭 الرتبة",  value: `<@&${role.id}>`,       inline: true },
      { name: "🛡️ بواسطة", value: `<@${message.author.id}>`, inline: true },
    ],
    timestamp: true,
    footer: { text: `By ${message.author.tag}` }
  });

  await message.reply({ embeds: [embed] });

  // إذا رتبة إدارية — أرسل دليل الصلاحيات
  const roleName   = role.name;
  const guideEntry = ROLE_PERMISSIONS_GUIDE[roleName];

  if (isAdmin && guideEntry) {
    try {
      const dmEmbed = buildEmbed({
        color: COLORS.roles,
        title: `🎭 تهانينا! حصلت على رتبة ${roleName}`,
        description: `**${message.guild.name}**\n\n${guideEntry.description}\n\n━━━━━━━━━━━━━━━━━━━━━━━`,
        fields: [
          {
            name: "✅ الأوامر المسموحة",
            value: guideEntry.canUse.join("  |  ") || "—",
            inline: false,
          },
          {
            name: "❌ الأوامر الممنوعة",
            value: guideEntry.cannotUse.join("  |  ") || "لا يوجد قيود",
            inline: false,
          },
          {
            name: "⚠️ التحذيرات",
            value: guideEntry.warnings.join("\n"),
            inline: false,
          },
          {
            name: "🔍 نظام الرقابة",
            value:
              "كل أمر تنفذه يُراجَع تلقائياً.\n" +
              "• الأوامر بدون سبب واقعي = خفض رتبة + تقييد\n" +
              "• الطرد بدون سبب = سحب كل الرتب + إسكات\n" +
              "• الأسماء المسيئة = عقوبة فورية\n" +
              "• كل إجراء يصل للأونر مباشرة",
            inline: false,
          },
        ],
        timestamp: true,
        footer: { text: `By ${message.author.tag}` }
      });
      await targetMember.send({ embeds: [dmEmbed] });
    } catch {}

    // إشعار الأونر
    if (config.ownerId) {
      try {
        const owner = await message.guild.client.users.fetch(config.ownerId);
        await owner.send({
          embeds: [buildEmbed({
            color: COLORS.primary,
            title: "📋 منح رتبة إدارية",
            fields: [
              { name: "👤 العضو",      value: `${targetUser.tag}`, inline: true },
              { name: "🎭 الرتبة",    value: roleName, inline: true },
              { name: "🛡️ بواسطة",   value: message.author.tag, inline: true },
            ],
            timestamp: true,
            footer: { text: `By ${message.author.tag}` }
          })]
        });
      } catch {}
    }
  }

  // لوق السيرفر
  const logCh = await getLogChannel(message.guild, config);
  if (logCh) {
    await logCh.send({
      embeds: [buildActionEmbed(message.author, targetUser, "role_given", `منح رتبة ${roleName}`, "✅ تم التنفيذ")]
    }).catch(() => {});
  }

  return true;
}

function getRolesDataSafe() {
  const raw = readJSON("roles_config.json") || {};
  return {
    activityRoleIds: raw.activityRoleIds || {},
    adminRoleIds:    raw.adminRoleIds    || {},
    groups:          raw.groups          || [],
    levelRoles:      raw.levelRoles      || {},
  };
}

// ═══════════════════════════════════════════════════════════════════════════
//  أمر -سجل-إداري
// ═══════════════════════════════════════════════════════════════════════════

async function cmdStaffLog(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return true; }

  const log     = getStaffLog();
  const args    = message.content.replace("-سجل-إداري", "").trim();
  const target  = message.mentions.users.first();

  let entries = log;
  if (target) entries = log.filter(e => e.executorId === target.id || e.targetId === target.id);

  if (!entries.length) {
    await message.reply(`📋 لا توجد سجلات${target ? ` لـ <@${target.id}>` : ""}.`);
    return true;
  }

  const lines = entries.slice(0, 15).map((e, i) => {
    const t     = new Date(e.timestamp).toLocaleString("ar-SA");
    const valid = e.valid ? "✅" : "❌";
    return `**${i+1}.** ${valid} \`${e.type}\` | ${e.executor} → ${e.target || "—"} | ${t}`;
  });

  await message.reply({
    embeds: [buildEmbed({
      color: COLORS.primary,
      title: `📋 سجل الإجراءات الإدارية${target ? ` — ${target.username}` : ""}`,
      description: lines.join("\n"),
      timestamp: true,
      footer: { text: `إجمالي: ${entries.length} إجراء` }
    })]
  });
  return true;
}

// ═══════════════════════════════════════════════════════════════════════════
//  أمر -إعداد-رقابة قناة #قناة
// ═══════════════════════════════════════════════════════════════════════════

async function cmdSetWatchChannel(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return true; }

  const channelId = message.mentions.channels.first()?.id ||
    message.content.replace("-إعداد-رقابة", "").replace("قناة", "").trim();

  if (!channelId) {
    await message.reply("ℹ️ `-إعداد-رقابة قناة #القناة`");
    return true;
  }

  const config = getConfig();
  config.staffWatchChannelId = channelId;
  saveConfig(config);
  await message.reply(`✅ قناة رقابة الإداريين: <#${channelId}>`);
  return true;
}

// ═══════════════════════════════════════════════════════════════════════════
//  Command Handler
// ═══════════════════════════════════════════════════════════════════════════

async function handleCommand(message) {
  const c = message.content.trim();

  if (c.startsWith("-رتبة"))          { await cmdGiveRole(message);       return true; }
  if (c.startsWith("-سجل-إداري"))     { await cmdStaffLog(message);       return true; }
  if (c.startsWith("-إعداد-رقابة"))   { await cmdSetWatchChannel(message); return true; }

  return false;
}

// ═══════════════════════════════════════════════════════════════════════════
//  Guild Audit Log Listener (يُستدعى من index.js)
// ═══════════════════════════════════════════════════════════════════════════

async function handleGuildAuditLog(guild, type, entry) {
  const config    = getConfig();
  const rolesData = getRolesDataSafe();
  await handleAuditLogEvent(guild, type, entry, config, rolesData);
}

module.exports = {
  handleCommand,
  handleGuildAuditLog,
  addStaffLogEntry,
  ROLE_PERMISSIONS_GUIDE,
  ADMIN_ROLE_HIERARCHY,
};
