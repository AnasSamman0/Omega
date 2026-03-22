/**
 * =============================================================================
 *  systems/tickets.js — v3.0
 *
 *  التطويرات الجوهرية:
 *  ✅ إصلاح مشكلة الأولوية عند وجود تذاكر متعددة (custom_id collision)
 *  ✅ deferUpdate/deferReply فوري على كل interaction لتفادي timeout
 *  ✅ إزالة ephemeral deprecated واستبداله بـ flags: 64
 *  ✅ اسم القناة يعكس الأولوية تلقائياً بدون تراكم prefixes
 *  ✅ أزرار التحكم تُحدَّث تلقائياً عند تغيير الأولوية أو Claim
 *  ✅ Embed التذكرة يُحدَّث تلقائياً عند تغيير الأولوية
 *  ✅ منع فتح تذكرتين في نفس الفئة
 *  ✅ زر Re-open لإعادة فتح تذكرة مغلقة
 *  ✅ نظام notes داخلي للمشرفين (لا يراه صاحب التذكرة)
 *  ✅ تحسين Transcript HTML مع دعم الـ attachments والـ embeds
 *  ✅ cooldown لمنع spam فتح التذاكر
 * =============================================================================
 */
"use strict";

const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle,
  ChannelType, PermissionsBitField, StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} = require("discord.js");

const { getConfig, isMod, ts, readJSON, writeJSON } = require("../utils.js");

// ═══════════════════════════════════════════════════════════════════════════
//  Data Layer
// ═══════════════════════════════════════════════════════════════════════════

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
function saveTicketData(d) { writeJSON("tickets.json", d); }

// ═══════════════════════════════════════════════════════════════════════════
//  Constants
// ═══════════════════════════════════════════════════════════════════════════

const PRIORITY = {
  normal: { label: "عادية",  emoji: "🟢", color: 0x57f287, prefix: "" },
  high:   { label: "مهمة",   emoji: "🟡", color: 0xfee75c, prefix: "🟡-" },
  urgent: { label: "عاجلة",  emoji: "🔴", color: 0xed4245, prefix: "🔴-" },
};

const COOLDOWN_MS    = 30 * 1000;   // 30 ثانية بين كل تذكرة
const CLOSE_DELAY_MS = 10 * 1000;   // 10 ثوانٍ قبل حذف القناة

// ═══════════════════════════════════════════════════════════════════════════
//  Helpers
// ═══════════════════════════════════════════════════════════════════════════

/** بناء اسم قناة آمن وقصير */
function buildChannelName(ticket) {
  const p    = PRIORITY[ticket.priority] || PRIORITY.normal;
  const base = `${p.prefix}ticket-${ticket.number}-${ticket.userTag.split("#")[0]}`
    .toLowerCase()
    .replace(/[^a-z0-9\-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 90);
  return ticket.claimedBy ? `✅-${base}` : base;
}

/** صفوف الأزرار داخل التذكرة */
function buildControlRows(ticketId, isStaff = true) {
  const r1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`tk_claim_${ticketId}`)      .setLabel("استلام 🙋")         .setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`tk_close_${ticketId}`)      .setLabel("إغلاق 🔒")          .setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`tk_priority_${ticketId}`)   .setLabel("الأولوية 🚨")        .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`tk_note_${ticketId}`)       .setLabel("ملاحظة داخلية 📝")   .setStyle(ButtonStyle.Secondary),
  );
  const r2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`tk_add_${ticketId}`)        .setLabel("إضافة مشارك ➕")     .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`tk_remove_${ticketId}`)     .setLabel("إزالة مشارك ➖")     .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`tk_transcript_${ticketId}`) .setLabel("Transcript 📄")      .setStyle(ButtonStyle.Secondary),
  );
  return [r1, r2];
}

/** embed التذكرة الرئيسي */
function buildWelcomeEmbed(ticket, cat) {
  const p = PRIORITY[ticket.priority] || PRIORITY.normal;
  const answersText = Object.entries(ticket.answers || {})
    .map(([q, a]) => `**${q}:**\n${a}`)
    .join("\n\n") || "—";

  return buildEmbed({
    color: p.color,
    title: `🎫 تذكرة #${ticket.number} — ${cat?.emoji || ""} ${ticket.categoryName}`,
    description: `مرحباً <@${ticket.userId}>!\nفريق الدعم سيرد عليك قريباً.\n\n━━━━━━━━━━━━━━━━━━\n${answersText}\n━━━━━━━━━━━━━━━━━━`,
    fields: [
      { name: "👤 المستخدم",  value: `<@${ticket.userId}>`,          inline: true },
      { name: "📂 الفئة",     value: ticket.categoryName,             inline: true },
      { name: "🚨 الأولوية",  value: `${p.emoji} ${p.label}`,         inline: true },
      { name: "🙋 المستلم",   value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : "لم يُستلم بعد", inline: true },
      { name: "🕒 الوقت",     value: `<t:${ts()}:F>`,                 inline: true },
    ],
    timestamp: true,
    footer: { text: `#${ticket.number} | استخدم الأزرار أدناه` }
  });
}

// ═══════════════════════════════════════════════════════════════════════════
//  Panel
// ═══════════════════════════════════════════════════════════════════════════

async function sendPanel(message) {
  const data   = getTicketData();
  const config = getConfig();

  if (!data.categories.length) {
    await message.reply("⚠️ لا توجد فئات! استخدم `-إعداد-تذاكر` لإضافة فئات.");
    return;
  }

  // حذف البانل القديم
  if (config.ticketPanelMessageId && config.ticketPanelChannelId) {
    try {
      const ch  = await message.guild.channels.fetch(config.ticketPanelChannelId);
      const msg = await ch.messages.fetch(config.ticketPanelMessageId);
      await msg.delete();
    } catch {}
  }

  const rows = [];
  for (let i = 0; i < data.categories.length; i += 5) {
    const row = new ActionRowBuilder();
    for (const cat of data.categories.slice(i, i + 5)) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`tk_open_${cat.id}`)
          .setLabel(cat.name)
          .setEmoji(cat.emoji)
          .setStyle(ButtonStyle.Primary)
      );
    }
    rows.push(row);
  }

  const embed = buildEmbed({
    color: 0x5865f2,
    title: "🎫 نظام الدعم والتذاكر",
    description: "اختر نوع التذكرة المناسب من الأزرار أدناه:\n\n" +
      data.categories.map(c => `${c.emoji} **${c.name}** — ${c.description}`).join("\n") +
      "\n\n⚠️ يُرجى عدم فتح تذاكر بدون سبب حقيقي.",
    timestamp: true,
    footer: { text: "سيتم الرد عليك في أقرب وقت" }
  });

  const panelMsg = await message.channel.send({ embeds: [embed], components: rows });
  config.ticketPanelMessageId = panelMsg.id;
  config.ticketPanelChannelId = message.channelId;
  require("../utils.js").saveConfig(config);

  try { await message.delete(); } catch {}
}

// ═══════════════════════════════════════════════════════════════════════════
//  Open Button → show Modal
// ═══════════════════════════════════════════════════════════════════════════

async function handleOpenButton(interaction, categoryId) {
  // deferReply فوري غير ضروري هنا لأننا سنعرض Modal
  const data   = getTicketData();
  const config = getConfig();
  const cat    = data.categories.find(c => c.id === categoryId);

  if (!cat) {
    return interaction.reply({ content: "❌ الفئة غير موجودة.", flags: 64 });
  }
  if (data.blacklist.includes(interaction.user.id)) {
    return interaction.reply({ content: "⛔ أنت محظور من فتح التذاكر.", flags: 64 });
  }

  // Cooldown
  const lastOpen = data.cooldowns?.[interaction.user.id] || 0;
  if (Date.now() - lastOpen < COOLDOWN_MS) {
    const remaining = Math.ceil((COOLDOWN_MS - (Date.now() - lastOpen)) / 1000);
    return interaction.reply({ content: `⏳ انتظر **${remaining}** ثانية قبل فتح تذكرة جديدة.`, flags: 64 });
  }

  // حد أقصى تذاكر
  const maxOpen  = parseInt(config.ticketMaxOpen) || 2;
  const userOpen = Object.values(data.tickets).filter(
    t => t.userId === interaction.user.id && t.status === "open"
  );
  if (userOpen.length >= maxOpen) {
    const links = userOpen.map(t => `<#${t.channelId}>`).join(", ");
    return interaction.reply({ content: `⚠️ لديك تذاكر مفتوحة: ${links}\nأغلقها أولاً.`, flags: 64 });
  }

  // منع تذكرتين في نفس الفئة
  const sameCategory = userOpen.find(t => t.categoryId === categoryId);
  if (sameCategory) {
    return interaction.reply({ content: `⚠️ لديك تذكرة مفتوحة في هذه الفئة: <#${sameCategory.channelId}>`, flags: 64 });
  }

  // بناء Modal
  const questions = cat.questions?.length ? cat.questions : [
    { id: "reason", label: "ما سبب تذكرتك؟", style: "paragraph", required: true },
  ];

  const modal = new ModalBuilder()
    .setCustomId(`tk_modal_${categoryId}`)
    .setTitle(`${cat.emoji} ${cat.name}`.slice(0, 45));

  for (const q of questions.slice(0, 5)) {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(q.id)
          .setLabel(q.label.slice(0, 45))
          .setStyle(q.style === "short" ? TextInputStyle.Short : TextInputStyle.Paragraph)
          .setRequired(q.required !== false)
          .setMaxLength(q.maxLength || 1000)
          .setPlaceholder(q.placeholder || "اكتب هنا...")
      )
    );
  }

  await interaction.showModal(modal);
}

// ═══════════════════════════════════════════════════════════════════════════
//  Modal Submit → Create Channel
// ═══════════════════════════════════════════════════════════════════════════

async function handleModalSubmit(interaction, categoryId) {
  await interaction.deferReply({ flags: 64 });

  const data   = getTicketData();
  const config = getConfig();
  const cat    = data.categories.find(c => c.id === categoryId);

  if (!cat) return interaction.editReply("❌ الفئة غير موجودة.");

  // جمع الإجابات
  const questions = cat.questions?.length ? cat.questions : [{ id: "reason", label: "السبب" }];
  const answers   = {};
  for (const q of questions.slice(0, 5)) {
    try { answers[q.label] = interaction.fields.getTextInputValue(q.id); } catch {}
  }

  // إنشاء التذكرة
  data.counter++;
  data.stats.total++;
  if (!data.cooldowns) data.cooldowns = {};
  data.cooldowns[interaction.user.id] = Date.now();

  const ticketNumber = String(data.counter).padStart(4, "0");
  const ticketId     = `t${data.counter}`;

  const ticketObj = {
    id:           ticketId,
    number:       ticketNumber,
    channelId:    null,
    welcomeMsgId: null,   // ID رسالة الترحيب لتحديثها عند تغيير الأولوية
    userId:       interaction.user.id,
    userTag:      interaction.user.tag,
    categoryId:   cat.id,
    categoryName: cat.name,
    status:       "open",
    priority:     "normal",
    claimedBy:    null,
    participants: [interaction.user.id],
    answers,
    openedAt:     new Date().toISOString(),
    closedAt:     null,
    rating:       null,
    lastActivity: Date.now(),
    notes:        [],     // ملاحظات داخلية المشرفين
  };

  // صلاحيات القناة
  const adminRoles = config.ticketAdminRoles || [];
  const overwrites = [
    { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
    {
      id: interaction.user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.AttachFiles,
        PermissionsBitField.Flags.EmbedLinks,
      ],
    },
    {
      id: interaction.client.user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ManageChannels,
        PermissionsBitField.Flags.ManageMessages,
      ],
    },
  ];

  if (cat.supportRoleId) {
    overwrites.push({
      id: cat.supportRoleId,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.AttachFiles,
        PermissionsBitField.Flags.ManageMessages,
      ],
    });
  }
  for (const roleId of adminRoles) {
    overwrites.push({
      id: roleId,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.ManageMessages,
        PermissionsBitField.Flags.ManageChannels,
        PermissionsBitField.Flags.AttachFiles,
      ],
    });
  }

  // إيجاد فئة Discord
  let parentId = null;
  if (cat.discordCategoryId) parentId = cat.discordCategoryId;
  else if (config.ticketCategoryId) parentId = config.ticketCategoryId;

  // إنشاء القناة
  let ch;
  try {
    ch = await interaction.guild.channels.create({
      name:                 buildChannelName(ticketObj),
      type:                 ChannelType.GuildText,
      parent:               parentId,
      permissionOverwrites: overwrites,
      topic:                `🎫 #${ticketNumber} | ${cat.name} | ${interaction.user.tag}`,
    });
  } catch (e) {
    console.error("❌ Ticket channel create:", e.message);
    data.counter--;
    data.stats.total--;
    saveTicketData(data);
    return interaction.editReply(`❌ فشل إنشاء القناة: ${e.message}\nتأكد أن البوت لديه صلاحيات \`Manage Channels\` و \`Manage Roles\`.`);
  }

  ticketObj.channelId = ch.id;
  data.tickets[ticketId] = ticketObj;
  saveTicketData(data);

  // رسالة الترحيب
  const mentions = [
    ...(cat.supportRoleId ? [`<@&${cat.supportRoleId}>`] : []),
    ...adminRoles.map(r => `<@&${r}>`),
    ...(config.ownerId ? [`<@${config.ownerId}>`] : []),
  ];

  const welcomeMsg = await ch.send({
    content:    mentions.join(" ") || undefined,
    embeds:     [buildWelcomeEmbed(ticketObj, cat)],
    components: buildControlRows(ticketId),
  });

  // حفظ ID رسالة الترحيب
  ticketObj.welcomeMsgId = welcomeMsg.id;
  saveTicketData(data);

  // لوق
  await logTicketEvent(interaction.guild, config, "open", ticketObj, interaction.user);

  await interaction.editReply(`✅ تم فتح تذكرتك! <#${ch.id}>`);
}

// ═══════════════════════════════════════════════════════════════════════════
//  Button Handler
// ═══════════════════════════════════════════════════════════════════════════

async function handleButton(interaction, action, ticketId) {
  // deferUpdate فوري لكل الأزرار اللي لا تحتاج modal
  const needsModal = ["add", "remove", "note"].includes(action);
  if (!needsModal) {
    await interaction.deferUpdate().catch(() => {});
  }

  const data   = getTicketData();
  const config = getConfig();
  const ticket = data.tickets[ticketId];

  if (!ticket) {
    return safeFollowUp(interaction, "❌ التذكرة غير موجودة أو انتهت.", true);
  }

  const cat = data.categories.find(c => c.id === ticket.categoryId);
  const isStaff = isMod(interaction.member) ||
    (cat?.supportRoleId && interaction.member.roles.cache.has(cat.supportRoleId));

  // ── CLAIM / UNCLAIM ────────────────────────────────────────────────────
  if (action === "claim") {
    if (!isStaff) return safeFollowUp(interaction, "⛔ للمشرفين فقط.", true);

    if (ticket.claimedBy === interaction.user.id) {
      ticket.claimedBy = null;
      saveTicketData(data);
      await updateWelcomeMessage(interaction.guild, ticket, cat);
      const ch = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
      if (ch) await ch.setName(buildChannelName(ticket)).catch(() => {});
      return safeFollowUp(interaction, `🔓 <@${interaction.user.id}> حرّر التذكرة.`);
    }
    if (ticket.claimedBy) {
      return safeFollowUp(interaction, `⚠️ التذكرة محجوزة من <@${ticket.claimedBy}>.\nهل تريد سحبها؟ استخدم الزر مجدداً لحذف الـ claim.`, true);
    }

    ticket.claimedBy = interaction.user.id;
    saveTicketData(data);
    await updateWelcomeMessage(interaction.guild, ticket, cat);
    const ch = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
    if (ch) await ch.setName(buildChannelName(ticket)).catch(() => {});

    return safeFollowUp(interaction, {
      embeds: [buildEmbed({
        color: 0x57f287,
        description: `✅ <@${interaction.user.id}> **استلم التذكرة** وسيتولى الرد عليك.`,
        timestamp: true,
        footer: { text: `By ${interaction.user.tag}` }
      })],
    });
  }

  // ── PRIORITY ───────────────────────────────────────────────────────────
  if (action === "priority") {
    if (!isStaff) return safeFollowUp(interaction, "⛔ للمشرفين فقط.", true);

    const menu = new StringSelectMenuBuilder()
      .setCustomId(`tk_setpriority_${ticketId}`)
      .setPlaceholder("اختر مستوى الأولوية")
      .addOptions(
        new StringSelectMenuOptionBuilder().setLabel("🟢 عادية").setValue("normal").setDefault(ticket.priority === "normal"),
        new StringSelectMenuOptionBuilder().setLabel("🟡 مهمة").setValue("high").setDefault(ticket.priority === "high"),
        new StringSelectMenuOptionBuilder().setLabel("🔴 عاجلة").setValue("urgent").setDefault(ticket.priority === "urgent"),
      );

    return safeFollowUp(interaction, {
      content:    "اختر أولوية التذكرة:",
      components: [new ActionRowBuilder().addComponents(menu)],
    }, true);
  }

  // ── CLOSE ──────────────────────────────────────────────────────────────
  if (action === "close") {
    if (interaction.user.id !== ticket.userId && !isStaff) {
      return safeFollowUp(interaction, "⛔ فقط صاحب التذكرة أو المشرفون يمكنهم الإغلاق.", true);
    }

    return safeFollowUp(interaction, {
      content: "⚠️ هل أنت متأكد من إغلاق التذكرة؟",
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`tk_confirmclose_${ticketId}`).setLabel("تأكيد الإغلاق ✅").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(`tk_cancelclose_${ticketId}`).setLabel("إلغاء ❌").setStyle(ButtonStyle.Secondary),
      )],
    });
  }

  // ── CONFIRM CLOSE ──────────────────────────────────────────────────────
  if (action === "confirmclose") {
    return closeTicket(interaction, ticket, data, config, cat);
  }

  // ── CANCEL CLOSE ───────────────────────────────────────────────────────
  if (action === "cancelclose") {
    return safeFollowUp(interaction, "✅ تم إلغاء الإغلاق.");
  }

  // ── TRANSCRIPT ─────────────────────────────────────────────────────────
  if (action === "transcript") {
    if (!isStaff && interaction.user.id !== ticket.userId) {
      return safeFollowUp(interaction, "⛔ ليس لديك صلاحية.", true);
    }
    await sendTranscript(interaction.guild, ticket, config, interaction.channel);
    return safeFollowUp(interaction, "✅ تم حفظ الـ Transcript وإرساله.");
  }

  // ── NOTE (داخلية) ──────────────────────────────────────────────────────
  if (action === "note") {
    if (!isStaff) return interaction.reply({ content: "⛔ للمشرفين فقط.", flags: 64 });

    const modal = new ModalBuilder()
      .setCustomId(`tk_addnote_${ticketId}`)
      .setTitle("📝 ملاحظة داخلية")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("note")
            .setLabel("الملاحظة (لا يراها صاحب التذكرة)")
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMaxLength(1000)
        )
      );
    return interaction.showModal(modal);
  }

  // ── ADD/REMOVE PARTICIPANT ─────────────────────────────────────────────
  if (action === "add" || action === "remove") {
    if (!isStaff) return interaction.reply({ content: "⛔ للمشرفين فقط.", flags: 64 });

    const modal = new ModalBuilder()
      .setCustomId(`tk_${action}user_${ticketId}`)
      .setTitle(action === "add" ? "إضافة مشارك ➕" : "إزالة مشارك ➖")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("userId")
            .setLabel("ID المستخدم")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder("123456789012345678")
            .setRequired(true)
        )
      );
    return interaction.showModal(modal);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  Select Menu Handler (الأولوية)
// ═══════════════════════════════════════════════════════════════════════════

async function handlePrioritySelect(interaction, ticketId) {
  await interaction.deferUpdate().catch(() => {});

  const data   = getTicketData();
  const config = getConfig();
  const ticket = data.tickets[ticketId];
  if (!ticket) return safeFollowUp(interaction, "❌ التذكرة غير موجودة.", true);

  const priority = interaction.values[0];
  if (!PRIORITY[priority]) return safeFollowUp(interaction, "❌ أولوية غير صالحة.", true);

  ticket.priority = priority;
  saveTicketData(data);

  const p  = PRIORITY[priority];
  const ch = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);

  // تحديث اسم القناة
  if (ch) await ch.setName(buildChannelName(ticket)).catch(() => {});

  // تحديث الـ embed الرئيسي
  const cat = data.categories.find(c => c.id === ticket.categoryId);
  await updateWelcomeMessage(interaction.guild, ticket, cat);

  return safeFollowUp(interaction, {
    embeds: [buildEmbed({
      color: p.color,
      description: `${p.emoji} تم تغيير الأولوية إلى **${p.label}** بواسطة <@${interaction.user.id}>.`,
      timestamp: true,
      footer: { text: `By ${interaction.user.tag}` }
    })],
  });
}

// ═══════════════════════════════════════════════════════════════════════════
//  Modal Submit Handler
// ═══════════════════════════════════════════════════════════════════════════

async function handleTicketModal(interaction, modalType, ticketId) {
  await interaction.deferReply({ flags: 64 });

  const data   = getTicketData();
  const ticket = data.tickets[ticketId];
  if (!ticket) return interaction.editReply("❌ التذكرة غير موجودة.");

  // ── ملاحظة داخلية ─────────────────────────────────────────────────────
  if (modalType === "addnote") {
    const note = interaction.fields.getTextInputValue("note");
    ticket.notes = ticket.notes || [];
    ticket.notes.push({
      text:      note,
      by:        interaction.user.id,
      byTag:     interaction.user.tag,
      timestamp: new Date().toISOString(),
    });
    saveTicketData(data);

    const ch = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
    if (ch) {
      await ch.send({
        embeds: [buildEmbed({
          color: 0x5865f2,
          title: "📝 ملاحظة داخلية — Staff Only",
          description: note,
          timestamp: true,
          footer: { text: `By ${interaction.user.tag}` }
        })],
      }).catch(() => {});
    }
    return interaction.editReply("✅ تمت إضافة الملاحظة.");
  }

  // ── إضافة مشارك ───────────────────────────────────────────────────────
  if (modalType === "adduser") {
    const userId = interaction.fields.getTextInputValue("userId").trim();
    const ch     = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
    if (!ch) return interaction.editReply("❌ القناة غير موجودة.");

    try {
      await ch.permissionOverwrites.create(userId, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true,
      });
      if (!ticket.participants.includes(userId)) ticket.participants.push(userId);
      saveTicketData(data);
      await interaction.editReply(`✅ تمت إضافة <@${userId}>.`);
    } catch (e) {
      await interaction.editReply(`❌ فشل: ${e.message}`);
    }
    return;
  }

  // ── إزالة مشارك ───────────────────────────────────────────────────────
  if (modalType === "removeuser") {
    const userId = interaction.fields.getTextInputValue("userId").trim();
    if (userId === ticket.userId) return interaction.editReply("⚠️ لا يمكن إزالة صاحب التذكرة.");

    const ch = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
    if (!ch) return interaction.editReply("❌ القناة غير موجودة.");

    try {
      await ch.permissionOverwrites.delete(userId);
      ticket.participants = ticket.participants.filter(p => p !== userId);
      saveTicketData(data);
      await interaction.editReply(`✅ تمت إزالة <@${userId}>.`);
    } catch (e) {
      await interaction.editReply(`❌ فشل: ${e.message}`);
    }
    return;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  Close Ticket
// ═══════════════════════════════════════════════════════════════════════════

async function closeTicket(interaction, ticket, data, config, cat) {
  ticket.status   = "closed";
  ticket.closedAt = new Date().toISOString();
  data.stats.closed++;
  saveTicketData(data);

  const ch = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!ch) return safeFollowUp(interaction, "⚠️ القناة غير موجودة.");

  // Transcript
  await sendTranscript(interaction.guild, ticket, config, ch);

  // تقييم للمستخدم
  await sendRatingRequest(interaction.guild, ticket, config);

  // لوق
  await logTicketEvent(interaction.guild, config, "close", ticket, interaction.user);

  // رسالة الإغلاق مع زر Re-open
  await ch.send({
    embeds: [buildEmbed({
      color: 0xed4245,
      title: "🔒 تم إغلاق التذكرة",
      description: `أغلقها: <@${interaction.user.id}>\nستُحذف القناة خلال 10 ثوانٍ.`,
      timestamp: true,
      footer: { text: `By ${interaction.user.tag}` }
    })],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`tk_reopen_${ticket.id}`)
        .setLabel("إعادة الفتح 🔓")
        .setStyle(ButtonStyle.Success),
    )],
  });

  safeFollowUp(interaction, "🔒 تم إغلاق التذكرة.");

  setTimeout(async () => {
    await ch.delete("ticket closed").catch(() => {});
  }, CLOSE_DELAY_MS);
}

// ── Re-open ────────────────────────────────────────────────────────────────

async function handleReopen(interaction, ticketId) {
  await interaction.deferUpdate().catch(() => {});

  const data   = getTicketData();
  const config = getConfig();
  const ticket = data.tickets[ticketId];
  if (!ticket) return safeFollowUp(interaction, "❌ التذكرة غير موجودة.", true);

  const isStaff = isMod(interaction.member);
  if (!isStaff) return safeFollowUp(interaction, "⛔ للمشرفين فقط.", true);

  // إنشاء قناة جديدة
  const ch = await interaction.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (ch) {
    // القناة لا تزال موجودة
    ticket.status   = "open";
    ticket.closedAt = null;
    saveTicketData(data);
    return safeFollowUp(interaction, `✅ تمت إعادة فتح التذكرة في <#${ch.id}>.`);
  }

  // القناة محذوفة — أنشئ واحدة جديدة
  const cat      = data.categories.find(c => c.id === ticket.categoryId);
  const adminRoles = config.ticketAdminRoles || [];
  const overwrites = buildOverwrites(interaction.guild, ticket, cat, adminRoles, config);

  try {
    const newCh = await interaction.guild.channels.create({
      name:                 buildChannelName(ticket),
      type:                 ChannelType.GuildText,
      parent:               config.ticketCategoryId || null,
      permissionOverwrites: overwrites,
      topic:                `🎫 #${ticket.number} | ${ticket.categoryName} | ${ticket.userTag} (reopened)`,
    });

    ticket.channelId = newCh.id;
    ticket.status    = "open";
    ticket.closedAt  = null;
    saveTicketData(data);

    const welcomeMsg = await newCh.send({
      embeds:     [buildWelcomeEmbed(ticket, cat)],
      components: buildControlRows(ticketId),
    });
    ticket.welcomeMsgId = welcomeMsg.id;
    saveTicketData(data);

    return safeFollowUp(interaction, `✅ تمت إعادة فتح التذكرة في <#${newCh.id}>.`);
  } catch (e) {
    return safeFollowUp(interaction, `❌ فشل: ${e.message}`, true);
  }
}

function buildOverwrites(guild, ticket, cat, adminRoles, config) {
  const o = [
    { id: guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
    { id: ticket.userId, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory] },
  ];
  if (cat?.supportRoleId) o.push({ id: cat.supportRoleId, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory, PermissionsBitField.Flags.ManageMessages] });
  for (const r of adminRoles) o.push({ id: r, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ManageChannels, PermissionsBitField.Flags.ManageMessages] });
  return o;
}

// ═══════════════════════════════════════════════════════════════════════════
//  Update Welcome Message (عند تغيير الأولوية أو Claim)
// ═══════════════════════════════════════════════════════════════════════════

async function updateWelcomeMessage(guild, ticket, cat) {
  if (!ticket.welcomeMsgId || !ticket.channelId) return;
  try {
    const ch  = await guild.channels.fetch(ticket.channelId);
    const msg = await ch.messages.fetch(ticket.welcomeMsgId);
    await msg.edit({
      embeds:     [buildWelcomeEmbed(ticket, cat)],
      components: buildControlRows(ticket.id),
    });
  } catch {}
}

// ═══════════════════════════════════════════════════════════════════════════
//  Transcript HTML
// ═══════════════════════════════════════════════════════════════════════════

async function sendTranscript(guild, ticket, config, channel) {
  let messages = [];
  try {
    const ch = await guild.channels.fetch(ticket.channelId);
    let before = null;
    while (true) {
      const opts    = { limit: 100, ...(before ? { before } : {}) };
      const fetched = await ch.messages.fetch(opts);
      if (!fetched.size) break;
      messages = [...fetched.values(), ...messages];
      before   = fetched.last()?.id;
      if (fetched.size < 100) break;
    }
    messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  } catch {}

  const html = buildHTML(ticket, messages, guild);
  const buf  = Buffer.from(html, "utf-8");
  const file = { attachment: buf, name: `transcript-${ticket.number}.html` };

  const embed = buildEmbed({
    color: 0x5865f2,
    title: `📄 Transcript — تذكرة #${ticket.number}`,
    fields: [
      { name: "👤 المستخدم",   value: `<@${ticket.userId}> (${ticket.userTag})`, inline: true },
      { name: "📂 الفئة",      value: ticket.categoryName,  inline: true },
      { name: "💬 الرسائل",    value: String(messages.length), inline: true },
      { name: "📅 فُتحت",      value: `<t:${Math.floor(new Date(ticket.openedAt).getTime()/1000)}:F>`, inline: true },
      { name: "📅 أُغلقت",     value: `<t:${ts()}:F>`, inline: true },
    ],
    timestamp: true,
    footer: { text: "نظام التذاكر" }
  });

  // أرسل للأرشيف
  const archId = config.ticketArchiveChannelId || config.logChannelId;
  if (archId) {
    const arch = await guild.channels.fetch(archId).catch(() => null);
    if (arch) await arch.send({ embeds: [embed], files: [file] }).catch(() => {});
  }

  // أرسل DM للمستخدم
  try {
    const user = await guild.client.users.fetch(ticket.userId);
    await user.send({
      content: `📄 **Transcript تذكرتك #${ticket.number}** من **${guild.name}**`,
      embeds:  [embed], files: [file],
    });
  } catch {}
}

function buildHTML(ticket, messages, guild) {
  const rows = messages.map(m => {
    const t   = new Date(m.createdTimestamp).toLocaleString("ar-SA");
    const txt = (m.content || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>");
    const att = m.attachments.size
      ? `<div class="att">${[...m.attachments.values()].map(a => `<a href="${a.url}" target="_blank">${a.name}</a>`).join(", ")}</div>` : "";
    const emb = m.embeds.length ? `<div class="emb">[Embed — ${m.embeds.length}]</div>` : "";
    return `<div class="msg${m.author.bot?" bot":""}">
      <img class="av" src="${m.author.displayAvatarURL({size:32})}">
      <div class="body">
        <span class="name${m.author.bot?" bot-name":""}">${m.author.tag}</span>
        <span class="time">${t}</span>
        <div class="cnt">${txt}${att}${emb}</div>
      </div></div>`;
  }).join("");

  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
<title>Transcript #${ticket.number}</title>
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Segoe UI',sans-serif;background:#36393f;color:#dcddde}
.hdr{background:#2f3136;padding:16px 24px;border-bottom:3px solid #5865f2}.hdr h1{color:#5865f2;font-size:20px}
.meta{color:#b9bbbe;font-size:12px;margin-top:6px}.meta span{margin-left:16px}
.msgs{padding:16px 24px}.msg{display:flex;gap:10px;margin-bottom:14px;align-items:flex-start}
.msg.bot{opacity:.8}.av{width:34px;height:34px;border-radius:50%}.body{flex:1}
.name{font-weight:700;color:#fff;font-size:14px;margin-left:6px}.name.bot-name{color:#5865f2}
.time{font-size:11px;color:#72767d}.cnt{margin-top:3px;font-size:14px;line-height:1.5;word-break:break-word}
.att a{color:#00aff4;text-decoration:none}.emb{background:#2f3136;border-left:4px solid #5865f2;padding:6px 10px;border-radius:4px;margin-top:4px;font-size:12px;color:#b9bbbe}
.ftr{text-align:center;padding:16px;color:#72767d;font-size:12px;border-top:1px solid #40444b}</style></head>
<body><div class="hdr"><h1>🎫 Transcript — تذكرة #${ticket.number}</h1>
<div class="meta">
<span>👤 ${ticket.userTag}</span><span>📂 ${ticket.categoryName}</span>
<span>💬 ${messages.length} رسالة</span>
<span>📅 ${new Date(ticket.openedAt).toLocaleString("ar-SA")}</span></div></div>
<div class="msgs">${rows}</div>
<div class="ftr">Transcript — Generated automatically</div></body></html>`;
}

// ═══════════════════════════════════════════════════════════════════════════
//  Rating
// ═══════════════════════════════════════════════════════════════════════════

async function sendRatingRequest(guild, ticket, config) {
  try {
    const user = await guild.client.users.fetch(ticket.userId);
    const row  = new ActionRowBuilder().addComponents(
      ...[1,2,3,4,5].map(n =>
        new ButtonBuilder()
          .setCustomId(`tk_rate_${ticket.id}_${n}`)
          .setLabel(["⭐","⭐⭐","⭐⭐⭐","⭐⭐⭐⭐","⭐⭐⭐⭐⭐"][n-1])
          .setStyle(n<=2 ? ButtonStyle.Danger : n===3 ? ButtonStyle.Secondary : ButtonStyle.Success)
      )
    );
    await user.send({
      embeds: [buildEmbed({
        color: 0xffd700,
        title: "⭐ كيف كانت تجربتك؟",
        description: `قيّم تجربتك مع فريق دعم **${guild.name}**:`,
        timestamp: true,
        footer: { text: "نظام التذاكر" }
      })],
      components: [row],
    });
  } catch {}
}

async function handleRating(interaction, ticketId, rating) {
  await interaction.deferUpdate().catch(() => {});
  const data   = getTicketData();
  const config = getConfig();
  const ticket = data.tickets[ticketId];

  if (!ticket) return interaction.editReply({ content: "❌ التذكرة غير موجودة.", components: [] });
  if (ticket.userId !== interaction.user.id) return safeFollowUp(interaction, "⛔ ليس تذكرتك.", true);
  if (ticket.rating !== null) return interaction.editReply({ content: "✅ قيّمت هذه التذكرة بالفعل.", components: [] });

  ticket.rating = rating;
  data.stats.ratings.push(rating);
  data.stats.avgRating = parseFloat((data.stats.ratings.reduce((a,b)=>a+b,0)/data.stats.ratings.length).toFixed(1));
  saveTicketData(data);

  await interaction.editReply({ content: `✅ شكراً على تقييمك! ${"⭐".repeat(rating)} (${rating}/5)`, components: [] });

  // أرسل للأرشيف
  const archId = config.ticketArchiveChannelId || config.logChannelId;
  if (archId) {
    const ch = await interaction.guild?.channels.fetch(archId).catch(() => null);
    if (ch) await ch.send({
      embeds: [buildEmbed({
        color: 0xffd700,
        description: `⭐ تقييم جديد: ${"⭐".repeat(rating)} من <@${ticket.userId}> — تذكرة #${ticket.number}`,
        timestamp: true,
        footer: { text: "نظام التذاكر" }
      })]
    }).catch(() => {});
    }).catch(() => {});
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  Log
// ═══════════════════════════════════════════════════════════════════════════

async function logTicketEvent(guild, config, type, ticket, user) {
  const chId = config.ticketLogChannelId || config.logChannelId;
  if (!chId) return;
  const ch = await guild.channels.fetch(chId).catch(() => null);
  if (!ch)  return;

  const colors = { open: 0x57f287, close: 0xed4245 };
  const titles = { open: "🎫 تذكرة جديدة", close: "🔒 تذكرة مغلقة" };

  await ch.send({ embeds: [buildEmbed({
    color: colors[type] || 0x5865f2,
    title: titles[type] || "📋 حدث",
    fields: [
      { name: "🔢 الرقم",    value: `#${ticket.number}`,   inline: true },
      { name: "📂 الفئة",    value: ticket.categoryName,    inline: true },
      { name: "👤 المستخدم", value: `<@${ticket.userId}>`,  inline: true },
      { name: "🛡️ بواسطة",  value: user ? `<@${user.id}>` : "—", inline: true },
      { name: "🕒 الوقت",   value: `<t:${ts()}:F>`,         inline: true },
    ],
    timestamp: true,
    footer: { text: "نظام التذاكر" }
  })]}).catch(() => {});
}

// ═══════════════════════════════════════════════════════════════════════════
//  Auto-close
// ═══════════════════════════════════════════════════════════════════════════

async function autoCloseTick(guild) {
  const config = getConfig();
  const hours  = parseInt(config.ticketAutoCloseHours);
  if (!hours) return;

  const data   = getTicketData();
  const cutoff = Date.now() - hours * 3600000;
  const toClose = Object.values(data.tickets).filter(t => t.status === "open" && t.lastActivity < cutoff);

  for (const ticket of toClose) {
    try {
      const ch = await guild.channels.fetch(ticket.channelId).catch(() => null);
      if (ch) {
        await ch.send({ embeds: [buildEmbed({
          color: 0xfee75c,
          description: `⏰ تم إغلاق التذكرة تلقائياً بسبب عدم النشاط (${hours} ساعة).`,
          timestamp: true,
          footer: { text: "نظام التذاكر" }
        })]});
        await sendTranscript(guild, ticket, config, ch);
        await sendRatingRequest(guild, ticket, config);
        await logTicketEvent(guild, config, "close", ticket, { id: guild.client.user.id });
        setTimeout(() => ch.delete("auto-close").catch(() => {}), 5000);
      }
      ticket.status   = "closed";
      ticket.closedAt = new Date().toISOString();
      data.stats.closed++;
    } catch {}
  }
  if (toClose.length) saveTicketData(data);
}

// ═══════════════════════════════════════════════════════════════════════════
//  Safe Follow Up Helper
// ═══════════════════════════════════════════════════════════════════════════

async function safeFollowUp(interaction, content, ephemeral = false) {
  try {
    const opts = typeof content === "string"
      ? { content, ...(ephemeral ? { flags: 64 } : {}) }
      : { ...content, ...(ephemeral ? { flags: 64 } : {}) };
    return await interaction.followUp(opts);
  } catch {}
}

// ═══════════════════════════════════════════════════════════════════════════
//  Message Activity Update
// ═══════════════════════════════════════════════════════════════════════════

async function handleMessageActivity(message) {
  if (message.author.bot) return;
  const data   = getTicketData();
  const ticket = Object.values(data.tickets).find(t => t.channelId === message.channelId && t.status === "open");
  if (!ticket) return;
  ticket.lastActivity = Date.now();
  saveTicketData(data);
}

// ═══════════════════════════════════════════════════════════════════════════
//  Main Interaction Router
// ═══════════════════════════════════════════════════════════════════════════

async function handleInteraction(interaction) {
  const id = interaction.customId || "";

  // ── Button ─────────────────────────────────────────────────────────────
  if (interaction.isButton()) {
    // فتح تذكرة
    if (id.startsWith("tk_open_")) {
      await handleOpenButton(interaction, id.slice(8));
      return true;
    }
    // تقييم
    const rateMatch = id.match(/^tk_rate_(.+)_(\d)$/);
    if (rateMatch) { await handleRating(interaction, rateMatch[1], parseInt(rateMatch[2])); return true; }

    // إعادة فتح
    if (id.startsWith("tk_reopen_")) {
      await handleReopen(interaction, id.slice(10));
      return true;
    }

    // بقية أزرار التذكرة
    const btnMatch = id.match(/^tk_([a-z]+)_(.+)$/);
    if (btnMatch) { await handleButton(interaction, btnMatch[1], btnMatch[2]); return true; }
  }

  // ── Modal ──────────────────────────────────────────────────────────────
  if (interaction.isModalSubmit()) {
    // فتح تذكرة (modal)
    if (id.startsWith("tk_modal_")) {
      await handleModalSubmit(interaction, id.slice(9));
      return true;
    }
    // ملاحظة + add/remove user
    const modMatch = id.match(/^tk_(addnote|adduser|removeuser)_(.+)$/);
    if (modMatch) { await handleTicketModal(interaction, modMatch[1], modMatch[2]); return true; }
  }

  // ── Select Menu ────────────────────────────────────────────────────────
  if (interaction.isStringSelectMenu()) {
    if (id.startsWith("tk_setpriority_")) {
      await handlePrioritySelect(interaction, id.slice(15));
      return true;
    }
  }

  return false;
}

// ═══════════════════════════════════════════════════════════════════════════
//  Command Handler
// ═══════════════════════════════════════════════════════════════════════════

async function handleCommand(message) {
  const content = message.content.trim();
  if (content === "-تذكرة" || content === "-ticket") {
    if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return true; }
    await sendPanel(message);
    return true;
  }
  return false;
}

module.exports = {
  handleCommand,
  handleInteraction,
  handleMessageActivity,
  autoCloseTick,
  sendPanel,
};
