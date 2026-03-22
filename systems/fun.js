/**
 * =============================================================================
 *  systems/fun.js — التفاعل والترفيه
 *
 *  الميزات:
 *  ✅ استطلاع رأي تفاعلي
 *  ✅ اختيار عشوائي من قائمة
 *  ✅ أوامر مخصصة (مشرف يضيفها)
 * =============================================================================
 */
"use strict";

const { isMod, readJSON, writeJSON, COLORS, sanitize, sanitizeForEmbed, buildEmbed } = require("../utils.js");

// ─── أوامر مخصصة ─────────────────────────────────────────────────────────

function getCustomCommands() {
  return readJSON("custom_commands.json") || [];
}

function saveCustomCommands(cmds) {
  writeJSON("custom_commands.json", cmds);
}

// ─── الأوامر ─────────────────────────────────────────────────────────────

async function handleCommand(message) {
  const content = message.content.trim();

  // استطلاع
  if (content.startsWith("-استطلاع")) {
    if (!isMod(message.member)) { await message.reply("⛔ ليس لديك صلاحية إنشاء استطلاع."); return true; }
    await cmdPoll(message);
    return true;
  }

  // اختيار عشوائي
  if (content.startsWith("-اختار")) {
    await cmdRandom(message);
    return true;
  }

  // إدارة الأوامر المخصصة
  if (content.startsWith("-أمر") || content.startsWith("-امر")) {
    if (!isMod(message.member)) { await message.reply("⛔ ليس لديك صلاحية إدارة الأوامر."); return true; }
    await cmdManageCustom(message);
    return true;
  }

  // تنفيذ الأوامر المخصصة
  const cmds = getCustomCommands();
  const trigger = content.startsWith("-") ? content.slice(1).toLowerCase() : null;
  if (trigger) {
    const found = cmds.find(c => c.trigger.toLowerCase() === trigger);
    if (found) {
      await message.channel.send(found.response);
      return true;
    }
  }

  return false;
}

// ── -استطلاع "السؤال" خيار1 خيار2 [خيار3 ...] ──────────────────────────

async function cmdPoll(message) {
  const raw = message.content.slice("-استطلاع".length).trim();

  // استخراج السؤال بين ""
  const questionMatch = raw.match(/^"([^"]+)"\s*(.*)/);
  if (!questionMatch) {
    await message.reply('ℹ️ الاستخدام: `-استطلاع "السؤال" خيار1 خيار2 ...`\nمثال: `-استطلاع "ما رأيك؟" نعم لا ربما`');
    return;
  }

  const question = questionMatch[1];
  const options  = questionMatch[2].trim().split(/\s+/).filter(Boolean).slice(0, 5);

  if (options.length < 2) {
    await message.reply("⚠️ يجب أن تكون هناك خيارَان على الأقل.");
    return;
  }

  const emojis   = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣"];
  const optionLines = options.map((opt, i) => `${emojis[i]} **${opt}**`).join("\n");

  const embed = buildEmbed({
    color: COLORS.primary,
    title: "📊 استطلاع رأي",
    description: `**${question}**\n\n${optionLines}`,
    timestamp: true,
    footer:    `أنشأه: ${message.author.tag}`,
  });

  try { await message.delete(); } catch {}

  const pollMsg = await message.channel.send({ embeds: [embed] });

  // إضافة ردود فعل
  for (let i = 0; i < options.length; i++) {
    await pollMsg.react(emojis[i]).catch(() => {});
  }
}

// ── -اختار @1 @2 ... أو خيار1 خيار2 ... ────────────────────────────────

async function cmdRandom(message) {
  const mentioned = [...message.mentions.users.values()];

  if (mentioned.length >= 2) {
    const winner = mentioned[Math.floor(Math.random() * mentioned.length)];
    const embed = buildEmbed({
      color: COLORS.gold,
      title: "🎲 الاختيار العشوائي",
      description: `تم اختيار: **<@${winner.id}>** 🎉`,
      timestamp: true,
      footer:    `By ${message.author.tag}`,
    });
    await message.reply({ embeds: [embed] });
    return;
  }

  const raw     = message.content.slice("-اختار".length).trim();
  const options = raw.split(/[\s،,]+/).filter(Boolean);

  if (options.length < 2) {
    await message.reply("ℹ️ الاستخدام: `-اختار @شخص1 @شخص2` أو `-اختار خيار1 خيار2 خيار3`");
    return;
  }

  const winner = options[Math.floor(Math.random() * options.length)];
  const embed = buildEmbed({
    color: COLORS.gold,
    title: "🎲 الاختيار العشوائي",
    description: `تم اختيار: **${winner}** 🎉`,
    timestamp: true,
    footer:    `By ${message.author.tag}`,
  });
  await message.reply({ embeds: [embed] });
}

// ── -أمر إضافة <الأمر>=<الرد> | حذف <الأمر> | قائمة ───────────────────

async function cmdManageCustom(message) {
  const raw  = message.content.replace(/^-(أمر|امر)\s*/, "").trim();
  const cmds = getCustomCommands();

  if (raw.startsWith("قائمة")) {
    if (!cmds.length) { await message.reply("📋 لا توجد أوامر مخصصة."); return; }
    const list = cmds.map((c, i) => `${i + 1}. \`-${c.trigger}\` → ${c.response.slice(0, 50)}`).join("\n");
    await message.reply(`📋 **الأوامر المخصصة:**\n${list}`);
    return;
  }

  if (raw.startsWith("إضافة") || raw.startsWith("اضافة")) {
    const pair = raw.replace(/^(إضافة|اضافة)\s*/, "");
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) { await message.reply("ℹ️ `-أمر إضافة <الأمر>=<الرد>`\nمثال: `-أمر إضافة قواعد=1. احترم الجميع\n2. لا سباب`"); return; }
    const trigger  = pair.slice(0, eqIdx).trim().toLowerCase();
    const response = pair.slice(eqIdx + 1).trim();
    if (!trigger || !response) { await message.reply("ℹ️ تأكد من كتابة الأمر والرد."); return; }
    if (cmds.find(c => c.trigger === trigger)) {
      // تحديث إذا موجود
      const idx = cmds.findIndex(c => c.trigger === trigger);
      cmds[idx].response = response;
      saveCustomCommands(cmds);
      await message.reply(`✅ تم تحديث الأمر \`-${trigger}\`.`);
    } else {
      cmds.push({ trigger, response, addedBy: message.author.id, addedAt: new Date().toISOString() });
      saveCustomCommands(cmds);
      await message.reply(`✅ تم إضافة الأمر \`-${trigger}\`.`);
    }
    return;
  }

  if (raw.startsWith("حذف")) {
    const trigger = raw.replace(/^حذف\s*/, "").trim().toLowerCase();
    const idx     = cmds.findIndex(c => c.trigger === trigger);
    if (idx === -1) { await message.reply(`⚠️ الأمر \`-${trigger}\` غير موجود.`); return; }
    cmds.splice(idx, 1);
    saveCustomCommands(cmds);
    await message.reply(`🗑️ تم حذف الأمر \`-${trigger}\`.`);
    return;
  }

  await message.reply("ℹ️ `-أمر إضافة <أمر>=<رد>` | `-أمر حذف <أمر>` | `-أمر قائمة`");
}

module.exports = { handleCommand };
