/**
 * ================================================================
 *  detector.js — محرك الكشف الذكي النهائي
 *  الإصدار: 3.0 النهائي
 *
 *  المميزات:
 *  ✅ كشف الكلمات المشفّرة (خrة، 7mar، ك.ل.ب، ن-ي-ك)
 *  ✅ نظام scoring يمنع false positives
 *  ✅ whitelist للكلمات العادية
 *  ✅ دعم الكلمات المخصصة (إضافة/حذف في runtime)
 *  ✅ دعم عربي/إنجليزي/ألماني
 * ================================================================
 */
"use strict";

// ═══════════════════════════════════════════════════════════════
//  WHITELIST — كلمات عادية تُتجاهل دائماً
// ═══════════════════════════════════════════════════════════════
const WHITELIST_RAW = [
  "اشتغل","اشتغلت","اشتغلنا","اشتغلوا","يشتغل","تشتغل","مشتغل","نشتغل",
  "استغل","استغلال","يستغل","مستغل",
  "شتاء","شتوي","شتوية",
  "ريستارت","restart","start","started","starting","restarted",
  "كسب","كسبت","كسبنا","كسبوا","مكسب","مكاسب","اكتسب","اكتساب","كسبها","كسبه",
  "عكس","معكوس","انعكاس",
  "خرج","خرجت","خرجنا","خروج","يخرج","مخرج","خرجوا",
  "خريف","خريطة","خراج","خراط","خرافة","خردة","خرز",
  "زبدة","زبد","زبادي","زبون","زبائن","زبيب",
  "حسين","محسن","تحسين","احسان","احسن","حسن","حسناء",
  "لعبة","لعب","يلعب","العبة","ملعب","ملاعب","لاعب","لاعبين",
  "كلية","كليات","اكليل",
  "class","classic","classify","classified",
  "assassin","assault","asset","assemble","assess","assist","associate",
  "bass","mass","pass","glass","grass","brass","lass",
  "schatz","schau","schule","schon","schiff","schreib",
  "success","successful","process","discuss",
  "حساب","محاسبة","حسابي","حساباتي",
  "كتب","يكتب","كتابة","مكتبة",
  "نشاط","نشيط","نشيطة",
  "سبب","اسباب","بسبب","بسببه",
  "شرح","يشرح","شرحت","شارح",
  "فكرة","افكار","تفكير","يفكر",
  "نظام","انظمة","منظم","تنظيم",
];

// ═══════════════════════════════════════════════════════════════
//  قائمة الكلمات الأساسية مع الأوزان
//  weight 3 = تكفي وحدها (صريحة جداً)
//  weight 2 = تكفي وحدها (واضحة)
//  weight 1 = تحتاج كلمة ثانية (مجموع ≥ 2)
// ═══════════════════════════════════════════════════════════════
const BASE_WORDS = [
  // ══ عربي — وزن 3 ═══════════════════════════════════════════
  { w: "نيك",            weight: 3 },
  { w: "منيوك",          weight: 3 },
  { w: "انيك",           weight: 3 },
  { w: "تنيك",           weight: 3 },
  { w: "ينيك",           weight: 3 },
  { w: "نياكه",          weight: 3 },
  { w: "نيكتك",          weight: 3 },
  { w: "طيزك",           weight: 3 },
  { w: "طيزه",           weight: 3 },
  { w: "طيزها",          weight: 3 },
  { w: "كسك",            weight: 3 },
  { w: "كسه",            weight: 3 },
  { w: "كسها",           weight: 3 },
  { w: "كسمك",           weight: 3 },
  { w: "كسام",           weight: 3 },
  { w: "زبك",            weight: 3 },
  { w: "زبه",            weight: 3 },
  { w: "زبها",           weight: 3 },
  { w: "شرموط",          weight: 3 },
  { w: "شرموطه",         weight: 3 },
  { w: "شراميط",         weight: 3 },
  { w: "قحبه",           weight: 3 },
  { w: "قحاب",           weight: 3 },
  { w: "عاهره",          weight: 3 },
  { w: "عاهر",           weight: 3 },
  { w: "ابن القحبه",     weight: 3 },
  { w: "بنت القحبه",     weight: 3 },
  { w: "ابن الحرام",     weight: 3 },
  { w: "بنت الحرام",     weight: 3 },
  { w: "ابن الكلب",      weight: 3 },
  { w: "بنت الكلب",      weight: 3 },
  { w: "يلعن ابوك",      weight: 3 },
  { w: "يلعن امك",       weight: 3 },
  { w: "يلعن دينك",      weight: 3 },
  { w: "يلعن دينه",      weight: 3 },
  { w: "العن امك",       weight: 3 },
  { w: "العن ابوك",      weight: 3 },
  { w: "خرا عليك",       weight: 3 },
  { w: "خرا عليه",       weight: 3 },
  { w: "ديوث",           weight: 3 },
  { w: "مخنث",           weight: 3 },
  { w: "خول",            weight: 3 },
  { w: "لوطي",           weight: 3 },
  { w: "زانيه",          weight: 3 },
  { w: "زاني",           weight: 3 },
  // ══ عربي — وزن 2 ═══════════════════════════════════════════
  { w: "كلب",            weight: 2 },
  { w: "كلبه",           weight: 2 },
  { w: "حمار",           weight: 2 },
  { w: "حماره",          weight: 2 },
  { w: "خنزير",          weight: 2 },
  { w: "خنزيره",         weight: 2 },
  { w: "قرد",            weight: 2 },
  { w: "قرده",           weight: 2 },
  { w: "خرا",            weight: 2 },
  { w: "خره",            weight: 2 },
  { w: "خراء",           weight: 2 },
  { w: "طيز",            weight: 2 },
  { w: "نذل",            weight: 2 },
  { w: "نذيل",           weight: 2 },
  { w: "سافل",           weight: 2 },
  { w: "سافله",          weight: 2 },
  { w: "لعين",           weight: 2 },
  { w: "لعينه",          weight: 2 },
  { w: "ملعون",          weight: 2 },
  { w: "ملعونه",         weight: 2 },
  { w: "حقير",           weight: 2 },
  { w: "حقيره",          weight: 2 },
  { w: "وسخ",            weight: 2 },
  { w: "وسخه",           weight: 2 },
  { w: "خبيث",           weight: 2 },
  { w: "خبيثه",          weight: 2 },
  { w: "متخلف",          weight: 2 },
  { w: "متخلفه",         weight: 2 },
  { w: "وقح",            weight: 2 },
  { w: "وقحه",           weight: 2 },
  { w: "منافق",          weight: 2 },
  { w: "منافقه",         weight: 2 },
  { w: "فاسق",           weight: 2 },
  { w: "فاسقه",          weight: 2 },
  { w: "زباله",          weight: 2 },
  { w: "زفت",            weight: 2 },
  // ══ عربي — وزن 1 ═══════════════════════════════════════════
  { w: "غبي",            weight: 1 },
  { w: "غبيه",           weight: 1 },
  { w: "احمق",           weight: 1 },
  { w: "حمقاء",          weight: 1 },
  { w: "ابله",           weight: 1 },
  { w: "معتوه",          weight: 1 },
  { w: "معتوهه",         weight: 1 },
  { w: "بليد",           weight: 1 },
  { w: "بليده",          weight: 1 },
  { w: "تافه",           weight: 1 },
  { w: "تافهه",          weight: 1 },
  { w: "مجنون",          weight: 1 },
  { w: "مجنونه",         weight: 1 },
  { w: "سخيف",           weight: 1 },
  { w: "سخيفه",          weight: 1 },
  { w: "كذاب",           weight: 1 },
  { w: "كذابه",          weight: 1 },
  { w: "خايس",           weight: 1 },
  { w: "خايسه",          weight: 1 },
  { w: "حيوان",          weight: 1 },
  { w: "بهيمه",          weight: 1 },
  { w: "اخرس",           weight: 1 },
  { w: "اخرسي",          weight: 1 },
  { w: "يخزيك",          weight: 1 },
  { w: "يخزيه",          weight: 1 },
  // ── مشفّرة لاتيني لكلمات عربية (رومانية) ──────────────────────
  { w: "klb",            weight: 2 },
  { w: "7mr",            weight: 2 },
  { w: "5ra",            weight: 2 },
  { w: "nyk",            weight: 3 },
  { w: "tyz",            weight: 2 },
  { w: "ks",             weight: 2 },
  { w: "zb",             weight: 2 },
  // ══ إنجليزي — وزن 3 ════════════════════════════════════════
  { w: "motherfucker",   weight: 3 },
  { w: "sonofabitch",    weight: 3 },
  { w: "killyourself",   weight: 3 },
  { w: "killurself",     weight: 3 },
  // ══ إنجليزي — وزن 2 ════════════════════════════════════════
  { w: "fucking",        weight: 2 },
  { w: "fucked",         weight: 2 },
  { w: "fucker",         weight: 2 },
  { w: "bullshit",       weight: 2 },
  { w: "asshole",        weight: 2 },
  { w: "bastard",        weight: 2 },
  { w: "bitch",          weight: 2 },
  { w: "whore",          weight: 2 },
  { w: "nigger",         weight: 2 },
  { w: "nigga",          weight: 2 },
  { w: "faggot",         weight: 2 },
  { w: "dickhead",       weight: 2 },
  { w: "dumbass",        weight: 2 },
  { w: "wanker",         weight: 2 },
  { w: "arsehole",       weight: 2 },
  // ══ إنجليزي — وزن 1 ════════════════════════════════════════
  { w: "fuck",           weight: 1 },
  { w: "shit",           weight: 1 },
  { w: "cunt",           weight: 1 },
  { w: "dick",           weight: 1 },
  { w: "cock",           weight: 1 },
  { w: "pussy",          weight: 1 },
  { w: "slut",           weight: 1 },
  { w: "retard",         weight: 1 },
  { w: "idiot",          weight: 1 },
  { w: "moron",          weight: 1 },
  { w: "prick",          weight: 1 },
  { w: "twat",           weight: 1 },
  // ══ ألماني — وزن 3 ══════════════════════════════════════════
  { w: "hurensohn",      weight: 3 },
  // ══ ألماني — وزن 2 ══════════════════════════════════════════
  { w: "wichser",        weight: 2 },
  { w: "schlampe",       weight: 2 },
  { w: "arschloch",      weight: 2 },
  { w: "ficken",         weight: 2 },
  { w: "vollidiot",      weight: 2 },
  { w: "dreckssau",      weight: 2 },
  { w: "miststuck",      weight: 2 },
  // ══ ألماني — وزن 1 ══════════════════════════════════════════
  { w: "scheisse",       weight: 1 },
  { w: "kacke",          weight: 1 },
  { w: "dummkopf",       weight: 1 },
  { w: "verdammt",       weight: 1 },
  { w: "penner",         weight: 1 },
  { w: "trottel",        weight: 1 },
];

const SCORE_THRESHOLD = 2;

// ═══════════════════════════════════════════════════════════════
//  متغيرات الكلمات المخصصة (تُحدَّث في runtime)
// ═══════════════════════════════════════════════════════════════
let CUSTOM_ADDED   = [];  // كلمات أضافها المشرف
let CUSTOM_REMOVED = [];  // كلمات حذفها المشرف (من الأصلية)

// ═══════════════════════════════════════════════════════════════
//  جداول التحويل
// ═══════════════════════════════════════════════════════════════

function latinToArabic(s) {
  s = s.replace(/kh/g, "خ"); s = s.replace(/gh/g, "غ");
  s = s.replace(/sh/g, "ش"); s = s.replace(/th/g, "ث");
  s = s.replace(/ch/g, "ش"); s = s.replace(/dh/g, "ذ");
  s = s.replace(/ph/g, "ف");
  s = s.replace(/b/g,  "ب"); s = s.replace(/t/g,  "ت");
  s = s.replace(/j/g,  "ج"); s = s.replace(/h/g,  "ه");
  s = s.replace(/d/g,  "د"); s = s.replace(/r/g,  "ر");
  s = s.replace(/z/g,  "ز"); s = s.replace(/s/g,  "س");
  s = s.replace(/f/g,  "ف"); s = s.replace(/q/g,  "ق");
  s = s.replace(/k/g,  "ك"); s = s.replace(/l/g,  "ل");
  s = s.replace(/m/g,  "م"); s = s.replace(/n/g,  "ن");
  s = s.replace(/w/g,  "و"); s = s.replace(/y/g,  "ي");
  s = s.replace(/p/g,  "ب"); s = s.replace(/v/g,  "ف");
  s = s.replace(/g/g,  "ج"); s = s.replace(/c/g,  "ك");
  s = s.replace(/x/g,  "كس");
  s = s.replace(/a/g,  "ا"); s = s.replace(/e/g,  "ي");
  s = s.replace(/i/g,  "ي"); s = s.replace(/u/g,  "و");
  s = s.replace(/o/g,  "و");
  return s;
}

// ═══════════════════════════════════════════════════════════════
//  تنظيف كلمة واحدة
// ═══════════════════════════════════════════════════════════════

function cleanToken(raw) {
  let t = raw.toLowerCase();

  // إزالة Unicode الخفي والتشكيل
  t = t.replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, "");
  t = t.replace(/[\u064B-\u065F\u0640]/g, "");

  // توحيد الحروف العربية
  t = t.replace(/[أإآٱ]/g, "ا");
  t = t.replace(/ة/g, "ه");
  t = t.replace(/ى/g, "ي");
  t = t.replace(/ؤ/g, "و");
  t = t.replace(/ئ/g, "ي");

  // German umlauts
  t = t.replace(/ü/g, "u").replace(/ö/g, "o").replace(/ä/g, "a").replace(/ß/g, "ss");

  // تحويل الأرقام → حروف (قبل حساب النسبة)
  t = t.replace(/3/g, "ع");
  t = t.replace(/5/g, "خ");
  t = t.replace(/7/g, "ح");
  t = t.replace(/2/g, "ء");
  t = t.replace(/6/g, "ط");
  t = t.replace(/8/g, "ق");
  t = t.replace(/9/g, "ص");
  t = t.replace(/4/g, "a");
  t = t.replace(/0/g, "o");
  t = t.replace(/1/g, "i");
  t = t.replace(/@/g, "a");

  // احسب نسبة العربي بعد تحويل الأرقام
  const arabicCount = (t.match(/[\u0600-\u06FF]/g) || []).length;
  const latinCount  = (t.match(/[a-z]/g) || []).length;

  // إذا فيه أي حرف عربي واحد → حوّل اللاتيني إلى عربي
  if (arabicCount >= 1 && latinCount >= 1) {
    t = latinToArabic(t);
  }

  // حذف كل الرموز المتبقية (تبقى عربي ولاتيني فقط)
  t = t.replace(/[^a-z\u0600-\u06FF]/g, "");

  // طيّ التكرار (هههه → هه)
  t = t.replace(/(.)\1{2,}/g, "$1$1");

  return t;
}

// ═══════════════════════════════════════════════════════════════
//  دمج الـ tokens القصيرة المتجاورة
//  يحل مشكلة: خr.ة → [خر, ه] → خره
//  المنطق: tokens متجاورة مجموع أطوالها ≤ 8 → تُدمج
// ═══════════════════════════════════════════════════════════════

function mergeShortAdjacentTokens(tokens) {
  if (tokens.length <= 1) return tokens;
  const result = [];
  let i = 0;
  while (i < tokens.length) {
    // إذا الـ token الحالي قصير (≤4 أحرف) → جرّب دمجه مع التالي
    if (tokens[i].length <= 4 && i + 1 < tokens.length) {
      const merged = tokens[i] + tokens[i + 1];
      if (merged.length <= 8) {
        result.push(merged);
        i += 2;
        continue;
      }
    }
    result.push(tokens[i]);
    i++;
  }
  // إذا تغير الطول → كرر مرة ثانية للحالات مثل خ.r.ة (3 tokens)
  if (result.length < tokens.length) {
    return mergeShortAdjacentTokens(result);
  }
  return result;
}

// ═══════════════════════════════════════════════════════════════
//  جمع الحروف المفردة المتتالية
//  ك.ل.ب → ['ك','ل','ب'] → 'كلب'
// ═══════════════════════════════════════════════════════════════

function mergeConsecutiveSingleChars(tokens) {
  const result = [];
  let i = 0;
  while (i < tokens.length) {
    if (tokens[i].length === 1) {
      let merged = tokens[i];
      let j = i + 1;
      while (j < tokens.length && tokens[j].length === 1) {
        merged += tokens[j];
        j++;
      }
      result.push(merged);
      i = j;
    } else {
      result.push(tokens[i]);
      i++;
    }
  }
  return result;
}

// ═══════════════════════════════════════════════════════════════
//  تجهيز القوائم مسبقاً
// ═══════════════════════════════════════════════════════════════

// whitelist منظّفة
const WHITELIST = new Set();
for (const w of WHITELIST_RAW) {
  WHITELIST.add(w.toLowerCase());
  const c = cleanToken(w);
  if (c) WHITELIST.add(c);
}

// تجهيز كلمة مسيئة واحدة
function prepareEntry(entry) {
  const rawWords = entry.w.toLowerCase()
    .replace(/[\u064B-\u065F\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .split(/\s+/).filter(w => w.length > 0);

  const cleanedParts = rawWords.map(w => cleanToken(w)).filter(c => c.length > 0);
  const cleanedFull  = cleanedParts.join("");
  if (!cleanedFull) return null;

  return {
    original:     entry.w,
    cleaned:      cleanedFull,
    cleanedParts,
    weight:       entry.weight,
    isPhrase:     rawWords.length > 1,
    exactOnly:    cleanedFull.length <= 3,
  };
}

// القائمة الأساسية المعالجة
let PROCESSED_WORDS = BASE_WORDS
  .map(prepareEntry)
  .filter(Boolean)
  .sort((a, b) => {
    if (a.isPhrase !== b.isPhrase) return a.isPhrase ? -1 : 1;
    return b.weight - a.weight;
  });

// ═══════════════════════════════════════════════════════════════
//  تحديث الكلمات المخصصة في runtime
// ═══════════════════════════════════════════════════════════════

function reloadCustomWords(added, removed) {
  CUSTOM_ADDED   = added   || [];
  CUSTOM_REMOVED = removed || [];

  // أعد بناء القائمة الكاملة
  const removedSet = new Set(CUSTOM_REMOVED.map(w => w.toLowerCase().trim()));

  // الكلمات الأصلية مطروحاً منها المحذوفة
  const baseFiltered = BASE_WORDS.filter(e => !removedSet.has(e.w.toLowerCase()));

  // الكلمات المضافة بوزن 2 افتراضياً
  const addedEntries = CUSTOM_ADDED.map(w => ({ w: w.trim(), weight: 2 }));

  PROCESSED_WORDS = [...baseFiltered, ...addedEntries]
    .map(prepareEntry)
    .filter(Boolean)
    .sort((a, b) => {
      if (a.isPhrase !== b.isPhrase) return a.isPhrase ? -1 : 1;
      return b.weight - a.weight;
    });
}

// ═══════════════════════════════════════════════════════════════
//  الدالة الرئيسية للتحليل
// ═══════════════════════════════════════════════════════════════

function analyzeMessage(rawText) {
  if (!rawText || !rawText.trim()) {
    return { found: false, score: 0, matches: [] };
  }

  // تطبيع النص
  let text = rawText.toLowerCase();
  text = text.replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, "");
  text = text.replace(/[\u064B-\u065F\u0640]/g, "");
  text = text.replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
  text = text.replace(/ü/g, "u").replace(/ö/g, "o").replace(/ä/g, "a").replace(/ß/g, "ss");

  // تقطيع إلى tokens خام
  const rawTokens = text
    .split(/[\s\t\n\r.,،!?؟:;"'()\[\]{}<>\/\\|@#%^&*+=~`_\-]+/)
    .filter(t => t.length > 0);

  const wordCount = rawTokens.length;

  // تنظيف كل token
  const cleanedTokens = rawTokens.map(t => cleanToken(t));

  // الأحرف المجمّعة — مرحلتان:
  // 1. دمج الحروف المفردة المتتالية: ك.ل.ب → كلب
  // 2. دمج الـ tokens القصيرة المتجاورة: خr.ة → [خر,ه] → خره
  const singleMerged = mergeConsecutiveSingleChars(cleanedTokens);
  const shortMerged  = mergeShortAdjacentTokens(singleMerged);
  // إعادة تنظيف بعد الدمج للحالات المختلطة
  const mergedTokens = [...new Set([...singleMerged, ...shortMerged])]
    .map(t => t.length > 1 && /[a-z]/.test(t) && /[؀-ۿ]/.test(t) ? cleanToken(t) : t);

  // مجموعة كل الـ tokens للفحص
  const allVariants = [...new Set([...cleanedTokens, ...mergedTokens])].filter(t => t.length > 0);

  let totalScore = 0;
  const matches  = [];
  const usedIdx  = new Set();

  // ── 1. فحص الجمل المركّبة (أعلى أولوية) ──────────────────
  for (const entry of PROCESSED_WORDS) {
    if (!entry.isPhrase) continue;
    for (let i = 0; i <= cleanedTokens.length - entry.cleanedParts.length; i++) {
      const window = cleanedTokens.slice(i, i + entry.cleanedParts.length).join("");
      if (window === entry.cleaned || window.includes(entry.cleaned)) {
        totalScore += entry.weight;
        matches.push({
          original:    rawTokens.slice(i, i + entry.cleanedParts.length).join(" "),
          matchedWord: entry.original,
          weight:      entry.weight,
        });
        for (let k = i; k < i + entry.cleanedParts.length; k++) usedIdx.add(k);
        break;
      }
    }
    if (totalScore >= SCORE_THRESHOLD) break;
  }

  // ── 2. فحص كل token ────────────────────────────────────────
  for (let idx = 0; idx < cleanedTokens.length; idx++) {
    if (usedIdx.has(idx)) continue;

    const cleaned  = cleanedTokens[idx];
    const original = rawTokens[idx];
    if (!cleaned || cleaned.length === 0) continue;

    // whitelist
    if (WHITELIST.has(original) || WHITELIST.has(cleaned)) continue;

    // الـ variants لهذا الـ token (مع المدمج)
    const variants = [...new Set([cleaned, mergedTokens[idx]].filter(Boolean))];

    for (const entry of PROCESSED_WORDS) {
      if (entry.isPhrase) continue;

      let isMatch = false;
      for (const v of variants) {
        if (!v) continue;
        if (entry.exactOnly) {
          isMatch = v === entry.cleaned;
        } else {
          isMatch = v.includes(entry.cleaned);
          // حماية: لا تطابق إذا الكلمة المسيئة أقصر جداً من الكلمة المفحوصة
          if (isMatch && entry.cleaned.length <= 3 && entry.cleaned.length < v.length * 0.55) {
            isMatch = false;
          }
        }
        if (isMatch) break;
      }

      if (isMatch) {
        // الكلمات الخفيفة (weight=1) في رسالة قصيرة ≤3 كلمات → ترتفع لـ 2
        const effectiveWeight = (entry.weight === 1 && wordCount <= 3) ? 2 : entry.weight;
        totalScore += effectiveWeight;
        matches.push({ original, matchedWord: entry.original, weight: effectiveWeight });
        usedIdx.add(idx);
        break;
      }
    }

    if (totalScore >= SCORE_THRESHOLD * 4) break;
  }

  // ── 3. فحص الـ tokens المدمجة (ك.ل.ب) ────────────────────
  const checkedMerged = new Set();
  for (let i = 0; i < mergedTokens.length; i++) {
    const merged = mergedTokens[i];
    if (!merged || merged === cleanedTokens[i] || checkedMerged.has(merged)) continue;
    if (WHITELIST.has(merged)) continue;
    checkedMerged.add(merged);

    for (const entry of PROCESSED_WORDS) {
      if (entry.isPhrase) continue;
      let isMatch = false;
      if (entry.exactOnly) {
        isMatch = merged === entry.cleaned;
      } else {
        isMatch = merged.includes(entry.cleaned);
        if (isMatch && entry.cleaned.length <= 3 && entry.cleaned.length < merged.length * 0.55) {
          isMatch = false;
        }
      }
      if (isMatch) {
        totalScore += entry.weight;
        matches.push({ original: merged, matchedWord: entry.original, weight: entry.weight, source: "merged" });
        break;
      }
    }
    if (totalScore >= SCORE_THRESHOLD) break;
  }

  // ── تحديد نوع المخالفة ────────────────────────────────────────
  //
  // isEncoded — هل الرسالة مشفّرة؟
  //   يكتشف: رموز فاصلة، أرقام كحروف، خلط عربي+لاتيني في كلمة واحدة
  //
  const hasSymbols   = /[.\-_]/.test(rawText);
  const hasNumbers   = /[2-9]/.test(rawText);
  const hasMerged    = matches.some(m => m.source === "merged");
  const hasMixedWord = rawText.split(/\s+/).some(word => {
    const hasAr = /[؀-ۿ]/.test(word);
    const hasLt = /[a-zA-Z]/.test(word);
    return hasAr && hasLt;
  });
  const isEncoded = hasSymbols || hasNumbers || hasMerged || hasMixedWord;

  // severity — نعتمد على أعلى weight لمطابقة واحدة (لا نضاعف بسبب عد مرتين)
  const maxWeight = matches.length > 0 ? Math.max(...matches.map(m => m.weight)) : 0;
  // المشفّرة دائماً تحتاج مراجعة مشرف حتى لو خطيرة
  const severity  = isEncoded ? "medium" : (maxWeight >= 3 ? "high" : "medium");

  return {
    found:     totalScore >= SCORE_THRESHOLD,
    score:     totalScore,
    matches,
    isEncoded,
    severity,
  };
}
module.exports = { analyzeMessage, reloadCustomWords, SCORE_THRESHOLD };
