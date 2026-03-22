/**
 * =============================================================================
 *  systems/moderation.js — نظام المراقبة والتحكم اليدوي
 *
 *  الميزات:
 *  ✅ تطبيق عقوبات السباب تلقائياً
 *  ✅ أوامر يدوية: تحذير، تقييد، طرد، حظر، رفع الحظر، مسح الرسائل
 *  ✅ نظام اختصارات مخصصة لأسماء الأوامر
 *  ✅ سجل مخالفات كامل مع عرض وإدارة
 *  ✅ إدارة قائمة الكلمات المحظورة
 * =============================================================================
 */
"use strict";

const { ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField, EmbedBuilder } = require("discord.js");
const { getConfig, saveConfig, getRecords, saveRecords, getUser, getDurationLabel, applyPenalty, isMod, ts, COLORS, Embeds, sanitize, sanitizeForEmbed, buildEmbed } = require("../utils.js");
const { analyzeMessage, reloadCustomWords } = require("../detector.js");
const { readJSON, writeJSON } = require("../utils.js");

// ─── الأوامر الأساسية وأسماؤها الافتراضية ───────────────────────────────

const BASE_COMMANDS = {
  "تحذير":    "warn",
  "تقييد":    "timeout",
  "طرد":      "kick",
  "حظر":      "ban",
  "رفع حظر":  "unban",
  "مسح":      "purge",
  "سجل":      "record",
  "مسح سجل":  "clearrecord",
  "كلمة":     "word",
  "اختصار":   "alias",
  "مساعدة":   "help",
  "إعداد":    "setup",
  "تطبيق-رتبة": "applyrole",
};

// ─── تحويل الأمر (مع دعم الاختصارات) ────────────────────────────────────

function resolveCommand(input, config) {
  const aliases = config.aliases || {};
  // هل هو اختصار مخصص؟
  if (aliases[input]) return aliases[input];
  // هل هو اسم عربي أصلي؟
  if (BASE_COMMANDS[input]) return BASE_COMMANDS[input];
  // هل هو اسم إنجليزي؟
  const vals = Object.values(BASE_COMMANDS);
  if (vals.includes(input)) return input;
  return null;
}

// ─── بناء embed المخالفة للـ log channel ─────────────────────────────────

function buildOffenseEmbed({ member, channel, content, matchedWords, score, severity, isEncoded, autoConfirmed }) {
  const color      = severity === "high" ? 0xff0000 : isEncoded ? 0xff8800 : 0xffaa00;
  const typeLabel  = autoConfirmed
    ? "⚡ سبّة صريحة — تم التأكيد **تلقائياً**"
    : isEncoded
      ? "🔒 سبّة مشفّرة — يحتاج مراجعة مشرف"
      : "⚠️ سبّة عادية — يحتاج مراجعة مشرف";

  const title = autoConfirmed ? "🚨 مخالفة صريحة — تم التأكيد تلقائياً" : "🚨 رسالة مشبوهة";

  return buildEmbed({
    color,
    title,
    fields: [
      { name: "👤 المستخدم",  value: `<@${member.id}> (${member.user.tag})`, inline: true },
      { name: "📌 القناة",    value: `<#${channel.id}>`, inline: true },
      { name: "🕒 الوقت",     value: `<t:${ts()}:F>`, inline: false },
      { name: "💬 الرسالة",   value: `\`\`\`${content.slice(0, 1000)}\`\`\`` },
      { name: "🔍 المكتشَف",  value: matchedWords.map(w => `\`${w}\``).join("، ") + ` — نقاط: **${score}**` },
      { name: "⚡ النوع",     value: typeLabel },
    ],
    footer: autoConfirmed ? "تم التأكيد تلقائياً" : "يمكن فقط للمشرفين الضغط على الأزرار",
    timestamp: true,
  });
}

function buildButtons(userId, messageId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`confirm_${userId}_${messageId}`)
      .setLabel("تأكيد المخالفة ✅")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`reject_${userId}_${messageId}`)
      .setLabel("رفض (إيجابي كاذب) ❌")
      .setStyle(ButtonStyle.Danger)
  );
}

function buildDisabledButtons(userId, messageId, action) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`confirm_${userId}_${messageId}`)
      .setLabel("تأكيد المخالفة ✅")
      .setStyle(action === "confirm" ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(`reject_${userId}_${messageId}`)
      .setLabel("رفض (إيجابي كاذب) ❌")
      .setStyle(action === "reject" ? ButtonStyle.Danger : ButtonStyle.Secondary)
      .setDisabled(true)
  );
}

// ─── معالجة رسائل الكشف ──────────────────────────────────────────────────

async function handleDetection(message, client) {
  const content = message.content.trim();
  const result  = analyzeMessage(content);
  if (!result.found) return;

  const config     = getConfig();
  const logChannel = await message.guild.channels.fetch(config.logChannelModId).catch(() => null);
  if (!logChannel) return;

  const matchedWords = result.matches.map(m => m.matchedWord);
  const autoConfirm  = result.severity === "high";

  // حذف الرسالة إذا كانت صريحة
  if (autoConfirm && config.deleteOnHighSeverity) {
    await message.delete().catch(() => {});
  }

  const embed = buildOffenseEmbed({
    member:        message.member,
    channel:       message.channel,
    content,
    matchedWords,
    score:         result.score,
    severity:      result.severity,
    isEncoded:     result.isEncoded,
    autoConfirmed: autoConfirm,
  });

  if (autoConfirm) {
    await logChannel.send({ embeds: [embed] });
    await applyPenalty(message.guild, message.author.id, content, "auto");
  } else {
    const row = buildButtons(message.author.id, message.id);
    await logChannel.send({ embeds: [embed], components: [row] });
  }

  console.log(`🔍  [${result.severity}|enc:${result.isEncoded}] ${message.author.tag}: ${matchedWords.join(", ")}`);
}

// ─── معالجة أزرار التأكيد/الرفض ─────────────────────────────────────────

async function handleButton(interaction) {
  if (!interaction.isButton()) return false;
  if (!isMod(interaction.member)) {
    await interaction.reply({ content: "⛔ ليس لديك صلاحية استخدام هذه الأزرار.", flags: 64 });
    return true;
  }

  const parts  = interaction.customId.split("_");
  const action = parts[0];
  const userId = parts[1];
  const msgId  = parts[2];

  if (action === "reject") {
    await interaction.update({ embeds: interaction.message.embeds, components: [buildDisabledButtons(userId, msgId, "reject")] });
    await interaction.followUp({ content: `✅ رُفضت المخالفة كإيجابي كاذب بواسطة <@${interaction.user.id}>.` });
    return true;
  }

  if (action === "confirm") {
    const { points, label } = await applyPenalty(interaction.guild, userId, "", interaction.user.id);
    await interaction.update({ embeds: interaction.message.embeds, components: [buildDisabledButtons(userId, msgId, "confirm")] });
    await interaction.followUp({
      content: `🔨 مخالفة مؤكدة بواسطة <@${interaction.user.id}>\n👤 <@${userId}> | نقاط: **${points}** | مدة: **${label}**`,
    });
    return true;
  }

  return false;
}

// ─── الأوامر اليدوية ─────────────────────────────────────────────────────

async function handleCommand(message) {
  if (!message.content.startsWith("-")) return false;

  const config  = getConfig();
  const raw     = message.content.slice(1).trim();
  const spaceIdx = raw.indexOf(" ");
  const cmdRaw  = spaceIdx === -1 ? raw : raw.slice(0, spaceIdx);
  const args    = spaceIdx === -1 ? "" : raw.slice(spaceIdx + 1).trim();
  const cmd     = resolveCommand(cmdRaw, config);

  if (!cmd) return false;

  // أوامر لا تحتاج صلاحية مشرف
  if (cmd === "help") { await cmdHelp(message, config); return true; }

  // باقي الأوامر تحتاج صلاحية
  if (!isMod(message.member)) {
    await message.reply("⛔ ليس لديك صلاحية استخدام هذا الأمر.");
    return true;
  }

  switch (cmd) {
    case "warn":        await cmdWarn(message, args, config);        break;
    case "timeout":     await cmdTimeout(message, args, config);     break;
    case "kick":        await cmdKick(message, args, config);         break;
    case "ban":         await cmdBan(message, args, config);          break;
    case "unban":       await cmdUnban(message, args, config);        break;
    case "purge":       await cmdPurge(message, args);               break;
    case "record":      await cmdRecord(message, args);              break;
    case "clearrecord": await cmdClearRecord(message, args);         break;
    case "word":        await cmdWord(message, args);                break;
    case "alias":       await cmdAlias(message, args, config);       break;
    case "setup":       await cmdSetup(message, args, config);       break;
    case "applyrole":   await cmdApplyRole(message, config);           break;
    default: return false;
  }
  return true;
}

// ── -تحذير @مستخدم [السبب] ──────────────────────────────────────────────

async function cmdWarn(message, args, config) {
  const mentioned = message.mentions.members.first();
  if (!mentioned) { await message.reply("ℹ️ الاستخدام: `-تحذير @مستخدم [السبب]`"); return; }

  const reason = args.replace(`<@${mentioned.id}>`, "").replace(`<@!${mentioned.id}>`, "").trim() || "لم يُذكر سبب";

  const records    = getRecords();
  const userRecord = getUser(records, mentioned.id);
  userRecord.warnings = userRecord.warnings || [];
  userRecord.warnings.push({ timestamp: new Date().toISOString(), reason, by: message.author.id });
  saveRecords(records);

  try {
    await mentioned.send(
      `⚠️ **تحذير من سيرفر ${message.guild.name}**\n\n` +
      `تلقيت تحذيراً من المشرفين.\n📝 **السبب:** ${reason}\n\n` +
      `تراكم التحذيرات قد يؤدي إلى تقييد أو طرد.`
    );
  } catch {}

  const embed = buildEmbed({
    color: 0xffcc00,
    title: "⚠️ تحذير",
    fields: [
      { name: "👤 المستخدم",  value: `<@${mentioned.id}>`, inline: true },
      { name: "🛡️ المشرف",   value: `<@${message.author.id}>`, inline: true },
      { name: "📝 السبب",     value: reason },
      { name: "📊 التحذيرات", value: String(userRecord.warnings.length), inline: true },
    ],
    timestamp: true,
    footer:    `By ${message.author.tag}`,
  });

  await message.reply({ embeds: [embed] });
  await logAction(message.guild, config, embed);
}

// ── -تقييد @مستخدم [المدة بالدقائق] [السبب] ────────────────────────────

async function cmdTimeout(message, args, config) {
  const mentioned = message.mentions.members.first();
  if (!mentioned) { await message.reply("ℹ️ الاستخدام: `-تقييد @مستخدم [دقائق] [السبب]`"); return; }

  const parts  = args.replace(`<@${mentioned.id}>`, "").replace(`<@!${mentioned.id}>`, "").trim().split(" ");
  const mins   = parseInt(parts[0]) || 10;
  const reason = parts.slice(1).join(" ") || "لم يُذكر سبب";
  const ms     = mins * 60 * 1000;

  try {
    await mentioned.timeout(ms, reason);
  } catch (e) {
    await message.reply(`❌ فشل التقييد: ${e.message}`);
    return;
  }

  try {
    await mentioned.send(
      `⏱️ **تم تقييدك في سيرفر ${message.guild.name}**\n\n` +
      `📝 **السبب:** ${reason}\n⏱️ **المدة:** ${mins} دقيقة`
    );
  } catch {}

  const embed = buildEmbed({
    color: 0xff8800,
    title: "⏱️ تقييد",
    fields: [
      { name: "👤 المستخدم", value: `<@${mentioned.id}>`, inline: true },
      { name: "🛡️ المشرف",  value: `<@${message.author.id}>`, inline: true },
      { name: "⏱️ المدة",   value: `${mins} دقيقة`, inline: true },
      { name: "📝 السبب",    value: reason },
    ],
    timestamp: true,
    footer:    `By ${message.author.tag}`,
  });

  await message.reply({ embeds: [embed] });
  await logAction(message.guild, config, embed);
}

// ── -طرد @مستخدم [السبب] ────────────────────────────────────────────────

async function cmdKick(message, args, config) {
  const mentioned = message.mentions.members.first();
  if (!mentioned) { await message.reply("ℹ️ الاستخدام: `-طرد @مستخدم [السبب]`"); return; }

  const reason = args.replace(`<@${mentioned.id}>`, "").replace(`<@!${mentioned.id}>`, "").trim() || "لم يُذكر سبب";

  if (!mentioned.kickable) { await message.reply("❌ لا يمكن طرد هذا العضو."); return; }

  try {
    await mentioned.send(`👢 **تم طردك من سيرفر ${message.guild.name}**\n📝 **السبب:** ${reason}`);
  } catch {}

  try {
    await mentioned.kick(reason);
  } catch (e) {
    await message.reply(`❌ فشل الطرد: ${e.message}`);
    return;
  }

  const embed = buildEmbed({
    color: 0xff4444,
    title: "👢 طرد",
    fields: [
      { name: "👤 المستخدم", value: `${mentioned.user.tag}`, inline: true },
      { name: "🛡️ المشرف",  value: `<@${message.author.id}>`, inline: true },
      { name: "📝 السبب",    value: reason },
    ],
    timestamp: true,
    footer:    `By ${message.author.tag}`,
  });

  await message.reply({ embeds: [embed] });
  await logAction(message.guild, config, embed);
}

// ── -حظر @مستخدم [السبب] ────────────────────────────────────────────────

async function cmdBan(message, args, config) {
  const mentioned = message.mentions.members.first();
  const userId    = message.mentions.users.first()?.id;
  if (!userId) { await message.reply("ℹ️ الاستخدام: `-حظر @مستخدم [السبب]`"); return; }

  const reason = args.replace(/<@!?\d+>/g, "").trim() || "لم يُذكر سبب";

  if (mentioned && !mentioned.bannable) { await message.reply("❌ لا يمكن حظر هذا العضو."); return; }

  try {
    if (mentioned) {
      await mentioned.send(`🔨 **تم حظرك من سيرفر ${message.guild.name}**\n📝 **السبب:** ${reason}`).catch(() => {});
    }
    await message.guild.members.ban(userId, { reason });
  } catch (e) {
    await message.reply(`❌ فشل الحظر: ${e.message}`);
    return;
  }

  const embed = buildEmbed({
    color: 0x990000,
    title: "🔨 حظر",
    fields: [
      { name: "👤 المستخدم", value: `<@${userId}>`, inline: true },
      { name: "🛡️ المشرف",  value: `<@${message.author.id}>`, inline: true },
      { name: "📝 السبب",    value: reason },
    ],
    timestamp: true,
    footer:    `By ${message.author.tag}`,
  });

  await message.reply({ embeds: [embed] });
  await logAction(message.guild, config, embed);
}

// ── -رفع حظر [userId] [السبب] ───────────────────────────────────────────

async function cmdUnban(message, args, config) {
  const parts  = args.trim().split(" ");
  const userId = parts[0];
  const reason = parts.slice(1).join(" ") || "لم يُذكر سبب";

  if (!userId || isNaN(userId)) { await message.reply("ℹ️ الاستخدام: `-رفع حظر [ID المستخدم] [السبب]`"); return; }

  try {
    await message.guild.bans.remove(userId, reason);
  } catch (e) {
    await message.reply(`❌ فشل رفع الحظر: ${e.message}`);
    return;
  }

  const embed = buildEmbed({
    color: 0x00cc44,
    title: "✅ رفع حظر",
    fields: [
      { name: "👤 المستخدم", value: `<@${userId}>`, inline: true },
      { name: "🛡️ المشرف",  value: `<@${message.author.id}>`, inline: true },
      { name: "📝 السبب",    value: reason },
    ],
    timestamp: true,
    footer:    `By ${message.author.tag}`,
  });

  await message.reply({ embeds: [embed] });
  await logAction(message.guild, config, embed);
}

// ── -مسح [عدد] ──────────────────────────────────────────────────────────

async function cmdPurge(message, args) {
  const count = Math.min(parseInt(args) || 10, 100);
  if (isNaN(count) || count < 1) { await message.reply("ℹ️ الاستخدام: `-مسح [عدد الرسائل]` (أقصى 100)"); return; }

  try {
    const deleted = await message.channel.bulkDelete(count + 1, true);
    const reply   = await message.channel.send(`🗑️ تم مسح **${deleted.size - 1}** رسالة.`);
    setTimeout(() => reply.delete().catch(() => {}), 4000);
  } catch (e) {
    await message.reply(`❌ فشل المسح: ${e.message}`);
  }
}

// ── -سجل @مستخدم | -سجل الجميع ─────────────────────────────────────────

async function cmdRecord(message, args) {
  const records = getRecords();

  if (args.includes("الجميع")) {
    const entries = Object.entries(records).filter(([, r]) => r.points > 0 || (r.warnings && r.warnings.length > 0));
    if (!entries.length) { await message.reply("📋 لا توجد سجلات."); return; }

    entries.sort((a, b) => b[1].points - a[1].points);
    const lines = entries.map(([uid, r]) =>
      `${uid.padEnd(20)} | ${String(r.points).padEnd(5)} | ${(r.offenses || []).filter(o => o.confirmed).length.toString().padEnd(8)} | ${(r.warnings || []).length}`
    );

    const header = "```\n📋 سجل جميع المستخدمين\n" + "─".repeat(52) + "\n" +
      "User ID".padEnd(20) + " | نقاط | مخالفات | تحذيرات\n" + "─".repeat(52) + "\n";

    let chunk = header;
    for (const line of lines) {
      if (chunk.length + line.length + 5 > 1900) { await message.channel.send(chunk + "```"); chunk = "```\n"; }
      chunk += line + "\n";
    }
    await message.reply(chunk + "```");
    return;
  }

  const mentioned = message.mentions.users.first();
  if (!mentioned) { await message.reply("ℹ️ الاستخدام: `-سجل @مستخدم` أو `-سجل الجميع`"); return; }

  const rec = records[mentioned.id];
  if (!rec) { await message.reply(`📋 لا توجد سجلات للمستخدم <@${mentioned.id}>.`); return; }

  const confirmed   = (rec.offenses || []).filter(o => o.confirmed).length;
  const warnings    = (rec.warnings || []).length;
  const lastOffense = rec.offenses?.length
    ? new Date(rec.offenses[rec.offenses.length - 1].timestamp).toLocaleString("ar-SA") : "لا يوجد";

  const embed = buildEmbed({
    color: rec.points >= 5 ? 0xff2222 : rec.points >= 3 ? 0xff8800 : 0xf5a623,
    title: "📋 سجل المستخدم",
    thumbnail: mentioned.displayAvatarURL(),
    fields: [
      { name: "👤 المستخدم",           value: `<@${mentioned.id}> (${mentioned.tag})` },
      { name: "📊 نقاط المخالفات",     value: String(rec.points),  inline: true },
      { name: "📌 مخالفات مؤكدة",      value: String(confirmed),   inline: true },
      { name: "⚠️ التحذيرات",          value: String(warnings),    inline: true },
      { name: "⏭️ التقييد القادم",      value: require("../utils.js").getDurationLabel(rec.points + 1), inline: true },
      { name: "🕒 آخر مخالفة",         value: lastOffense },
    ],
    timestamp: true,
    footer:    `By ${message.author.tag}`,
  });

  await message.reply({ embeds: [embed] });
}

// ── -مسح سجل @مستخدم | -مسح سجل الجميع ─────────────────────────────────

async function cmdClearRecord(message, args) {
  if (args.includes("الجميع")) {
    saveRecords({});
    await message.reply("🗑️ تم مسح جميع السجلات.");
    return;
  }
  const mentioned = message.mentions.users.first();
  if (!mentioned) { await message.reply("ℹ️ الاستخدام: `-مسح سجل @مستخدم` أو `-مسح سجل الجميع`"); return; }

  const records = getRecords();
  if (!records[mentioned.id]) { await message.reply(`📋 لا يوجد سجل للمستخدم <@${mentioned.id}>.`); return; }

  const old = records[mentioned.id].points;
  delete records[mentioned.id];
  saveRecords(records);
  await message.reply(`🗑️ تم مسح سجل <@${mentioned.id}>. النقاط المحذوفة: **${old}**`);
}

// ── -كلمة إضافة | حذف | قائمة ──────────────────────────────────────────

async function cmdWord(message, args) {
  const custom = readJSON("custom_words.json") || { added: [], removed: [] };

  if (args.startsWith("قائمة")) {
    if (!custom.added.length && !custom.removed.length) { await message.reply("📋 لا توجد كلمات مخصصة."); return; }
    let text = "📋 **الكلمات المخصصة:**\n";
    if (custom.added.length)   text += "\n✅ **مضافة:**\n"  + custom.added.map((w, i) => `${i + 1}. \`${w}\``).join("\n");
    if (custom.removed.length) text += "\n\n❌ **محذوفة:**\n" + custom.removed.map((w, i) => `${i + 1}. \`${w}\``).join("\n");
    await message.reply(text);
    return;
  }

  if (args.startsWith("إضافة") || args.startsWith("اضافة")) {
    const word = args.replace(/^(إضافة|اضافة)\s*/, "").trim();
    if (!word) { await message.reply("ℹ️ `-كلمة إضافة الكلمة`"); return; }
    if (custom.added.map(w => w.toLowerCase()).includes(word.toLowerCase())) {
      await message.reply(`⚠️ \`${word}\` موجودة أصلاً.`); return;
    }
    custom.added.push(word);
    custom.removed = custom.removed.filter(w => w.toLowerCase() !== word.toLowerCase());
    writeJSON("custom_words.json", custom);
    reloadCustomWords(custom.added, custom.removed);
    await message.reply(`✅ تمت إضافة \`${word}\`.`);
    return;
  }

  if (args.startsWith("حذف")) {
    const word = args.replace(/^حذف\s*/, "").trim();
    if (!word) { await message.reply("ℹ️ `-كلمة حذف الكلمة`"); return; }
    const wasAdded = custom.added.map(w => w.toLowerCase()).includes(word.toLowerCase());
    if (wasAdded) custom.added = custom.added.filter(w => w.toLowerCase() !== word.toLowerCase());
    if (!custom.removed.map(w => w.toLowerCase()).includes(word.toLowerCase())) custom.removed.push(word);
    writeJSON("custom_words.json", custom);
    reloadCustomWords(custom.added, custom.removed);
    await message.reply(`🗑️ تمت إزالة \`${word}\`.`);
    return;
  }

  await message.reply("ℹ️ `-كلمة إضافة <كلمة>` | `-كلمة حذف <كلمة>` | `-كلمة قائمة`");
}

// ── -اختصار إضافة <اسم>=<أمر> | حذف <اسم> | قائمة ─────────────────────

async function cmdAlias(message, args, config) {
  if (!config.aliases) config.aliases = {};

  if (args.startsWith("قائمة")) {
    const aliases = config.aliases;
    if (!Object.keys(aliases).length) { await message.reply("📋 لا توجد اختصارات."); return; }
    const list = Object.entries(aliases).map(([k, v]) => `\`${k}\` → \`${v}\``).join("\n");
    await message.reply(`📋 **الاختصارات المخصصة:**\n${list}`);
    return;
  }

  if (args.startsWith("إضافة") || args.startsWith("اضافة")) {
    const pair = args.replace(/^(إضافة|اضافة)\s*/, "").trim();
    const [alias, ...cmdParts] = pair.split("=");
    const cmd = cmdParts.join("=").trim();
    if (!alias || !cmd) { await message.reply("ℹ️ `-اختصار إضافة <اسم>=<أمر>` مثال: `-اختصار إضافة ط=طرد`"); return; }
    config.aliases[alias.trim()] = cmd.trim();
    saveConfig(config);
    await message.reply(`✅ تم إضافة اختصار \`${alias.trim()}\` → \`${cmd.trim()}\``);
    return;
  }

  if (args.startsWith("حذف")) {
    const alias = args.replace(/^حذف\s*/, "").trim();
    if (!config.aliases[alias]) { await message.reply(`⚠️ الاختصار \`${alias}\` غير موجود.`); return; }
    delete config.aliases[alias];
    saveConfig(config);
    await message.reply(`🗑️ تم حذف الاختصار \`${alias}\`.`);
    return;
  }

  await message.reply("ℹ️ `-اختصار إضافة <اسم>=<أمر>` | `-اختصار حذف <اسم>` | `-اختصار قائمة`");
}

// ── -إعداد ──────────────────────────────────────────────────────────────

async function cmdSetup(message, args, config) {
  const parts  = args.trim().split(" ");
  const key    = parts[0];
  const value  = parts.slice(1).join(" ").replace(/<#(\d+)>/, "$1").replace(/<@&(\d+)>/, "$1").trim();

  const validKeys = {
    "قناة-لوق":       "logChannelId",
    "قناة-ترحيب":     "welcomeChannelId",
    "قناة-وداع":      "goodbyeChannelId",
    "قناة-مستوى":     "levelUpChannelId",
    "قناة-مخالفات":   "logChannelModId",
    "رتبة-جديد":      "autoRoleId",
    "رتبة-أكثر":      "weeklyTopRoleId",
    "حذف-تلقائي":     "deleteOnHighSeverity",
  };

  if (!key || !validKeys[key]) {
    const list = Object.keys(validKeys).map(k => `\`${k}\``).join(" | ");
    await message.reply(`ℹ️ الاستخدام: \`-إعداد <الإعداد> <القيمة>\`\n\nالإعدادات المتاحة: ${list}`);
    return;
  }

  config[validKeys[key]] = key === "حذف-تلقائي" ? value === "تشغيل" : value;
  saveConfig(config);
  await message.reply(`✅ تم تعيين \`${key}\` إلى \`${value}\`.`);
}

// ── المساعدة ────────────────────────────────────────────────────────────

async function cmdHelp(message, config) {
  const aliases = config.aliases || {};
  const embeds  = [];

  // Embed 1 — المراقبة والسجلات
  embeds.push(buildEmbed({
    color: 0xff4444,
    title: "📖 أوامر البوت الكاملة",
    description: "جميع الأوامر تبدأ بـ **-**",
    fields: [
      {
        name: "🛡️ المراقبة",
        value:
          "`-تحذير @مستخدم [السبب]` — تحذير مع DM\n" +
          "`-تقييد @مستخدم [دقائق] [السبب]` — تقييد مؤقت\n" +
          "`-طرد @مستخدم [السبب]` — طرد من السيرفر\n" +
          "`-حظر @مستخدم [السبب]` — حظر من السيرفر\n" +
          "`-رفع حظر [ID] [السبب]` — رفع الحظر\n" +
          "`-مسح [عدد]` — حذف رسائل (أقصى 100)",
      },
      {
        name: "📋 السجلات",
        value:
          "`-سجل @مستخدم` — سجل مخالفات مستخدم\n" +
          "`-سجل الجميع` — جميع السجلات مرتبة\n" +
          "`-مسح سجل @مستخدم` — مسح سجل مستخدم\n" +
          "`-مسح سجل الجميع` — مسح جميع السجلات",
      },
    ],
    timestamp: true,
    footer:    "Bot Help",
  }));

  // Embed 2 — الكلمات والاختصارات والإعداد
  embeds.push(buildEmbed({
    color: 0xff8800,
    fields: [
      {
        name: "🔤 الكلمات المحظورة",
        value:
          "`-كلمة إضافة <كلمة>` — إضافة كلمة للحظر\n" +
          "`-كلمة حذف <كلمة>` — حذف كلمة من الحظر\n" +
          "`-كلمة قائمة` — عرض الكلمات المخصصة",
      },
      {
        name: "⚡ الاختصارات",
        value:
          "`-اختصار إضافة <اسم>=<أمر>` — مثال: `-اختصار إضافة ط=طرد`\n" +
          "`-اختصار حذف <اسم>` — حذف اختصار\n" +
          "`-اختصار قائمة` — عرض الاختصارات",
      },
      {
        name: "⚙️ الإعداد",
        value:
          "`-إعداد قناة-لوق #قناة` — قناة سجل الأحداث\n" +
          "`-إعداد قناة-مخالفات #قناة` — قناة المخالفات\n" +
          "`-إعداد قناة-ترحيب #قناة` — قناة الترحيب\n" +
          "`-إعداد قناة-وداع #قناة` — قناة الوداع\n" +
          "`-إعداد قناة-مستوى #قناة` — قناة إشعارات المستوى\n" +
          "`-إعداد رتبة-جديد @رتبة` — الرتبة التلقائية للجدد\n" +
          "`-إعداد رتبة-أكثر @رتبة` — رتبة أكثر متكلم أسبوعياً\n" +
          "`-إعداد حذف-تلقائي تشغيل/إيقاف` — حذف رسائل السباب القوي\n" +
          "`-تطبيق-رتبة` — إعطاء الرتبة لجميع الأعضاء الحاليين",
      },
    ],
    timestamp: true,
    footer:    "Bot Help",
  }));

  // Embed 3 — المستويات والمعلومات والتفاعل والـ Raid
  embeds.push(buildEmbed({
    color: 0xffd700,
    fields: [
      {
        name: "⭐ المستويات والـ XP",
        value:
          "`-ترتيب` — أكثر 10 متكلمين *(للجميع)*\n" +
          "`-مستوى [@مستخدم]` — XP ومستوى مستخدم *(للجميع)*\n" +
          "`-إعادة-xp @مستخدم` — إعادة تعيين XP\n" +
          "`-رتبة-مستوى [رقم] @رتبة` — ربط رتبة بمستوى معين",
      },
      {
        name: "📊 المعلومات",
        value:
          "`-معلومات [@مستخدم]` — معلومات مستخدم كاملة *(للجميع)*\n" +
          "`-سيرفر` — معلومات السيرفر *(للجميع)*\n" +
          "`-دعوات [@مستخدم]` — عدد دعوات مستخدم",
      },
      {
        name: "🎮 التفاعل",
        value:
          '`-استطلاع "السؤال" خيار1 خيار2` — إنشاء استطلاع\n' +
          "`-اختار @شخص1 @شخص2` — اختيار عشوائي من أشخاص\n" +
          "`-اختار خيار1 خيار2 خيار3` — اختيار عشوائي من نص\n" +
          "`-أمر إضافة <أمر>=<رد>` — إضافة أمر مخصص\n" +
          "`-أمر حذف <أمر>` — حذف أمر مخصص\n" +
          "`-أمر قائمة` — عرض الأوامر المخصصة",
      },
      {
        name: "🚨 الـ Raid",
        value:
          "`-رفع-raid` — إنهاء وضع الـ Raid\n" +
          "`-حالة-raid` — التحقق من حالة الـ Raid",
      },
    ],
    footer: "*(للجميع) = لا يحتاج صلاحية مشرف | باقي الأوامر للمشرفين فقط",
    timestamp: true,
  }));

  // Embed 4 — الاختصارات المخصصة (إذا وجدت)
  if (Object.keys(aliases).length) {
    embeds.push(buildEmbed({
      color: 0x5865f2,
      title: "⚡ اختصاراتك المخصصة",
      description: Object.entries(aliases).map(([k, v]) => `\`-${k}\` → \`-${v}\``).join("\n"),
      timestamp: true,
      footer:    "Custom Aliases",
    }));
  }

  await message.reply({ embeds });
}

// ─── تسجيل الحدث في قناة اللوق ──────────────────────────────────────────

async function logAction(guild, config, embed) {
  const channelId = config.logChannelId;
  if (!channelId) return;
  const ch = await guild.channels.fetch(channelId).catch(() => null);
  if (ch) await ch.send({ embeds: [embed] }).catch(() => {});
}

// ── -تطبيق-رتبة ─────────────────────────────────────────────────────────
// يعطي الرتبة التلقائية لجميع الأعضاء الحاليين الذين لا يملكونها

async function cmdApplyRole(message, config) {
  const roleId = config.autoRoleId;
  if (!roleId) {
    await message.reply("⚠️ لم تقم بتعيين رتبة تلقائية بعد. استخدم: `-إعداد رتبة-جديد @رتبة`");
    return;
  }

  const statusMsg = await message.reply("⏳ جاري تطبيق الرتبة على جميع الأعضاء... قد يستغرق هذا بعض الوقت.");

  try {
    const members = await message.guild.members.fetch();
    let added  = 0;
    let skipped = 0;
    let failed  = 0;

    for (const [, member] of members) {
      if (member.user.bot) continue;
      if (member.roles.cache.has(roleId)) { skipped++; continue; }
      try {
        await member.roles.add(roleId);
        added++;
        // تأخير صغير لتجنب rate limit
        await new Promise(r => setTimeout(r, 300));
      } catch {
        failed++;
      }
    }

    await statusMsg.edit(
      `✅ **تم تطبيق الرتبة بنجاح!**

` +
      `📊 **النتائج:**
` +
      `➕ تمت الإضافة: **${added}** عضو
` +
      `⏭️ تم تخطيه (لديهم الرتبة): **${skipped}** عضو
` +
      `❌ فشل: **${failed}** عضو`
    );
  } catch (e) {
    await statusMsg.edit(`❌ حدث خطأ: ${e.message}`);
  }
}

module.exports = { handleDetection, handleButton, handleCommand };
