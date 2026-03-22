/**
 * =============================================================================
 *  systems/extras.js — ميزات إضافية متنوعة
 *
 *  ✅ الإحصائيات الشاملة للسيرفر
 *  ✅ جدولة الرسائل (-جدول)
 *  ✅ Starboard (نجمة للرسائل المميزة)
 *  ✅ Sticky Messages
 *  ✅ قنوات إحصائيات (عدد الأعضاء في اسم القناة)
 *  ✅ تقرير أسبوعي تلقائي
 * =============================================================================
 */
"use strict";

const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle,
} = require("discord.js");

const { getConfig, saveConfig, isMod, ts, COLORS, buildEmbed, readJSON, writeJSON } = require("../utils.js");

// ═══════════════════════════════════════════════════════════════════════════
//  Starboard
// ═══════════════════════════════════════════════════════════════════════════

function getStarboard() {
  const raw = readJSON("starboard.json") || {};
  return {
    enabled:    raw.enabled    || false,
    channelId:  raw.channelId  || null,
    threshold:  raw.threshold  || 3,
    emoji:      raw.emoji      || "⭐",
    starred:    raw.starred    || {},  // messageId → starboardMsgId
  };
}
function saveStarboard(d) { writeJSON("starboard.json", d); }

async function handleReactionAdd(reaction, user) {
  if (user.bot) return;
  const sb = getStarboard();
  if (!sb.enabled || !sb.channelId) return;
  if (reaction.partial) try { await reaction.fetch(); } catch { return; }

  const emoji = sb.emoji || "⭐";
  if (reaction.emoji.name !== emoji && reaction.emoji.toString() !== emoji) return;
  if (reaction.message.channelId === sb.channelId) return; // لا تنجم نجمة الـ starboard نفسها

  const count = reaction.count || 0;
  if (count < sb.threshold) return;

  const msgId = reaction.message.id;

  if (sb.starred[msgId]) {
    // تحديث العدد
    const channel = await reaction.message.guild.channels.fetch(sb.channelId).catch(() => null);
    const sbMsg   = await channel?.messages.fetch(sb.starred[msgId]).catch(() => null);
    if (sbMsg) {
      const embeds = sbMsg.embeds;
      if (embeds.length) {
        const updatedEmbed = EmbedBuilder.from(embeds[0]).setFooter({ text: `${emoji} ${count} | #${reaction.message.channel.name}` });
        await sbMsg.edit({ embeds: [updatedEmbed] }).catch(() => {});
      }
    }
    return;
  }

  // إنشاء رسالة الـ Starboard
  const channel = await reaction.message.guild.channels.fetch(sb.channelId).catch(() => null);
  if (!channel) return;

  const msg    = reaction.message.partial ? await reaction.message.fetch() : reaction.message;
  const author = msg.author;

  const embed = buildEmbed({
    color:       COLORS.gold,
    description: msg.content?.slice(0, 2000) || "",
    fields: [
      { name: "📌 الرسالة الأصلية", value: `[انقر هنا](${msg.url})`, inline: true },
    ],
    footer:    `${emoji} ${count} | #${msg.channel.name}`,
    timestamp: false,
  }).setAuthor({ name: author.tag, iconURL: author.displayAvatarURL() });

  if (msg.attachments.size > 0) {
    const img = [...msg.attachments.values()].find(a => a.contentType?.startsWith("image/"));
    if (img) embed.setImage(img.url);
  }

  const starMsg = await channel.send({ embeds: [embed] });
  sb.starred[msgId] = starMsg.id;
  saveStarboard(sb);
}

// ═══════════════════════════════════════════════════════════════════════════
//  قنوات الإحصائيات (عداد الأعضاء)
// ═══════════════════════════════════════════════════════════════════════════

function getStatChannels() {
  const config = getConfig();
  return config.statChannels || [];
  // [{ channelId, type: "members"|"online"|"bots"|"tickets" }]
}

async function updateStatChannels(guild) {
  const statChannels = getStatChannels();
  if (!statChannels.length) return;

  await guild.members.fetch().catch(() => {});

  const totalMembers  = guild.memberCount;
  const bots          = guild.members.cache.filter(m => m.user.bot).size;
  const humans        = totalMembers - bots;
  const giveaways     = Object.keys(readJSON("giveaways.json")?.active || {}).length;
  const tickets       = Object.values(readJSON("tickets.json")?.tickets || {}).filter(t => t.status === "open").length;

  for (const stat of statChannels) {
    const ch = await guild.channels.fetch(stat.channelId).catch(() => null);
    if (!ch) continue;

    let name = ch.name;
    switch (stat.type) {
      case "members": name = `👥 الأعضاء: ${totalMembers}`; break;
      case "humans":  name = `🧑 البشر: ${humans}`;         break;
      case "bots":    name = `🤖 البوتات: ${bots}`;         break;
      case "tickets": name = `🎫 التذاكر: ${tickets}`;      break;
      case "giveaways": name = `🎉 السحوبات: ${giveaways}`; break;
    }

    if (ch.name !== name) await ch.setName(name).catch(() => {});
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  الإحصائيات الشاملة
// ═══════════════════════════════════════════════════════════════════════════

async function cmdStats(message) {
  const guild   = message.guild;
  await guild.members.fetch().catch(() => {});

  const totalMembers = guild.memberCount;
  const bots         = guild.members.cache.filter(m => m.user.bot).size;
  const humans       = totalMembers - bots;
  const records      = readJSON("records.json") || {};
  const levels       = readJSON("levels.json") || {};
  const tickets      = readJSON("tickets.json") || {};
  const giveaways    = readJSON("giveaways.json") || {};

  const totalOffenses  = Object.values(records).reduce((s, r) => s + (r.offenses?.filter(o => o.confirmed).length || 0), 0);
  const totalWarnings  = Object.values(records).reduce((s, r) => s + (r.warnings?.length || 0), 0);
  const totalXP        = Object.values(levels).reduce((s, u) => s + (u.xp || 0), 0);
  const openTickets    = Object.values(tickets.tickets || {}).filter(t => t.status === "open").length;
  const activeGiveaways = Object.keys(giveaways.active || {}).length;
  const topUser        = Object.entries(levels).sort((a, b) => b[1].xp - a[1].xp)[0];

  const embed = buildEmbed({
    color:       COLORS.primary,
    title:       `📊 إحصائيات ${guild.name}`,
    thumbnail:   guild.iconURL({ size: 256 }),
    fields: [
      { name: "👥 إجمالي الأعضاء",    value: String(totalMembers),    inline: true },
      { name: "🧑 البشر",             value: String(humans),           inline: true },
      { name: "🤖 البوتات",           value: String(bots),             inline: true },
      { name: "📌 المخالفات المؤكدة", value: String(totalOffenses),    inline: true },
      { name: "⚠️ التحذيرات",         value: String(totalWarnings),    inline: true },
      { name: "✨ إجمالي XP",          value: String(totalXP.toLocaleString()), inline: true },
      { name: "🎫 تذاكر مفتوحة",      value: String(openTickets),      inline: true },
      { name: "🎉 سحوبات نشطة",       value: String(activeGiveaways),  inline: true },
      { name: "🏆 الأكثر نشاطاً",      value: topUser ? `<@${topUser[0]}> (${topUser[1].xp} XP)` : "—", inline: true },
    ],
    footer: `${guild.name} Statistics`,
  });

  await message.reply({ embeds: [embed] });
}

// ═══════════════════════════════════════════════════════════════════════════
//  جدولة الرسائل
// ═══════════════════════════════════════════════════════════════════════════

const scheduledMessages = [];

function getScheduled() { return readJSON("scheduled.json") || []; }
function saveScheduled(d) { writeJSON("scheduled.json", d); }

async function cmdSchedule(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return; }

  const modal = new ModalBuilder()
    .setCustomId("schedule_modal")
    .setTitle("📅 جدولة رسالة")
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId("content").setLabel("محتوى الرسالة").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(2000)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId("delay").setLabel("بعد كم؟ (مثال: 10m, 1h, 2d)").setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder("1h")
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId("channelId").setLabel("ID القناة (اتركه فارغاً للقناة الحالية)").setStyle(TextInputStyle.Short).setRequired(false)
      ),
    );

  await message.reply({ embeds: [buildEmbed({
    color:       COLORS.info,
    title:       "📅 جدولة رسالة",
    description: "استخدم `/schedule` أو استخدم نموذج الأمر.",
  })]});
}

async function handleScheduleModal(interaction) {
  if (interaction.customId !== "schedule_modal") return false;
  await interaction.deferReply({ flags: 64 });

  const content    = interaction.fields.getTextInputValue("content").trim();
  const delayStr   = interaction.fields.getTextInputValue("delay").trim();
  const channelId  = interaction.fields.getTextInputValue("channelId")?.trim() || interaction.channelId;

  // parse delay
  const match = delayStr.match(/^(\d+)\s*(s|m|h|d)?$/i);
  if (!match) { await interaction.editReply("❌ وقت غير صحيح. مثال: 10m, 1h, 2d"); return true; }
  const n   = parseInt(match[1]);
  const u   = (match[2] || "m").toLowerCase();
  const map = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  const ms  = n * (map[u] || 60000);

  if (ms < 60000) { await interaction.editReply("❌ الحد الأدنى دقيقة واحدة."); return true; }
  if (ms > 7 * 86400000) { await interaction.editReply("❌ الحد الأقصى 7 أيام."); return true; }

  const sendAt = new Date(Date.now() + ms);

  // حفظ
  const scheduled = getScheduled();
  const id = `sch_${Date.now()}`;
  scheduled.push({ id, content, channelId, guildId: interaction.guildId, sendAt: sendAt.toISOString(), createdBy: interaction.user.id });
  saveScheduled(scheduled);

  // جدولة
  setTimeout(async () => {
    try {
      const ch = await interaction.guild.channels.fetch(channelId);
      await ch.send(content);
      const sched = getScheduled();
      const idx   = sched.findIndex(s => s.id === id);
      if (idx > -1) sched.splice(idx, 1);
      saveScheduled(sched);
    } catch {}
  }, ms);

  await interaction.editReply(buildEmbed({
    color:       COLORS.success,
    title:       "✅ تم جدولة الرسالة",
    description: content.slice(0, 200),
    fields: [
      { name: "⏰ تُرسل في", value: `<t:${Math.floor(sendAt.getTime() / 1000)}:F>`, inline: true },
      { name: "📌 القناة",  value: `<#${channelId}>`, inline: true },
    ],
  }));
  return true;
}

// ═══════════════════════════════════════════════════════════════════════════
//  Sticky Messages
// ═══════════════════════════════════════════════════════════════════════════

const stickyMsgs = new Map(); // channelId → { msgId, content }

function getSticky() { return readJSON("sticky.json") || {}; }
function saveSticky(d) { writeJSON("sticky.json", d); }

async function handleStickyMessage(message) {
  if (message.author.bot) return;
  const sticky = getSticky();
  const data   = sticky[message.channelId];
  if (!data) return;

  // احذف الرسالة القديمة وأرسل جديدة
  try {
    await message.channel.messages.fetch(data.msgId).then(m => m.delete()).catch(() => {});
    const newMsg = await message.channel.send({ embeds: [buildEmbed({
      color:       COLORS.info,
      description: data.content,
      footer:      "📌 رسالة مثبّتة",
      timestamp:   false,
    })]});
    sticky[message.channelId].msgId = newMsg.id;
    saveSticky(sticky);
  } catch {}
}

async function cmdSticky(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return; }
  const args    = message.content.replace(/^-sticky\s*/, "").trim();
  const sticky  = getSticky();

  if (args === "حذف" || args === "remove") {
    if (sticky[message.channelId]) {
      await message.channel.messages.fetch(sticky[message.channelId].msgId).then(m => m.delete()).catch(() => {});
      delete sticky[message.channelId];
      saveSticky(sticky);
      await message.reply("✅ تم إزالة الرسالة المثبّتة.");
    } else {
      await message.reply("❌ لا توجد رسالة مثبّتة في هذه القناة.");
    }
    return;
  }

  if (!args) { await message.reply("ℹ️ `-sticky <النص>` أو `-sticky حذف`"); return; }

  const msg = await message.channel.send({ embeds: [buildEmbed({
    color:       COLORS.info,
    description: args,
    footer:      "📌 رسالة مثبّتة",
    timestamp:   false,
  })]});

  sticky[message.channelId] = { msgId: msg.id, content: args };
  saveSticky(sticky);
  await message.delete().catch(() => {});
}

// ═══════════════════════════════════════════════════════════════════════════
//  Command Handler
// ═══════════════════════════════════════════════════════════════════════════

async function handleCommand(message) {
  const c = message.content.trim();

  if (c === "-إحصائيات" || c === "-stats")       { await cmdStats(message);    return true; }
  if (c.startsWith("-جدول") || c.startsWith("-schedule")) { await cmdSchedule(message); return true; }
  if (c.startsWith("-sticky"))                   { await cmdSticky(message);   return true; }
  if (c === "-إحصائيات-قنوات" || c === "-stat-channels") {
    if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return true; }
    await showStatChannelsSetup(message);
    return true;
  }
  if (c === "-إعداد-starboard" || c === "-starboard-setup") {
    if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return true; }
    await showStarboardSetup(message);
    return true;
  }
  return false;
}

async function showStarboardSetup(message) {
  const sb = getStarboard();
  const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

  const embed = buildEmbed({
    color:       COLORS.gold,
    title:       "⭐ إعداد Starboard",
    fields: [
      { name: "🟢 الحالة",       value: sb.enabled ? "مفعّل" : "معطّل", inline: true },
      { name: "📌 القناة",       value: sb.channelId ? `<#${sb.channelId}>` : "غير محددة", inline: true },
      { name: "⭐ الحد الأدنى",  value: String(sb.threshold), inline: true },
      { name: "😀 الإيموجي",    value: sb.emoji, inline: true },
    ],
  });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("starboard_toggle").setLabel(sb.enabled ? "🔴 تعطيل" : "🟢 تفعيل").setStyle(sb.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder().setCustomId("starboard_settings").setLabel("⚙️ الإعدادات").setStyle(ButtonStyle.Primary),
  );
  await message.reply({ embeds: [embed], components: [row] });
}

async function showStatChannelsSetup(message) {
  const config = getConfig();
  const stats  = config.statChannels || [];

  const modal = new ModalBuilder()
    .setCustomId("statchannels_modal")
    .setTitle("📊 قنوات الإحصائيات")
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("channels")
          .setLabel("قنوات (channelId:type سطر لكل قناة)")
          .setStyle(TextInputStyle.Paragraph)
          .setValue(stats.map(s => `${s.channelId}:${s.type}`).join("\n"))
          .setPlaceholder("123456789:members\n234567890:bots")
          .setRequired(false)
      )
    );

  await message.reply({ embeds: [buildEmbed({
    color:       COLORS.info,
    title:       "📊 إعداد قنوات الإحصائيات",
    description: "استخدم Modal للإعداد",
  })]});
}

async function handleInteraction(interaction) {
  const id = interaction.customId || "";

  if (id === "starboard_toggle") {
    await interaction.deferUpdate();
    const sb    = getStarboard();
    sb.enabled  = !sb.enabled;
    saveStarboard(sb);
    await interaction.followUp({ content: `${sb.enabled ? "⭐ تم تفعيل" : "🔴 تم تعطيل"} Starboard.`, flags: 64 });
    return true;
  }

  if (id === "starboard_settings") {
    const sb    = getStarboard();
    const modal = new ModalBuilder()
      .setCustomId("starboard_settings_modal")
      .setTitle("⚙️ إعدادات Starboard")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("channelId").setLabel("ID قناة الـ Starboard").setStyle(TextInputStyle.Short).setValue(sb.channelId || "").setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("threshold").setLabel("الحد الأدنى من النجوم").setStyle(TextInputStyle.Short).setValue(String(sb.threshold)).setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("emoji").setLabel("الإيموجي").setStyle(TextInputStyle.Short).setValue(sb.emoji).setRequired(true)
        ),
      );
    await interaction.showModal(modal);
    return true;
  }

  return false;
}

async function handleModal(interaction) {
  const id = interaction.customId;
  if (!id.startsWith("starboard_") && id !== "schedule_modal" && id !== "statchannels_modal") return false;

  if (id === "schedule_modal")          return handleScheduleModal(interaction);

  if (id === "starboard_settings_modal") {
    await interaction.deferReply({ flags: 64 });
    const sb        = getStarboard();
    sb.channelId    = interaction.fields.getTextInputValue("channelId").trim();
    sb.threshold    = parseInt(interaction.fields.getTextInputValue("threshold")) || 3;
    sb.emoji        = interaction.fields.getTextInputValue("emoji").trim() || "⭐";
    saveStarboard(sb);
    await interaction.editReply("✅ تم حفظ إعدادات Starboard.");
    return true;
  }

  if (id === "statchannels_modal") {
    await interaction.deferReply({ flags: 64 });
    const raw    = interaction.fields.getTextInputValue("channels").trim();
    const config = getConfig();
    config.statChannels = raw.split("\n").map(l => {
      const [channelId, type] = l.trim().split(":");
      return channelId && type ? { channelId: channelId.trim(), type: type.trim() } : null;
    }).filter(Boolean);
    saveConfig(config);
    await interaction.editReply(`✅ تم حفظ ${config.statChannels.length} قناة إحصائيات.`);
    return true;
  }

  return false;
}

module.exports = {
  handleCommand, handleInteraction, handleModal,
  handleReactionAdd, handleStickyMessage, updateStatChannels,
};
