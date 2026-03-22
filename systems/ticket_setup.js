/**
 * =============================================================================
 *  systems/ticket_setup.js — واجهة إعداد التذاكر التفاعلية
 *
 *  أمر واحد: -إعداد-تذاكر
 *  يفتح embed تفاعلي بالكامل بدون أوامر معقدة
 * =============================================================================
 */
"use strict";

const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
} = require("discord.js");

const { getConfig, saveConfig, isMod, readJSON, writeJSON, COLORS, buildEmbed } = require("../utils.js");

function getTicketData() {
  const raw = readJSON("tickets.json") || {};
  return {
    tickets:    raw.tickets    || {},
    categories: raw.categories || [],
    counter:    raw.counter    || 0,
    blacklist:  raw.blacklist  || [],
    cooldowns:  raw.cooldowns  || {},
    stats:      raw.stats      || { total: 0, closed: 0, ratings: [], avgRating: 0 },
  };
}
function saveTicketData(data) { writeJSON("tickets.json", data); }

// ═══════════════════════════════════════════════════════════════════════════
//  القائمة الرئيسية
// ═══════════════════════════════════════════════════════════════════════════

async function sendSetupMenu(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return; }

  const data   = getTicketData();
  const config = getConfig();

  const embed = buildMainEmbed(data, config, message.guild);

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("tsetup_category_add").setLabel("➕ إضافة فئة").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("tsetup_category_list").setLabel("📋 عرض الفئات").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("tsetup_category_delete").setLabel("🗑️ حذف فئة").setStyle(ButtonStyle.Danger),
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("tsetup_channels").setLabel("📌 إعداد القنوات").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("tsetup_roles").setLabel("👥 إعداد الرتب").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("tsetup_options").setLabel("⚙️ خيارات متقدمة").setStyle(ButtonStyle.Secondary),
  );

  const row3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("tsetup_panel").setLabel("🎫 إنشاء البانل هنا").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("tsetup_stats").setLabel("📊 الإحصائيات").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("tsetup_blacklist").setLabel("🚫 قائمة الحظر").setStyle(ButtonStyle.Secondary),
  );

  await message.reply({ embeds: [embed], components: [row1, row2, row3] });
}

function buildMainEmbed(data, config, guild) {
  const cats       = data?.categories || [];
  const tickets    = data?.tickets    || {};
  const stats      = data?.stats      || {};
  const open       = Object.values(tickets).filter(t => t.status === "open").length;
  const adminRoles = (config?.ticketAdminRoles || []).map(r => `<@&${r}>`).join(", ") || "❌ غير محددة";

  return buildEmbed({
    color: COLORS.primary,
    title: "🎫 إعداد نظام التذاكر",
    description: "اختر ما تريد إعداده من الأزرار أدناه",
    fields: [
      { name: "📂 الفئات",       value: cats.length ? cats.map(c => `${c.emoji} **${c.name}**`).join("\n") : "❌ لا توجد فئات", inline: true },
      { name: "📊 التذاكر",       value: `🟢 مفتوحة: **${open}**\n📦 إجمالي: **${stats.total || 0}**`, inline: true },
      { name: "👥 رتب الإدارة",   value: adminRoles, inline: false },
      { name: "📌 قناة الأرشيف", value: config?.ticketArchiveChannelId ? `<#${config.ticketArchiveChannelId}>` : "❌ غير محددة", inline: true },
      { name: "📋 قناة اللوق",   value: config?.ticketLogChannelId     ? `<#${config.ticketLogChannelId}>` : "❌ غير محددة", inline: true },
      { name: "⏰ إغلاق تلقائي", value: config?.ticketAutoCloseHours   ? `${config.ticketAutoCloseHours} ساعة` : "❌ معطّل", inline: true },
    ],
    timestamp: true,
    footer: { text: "جميع التغييرات تُحفظ فوراً" }
  });
}

// ═══════════════════════════════════════════════════════════════════════════
//  معالجة الأزرار
// ═══════════════════════════════════════════════════════════════════════════

async function handleSetupInteraction(interaction) {
  const id = interaction.customId;
  if (!id.startsWith("tsetup_")) return false;
  if (!isMod(interaction.member)) {
    await interaction.reply({ content: "⛔ للمشرفين فقط.", flags: 64 });
    return true;
  }

  // ── إضافة فئة ────────────────────────────────────────────────────────
  if (id === "tsetup_category_add") {
    const modal = new ModalBuilder()
      .setCustomId("tsetup_modal_addcat")
      .setTitle("➕ إضافة فئة جديدة")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("name").setLabel("اسم الفئة").setStyle(TextInputStyle.Short).setPlaceholder("مثال: دعم").setRequired(true).setMaxLength(30)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("emoji").setLabel("الإيموجي").setStyle(TextInputStyle.Short).setPlaceholder("مثال: 🛠️").setRequired(true).setMaxLength(10)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("description").setLabel("الوصف").setStyle(TextInputStyle.Short).setPlaceholder("مثال: مشاكل تقنية وأسئلة").setRequired(true).setMaxLength(100)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("questions").setLabel("الأسئلة (سطر لكل سؤال، أقصى 5)").setStyle(TextInputStyle.Paragraph).setPlaceholder("ما هي مشكلتك؟\nما اسم المنتج؟").setRequired(false).setMaxLength(500)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("roleId").setLabel("ID رتبة الدعم (اختياري)").setStyle(TextInputStyle.Short).setPlaceholder("123456789012345678").setRequired(false).setMaxLength(20)
        ),
      );
    await interaction.showModal(modal);
    return true;
  }

  // ── عرض الفئات ───────────────────────────────────────────────────────
  if (id === "tsetup_category_list") {
    const data = getTicketData();
    if (!data.categories.length) {
      await interaction.reply({ content: "📋 لا توجد فئات بعد. اضغط **➕ إضافة فئة** لإضافة واحدة.", flags: 64 });
      return true;
    }

    const embed = buildEmbed({
      color: 0x5865f2,
      title: "📋 الفئات الحالية",
      description: data.categories.map((c, i) =>
        `**${i + 1}.** ${c.emoji} **${c.name}**\n` +
        `📝 ${c.description}\n` +
        `👥 رتبة الدعم: ${c.supportRoleId ? `<@&${c.supportRoleId}>` : "غير محددة"}\n` +
        `❓ الأسئلة: ${c.questions?.length || 0}\n` +
        (c.questions?.length ? c.questions.map((q, qi) => `  ${qi + 1}. ${q.label}`).join("\n") : "")
      ).join("\n\n"),
      timestamp: true,
      footer: { text: "نظام التذاكر" }
    });

    await interaction.reply({ embeds: [embed], flags: 64 });
    return true;
  }

  // ── حذف فئة ──────────────────────────────────────────────────────────
  if (id === "tsetup_category_delete") {
    const data = getTicketData();
    if (!data.categories.length) {
      await interaction.reply({ content: "📋 لا توجد فئات لحذفها.", flags: 64 });
      return true;
    }

    const menu = new StringSelectMenuBuilder()
      .setCustomId("tsetup_select_deletecat")
      .setPlaceholder("اختر الفئة التي تريد حذفها")
      .addOptions(
        data.categories.map(c =>
          new StringSelectMenuOptionBuilder()
            .setLabel(`${c.name}`)
            .setEmoji(c.emoji)
            .setValue(c.id)
            .setDescription(c.description.slice(0, 50))
        )
      );

    await interaction.reply({
      content: "⚠️ اختر الفئة التي تريد حذفها:",
      components: [new ActionRowBuilder().addComponents(menu)],
      flags: 64,
    });
    return true;
  }

  // ── إعداد القنوات ─────────────────────────────────────────────────────
  if (id === "tsetup_channels") {
    const modal = new ModalBuilder()
      .setCustomId("tsetup_modal_channels")
      .setTitle("📌 إعداد القنوات")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("archive").setLabel("ID قناة الأرشيف (Transcript)").setStyle(TextInputStyle.Short).setPlaceholder("123456789012345678").setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("log").setLabel("ID قناة اللوق").setStyle(TextInputStyle.Short).setPlaceholder("123456789012345678").setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("category").setLabel("ID فئة Discord لقنوات التذاكر").setStyle(TextInputStyle.Short).setPlaceholder("123456789012345678").setRequired(false)
        ),
      );
    await interaction.showModal(modal);
    return true;
  }

  // ── إعداد الرتب ───────────────────────────────────────────────────────
  if (id === "tsetup_roles") {
    const modal = new ModalBuilder()
      .setCustomId("tsetup_modal_roles")
      .setTitle("👥 إعداد الرتب")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("adminRoles").setLabel("IDs رتب الإدارة (افصل بينها بفاصلة)").setStyle(TextInputStyle.Short).setPlaceholder("111111111,222222222,333333333").setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("ownerId").setLabel("ID الأونر (لاستقبال المنشن)").setStyle(TextInputStyle.Short).setPlaceholder("123456789012345678").setRequired(false)
        ),
      );
    await interaction.showModal(modal);
    return true;
  }

  // ── خيارات متقدمة ─────────────────────────────────────────────────────
  if (id === "tsetup_options") {
    const modal = new ModalBuilder()
      .setCustomId("tsetup_modal_options")
      .setTitle("⚙️ خيارات متقدمة")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("maxOpen")
            .setLabel("أقصى عدد تذاكر مفتوحة للمستخدم")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder("مثال: 1")
            .setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("autoClose")
            .setLabel("إغلاق تلقائي بعد كم ساعة (0 = معطّل)")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder("مثال: 24 — أو اتركه فارغاً لتعطيله")
            .setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("deleteOnHigh")
            .setLabel("حذف رسائل السباب القوية؟")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder("اكتب: نعم أو لا")
            .setRequired(false)
        ),
      );
    await interaction.showModal(modal);
    return true;
  }

  // ── إنشاء البانل ──────────────────────────────────────────────────────
  if (id === "tsetup_panel") {
    await interaction.deferReply({ flags: 64 }); // 64 = ephemeral
    try {
      const { sendPanel } = require("./tickets.js");
      const fakeMessage = {
        guild:     interaction.guild,
        channel:   interaction.channel,
        channelId: interaction.channelId,
        reply:     async (opts) => interaction.channel.send(opts),
      };
      await sendPanel(fakeMessage);
      await interaction.editReply("✅ تم إنشاء البانل!");
    } catch (e) {
      console.error("❌  sendPanel error:", e.message);
      await interaction.editReply(`❌ خطأ: ${e.message}`);
    }
    return true;
  }

  // ── الإحصائيات ────────────────────────────────────────────────────────
  if (id === "tsetup_stats") {
    const data  = getTicketData();
    const open  = Object.values(data.tickets).filter(t => t.status === "open").length;
    const stats = data.stats || {};

    const embed = buildEmbed({
      color: 0x5865f2,
      title: "📊 إحصائيات نظام التذاكر",
      fields: [
        { name: "🎫 إجمالي التذاكر",   value: String(stats.total || 0),   inline: true },
        { name: "🔒 المغلقة",           value: String(stats.closed || 0),  inline: true },
        { name: "🟢 المفتوحة حالياً",   value: String(open),               inline: true },
        { name: "⭐ متوسط التقييم",     value: stats.avgRating ? `${stats.avgRating}/5` : "لا يوجد", inline: true },
        { name: "📝 عدد التقييمات",     value: String(stats.ratings?.length || 0), inline: true },
        { name: "🚫 المحظورون",         value: String(data.blacklist?.length || 0), inline: true },
      ],
      timestamp: true,
      footer: { text: "نظام التذاكر" }
    });

    await interaction.reply({ embeds: [embed], flags: 64 });
    return true;
  }

  // ── قائمة الحظر ───────────────────────────────────────────────────────
  if (id === "tsetup_blacklist") {
    const data = getTicketData();
    const modal = new ModalBuilder()
      .setCustomId("tsetup_modal_blacklist")
      .setTitle("🚫 إدارة قائمة الحظر")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("action")
            .setLabel("الإجراء: حظر أو رفع")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder("حظر")
            .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("userId")
            .setLabel("ID المستخدم")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder("123456789012345678")
            .setRequired(true)
        ),
      );
    await interaction.showModal(modal);
    return true;
  }

  // ── Select Menu: حذف فئة ─────────────────────────────────────────────
  if (id === "tsetup_select_deletecat") {
    if (!interaction.isStringSelectMenu()) return false;
    const catId = interaction.values[0];
    const data  = getTicketData();
    const cat   = data.categories.find(c => c.id === catId);
    if (!cat) { await interaction.update({ content: "❌ الفئة غير موجودة.", components: [] }); return true; }
    data.categories = data.categories.filter(c => c.id !== catId);
    saveTicketData(data);
    await interaction.update({ content: `🗑️ تم حذف الفئة **${cat.emoji} ${cat.name}** بنجاح.`, components: [] });
    return true;
  }

  return false;
}

// ═══════════════════════════════════════════════════════════════════════════
//  معالجة Modals
// ═══════════════════════════════════════════════════════════════════════════

async function handleSetupModal(interaction) {
  const id = interaction.customId;
  if (!id.startsWith("tsetup_modal_")) return false;

  // ── إضافة فئة ────────────────────────────────────────────────────────
  if (id === "tsetup_modal_addcat") {
    const name        = interaction.fields.getTextInputValue("name").trim();
    const emoji       = interaction.fields.getTextInputValue("emoji").trim();
    const description = interaction.fields.getTextInputValue("description").trim();
    const questionsRaw = interaction.fields.getTextInputValue("questions").trim();
    const roleId      = interaction.fields.getTextInputValue("roleId").trim();

    const data = getTicketData();

    if (data.categories.find(c => c.name === name)) {
      await interaction.reply({ content: `⚠️ الفئة **${name}** موجودة بالفعل.`, flags: 64 });
      return true;
    }

    // بناء الأسئلة
    const questions = questionsRaw
      ? questionsRaw.split("\n").filter(Boolean).slice(0, 5).map((q, i) => ({
          id:       `q${i + 1}`,
          label:    q.trim().slice(0, 45),
          style:    q.length > 45 ? "paragraph" : "short",
          required: true,
        }))
      : [];

    data.categories.push({
      id:              `cat_${Date.now()}`,
      name,
      emoji,
      description,
      questions,
      supportRoleId:   roleId || null,
      discordCategoryId: null,
    });
    saveTicketData(data);

    const embed = buildEmbed({
      color: 0x57f287,
      title: "✅ تمت إضافة الفئة",
      fields: [
        { name: "الاسم",      value: `${emoji} ${name}`, inline: true },
        { name: "الوصف",      value: description, inline: true },
        { name: "الأسئلة",    value: String(questions.length), inline: true },
        { name: "رتبة الدعم", value: roleId ? `<@&${roleId}>` : "غير محددة", inline: true },
      ],
      timestamp: true,
      footer: { text: "نظام التذاكر" }
    });

    await interaction.reply({ embeds: [embed], flags: 64 });
    return true;
  }

  // ── إعداد القنوات ─────────────────────────────────────────────────────
  if (id === "tsetup_modal_channels") {
    const config  = getConfig();
    const archive = interaction.fields.getTextInputValue("archive").trim();
    const log     = interaction.fields.getTextInputValue("log").trim();
    const cat     = interaction.fields.getTextInputValue("category").trim();

    if (archive) config.ticketArchiveChannelId = archive;
    if (log)     config.ticketLogChannelId     = log;
    if (cat)     config.ticketCategoryId       = cat;
    saveConfig(config);

    const embed = buildEmbed({
      color: 0x57f287,
      title: "✅ تم حفظ إعدادات القنوات",
      fields: [
        { name: "📦 الأرشيف", value: archive ? `<#${archive}>` : "لم يتغير", inline: true },
        { name: "📋 اللوق",   value: log     ? `<#${log}>` : "لم يتغير",   inline: true },
        { name: "📁 الفئة",   value: cat     ? `\`${cat}\`` : "لم يتغير",  inline: true },
      ],
      timestamp: true,
      footer: { text: "نظام التذاكر" }
    });

    await interaction.reply({ embeds: [embed], flags: 64 });
    return true;
  }

  // ── إعداد الرتب ───────────────────────────────────────────────────────
  if (id === "tsetup_modal_roles") {
    const config      = getConfig();
    const adminRolesRaw = interaction.fields.getTextInputValue("adminRoles").trim();
    const ownerId     = interaction.fields.getTextInputValue("ownerId").trim();

    if (adminRolesRaw) {
      config.ticketAdminRoles = adminRolesRaw.split(",").map(r => r.trim()).filter(Boolean);
    }
    if (ownerId) config.ownerId = ownerId;
    saveConfig(config);

    const embed = buildEmbed({
      color: 0x57f287,
      title: "✅ تم حفظ إعدادات الرتب",
      fields: [
        { name: "👥 رتب الإدارة", value: config.ticketAdminRoles?.map(r => `<@&${r}>`).join(", ") || "لا يوجد", inline: false },
        { name: "👑 الأونر",      value: ownerId ? `<@${ownerId}>` : "لم يتغير", inline: true },
      ],
      timestamp: true,
      footer: { text: "نظام التذاكر" }
    });

    await interaction.reply({ embeds: [embed], flags: 64 });
    return true;
  }

  // ── خيارات متقدمة ─────────────────────────────────────────────────────
  if (id === "tsetup_modal_options") {
    const config      = getConfig();
    const maxOpen     = interaction.fields.getTextInputValue("maxOpen").trim();
    const autoClose   = interaction.fields.getTextInputValue("autoClose").trim();
    const deleteOnHigh = interaction.fields.getTextInputValue("deleteOnHigh").trim();

    if (maxOpen)     config.ticketMaxOpen          = parseInt(maxOpen) || 1;
    if (autoClose)   config.ticketAutoCloseHours   = parseInt(autoClose) || 0;
    if (deleteOnHigh) config.deleteOnHighSeverity  = deleteOnHigh === "نعم";
    saveConfig(config);

    const embed = buildEmbed({
      color: 0x57f287,
      title: "✅ تم حفظ الخيارات المتقدمة",
      fields: [
        { name: "🎫 أقصى تذاكر",      value: String(config.ticketMaxOpen), inline: true },
        { name: "⏰ إغلاق تلقائي",     value: config.ticketAutoCloseHours ? `${config.ticketAutoCloseHours} ساعة` : "معطّل", inline: true },
        { name: "🗑️ حذف السباب",       value: config.deleteOnHighSeverity ? "✅ مفعّل" : "❌ معطّل", inline: true },
      ],
      timestamp: true,
      footer: { text: "نظام التذاكر" }
    });

    await interaction.reply({ embeds: [embed], flags: 64 });
    return true;
  }

  // ── إدارة الحظر ───────────────────────────────────────────────────────
  if (id === "tsetup_modal_blacklist") {
    const action = interaction.fields.getTextInputValue("action").trim();
    const userId = interaction.fields.getTextInputValue("userId").trim();
    const data   = getTicketData();

    if (action === "حظر") {
      if (!data.blacklist.includes(userId)) data.blacklist.push(userId);
      saveTicketData(data);
      await interaction.reply({ content: `🚫 تم حظر <@${userId}> من فتح التذاكر.`, flags: 64 });
    } else if (action === "رفع") {
      data.blacklist = data.blacklist.filter(id => id !== userId);
      saveTicketData(data);
      await interaction.reply({ content: `✅ تم رفع الحظر عن <@${userId}>.`, flags: 64 });
    } else {
      await interaction.reply({ content: "⚠️ اكتب **حظر** أو **رفع** فقط.", flags: 64 });
    }
    return true;
  }

  return false;
}

// ═══════════════════════════════════════════════════════════════════════════
//  نقطة الدخول
// ═══════════════════════════════════════════════════════════════════════════

async function handleCommand(message) {
  const content = message.content.trim();
  if (content === "-إعداد-تذاكر" || content === "-اعداد-تذاكر") {
    await sendSetupMenu(message);
    return true;
  }
  return false;
}

async function handleInteraction(interaction) {
  if (interaction.isButton() || interaction.isStringSelectMenu()) {
    return await handleSetupInteraction(interaction);
  }
  if (interaction.isModalSubmit()) {
    return await handleSetupModal(interaction);
  }
  return false;
}

module.exports = { handleCommand, handleInteraction };
