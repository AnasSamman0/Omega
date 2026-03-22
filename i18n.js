/**
 * i18n.js — نظام الترجمة متعدد اللغات
 * اللغات: العربية، الإنجليزية، البرتغالية، الإسبانية، الروسية
 */
"use strict";

const fs   = require("fs");
const path = require("path");
const { getConfig, saveConfig, readJSON, writeJSON } = require("./utils.js");

const LOCALES_DIR  = path.join(__dirname, "locales");
const SUPPORTED    = ["ar", "en", "pt", "es", "ru"];
const DEFAULT_LANG = "ar";

// Cache للترجمات
const _translations = {};

// تحميل جميع الترجمات
function loadAll() {
  for (const lang of SUPPORTED) {
    try {
      const file = path.join(LOCALES_DIR, `${lang}.json`);
      _translations[lang] = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (e) {
      console.error(`❌ Failed to load locale ${lang}:`, e.message);
    }
  }
  console.log(`🌐 Loaded ${Object.keys(_translations).length} languages: ${SUPPORTED.join(", ")}`);
}

// الحصول على لغة السيرفر
function getLang(guildId) {
  const config = getConfig();
  return config.languages?.[guildId] || DEFAULT_LANG;
}

// تعيين لغة السيرفر
function setLang(guildId, lang) {
  if (!SUPPORTED.includes(lang)) return false;
  const config = getConfig();
  if (!config.languages) config.languages = {};
  config.languages[guildId] = lang;
  saveConfig(config);
  return true;
}

// الترجمة الرئيسية
// t("key", guildId, arg1, arg2, ...)
function t(key, guildId, ...args) {
  const lang    = getLang(guildId);
  const strings = _translations[lang] || _translations[DEFAULT_LANG] || {};
  let   str     = strings[key] || _translations[DEFAULT_LANG]?.[key] || key;

  // استبدال {0}, {1}, {2}...
  args.forEach((arg, i) => {
    str = str.replace(new RegExp(`\\{${i}\\}`, "g"), String(arg));
  });

  return str;
}

// اختصار للاستخدام مع interaction
function tg(key, interaction, ...args) {
  const guildId = interaction?.guildId || interaction?.guild?.id;
  return t(key, guildId, ...args);
}

// معلومات اللغات
const LANG_INFO = {
  ar: { name: "🇸🇦 العربية",    code: "ar" },
  en: { name: "🇺🇸 English",     code: "en" },
  pt: { name: "🇧🇷 Português",   code: "pt" },
  es: { name: "🇪🇸 Español",     code: "es" },
  ru: { name: "🇷🇺 Русский",     code: "ru" },
};

module.exports = { loadAll, getLang, setLang, t, tg, SUPPORTED, LANG_INFO, DEFAULT_LANG };
