/**
 * =============================================================================
 *  systems/verification.js — نظام التحقق متعدد المستويات
 *
 *  ✅ زر تحقق بسيط (ضغطة واحدة)
 *  ✅ Captcha صوري (أرقام عشوائية)
 *  ✅ فحص عمر الحساب (حماية Alt)
 *  ✅ موافقة على القوانين قبل الدخول
 *  ✅ بانل إعداد تفاعلي كامل
 *  ✅ قابل للتشغيل/الإيقاف
 * =============================================================================
 */
"use strict";

const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
} = require("discord.js");

const { getConfig, saveConfig, isMod, ts, COLORS, buildEmbed, sanitize } = require("../utils.js");
const { tg } = require("../i18n.js");

// ── Captcha cache ──────────────────────────────────────────────────────────
const pendingCaptcha = new Map(); // userId → { code, expires, attempts }

// ── إعدادات التحقق ────────────────────────────────────────────────────────
function getVerifConfig() {
  const config = getConfig();
  return config.verification || {
    enabled:      false,
    mode:         "button",   // button | captcha | rules
    minAccountAge: 0,          // أيام — 0 = غير فعّال
    verifiedRoleId: null,
    channelId:    null,
    rules:        [],
    kickOnFail:   false,
    maxAttempts:  3,
  };
}

function saveVerifConfig(verif) {
  const config = getConfig();
  config.verification = verif;
  saveConfig(config);
}

// ═══════════════════════════════════════════════════════════════════════════
//  إرسال بانل التحقق
// ═══════════════════════════════════════════════════════════════════════════

async function sendVerificationPanel(guild, channel, verif) {
  const modeLabels = { button: "🟢 ضغطة واحدة", captcha: "🔢 Captcha", rules: "📜 موافقة على القوانين" };

  const embed = buildEmbed({
    color:       COLORS.primary,
    title:       "🔐 التحقق من الهوية",
    description:
      "مرحباً بك في **" + guild.name + "**!\n\n" +
      "للوصول إلى السيرفر يجب التحقق من هويتك أولاً.\n" +
      (verif.minAccountAge > 0 ? `\n⚠️ يجب أن يكون عمر حسابك **${verif.minAccountAge} يوم** على الأقل.\n` : "") +
      (verif.rules?.length ? "\n📜 **القوانين:**\n" + verif.rules.map((r, i) => `**${i+1}.** ${r}`).join("\n") : ""),
    fields: [
      { name: "🔒 نوع التحقق", value: modeLabels[verif.mode] || verif.mode, inline: true },
      { name: "👥 الأعضاء المتحققون", value: String(guild.members.cache.filter(m => verif.verifiedRoleId && m.roles.cache.has(verif.verifiedRoleId)).size), inline: true },
    ],
    footer: "اضغط الزر أدناه للبدء",
    timestamp: false,
  });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("verify_start")
      .setLabel("✅ تحقق الآن")
      .setStyle(ButtonStyle.Success),
  );

  const msg = await channel.send({ embeds: [embed], components: [row] });

  // حفظ ID البانل
  const config = getConfig();
  config.verification = config.verification || {};
  config.verification.panelMsgId = msg.id;
  config.verification.panelChannelId = channel.id;
  saveConfig(config);
}

// ═══════════════════════════════════════════════════════════════════════════
//  معالجة التحقق
// ═══════════════════════════════════════════════════════════════════════════

async function handleVerifyStart(interaction) {
  const verif = getVerifConfig();
  if (!verif.enabled) {
    await interaction.reply({ content: "✅ التحقق غير مطلوب حالياً.", flags: 64 });
    return true;
  }

  // تحقق إذا مُتحقق بالفعل
  if (verif.verifiedRoleId && interaction.member.roles.cache.has(verif.verifiedRoleId)) {
    await interaction.reply({ content: "✅ أنت مُتحقق بالفعل!", flags: 64 });
    return true;
  }

  // فحص عمر الحساب
  if (verif.minAccountAge > 0) {
    const accountAgeDays = (Date.now() - interaction.user.createdTimestamp) / 86400000;
    if (accountAgeDays < verif.minAccountAge) {
      const embed = buildEmbed({
        color: COLORS.danger,
        title: "❌ حساب جديد",
        description:
          `عمر حسابك **${Math.floor(accountAgeDays)} يوم** فقط.\n` +
          `المطلوب: **${verif.minAccountAge} يوم** على الأقل.\n\n` +
          `يُرجى المحاولة لاحقاً.`,
      });
      await interaction.reply({ embeds: [embed], flags: 64 });
      if (verif.kickOnFail) {
        setTimeout(() => interaction.member.kick("حساب جديد - فشل التحقق").catch(() => {}), 5000);
      }
      return true;
    }
  }

  // حسب نوع التحقق
  if (verif.mode === "button") {
    await completeVerification(interaction, verif);
  } else if (verif.mode === "captcha") {
    await startCaptcha(interaction, verif);
  } else if (verif.mode === "rules") {
    await showRulesConfirmation(interaction, verif);
  }

  return true;
}

async function completeVerification(interaction, verif) {
  if (verif.verifiedRoleId) {
    await interaction.member.roles.add(verif.verifiedRoleId).catch(() => {});
  }
  const embed = buildEmbed({
    color:       COLORS.success,
    title:       "✅ تم التحقق بنجاح!",
    description: `مرحباً بك في **${interaction.guild.name}**! يمكنك الآن الوصول إلى جميع القنوات.`,
    footer:      `تم التحقق في ${new Date().toLocaleString("ar-SA")}`,
  });
  await interaction.reply({ embeds: [embed], flags: 64 });
}

// ── Captcha ────────────────────────────────────────────────────────────────

async function startCaptcha(interaction, verif) {
  // توليد كود عشوائي 5 أرقام
  const code    = String(Math.floor(10000 + Math.random() * 90000));
  const expires = Date.now() + 5 * 60000; // 5 دقائق

  pendingCaptcha.set(interaction.user.id, { code, expires, attempts: 0 });

  // بناء صورة نصية للـ captcha
  const captchaDisplay = code.split("").join("  ");
  const noise = "₊˚⊹♡⭒⋆✦✧★☆◇◆○●□■△▽".split("");
  const noiseLine = Array.from({ length: 20 }, () => noise[Math.floor(Math.random() * noise.length)]).join("");

  const embed = buildEmbed({
    color:       COLORS.warning,
    title:       "🔢 أدخل الـ Captcha",
    description:
      `أدخل الأرقام التالية للتحقق:\n\n` +
      `\`\`\`\n${noiseLine}\n\n    ${captchaDisplay}\n\n${noiseLine}\n\`\`\`\n` +
      `⏱️ لديك **5 دقائق** لإدخال الكود.`,
    footer:      "الكود مكوّن من 5 أرقام",
  });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("verify_captcha_input")
      .setLabel("📝 أدخل الكود")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("verify_captcha_refresh")
      .setLabel("🔄 كود جديد")
      .setStyle(ButtonStyle.Secondary),
  );

  await interaction.reply({ embeds: [embed], components: [row], flags: 64 });
}

async function handleCaptchaInput(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("verify_captcha_modal")
    .setTitle("🔢 أدخل الـ Captcha")
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("captcha_code")
          .setLabel("أدخل الأرقام الخمسة")
          .setStyle(TextInputStyle.Short)
          .setMinLength(5)
          .setMaxLength(5)
          .setPlaceholder("12345")
          .setRequired(true)
      )
    );
  await interaction.showModal(modal);
}

async function handleCaptchaModal(interaction) {
  const verif    = getVerifConfig();
  const pending  = pendingCaptcha.get(interaction.user.id);
  const entered  = interaction.fields.getTextInputValue("captcha_code").trim();

  if (!pending) {
    await interaction.reply({ content: "❌ انتهت صلاحية الـ Captcha. ابدأ من جديد.", flags: 64 });
    return true;
  }

  if (Date.now() > pending.expires) {
    pendingCaptcha.delete(interaction.user.id);
    await interaction.reply({ content: "⏱️ انتهى الوقت. اضغط على زر التحقق مجدداً.", flags: 64 });
    return true;
  }

  pending.attempts++;

  if (entered === pending.code) {
    pendingCaptcha.delete(interaction.user.id);
    await completeVerification(interaction, verif);
  } else {
    const maxAttempts = verif.maxAttempts || 3;
    if (pending.attempts >= maxAttempts) {
      pendingCaptcha.delete(interaction.user.id);
      await interaction.reply({ content: `❌ تجاوزت الحد الأقصى من المحاولات (${maxAttempts}).${verif.kickOnFail ? " سيتم طردك." : ""}`, flags: 64 });
      if (verif.kickOnFail) {
        setTimeout(() => interaction.member.kick("فشل التحقق - Captcha").catch(() => {}), 3000);
      }
    } else {
      await interaction.reply({
        content: `❌ كود خاطئ. تبقى **${maxAttempts - pending.attempts}** محاولة.`,
        flags: 64,
      });
    }
  }
  return true;
}

// ── Rules Confirmation ─────────────────────────────────────────────────────

async function showRulesConfirmation(interaction, verif) {
  const rules = verif.rules || [];
  const rulesText = rules.length
    ? rules.map((r, i) => `**${i+1}.** ${r}`).join("\n")
    : "لا توجد قوانين محددة.";

  const embed = buildEmbed({
    color:       COLORS.info,
    title:       "📜 قوانين السيرفر",
    description: rulesText + "\n\n**بالضغط على موافق أنت توافق على جميع القوانين أعلاه.**",
  });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("verify_rules_accept")
      .setLabel("✅ أوافق على القوانين")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("verify_rules_decline")
      .setLabel("❌ لا أوافق")
      .setStyle(ButtonStyle.Danger),
  );

  await interaction.reply({ embeds: [embed], components: [row], flags: 64 });
}

// ═══════════════════════════════════════════════════════════════════════════
//  Setup Menu
// ═══════════════════════════════════════════════════════════════════════════

async function sendSetupMenu(message) {
  if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return; }
  const verif = getVerifConfig();

  const statusEmoji = verif.enabled ? "🟢" : "🔴";
  const embed = buildEmbed({
    color:       COLORS.primary,
    title:       "🔐 إعداد نظام التحقق",
    description: `الحالة: ${statusEmoji} **${verif.enabled ? "مفعّل" : "معطّل"}**`,
    fields: [
      { name: "🔒 نوع التحقق",          value: verif.mode || "button",    inline: true },
      { name: "🎭 رتبة المتحققين",       value: verif.verifiedRoleId ? `<@&${verif.verifiedRoleId}>` : "❌ غير محددة", inline: true },
      { name: "📌 القناة",               value: verif.channelId ? `<#${verif.channelId}>` : "❌ غير محددة", inline: true },
      { name: "⏰ الحد الأدنى لعمر الحساب", value: verif.minAccountAge > 0 ? `${verif.minAccountAge} يوم` : "❌ معطّل", inline: true },
      { name: "📜 عدد القوانين",         value: String(verif.rules?.length || 0), inline: true },
      { name: "👢 طرد عند الفشل",        value: verif.kickOnFail ? "✅ مفعّل" : "❌ معطّل", inline: true },
    ],
    footer: "اختر من الأزرار أدناه",
  });

  const r1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("verif_toggle").setLabel(verif.enabled ? "🔴 تعطيل" : "🟢 تفعيل").setStyle(verif.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder().setCustomId("verif_mode").setLabel("🔒 نوع التحقق").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("verif_settings").setLabel("⚙️ الإعدادات").setStyle(ButtonStyle.Secondary),
  );

  const r2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("verif_rules").setLabel("📜 إدارة القوانين").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("verif_sendpanel").setLabel("📣 إرسال البانل هنا").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("verif_test").setLabel("🧪 اختبار").setStyle(ButtonStyle.Secondary),
  );

  await message.reply({ embeds: [embed], components: [r1, r2] });
}

// ═══════════════════════════════════════════════════════════════════════════
//  Interaction Handler
// ═══════════════════════════════════════════════════════════════════════════

async function handleInteraction(interaction) {
  const id = interaction.customId || "";

  // ── زر التحقق الرئيسي ────────────────────────────────────────────────
  if (id === "verify_start")          { await handleVerifyStart(interaction);     return true; }
  if (id === "verify_captcha_input")  { await handleCaptchaInput(interaction);    return true; }
  if (id === "verify_captcha_refresh"){ await handleVerifyStart(interaction);     return true; }
  if (id === "verify_rules_accept") {
    const verif = getVerifConfig();
    await completeVerification(interaction, verif);
    return true;
  }
  if (id === "verify_rules_decline") {
    await interaction.update({ content: "❌ لم توافق على القوانين. لا يمكنك الدخول.", components: [], embeds: [] });
    return true;
  }

  // ── إعداد التحقق ─────────────────────────────────────────────────────
  if (!id.startsWith("verif_")) return false;
  if (!isMod(interaction.member)) {
    await interaction.reply({ content: "⛔ للمشرفين فقط.", flags: 64 });
    return true;
  }

  if (id === "verif_toggle") {
    await interaction.deferUpdate();
    const verif = getVerifConfig();
    verif.enabled = !verif.enabled;
    saveVerifConfig(verif);
    await interaction.followUp({ content: `${verif.enabled ? "🟢 تم تفعيل" : "🔴 تم تعطيل"} نظام التحقق.`, flags: 64 });
    return true;
  }

  if (id === "verif_mode") {
    const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require("discord.js");
    const verif = getVerifConfig();
    const menu  = new StringSelectMenuBuilder()
      .setCustomId("verif_select_mode")
      .setPlaceholder("اختر نوع التحقق")
      .addOptions(
        new StringSelectMenuOptionBuilder().setLabel("🟢 ضغطة واحدة").setValue("button").setDescription("التحقق بضغطة زر واحدة").setDefault(verif.mode === "button"),
        new StringSelectMenuOptionBuilder().setLabel("🔢 Captcha").setValue("captcha").setDescription("التحقق بأرقام عشوائية").setDefault(verif.mode === "captcha"),
        new StringSelectMenuOptionBuilder().setLabel("📜 موافقة على القوانين").setValue("rules").setDescription("يجب القراءة والموافقة").setDefault(verif.mode === "rules"),
      );
    await interaction.reply({ content: "اختر نوع التحقق:", components: [new ActionRowBuilder().addComponents(menu)], flags: 64 });
    return true;
  }

  if (id === "verif_settings") {
    const modal = new ModalBuilder().setCustomId("verif_modal_settings").setTitle("⚙️ إعدادات التحقق")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("roleId").setLabel("ID رتبة المتحققين").setStyle(TextInputStyle.Short).setPlaceholder("123456789012345678").setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("channelId").setLabel("ID قناة التحقق").setStyle(TextInputStyle.Short).setPlaceholder("123456789012345678").setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("minAge").setLabel("الحد الأدنى لعمر الحساب (أيام، 0 = معطّل)").setStyle(TextInputStyle.Short).setPlaceholder("0").setRequired(false)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId("kickOnFail").setLabel("طرد عند الفشل؟ (نعم/لا)").setStyle(TextInputStyle.Short).setPlaceholder("لا").setRequired(false)
        ),
      );
    await interaction.showModal(modal);
    return true;
  }

  if (id === "verif_rules") {
    const verif = getVerifConfig();
    const modal = new ModalBuilder().setCustomId("verif_modal_rules").setTitle("📜 قوانين السيرفر")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("rules")
            .setLabel("القوانين (سطر لكل قانون، أقصى 10)")
            .setStyle(TextInputStyle.Paragraph)
            .setValue((verif.rules || []).join("\n"))
            .setPlaceholder("لا للسباب\nلا للإزعاج\nاحترم الجميع")
            .setRequired(false)
        )
      );
    await interaction.showModal(modal);
    return true;
  }

  if (id === "verif_sendpanel") {
    await interaction.deferReply({ flags: 64 });
    const verif = getVerifConfig();
    await sendVerificationPanel(interaction.guild, interaction.channel, verif);
    await interaction.editReply("✅ تم إرسال بانل التحقق!");
    return true;
  }

  if (id === "verif_test") {
    const verif    = getVerifConfig();
    const ageDays  = Math.floor((Date.now() - interaction.user.createdTimestamp) / 86400000);
    const embed    = buildEmbed({
      color:       COLORS.info,
      title:       "🧪 نتيجة الاختبار",
      description: "هذا ما سيراه العضو الجديد:",
      fields: [
        { name: "👤 عمر حسابك", value: `${ageDays} يوم`, inline: true },
        { name: "📊 الحد المطلوب", value: `${verif.minAccountAge || 0} يوم`, inline: true },
        { name: "✅ نتيجة الفحص", value: ageDays >= (verif.minAccountAge || 0) ? "✅ سيُسمح له بالدخول" : "❌ سيُرفض", inline: true },
        { name: "🔒 نوع التحقق", value: verif.mode || "button", inline: true },
        { name: "🟢 الحالة",    value: verif.enabled ? "مفعّل" : "معطّل", inline: true },
      ],
    });
    await interaction.reply({ embeds: [embed], flags: 64 });
    return true;
  }

  // ── Select Menu ────────────────────────────────────────────────────────
  if (id === "verif_select_mode" && interaction.isStringSelectMenu()) {
    const verif = getVerifConfig();
    verif.mode  = interaction.values[0];
    saveVerifConfig(verif);
    const labels = { button: "ضغطة واحدة", captcha: "Captcha", rules: "موافقة على القوانين" };
    await interaction.update({ content: `✅ تم تغيير نوع التحقق إلى **${labels[verif.mode]}**.`, components: [] });
    return true;
  }

  return false;
}

async function handleModal(interaction) {
  const id = interaction.customId;
  if (!id.startsWith("verif_modal_") && id !== "verify_captcha_modal") return false;

  if (id === "verify_captcha_modal") return handleCaptchaModal(interaction);

  await interaction.deferReply({ flags: 64 });

  if (id === "verif_modal_settings") {
    const verif     = getVerifConfig();
    const roleId    = interaction.fields.getTextInputValue("roleId").trim();
    const channelId = interaction.fields.getTextInputValue("channelId").trim();
    const minAge    = interaction.fields.getTextInputValue("minAge").trim();
    const kickFail  = interaction.fields.getTextInputValue("kickOnFail").trim();

    if (roleId)    verif.verifiedRoleId = roleId;
    if (channelId) verif.channelId      = channelId;
    if (minAge)    verif.minAccountAge  = parseInt(minAge) || 0;
    if (kickFail)  verif.kickOnFail     = kickFail.includes("نعم") || kickFail.toLowerCase().includes("yes");

    saveVerifConfig(verif);
    await interaction.editReply("✅ تم حفظ الإعدادات.");
    return true;
  }

  if (id === "verif_modal_rules") {
    const verif    = getVerifConfig();
    const rulesRaw = interaction.fields.getTextInputValue("rules").trim();
    verif.rules    = rulesRaw ? rulesRaw.split("\n").map(r => sanitize(r.trim(), 200)).filter(Boolean).slice(0, 10) : [];
    saveVerifConfig(verif);
    await interaction.editReply(`✅ تم حفظ **${verif.rules.length}** قانون.`);
    return true;
  }

  return false;
}

async function handleCommand(message) {
  const c = message.content.trim();
  if (c === "-إعداد-تحقق" || c === "-اعداد-تحقق" || c === "-verification") {
    await sendSetupMenu(message);
    return true;
  }
  return false;
}

// تنظيف Captcha المنتهية الصلاحية كل دقيقة
setInterval(() => {
  const now = Date.now();
  for (const [userId, data] of pendingCaptcha) {
    if (now > data.expires) pendingCaptcha.delete(userId);
  }
}, 60000);

module.exports = { handleCommand, handleInteraction, handleModal, sendVerificationPanel };
