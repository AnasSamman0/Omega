/**
 * =============================================================================
 *  systems/roles.js v2.0 — نظام الرتب الكامل
 *
 *  ✅ إنشاء رتب النشاط تلقائياً بألوان متدرجة
 *  ✅ إنشاء رتب الإدارة بصلاحيات دقيقة
 *  ✅ ربط رتب المستويات بالنظام تلقائياً
 *  ✅ منع تراكم رتب النشاط (رتبة واحدة فقط)
 *  ✅ بانل اختيار رتب للأعضاء
 *  ✅ مزامنة كاملة بضغطة واحدة
 * =============================================================================
 */
"use strict";

const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  PermissionsBitField,
} = require("discord.js");

const { getConfig, saveConfig, isMod, readJSON, writeJSON, ts, COLORS, sanitize, sanitizeForEmbed, buildEmbed } = require("../utils.js");

// ═══════════════════════════════════════════════════════════════════════════
//  تعريف رتب النشاط
// ═══════════════════════════════════════════════════════════════════════════

const ACTIVITY_ROLES = [
  { key: "member",      name: "👤 عضو",       level: 0,  color: 0x95a5a6, hoisted: false },
  { key: "rising",      name: "🌱 ناشئ",       level: 3,  color: 0x2ecc71, hoisted: true  },
  { key: "active",      name: "⭐ نشيط",       level: 7,  color: 0x3498db, hoisted: true  },
  { key: "enthusiast",  name: "🔥 متحمس",      level: 15, color: 0xe67e22, hoisted: true  },
  { key: "elite",       name: "💜 متميز",      level: 25, color: 0x9b59b6, hoisted: true  },
  { key: "legend",      name: "👑 أسطورة",     level: 40, color: 0xf1c40f, hoisted: true  },
  { key: "diamond",     name: "💎 الماس",      level: 60, color: 0x1abc9c, hoisted: true  },
];

// ═══════════════════════════════════════════════════════════════════════════
//  تعريف رتب الإدارة
// ═══════════════════════════════════════════════════════════════════════════

const ADMIN_ROLES = [
  {
    key:   "helper",
    name:  "🤝 مساعد",
    color: 0x607d8b,
    hoisted: true,
    permissions: [
      PermissionsBitField.Flags.ViewChannel,
      PermissionsBitField.Flags.ReadMessageHistory,
      PermissionsBitField.Flags.SendMessages,
      PermissionsBitField.Flags.EmbedLinks,
      PermissionsBitField.Flags.AttachFiles,
    ],
  },
  {
    key:   "moderator",
    name:  "🛡️ مشرف",
    color: 0xe74c3c,
    hoisted: true,
    permissions: [
      PermissionsBitField.Flags.ViewChannel,
      PermissionsBitField.Flags.ReadMessageHistory,
      PermissionsBitField.Flags.SendMessages,
      PermissionsBitField.Flags.EmbedLinks,
      PermissionsBitField.Flags.AttachFiles,
      PermissionsBitField.Flags.ManageMessages,
      PermissionsBitField.Flags.MuteMembers,
      PermissionsBitField.Flags.ModerateMembers,
    ],
  },
  {
    key:   "senior_mod",
    name:  "⚔️ مشرف أول",
    color: 0xc0392b,
    hoisted: true,
    permissions: [
      PermissionsBitField.Flags.ViewChannel,
      PermissionsBitField.Flags.ReadMessageHistory,
      PermissionsBitField.Flags.SendMessages,
      PermissionsBitField.Flags.EmbedLinks,
      PermissionsBitField.Flags.AttachFiles,
      PermissionsBitField.Flags.ManageMessages,
      PermissionsBitField.Flags.MuteMembers,
      PermissionsBitField.Flags.ModerateMembers,
      PermissionsBitField.Flags.KickMembers,
      PermissionsBitField.Flags.ManageNicknames,
    ],
  },
  {
    key:   "admin",
    name:  "🌟 إداري",
    color: 0xe91e63,
    hoisted: true,
    permissions: [
      PermissionsBitField.Flags.ViewChannel,
      PermissionsBitField.Flags.ReadMessageHistory,
      PermissionsBitField.Flags.SendMessages,
      PermissionsBitField.Flags.EmbedLinks,
      PermissionsBitField.Flags.AttachFiles,
      PermissionsBitField.Flags.ManageMessages,
      PermissionsBitField.Flags.MuteMembers,
      PermissionsBitField.Flags.ModerateMembers,
      PermissionsBitField.Flags.KickMembers,
      PermissionsBitField.Flags.BanMembers,
      PermissionsBitField.Flags.ManageNicknames,
      PermissionsBitField.Flags.ManageChannels,
      PermissionsBitField.Flags.ManageRoles,
      PermissionsBitField.Flags.ManageGuild,
      PermissionsBitField.Flags.ViewAuditLog,
    ],
  },
  {
    key:   "owner",
    name:  "👑 أونر",
    color: 0xff6b35,
    hoisted: true,
    permissions: [PermissionsBitField.Flags.Administrator],
  },
];

// ═══════════════════════════════════════════════════════════════════════════
//  Data
// ═══════════════════════════════════════════════════════════════════════════

function getRolesData() {
  const raw = readJSON("roles_config.json") || {};
  return {
    activityRoleIds: raw.activityRoleIds || {},  // key → roleId
    adminRoleIds:    raw.adminRoleIds    || {},  // key → roleId
    groups:          raw.groups          || [],
    levelRoles:      raw.levelRoles      || {},
  };
}
function saveRolesData(d) { writeJSON("roles_config.json", d); }

// ═══════════════════════════════════════════════════════════════════════════
//  Setup Menu
// ═══════════════════════════════════════════════════════════════════════════

async function sendSetupMenu(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return; }

  const data   = getRolesData();
  const config = getConfig();

  // فحص كم رتبة تم إنشاؤها
  const actCreated   = Object.keys(data.activityRoleIds).length;
  const adminCreated = Object.keys(data.adminRoleIds).length;

  const embed = buildEmbed({
    color: COLORS.primary,
    title: "🎭 نظام الرتب الكامل",
    description: "بضغطة واحدة يُنشئ البوت جميع الرتب ويربطها تلقائياً.",
    fields: [
      {
        name: "🎮 رتب النشاط",
        value:
          actCreated === ACTIVITY_ROLES.length
            ? `✅ تم إنشاء **${actCreated}** رتبة نشاط`
            : `⚠️ ${actCreated}/${ACTIVITY_ROLES.length} رتبة مُنشأة`,
        inline: true,
      },
      {
        name: "🛡️ رتب الإدارة",
        value:
          adminCreated === ADMIN_ROLES.length
            ? `✅ تم إنشاء **${adminCreated}** رتبة إدارة`
            : `⚠️ ${adminCreated}/${ADMIN_ROLES.length} رتبة مُنشأة`,
        inline: true,
      },
      {
        name: "⭐ رتب المستويات مربوطة",
        value: Object.keys(data.levelRoles).length
          ? `✅ ${Object.keys(data.levelRoles).length} مستوى مربوط`
          : "❌ غير مربوطة",
        inline: true,
      },
      {
        name: "📋 الرتب المُنشأة",
        value: actCreated
          ? ACTIVITY_ROLES.map(r =>
              `${data.activityRoleIds[r.key] ? "✅" : "❌"} ${r.name} (Lv${r.level}+)`
            ).join("\n")
          : "لم يتم إنشاء رتب بعد",
        inline: false,
      },
    ],
    timestamp: true,
    footer:    "الرتب الإدارية تُعطى يدوياً — رتب النشاط تلقائية",
  });

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("roles_create_all")
      .setLabel("🚀 إنشاء جميع الرتب")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("roles_create_activity")
      .setLabel("🎮 رتب النشاط فقط")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("roles_create_admin")
      .setLabel("🛡️ رتب الإدارة فقط")
      .setStyle(ButtonStyle.Primary),
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("roles_sync_members")
      .setLabel("🔄 مزامنة الأعضاء")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("roles_sort")
      .setLabel("📶 ترتيب الرتب")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("roles_applyrole")
      .setLabel("⚡ تطبيق رتبة الجميع")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("roles_delete_all")
      .setLabel("🗑️ حذف كل الرتب")
      .setStyle(ButtonStyle.Danger),
  );

  const row3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("roles_sendpanel")
      .setLabel("📣 بانل اختيار الرتب")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("roles_listall")
      .setLabel("📋 عرض كل الرتب")
      .setStyle(ButtonStyle.Secondary),
  );

  await message.reply({ embeds: [embed], components: [row1, row2, row3] });
}

// ═══════════════════════════════════════════════════════════════════════════
//  إنشاء الرتب في Discord
// ═══════════════════════════════════════════════════════════════════════════

async function createActivityRoles(guild, data) {
  const results = [];

  for (const roleDef of ACTIVITY_ROLES) {
    // تحقق إذا الرتبة موجودة مسبقاً
    if (data.activityRoleIds[roleDef.key]) {
      const existing = await guild.roles.fetch(data.activityRoleIds[roleDef.key]).catch(() => null);
      if (existing) { results.push(`✅ موجودة: **${roleDef.name}**`); continue; }
    }

    try {
      const role = await guild.roles.create({
        name:        roleDef.name,
        color:       roleDef.color,
        hoist:       roleDef.hoisted,
        mentionable: false,
        reason:      "إنشاء تلقائي — نظام الرتب",
      });
      // تأخير لتجنب rate limit
      await new Promise(r => setTimeout(r, 1000));

      data.activityRoleIds[roleDef.key] = role.id;
      // ربط بالمستويات
      if (roleDef.level > 0) {
        data.levelRoles[roleDef.level] = role.id;
      }
      results.push(`✅ أُنشئت: **${roleDef.name}** → Lv${roleDef.level}+`);
    } catch (e) {
      results.push(`❌ فشل: **${roleDef.name}** — ${e.message}`);
    }
  }

  // تحديث config.levelRoles
  const config = getConfig();
  config.levelRoles = { ...(config.levelRoles || {}), ...data.levelRoles };
  saveConfig(config);
  saveRolesData(data);

  return results;
}

async function createAdminRoles(guild, data) {
  const results = [];

  for (const roleDef of ADMIN_ROLES) {
    if (data.adminRoleIds[roleDef.key]) {
      const existing = await guild.roles.fetch(data.adminRoleIds[roleDef.key]).catch(() => null);
      if (existing) { results.push(`✅ موجودة: **${roleDef.name}**`); continue; }
    }

    try {
      const role = await guild.roles.create({
        name:        roleDef.name,
        color:       roleDef.color,
        hoist:       roleDef.hoisted,
        mentionable: true,
        permissions: new PermissionsBitField(roleDef.permissions),
        reason:      "إنشاء تلقائي — نظام الإدارة",
      });
      // تأخير لتجنب rate limit
      await new Promise(r => setTimeout(r, 1000));

      data.adminRoleIds[roleDef.key] = role.id;
      results.push(`✅ أُنشئت: **${roleDef.name}**`);
    } catch (e) {
      results.push(`❌ فشل: **${roleDef.name}** — ${e.message}`);
    }
  }

  // تعيين رتبة المشرف الرئيسية في config
  if (data.adminRoleIds.moderator) {
    const config = getConfig();
    if (!config.modRoleId) {
      config.modRoleId = data.adminRoleIds.moderator;
      saveConfig(config);
    }
  }
  saveRolesData(data);

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════
//  ترتيب الرتب في السيرفر
// ═══════════════════════════════════════════════════════════════════════════

async function sortRoles(guild, data) {
  try {
    // جلب رتبة البوت لمعرفة الحد الأقصى المسموح
    const botMember   = await guild.members.fetchMe();
    const botPosition = botMember.roles.highest.position;

    // بناء قائمة الرتب المُنشأة بالترتيب الصحيح (من الأعلى للأسفل)
    // الإدارة أولاً ثم النشاط
    const orderedKeys = [
      // إدارة — من الأعلى للأسفل
      ...ADMIN_ROLES.map(r => ({ id: data.adminRoleIds[r.key], type: "admin", key: r.key })),
      // نشاط — من الأعلى للأسفل (diamond أولاً)
      ...[...ACTIVITY_ROLES].reverse().map(r => ({ id: data.activityRoleIds[r.key], type: "activity", key: r.key })),
    ].filter(r => r.id);

    if (!orderedKeys.length) return false;

    // نحسب المواضع — نبدأ من botPosition - 1 وننزل
    const positions = [];
    let pos = botPosition - 1;

    for (const roleInfo of orderedKeys) {
      if (pos <= 0) break;
      positions.push({ role: roleInfo.id, position: pos });
      pos--;
    }

    if (!positions.length) return false;

    await guild.roles.setPositions(positions);
    return true;
  } catch (e) {
    console.error("❌ sortRoles:", e.message);
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  مزامنة الأعضاء — كل عضو يأخذ رتبة مستواه الصحيحة
// ═══════════════════════════════════════════════════════════════════════════

async function syncMembers(guild, data) {
  const levels    = readJSON("levels.json") || {};
  const members   = await guild.members.fetch();
  let synced = 0, skipped = 0, errors = 0;

  const activityRoleIds = Object.values(data.activityRoleIds);

  for (const [userId, userData] of Object.entries(levels)) {
    const member = members.get(userId);
    if (!member || member.user.bot) { skipped++; continue; }

    const userLevel  = userData.level || 0;
    const targetRole = findRoleForLevel(data, userLevel);

    if (!targetRole) { skipped++; continue; }

    try {
      // أزل رتب النشاط الأخرى
      for (const roleId of activityRoleIds) {
        if (roleId !== targetRole && member.roles.cache.has(roleId)) {
          await member.roles.remove(roleId).catch(() => {});
        }
      }
      // أضف الرتبة الصحيحة
      if (!member.roles.cache.has(targetRole)) {
        await member.roles.add(targetRole);
        synced++;
      } else {
        skipped++;
      }
      // تأخير لتجنب rate limit
      if (synced % 5 === 0) await new Promise(r => setTimeout(r, 1000));
    } catch { errors++; }
  }

  return { synced, skipped, errors };
}

// ─── إيجاد الرتبة المناسبة لمستوى معين ──────────────────────────────────

function findRoleForLevel(data, userLevel) {
  // ابحث عن أعلى رتبة نشاط يستحقها المستخدم
  let bestRoleId = data.activityRoleIds["member"] || null;

  for (const roleDef of ACTIVITY_ROLES) {
    if (userLevel >= roleDef.level && data.activityRoleIds[roleDef.key]) {
      bestRoleId = data.activityRoleIds[roleDef.key];
    }
  }
  return bestRoleId;
}

// ═══════════════════════════════════════════════════════════════════════════
//  بانل اختيار الرتب (للأعضاء)
// ═══════════════════════════════════════════════════════════════════════════

async function sendRolePanel(guild, channel) {
  const data    = getRolesData();
  const groups  = data.groups || [];

  if (!groups.length) {
    await channel.send({
      embeds: [buildEmbed({
        color: COLORS.warning,
        description: "⚠️ لا توجد مجموعات رتب للاختيار. أضف مجموعات من `-إعداد-رتب`.",
        timestamp: true,
        footer:    "Role selection panel",
      })]
    }).catch(() => {});
    return;
  }

  const embed = buildEmbed({
    color: COLORS.primary,
    title: "🎭 اختر رتبتك",
    description:
      "اضغط على الزر المناسب لإضافة أو إزالة رتبة.\n" +
      "الرتب الحصرية تستبدل الرتبة السابقة تلقائياً.",
    fields: groups.map(g => ({
      name:   `${g.exclusive ? "🔒" : "🔓"} ${g.name}`,
      value:  g.description + "\n" + g.roleIds.map(r => `<@&${r}>`).join(" "),
      inline: false,
    })),
    timestamp: true,
    footer:    "Role selection panel",
  });

  const rows = [];
  for (const group of groups) {
    if (!group.roleIds?.length) continue;
    const row = new ActionRowBuilder();
    let guildRoles = null;
    try { guildRoles = await guild.roles.fetch(); } catch {}

    for (const roleId of group.roleIds.slice(0, 5)) {
      const roleName = guildRoles?.get(roleId)?.name || "رتبة";
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`rolespick_${group.id}_${roleId}`)
          .setLabel(roleName.slice(0, 80))
          .setStyle(ButtonStyle.Secondary)
      );
    }
    if (row.components.length) rows.push(row);
    if (rows.length >= 5) break;
  }

  await channel.send({ embeds: [embed], components: rows }).catch(() => {});
}

// ═══════════════════════════════════════════════════════════════════════════
//  Button/Modal Handlers
// ═══════════════════════════════════════════════════════════════════════════

async function handleInteraction(interaction) {
  const id = interaction.customId || "";
  if (!id.startsWith("roles_") && !id.startsWith("rolespick_")) return false;
  if (interaction.isModalSubmit()) return false;

  // ── Role Picker (للأعضاء) ─────────────────────────────────────────────
  if (id.startsWith("rolespick_")) {
    await handleRolePick(interaction, id.slice(10));
    return true;
  }

  if (!isMod(interaction.member)) {
    await interaction.reply({ content: "⛔ للمشرفين فقط.", flags: 64 });
    return true;
  }

  // ── إنشاء جميع الرتب ──────────────────────────────────────────────────
  if (id === "roles_create_all") {
    await interaction.deferReply({ flags: 64 });
    const data = getRolesData();

    const actResults   = await createActivityRoles(interaction.guild, data);
    const adminResults = await createAdminRoles(interaction.guild, data);

    // ترتيب الرتب تلقائياً
    const sorted = await sortRoles(interaction.guild, getRolesData());

    const embed = buildEmbed({
      color: COLORS.success,
      title: "🚀 تم إنشاء جميع الرتب!",
      fields: [
        { name: "🎮 رتب النشاط",   value: actResults.join("\n"),   inline: false },
        { name: "🛡️ رتب الإدارة",  value: adminResults.join("\n"), inline: false },
        { name: "📊 الترتيب",      value: sorted ? "✅ تم ترتيب الرتب تلقائياً" : "⚠️ لم يتم الترتيب — تأكد أن البوت أعلى من الرتب", inline: false },
        { name: "ℹ️ ملاحظة",       value: "رتب الإدارة تُعطى يدوياً.\nاستخدم **🔄 مزامنة الأعضاء** لتطبيق رتب النشاط على الجميع.", inline: false },
      ],
      timestamp: true,
      footer:    `By ${interaction.user.tag}`,
    });

    await interaction.editReply({ embeds: [embed] });
    return true;
  }

  // ── إنشاء رتب النشاط فقط ────────────────────────────────────────────────
  if (id === "roles_create_activity") {
    await interaction.deferReply({ flags: 64 });
    const data    = getRolesData();
    const results = await createActivityRoles(interaction.guild, data);

    await interaction.editReply({
      embeds: [buildEmbed({
        color: COLORS.success,
        title: "🎮 رتب النشاط",
        description: results.join("\n"),
        timestamp: true,
        footer:    `By ${interaction.user.tag}`,
      })]
    });
    return true;
  }

  // ── إنشاء رتب الإدارة فقط ─────────────────────────────────────────────
  if (id === "roles_create_admin") {
    await interaction.deferReply({ flags: 64 });
    const data    = getRolesData();
    const results = await createAdminRoles(interaction.guild, data);

    await interaction.editReply({
      embeds: [buildEmbed({
        color: COLORS.moderation,
        title: "🛡️ رتب الإدارة",
        description: results.join("\n") + "\n\n✅ تم ربط رتبة **🛡️ مشرف** بنظام الأوامر تلقائياً.",
        timestamp: true,
        footer:    `By ${interaction.user.tag}`,
      })]
    });
    return true;
  }

  // ── ترتيب الرتب ───────────────────────────────────────────────────────
  if (id === "roles_sort") {
    await interaction.deferReply({ flags: 64 });
    const data   = getRolesData();
    const sorted = await sortRoles(interaction.guild, data);
    if (sorted) {
      const sortDesc = [
        "✅ تم ترتيب الرتب بنجاح:",
        "",
        "```",
        "👑 أونر          ← أعلى",
        "🌟 إداري",
        "⚔️ مشرف أول",
        "🛡️ مشرف",
        "🤝 مساعد",
        "━━━━━━━━━━",
        "💎 الماس",
        "👑 أسطورة",
        "💜 متميز",
        "🔥 متحمس",
        "⭐ نشيط",
        "🌱 ناشئ",
        "👤 عضو          ← أسفل",
        "```",
      ].join("\n");
      await interaction.editReply({
        embeds: [buildEmbed({
          color: COLORS.success,
          title: "📶 ترتيب الرتب",
          description: sortDesc,
          timestamp: true,
          footer:    `By ${interaction.user.tag}`,
        })]
      });
    } else {
      await interaction.editReply(
        "⚠️ فشل الترتيب — تأكد أن رتبة البوت **أعلى** من جميع الرتب المُنشأة في إعدادات السيرفر."
      );
    }
    return true;
  }

  // ── مزامنة الأعضاء ────────────────────────────────────────────────────
  if (id === "roles_sync_members") {
    await interaction.deferReply({ flags: 64 });
    const data = getRolesData();

    if (!Object.keys(data.activityRoleIds).length) {
      await interaction.editReply("⚠️ أنشئ رتب النشاط أولاً.");
      return true;
    }

    const { synced, skipped, errors } = await syncMembers(interaction.guild, data);

    await interaction.editReply({
      embeds: [buildEmbed({
        color: COLORS.success,
        title: "🔄 مزامنة الأعضاء",
        fields: [
          { name: "✅ تم تحديثهم",  value: String(synced),  inline: true },
          { name: "⏭️ تم تخطيهم",  value: String(skipped), inline: true },
          { name: "❌ أخطاء",       value: String(errors),  inline: true },
        ],
        timestamp: true,
        footer:    `By ${interaction.user.tag}`,
      })]
    });
    return true;
  }

  // ── تطبيق رتبة الأعضاء الجدد ──────────────────────────────────────────
  if (id === "roles_applyrole") {
    await interaction.deferReply({ flags: 64 });
    const config = getConfig();
    if (!config.autoRoleId) {
      await interaction.editReply("⚠️ لم تحدد رتبة الأعضاء. استخدم `-إعداد` لتحديدها.");
      return true;
    }
    const members = await interaction.guild.members.fetch();
    let added = 0;
    for (const [, m] of members) {
      if (m.user.bot || m.roles.cache.has(config.autoRoleId)) continue;
      await m.roles.add(config.autoRoleId).catch(() => {});
      added++;
      if (added % 10 === 0) await new Promise(r => setTimeout(r, 1000));
    }
    await interaction.editReply(`✅ تمت إضافة رتبة الأعضاء لـ **${added}** عضو.`);
    return true;
  }

  // ── حذف جميع الرتب المُنشأة ───────────────────────────────────────────
  if (id === "roles_delete_all") {
    await interaction.deferReply({ flags: 64 });
    const data    = getRolesData();
    let   deleted = 0;

    const allIds = [
      ...Object.values(data.activityRoleIds),
      ...Object.values(data.adminRoleIds),
    ];

    for (const roleId of allIds) {
      try {
        const role = await interaction.guild.roles.fetch(roleId).catch(() => null);
        if (role) { await role.delete("حذف تلقائي"); deleted++; }
      } catch {}
    }

    data.activityRoleIds = {};
    data.adminRoleIds    = {};
    data.levelRoles      = {};
    saveRolesData(data);

    const config = getConfig();
    config.levelRoles = {};
    saveConfig(config);

    await interaction.editReply(`🗑️ تم حذف **${deleted}** رتبة.`);
    return true;
  }

  // ── بانل الاختيار ─────────────────────────────────────────────────────
  if (id === "roles_sendpanel") {
    await interaction.deferReply({ flags: 64 });
    await sendRolePanel(interaction.guild, interaction.channel);
    await interaction.editReply("✅ تم إرسال البانل!");
    return true;
  }

  // ── عرض كل الرتب ──────────────────────────────────────────────────────
  if (id === "roles_listall") {
    const data = getRolesData();

    const actList = ACTIVITY_ROLES.map(r => {
      const rid = data.activityRoleIds[r.key];
      return `${rid ? `<@&${rid}>` : "❌"} ${r.name} — Lv${r.level}+`;
    }).join("\n");

    const adminList = ADMIN_ROLES.map(r => {
      const rid = data.adminRoleIds[r.key];
      return `${rid ? `<@&${rid}>` : "❌"} ${r.name}`;
    }).join("\n");

    await interaction.reply({
      embeds: [buildEmbed({
        color: COLORS.primary,
        title: "📋 جميع الرتب",
        fields: [
          { name: "🎮 رتب النشاط (تلقائية)",   value: actList   || "لم تُنشأ بعد", inline: false },
          { name: "🛡️ رتب الإدارة (يدوية)",    value: adminList || "لم تُنشأ بعد", inline: false },
        ],
        timestamp: true,
        footer:    `By ${interaction.user.tag}`,
      })],
      flags: 64,
    });
    return true;
  }

  // ── Role Picker Select ────────────────────────────────────────────────
  if (id.startsWith("roles_select_") && interaction.isStringSelectMenu()) {
    const groupId = id.replace("roles_select_", "");
    const data    = getRolesData();
    const group   = data.groups.find(g => g.id === groupId);
    if (!group) { await interaction.update({ content: "❌ المجموعة غير موجودة.", components: [] }); return true; }
    data.groups   = data.groups.filter(g => g.id !== groupId);
    saveRolesData(data);
    await interaction.update({ content: `🗑️ تم حذف **${group.name}**.`, components: [] });
    return true;
  }

  return false;
}

async function handleModal(interaction) {
  const id = interaction.customId || "";
  if (!id.startsWith("roles_modal_")) return false;
  // Reserved for future modals
  return false;
}

// ═══════════════════════════════════════════════════════════════════════════
//  Role Picker — الأعضاء يختارون رتبهم
// ═══════════════════════════════════════════════════════════════════════════

async function handleRolePick(interaction, params) {
  await interaction.deferReply({ flags: 64 });

  const data  = getRolesData();
  const parts = params.split("_");

  // استخرج groupId و roleId
  const roleId  = parts[parts.length - 1];
  const groupId = parts.slice(0, parts.length - 1).join("_");
  const group   = data.groups.find(g => g.id === groupId);

  if (!group) { await interaction.editReply("❌ المجموعة غير موجودة."); return; }

  const member  = interaction.member;
  const hasRole = member.roles.cache.has(roleId);

  try {
    if (hasRole) {
      await member.roles.remove(roleId);
      await interaction.editReply(`✅ تمت إزالة <@&${roleId}>.`);
    } else {
      // إذا حصري — أزل الرتب الأخرى في المجموعة
      if (group.exclusive) {
        for (const oid of group.roleIds) {
          if (oid !== roleId && member.roles.cache.has(oid)) {
            await member.roles.remove(oid).catch(() => {});
          }
        }
      }
      await member.roles.add(roleId);
      await interaction.editReply(`✅ تمت إضافة <@&${roleId}>.`);
    }
  } catch (e) {
    await interaction.editReply(`❌ فشل: ${e.message}`);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  تكامل مع levels.js — تُستدعى عند ترقية المستوى
// ═══════════════════════════════════════════════════════════════════════════

async function handleLevelUp(guild, member, newLevel) {
  const data       = getRolesData();
  const targetId   = findRoleForLevel(data, newLevel);
  if (!targetId) return;

  const actIds = Object.values(data.activityRoleIds);

  // أزل كل رتب النشاط القديمة
  for (const roleId of actIds) {
    if (roleId !== targetId && member.roles.cache.has(roleId)) {
      await member.roles.remove(roleId).catch(() => {});
    }
  }

  // أضف الرتبة الجديدة
  if (!member.roles.cache.has(targetId)) {
    await member.roles.add(targetId).catch(() => {});
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  Command Handler
// ═══════════════════════════════════════════════════════════════════════════

async function handleCommand(message) {
  const c = message.content.trim();
  if (c === "-إعداد-رتب" || c === "-اعداد-رتب") {
    await sendSetupMenu(message);
    return true;
  }
  return false;
}

module.exports = {
  handleCommand,
  handleInteraction,
  handleModal,
  handleLevelUp,
  findRoleForLevel,
  getRolesData,
  ACTIVITY_ROLES,
  ADMIN_ROLES,
};
