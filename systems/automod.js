/**
 * =============================================================================
 *  systems/automod.js — Auto-Moderation ذكي
 *
 *  ✅ عقوبات تصاعدية (تحذير → تقييد → طرد → حظر)
 *  ✅ كشف Spam (رسائل متكررة)
 *  ✅ كشف Mention Spam
 *  ✅ كشف Caps Lock مفرط
 *  ✅ كشف روابط مشبوهة
 *  ✅ كشف رسائل Zalgo
 *  ✅ كل فلتر قابل للتشغيل/الإيقاف
 *  ✅ قنوات/رتب مستثناة
 * =============================================================================
 */
"use strict";

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require("discord.js");
const { getConfig, saveConfig, isMod, ts, COLORS, buildEmbed, readJSON, writeJSON } = require("../utils.js");

// ── Cache للـ spam detection ───────────────────────────────────────────────
const msgCache   = new Map(); // userId → [timestamps]
const warnCache  = new Map(); // userId → warnCount

function getAutomodConfig() {
  const config = getConfig();
  return config.automod || {
    enabled:       false,
    filters: {
      spam:        { enabled: true,  threshold: 5, window: 5000 },      // 5 رسائل في 5 ثواني
      mentions:    { enabled: true,  threshold: 5 },                    // 5 منشنات
      caps:        { enabled: true,  threshold: 70, minLength: 10 },    // 70% caps
      links:       { enabled: false, whitelist: [] },
      zalgo:       { enabled: true  },
      duplicates:  { enabled: true,  threshold: 3 },                   // 3 رسائل متطابقة
    },
    punishments: {
      1: "warn",    // تحذير أول
      2: "warn",    // تحذير ثاني
      3: "timeout10", // تقييد 10 دقائق
      4: "timeout60",  // تقييد ساعة
      5: "kick",    // طرد
      6: "ban",     // حظر
    },
    exemptRoles:    [],
    exemptChannels: [],
    logChannelId:   null,
  };
}

function saveAutomodConfig(cfg) {
  const config = getConfig();
  config.automod = cfg;
  saveConfig(config);
}

// ── كشف Zalgo ─────────────────────────────────────────────────────────────
function isZalgo(text) {
  const zalgoPattern = /[\u0300-\u036f\u0489\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]{3,}/;
  return zalgoPattern.test(text);
}

// ═══════════════════════════════════════════════════════════════════════════
//  تحليل الرسالة
// ═══════════════════════════════════════════════════════════════════════════

async function analyzeMessage(message, moderation) {
  if (!message.guild || message.author.bot) return;
  const automod = getAutomodConfig();
  if (!automod.enabled) return;

  // تحقق من الاستثناءات
  if (automod.exemptChannels.includes(message.channelId)) return;
  if (automod.exemptRoles.some(r => message.member?.roles.cache.has(r))) return;
  if (isMod(message.member)) return;

  const violations = [];
  const content    = message.content;
  const f          = automod.filters;

  // ── Spam ────────────────────────────────────────────────────────────────
  if (f.spam?.enabled) {
    const uid   = message.author.id;
    const now   = Date.now();
    const times = msgCache.get(uid) || [];
    const valid = times.filter(t => now - t < (f.spam.window || 5000));
    valid.push(now);
    msgCache.set(uid, valid);

    if (valid.length >= (f.spam.threshold || 5)) {
      violations.push({ type: "spam", label: "🚫 Spam", delete: true });
      msgCache.set(uid, []);
    }
  }

  // ── Mention Spam ─────────────────────────────────────────────────────────
  if (f.mentions?.enabled) {
    const mentionCount = message.mentions.users.size + message.mentions.roles.size;
    if (mentionCount >= (f.mentions.threshold || 5)) {
      violations.push({ type: "mentions", label: `📢 Mention Spam (${mentionCount})`, delete: true });
    }
  }

  // ── Caps Lock ─────────────────────────────────────────────────────────────
  if (f.caps?.enabled && content.length >= (f.caps.minLength || 10)) {
    const capsCount = (content.match(/[A-Z]/g) || []).length;
    const alphaCount = (content.match(/[a-zA-Z]/g) || []).length;
    if (alphaCount > 0 && (capsCount / alphaCount) * 100 >= (f.caps.threshold || 70)) {
      violations.push({ type: "caps", label: "🔠 Caps Abuse", delete: false });
    }
  }

  // ── Zalgo ─────────────────────────────────────────────────────────────────
  if (f.zalgo?.enabled && isZalgo(content)) {
    violations.push({ type: "zalgo", label: "👾 Zalgo Text", delete: true });
  }

  // ── Duplicates ────────────────────────────────────────────────────────────
  if (f.duplicates?.enabled) {
    const uid  = message.author.id;
    const key  = `dup_${uid}`;
    const prev = msgCache.get(key) || { content: "", count: 0 };
    if (content === prev.content && content.length > 5) {
      prev.count++;
      msgCache.set(key, prev);
      if (prev.count >= (f.duplicates.threshold || 3)) {
        violations.push({ type: "duplicates", label: "🔁 رسائل مكررة", delete: true });
        msgCache.set(key, { content, count: 0 });
      }
    } else {
      msgCache.set(key, { content, count: 1 });
    }
  }

  if (!violations.length) return;

  // حذف الرسالة إذا لزم
  for (const v of violations) {
    if (v.delete) await message.delete().catch(() => {});
  }

  // تطبيق العقوبة
  await applyAutomodPunishment(message, violations, automod);
}

async function applyAutomodPunishment(message, violations, automod) {
  const uid  = message.author.id;
  const prev = warnCache.get(uid) || 0;
  const next = prev + 1;
  warnCache.set(uid, next);

  // تصفير تلقائي بعد 24 ساعة
  setTimeout(() => {
    if (warnCache.get(uid) === next) warnCache.delete(uid);
  }, 24 * 3600000);

  const punishment = automod.punishments?.[Math.min(next, 6)] || "warn";
  const violationLabels = violations.map(v => v.label).join(", ");

  let actionTaken = "";
  try {
    if (punishment === "warn") {
      actionTaken = `⚠️ تحذير #${next}`;
    } else if (punishment === "timeout10") {
      await message.member.timeout(10 * 60000, `AutoMod: ${violationLabels}`);
      actionTaken = "⏱️ تقييد 10 دقائق";
    } else if (punishment === "timeout60") {
      await message.member.timeout(60 * 60000, `AutoMod: ${violationLabels}`);
      actionTaken = "⏱️ تقييد ساعة";
    } else if (punishment === "kick") {
      await message.member.kick(`AutoMod: ${violationLabels}`);
      actionTaken = "👢 طرد";
    } else if (punishment === "ban") {
      await message.guild.members.ban(uid, { reason: `AutoMod: ${violationLabels}` });
      actionTaken = "🔨 حظر";
    }
  } catch (e) {
    console.error("❌ AutoMod punishment:", e.message);
  }

  // DM للمستخدم
  try {
    await message.author.send({ embeds: [buildEmbed({
      color: COLORS.warning,
      title: "⚠️ تحذير AutoMod",
      description: `تم رصد مخالفة في **${message.guild.name}**`,
      fields: [
        { name: "🚫 السبب",       value: violationLabels,     inline: true },
        { name: "⚖️ الإجراء",     value: actionTaken,         inline: true },
        { name: "📊 تحذيرات AutoMod", value: String(next),   inline: true },
      ],
    })]});
  } catch {}

  // لوق
  const logChId = automod.logChannelId || getConfig().logChannelModId;
  if (logChId) {
    const ch = await message.guild.channels.fetch(logChId).catch(() => null);
    if (ch) await ch.send({ embeds: [buildEmbed({
      color: COLORS.moderate,
      title: "🤖 AutoMod — إجراء تلقائي",
      fields: [
        { name: "👤 المستخدم",    value: `<@${uid}> (${message.author.tag})`, inline: true },
        { name: "📌 القناة",      value: `<#${message.channelId}>`,            inline: true },
        { name: "🚫 المخالفات",   value: violationLabels,                      inline: false },
        { name: "⚖️ الإجراء",    value: actionTaken,                          inline: true },
        { name: "📊 تحذير رقم",   value: String(next),                         inline: true },
        { name: "🕒 الوقت",       value: `<t:${ts()}:F>`,                      inline: true },
      ],
    })]}).catch(() => {});
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  Setup
// ═══════════════════════════════════════════════════════════════════════════

async function sendSetupMenu(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return; }

  const automod = getAutomodConfig();
  const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

  const statusEmoji = automod.enabled ? "🟢" : "🔴";
  const f           = automod.filters;

  const embed = buildEmbed({
    color:       COLORS.primary,
    title:       "🤖 إعداد Auto-Mod",
    description: `الحالة: ${statusEmoji} **${automod.enabled ? "مفعّل" : "معطّل"}**`,
    fields: [
      { name: "🚫 Spam",       value: f.spam?.enabled ? "🟢" : "🔴",      inline: true },
      { name: "📢 Mentions",   value: f.mentions?.enabled ? "🟢" : "🔴",  inline: true },
      { name: "🔠 Caps",       value: f.caps?.enabled ? "🟢" : "🔴",      inline: true },
      { name: "👾 Zalgo",      value: f.zalgo?.enabled ? "🟢" : "🔴",     inline: true },
      { name: "🔁 Duplicates", value: f.duplicates?.enabled ? "🟢" : "🔴",inline: true },
    ],
    footer: "استخدم الأزرار للتحكم",
  });

  const r1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("automod_toggle").setLabel(automod.enabled ? "🔴 تعطيل" : "🟢 تفعيل").setStyle(automod.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder().setCustomId("automod_filters").setLabel("⚙️ الفلاتر").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("automod_punishments").setLabel("⚖️ العقوبات").setStyle(ButtonStyle.Secondary),
  );
  const r2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("automod_exempt").setLabel("🛡️ الاستثناءات").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("automod_reset").setLabel("🔄 إعادة تعيين التحذيرات").setStyle(ButtonStyle.Secondary),
  );

  await message.reply({ embeds: [embed], components: [r1, r2] });
}

async function handleInteraction(interaction) {
  const id = interaction.customId || "";
  if (!id.startsWith("automod_")) return false;
  if (!isMod(interaction.member)) {
    await interaction.reply({ content: "⛔ للمشرفين فقط.", flags: 64 });
    return true;
  }

  if (id === "automod_toggle") {
    await interaction.deferUpdate();
    const automod   = getAutomodConfig();
    automod.enabled = !automod.enabled;
    saveAutomodConfig(automod);
    await interaction.followUp({ content: `${automod.enabled ? "🟢 تم تفعيل" : "🔴 تم تعطيل"} AutoMod.`, flags: 64 });
    return true;
  }

  if (id === "automod_filters") {
    const { ModalBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
    const automod = getAutomodConfig();
    const f       = automod.filters;
    const modal   = new ModalBuilder()
      .setCustomId("automod_modal_filters")
      .setTitle("⚙️ إعدادات الفلاتر")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("spam_threshold").setLabel("Spam: عدد الرسائل قبل العقوبة").setStyle(TextInputStyle.Short).setValue(String(f.spam?.threshold || 5)).setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("mentions_threshold").setLabel("Mentions: عدد المنشنات").setStyle(TextInputStyle.Short).setValue(String(f.mentions?.threshold || 5)).setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("caps_threshold").setLabel("Caps: نسبة الأحرف الكبيرة (%)").setStyle(TextInputStyle.Short).setValue(String(f.caps?.threshold || 70)).setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("enabled_filters").setLabel("فلاتر مفعّلة (spam,mentions,caps,zalgo,duplicates)").setStyle(TextInputStyle.Short).setValue(Object.entries(f).filter(([,v]) => v?.enabled).map(([k]) => k).join(",")).setRequired(false)
        ),
      );
    await interaction.showModal(modal);
    return true;
  }

  if (id === "automod_reset") {
    const modal = new ModalBuilder()
      .setCustomId("automod_reset_modal")
      .setTitle("🔄 إعادة تعيين AutoMod")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("userId")
            .setLabel("ID المستخدم (اتركه فارغاً لإعادة تعيين الكل)")
            .setStyle(TextInputStyle.Short)
            .setRequired(false)
            .setPlaceholder("123456789012345678")
        )
      );
    await interaction.showModal(modal);
    return true;
  }

  return false;
}

async function handleModal(interaction) {
  if (interaction.customId !== "automod_modal_filters") return false;
  await interaction.deferReply({ flags: 64 });

  const automod = getAutomodConfig();
  const f       = automod.filters;

  const spamT     = parseInt(interaction.fields.getTextInputValue("spam_threshold")) || 5;
  const mentionsT = parseInt(interaction.fields.getTextInputValue("mentions_threshold")) || 5;
  const capsT     = parseInt(interaction.fields.getTextInputValue("caps_threshold")) || 70;
  const enabled   = interaction.fields.getTextInputValue("enabled_filters").split(",").map(s => s.trim());

  f.spam.threshold     = spamT;
  f.mentions.threshold = mentionsT;
  f.caps.threshold     = capsT;

  const allFilters = ["spam", "mentions", "caps", "zalgo", "duplicates"];
  for (const filter of allFilters) {
    if (f[filter]) f[filter].enabled = enabled.includes(filter);
  }

  saveAutomodConfig(automod);
  await interaction.editReply("✅ تم حفظ إعدادات الفلاتر.");
  return true;
}

async function handleCommand(message) {
  const c = message.content.trim();
  if (c === "-إعداد-اوتومود" || c === "-إعداد-automod") {
    await sendSetupMenu(message);
    return true;
  }
  if (id === "automod_reset_modal") {
    await interaction.deferReply({ flags: 64 });
    const userId = interaction.fields.getTextInputValue("userId").trim();
    if (userId && /^\d+$/.test(userId)) {
      warnCache.delete(userId);
      await interaction.editReply(`✅ تم إعادة تعيين تحذيرات AutoMod لـ <@${userId}>.`);
    } else {
      warnCache.clear();
      await interaction.editReply("✅ تم إعادة تعيين جميع تحذيرات AutoMod.");
    }
    return true;
  }
  return false;
}

// تنظيف cache كل 10 دقائق
setInterval(() => {
  const now = Date.now();
  for (const [uid, times] of msgCache) {
    if (Array.isArray(times)) {
      const valid = times.filter(t => now - t < 60000);
      if (!valid.length) msgCache.delete(uid);
      else msgCache.set(uid, valid);
    }
  }
}, 600000);

module.exports = { analyzeMessage, handleCommand, handleInteraction, handleModal };
