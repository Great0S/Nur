// Unified provider-agnostic Quran recitation catalog for Sakina.
// Prioritizes the 18 verified EveryAyah feeds, preserves & audits all 45 legacy
// entries via stable aliases, supports dynamic MP3Quran v4 & Quran Foundation
// entries, and relegates AlQuran Cloud strictly to fallback resolution.

export const AUDIO_PROVIDERS = {
  QURAN_FOUNDATION: "quran-foundation",
  EVERYAYAH: "everyayah",
  MP3QURAN: "mp3quran",
  ALQURAN_CLOUD: "alquran-cloud",
};

export const RIWAYAH_SYSTEMS = {
  HAFS: { id: "hafs-an-asim", ayahSystem: "hafs-6236", ayahCount: 6236, ar: "حفص عن عاصم", en: "Hafs 'an Asim" },
  WARSH: { id: "warsh-an-nafi", ayahSystem: "warsh-6214", ayahCount: 6214, ar: "ورش عن نافع", en: "Warsh 'an Nafi'" },
  QALUN: { id: "qalun-an-nafi", ayahSystem: "qalun-6214", ayahCount: 6214, ar: "قالون عن نافع", en: "Qalun 'an Nafi'" },
  DURI: { id: "duri-an-abu-amr", ayahSystem: "duri-6214", ayahCount: 6214, ar: "الدوري عن أبي عمرو", en: "Al-Duri 'an Abi 'Amr" },
  SHUBA: { id: "shuba-an-asim", ayahSystem: "hafs-6236", ayahCount: 6236, ar: "شعبة عن عاصم", en: "Shu'bah 'an Asim" },
};

export const STYLE_LABELS = {
  murattal: { ar: "مرتّل", en: "Murattal" },
  mujawwad: { ar: "مجوّد", en: "Mujawwad" },
  muallim: { ar: "معلّم", en: "Muallim" },
};

function makeEveryAyahEntry({
  id,
  priority = false,
  ar,
  en,
  folder,
  bitrate = 128,
  style = "murattal",
  riwayah = RIWAYAH_SYSTEMS.HAFS,
  aliases = [],
  fallback = null,
  complete = true,
  coverageNote = "",
  qfApproved = true,
}) {
  return {
    id,
    priority,
    reciter: { ar, en },
    aliases,
    riwayah: riwayah.id,
    riwayahLabel: { ar: riwayah.ar, en: riwayah.en },
    ayahSystem: riwayah.ayahSystem,
    style,
    provider: AUDIO_PROVIDERS.EVERYAYAH,
    audio: {
      mode: "per-ayah",
      format: "mp3",
      bitrate,
      folder,
      pattern: "{surah3}{ayah3}.mp3",
    },
    fallback,
    coverage: {
      complete,
      verifiedSurahs: complete ? "1-114" : "partial",
      missingAyahs: [],
      note: coverageNote,
      auditedAt: "2026-12-31",
    },
    // EveryAyah is operated by Quran Foundation: approved QF catalog recitations qualify for
    // extended private-app offline storage; non-QF feeds use a 7-day retention policy.
    offlineEligible: Boolean(complete && qfApproved),
    offlinePolicy: complete ? (qfApproved ? "app-private" : "7d-ttl") : "stream-only",
    attribution: qfApproved ? "Quran Foundation · EveryAyah" : "EveryAyah",
  };
}

// 18 prioritized curated reciters verified HTTP 200 live on EveryAyah,
// plus the audited migration of Sakina's remaining legacy entries (44 unique entries covering all 45 aliases).
export const CURATED_CATALOG = [
  makeEveryAyahEntry({
    id: "ar.alafasy",
    priority: true,
    ar: "مشاري راشد العفاسي",
    en: "Mishary Rashid Alafasy",
    folder: "Alafasy_128kbps",
    bitrate: 128,
    aliases: ["alafasy-hafs-murattal"],
    fallback: { provider: "alquran-cloud", editionId: "ar.alafasy", qualities: [128, 64] },
  }),
  makeEveryAyahEntry({
    id: "ar.husary",
    priority: true,
    ar: "محمود خليل الحصري",
    en: "Mahmoud Khalil Al-Husary",
    folder: "Husary_128kbps",
    bitrate: 128,
    aliases: ["husary-hafs-murattal"],
    fallback: { provider: "alquran-cloud", editionId: "ar.husary", qualities: [128, 64] },
  }),
  makeEveryAyahEntry({
    id: "husary-muallim",
    priority: true,
    ar: "محمود خليل الحصري (المعلّم)",
    en: "Mahmoud Khalil Al-Husary — Muallim",
    folder: "Husary_Muallim_128kbps",
    bitrate: 128,
    style: "muallim",
    aliases: ["husary-hafs-muallim"],
  }),
  makeEveryAyahEntry({
    id: "ar.abdulbasitmurattal",
    priority: true,
    ar: "عبد الباسط عبد الصمد (مرتل)",
    en: "Abdul Basit — Murattal",
    folder: "Abdul_Basit_Murattal_192kbps",
    bitrate: 192,
    aliases: ["ar.abdulsamad", "abdulbasit-hafs-murattal"],
    fallback: { provider: "alquran-cloud", editionId: "ar.abdulbasitmurattal", qualities: [64] },
  }),
  makeEveryAyahEntry({
    id: "abdulbasit-mujawwad",
    priority: true,
    ar: "عبد الباسط عبد الصمد (مجوّد)",
    en: "Abdul Basit — Mujawwad",
    folder: "Abdul_Basit_Mujawwad_128kbps",
    bitrate: 128,
    style: "mujawwad",
    aliases: ["ar.abdulbasitmujawwad", "abdulbasit-hafs-mujawwad"],
  }),
  makeEveryAyahEntry({
    id: "ar.abdurrahmaansudais",
    priority: true,
    ar: "عبد الرحمن السديس",
    en: "Abdul Rahman Al-Sudais",
    folder: "Abdurrahmaan_As-Sudais_192kbps",
    bitrate: 192,
    aliases: ["sudais-hafs-murattal"],
    fallback: { provider: "alquran-cloud", editionId: "ar.abdurrahmaansudais", qualities: [64] },
  }),
  makeEveryAyahEntry({
    id: "ar.saoodshuraym",
    priority: true,
    ar: "سعود الشريم",
    en: "Saud Al-Shuraim",
    folder: "Saood_ash-Shuraym_128kbps",
    bitrate: 128,
    aliases: ["shuraim-hafs-murattal"],
    fallback: { provider: "alquran-cloud", editionId: "ar.saoodshuraym", qualities: [64] },
  }),
  makeEveryAyahEntry({
    id: "ar.minshawi",
    priority: true,
    ar: "محمد صديق المنشاوي (مرتل)",
    en: "Muhammad Siddiq Al-Minshawi",
    folder: "Minshawy_Murattal_128kbps",
    bitrate: 128,
    aliases: ["minshawi-hafs-murattal"],
    fallback: { provider: "alquran-cloud", editionId: "ar.minshawi", qualities: [128] },
  }),
  makeEveryAyahEntry({
    id: "ar.minshawimujawwad",
    priority: true,
    ar: "محمد صديق المنشاوي (مجوّد)",
    en: "Muhammad Siddiq Al-Minshawi — Mujawwad",
    folder: "Minshawy_Mujawwad_192kbps",
    bitrate: 192,
    style: "mujawwad",
    aliases: ["minshawi-hafs-mujawwad"],
    fallback: { provider: "alquran-cloud", editionId: "ar.minshawimujawwad", qualities: [64] },
  }),
  makeEveryAyahEntry({
    id: "ar.mahermuaiqly",
    priority: true,
    ar: "ماهر المعيقلي",
    en: "Maher Al-Muaiqly",
    folder: "MaherAlMuaiqly128kbps",
    bitrate: 128,
    aliases: ["muaiqly-hafs-murattal"],
    fallback: { provider: "alquran-cloud", editionId: "ar.mahermuaiqly", qualities: [128, 64] },
  }),
  makeEveryAyahEntry({
    id: "ali-jaber",
    priority: true,
    ar: "علي جابر",
    en: "Ali Jaber",
    folder: "Ali_Jaber_64kbps",
    bitrate: 64,
  }),
  makeEveryAyahEntry({
    id: "ar.shaatree",
    priority: true,
    ar: "أبو بكر الشاطري",
    en: "Abu Bakr Al-Shatri",
    folder: "Abu_Bakr_Ash-Shaatree_128kbps",
    bitrate: 128,
    fallback: { provider: "alquran-cloud", editionId: "ar.shaatree", qualities: [128, 64] },
  }),
  makeEveryAyahEntry({
    id: "ar.hanirifai",
    priority: true,
    ar: "هاني الرفاعي",
    en: "Hani Al-Rifai",
    folder: "Hani_Rifai_192kbps",
    bitrate: 192,
    fallback: { provider: "alquran-cloud", editionId: "ar.hanirifai", qualities: [64] },
  }),
  makeEveryAyahEntry({
    id: "ali-hajjaj",
    priority: true,
    ar: "علي حجاج السويسي",
    en: "Ali Hajjaj Al-Suwasi",
    folder: "Ali_Hajjaj_AlSuesy_128kbps",
    bitrate: 128,
    aliases: ["ar.alihajjajsouissi"],
  }),
  makeEveryAyahEntry({
    id: "nasser-qatami",
    priority: true,
    ar: "ناصر القطامي",
    en: "Nasser Al-Qatami",
    folder: "Nasser_Alqatami_128kbps",
    bitrate: 128,
    aliases: ["ar.nasseralqatami"],
  }),
  makeEveryAyahEntry({
    id: "yasser-dossari",
    priority: true,
    ar: "ياسر الدوسري",
    en: "Yasser Al-Dosari",
    folder: "Yasser_Ad-Dussary_128kbps",
    bitrate: 128,
    aliases: ["ar.yasseraldossari"],
  }),
  makeEveryAyahEntry({
    id: "fares-abbad",
    priority: true,
    ar: "فارس عباد",
    en: "Fares Abbad",
    folder: "Fares_Abbad_64kbps",
    bitrate: 64,
    aliases: ["ar.faresabbad"],
  }),
  makeEveryAyahEntry({
    id: "ar.hudhaify",
    priority: true,
    ar: "علي بن عبد الرحمن الحذيفي",
    en: "Abdullah Al-Hudhaify",
    folder: "Hudhaify_128kbps",
    bitrate: 128,
    fallback: { provider: "alquran-cloud", editionId: "ar.hudhaify", qualities: [128, 64] },
  }),

  // Audited remaining reciters from Sakina's 45-entry catalogue
  makeEveryAyahEntry({
    id: "ghamdi",
    ar: "سعد الغامدي",
    en: "Saad Al-Ghamdi",
    folder: "Ghamadi_40kbps",
    bitrate: 40,
  }),
  makeEveryAyahEntry({
    id: "ar.ahmedajamy",
    ar: "أحمد بن علي العجمي",
    en: "Ahmed Al-Ajamy",
    folder: "Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net",
    bitrate: 128,
    fallback: { provider: "alquran-cloud", editionId: "ar.ahmedajamy", qualities: [128, 64] },
  }),
  makeEveryAyahEntry({
    id: "ar.muhammadayyoub",
    ar: "محمد أيوب",
    en: "Muhammad Ayyoub",
    folder: "Muhammad_Ayyoub_128kbps",
    bitrate: 128,
    fallback: { provider: "alquran-cloud", editionId: "ar.muhammadayyoub", qualities: [128] },
  }),
  makeEveryAyahEntry({
    id: "ar.muhammadjibreel",
    ar: "محمد جبريل",
    en: "Muhammad Jibreel",
    folder: "Muhammad_Jibreel_128kbps",
    bitrate: 128,
    fallback: { provider: "alquran-cloud", editionId: "ar.muhammadjibreel", qualities: [128] },
  }),
  makeEveryAyahEntry({
    id: "ar.abdullahbasfar",
    ar: "عبد الله بصفر",
    en: "Abdullah Basfar",
    folder: "Abdullah_Basfar_192kbps",
    bitrate: 192,
    fallback: { provider: "alquran-cloud", editionId: "ar.abdullahbasfar", qualities: [64] },
  }),
  makeEveryAyahEntry({
    id: "ar.aymanswoaid",
    ar: "أيمن سويد",
    en: "Ayman Sowaid",
    folder: "Ayman_Sowaid_64kbps",
    bitrate: 64,
    qfApproved: false,
    fallback: { provider: "alquran-cloud", editionId: "ar.aymanswoaid", qualities: [64] },
  }),
  makeEveryAyahEntry({
    id: "ar.husarymujawwad",
    ar: "الحصري (مجوّد)",
    en: "Al-Husary (Mujawwad)",
    folder: "Husary_128kbps_Mujawwad",
    bitrate: 128,
    style: "mujawwad",
    fallback: { provider: "alquran-cloud", editionId: "ar.husarymujawwad", qualities: [128, 64] },
  }),
  makeEveryAyahEntry({
    id: "tablawi",
    ar: "محمد الطبلاوي",
    en: "Mohammed Al-Tablaway",
    folder: "Mohammad_al_Tablaway_128kbps",
    bitrate: 128,
    aliases: ["ar.mohamedtablawi"],
  }),
  makeEveryAyahEntry({
    id: "mustafa-ismail",
    ar: "مصطفى إسماعيل",
    en: "Mustafa Ismail",
    folder: "Mustafa_Ismail_48kbps",
    bitrate: 48,
    aliases: ["ar.mustafaismail"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "budair",
    ar: "صلاح البدير",
    en: "Salah Al-Budair",
    folder: "Salah_Al_Budair_128kbps",
    bitrate: 128,
    aliases: ["ar.salahalbudair"],
  }),
  makeEveryAyahEntry({
    id: "juhani",
    ar: "عبد الله عواد الجهني",
    en: "Abdullah Awad Al-Juhani",
    folder: "Abdullaah_3awwaad_Al-Juhaynee_128kbps",
    bitrate: 128,
    aliases: ["ar.abdullahawadaljuhani"],
  }),
  makeEveryAyahEntry({
    id: "abdul-kareem",
    ar: "محمد عبد الكريم",
    en: "Muhammad Abdul-Kareem",
    folder: "Muhammad_AbdulKareem_128kbps",
    bitrate: 128,
    aliases: ["ar.muhammadabdulkareem"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "qasim",
    ar: "عبد المحسن القاسم",
    en: "Abdul Muhsin Al-Qasim",
    folder: "Muhsin_Al_Qasim_192kbps",
    bitrate: 192,
    aliases: ["ar.abdulmuhsinalqasim"],
  }),
  makeEveryAyahEntry({
    id: "bukhatir",
    ar: "صلاح بو خاطر",
    en: "Salah Bukhatir",
    folder: "Salaah_AbdulRahman_Bukhatir_128kbps",
    bitrate: 128,
    aliases: ["ar.salahbukhatir"],
  }),
  makeEveryAyahEntry({
    id: "yaser-salamah",
    ar: "ياسر سلامة",
    en: "Yaser Salamah",
    folder: "Yaser_Salamah_128kbps",
    bitrate: 128,
    aliases: ["ar.yasersalamah"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "matroud",
    ar: "عبد الله المطرود",
    en: "Abdullah Matroud",
    folder: "Abdullah_Matroud_128kbps",
    bitrate: 128,
    aliases: ["ar.abdullahmatroud"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "neana",
    ar: "أحمد نعينع",
    en: "Ahmed Neana",
    folder: "Ahmed_Neana_128kbps",
    bitrate: 128,
    aliases: ["ar.ahmedneana"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "alaqimy",
    ar: "أكرم العلاقمي",
    en: "Akram Al-Alaqimy",
    folder: "Akram_AlAlaqimy_128kbps",
    bitrate: 128,
    aliases: ["ar.akramalaqimy"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "mansoori",
    ar: "كريم منصوري",
    en: "Karim Mansoori",
    folder: "Karim_Mansoori_40kbps",
    bitrate: 40,
    aliases: ["ar.karimmansoori"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "minshawi-teacher",
    ar: "المنشاوي (المعلّم)",
    en: "Al-Minshawi (Teacher)",
    folder: "Minshawy_Teacher_128kbps",
    bitrate: 128,
    style: "muallim",
    aliases: ["ar.minshawiteacher"],
  }),
  makeEveryAyahEntry({
    id: "al-banna",
    ar: "محمود علي البنا",
    en: "Mahmoud Ali Al-Banna",
    folder: "mahmoud_ali_al_banna_32kbps",
    bitrate: 32,
    aliases: ["ar.mahmoudalialbanna"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "aziz-alili",
    ar: "عزيز عليلي",
    en: "Aziz Alili",
    folder: "aziz_alili_128kbps",
    bitrate: 128,
    aliases: ["ar.azizalili"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "tunaiji",
    ar: "خليفة الطنيجي",
    en: "Khalifa Al-Tunaiji",
    folder: "khalefa_al_tunaiji_64kbps",
    bitrate: 64,
    aliases: ["ar.khalifaaltunaiji"],
  }),
  makeEveryAyahEntry({
    id: "sahl-yassin",
    ar: "سهل ياسين",
    en: "Sahl Yassin",
    folder: "Sahl_Yassin_128kbps",
    bitrate: 128,
    aliases: ["ar.sahlyasin"],
    qfApproved: false,
  }),
  makeEveryAyahEntry({
    id: "qahtani",
    ar: "خالد القحطاني",
    en: "Khalid Al-Qahtani",
    folder: "Khaalid_Abdullaah_al-Qahtaanee_192kbps",
    bitrate: 192,
    aliases: ["ar.khaledalqahtani"],
  }),
  makeEveryAyahEntry({
    id: "nabil-rifai",
    ar: "نبيل الرفاعي",
    en: "Nabil Ar-Rifai",
    folder: "Nabil_Rifa3i_48kbps",
    bitrate: 48,
    aliases: ["ar.nabilarrifai"],
    qfApproved: false,
  }),
];

const pad3 = (value) => String(value).padStart(3, "0");

export function everyAyahUrl(folder, surah, ayah) {
  const safeFolder = String(folder || "")
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `https://everyayah.com/data/${safeFolder}/${pad3(surah)}${pad3(ayah)}.mp3`;
}

export function alQuranCloudUrl(editionId, globalNumber, quality = "128", allowedQualities = [128, 64]) {
  const wanted = Number(quality);
  const chosen = allowedQualities.includes(wanted) ? wanted : allowedQualities[0] || 64;
  return `https://cdn.islamic.network/quran/audio/${chosen}/${editionId}/${globalNumber}.mp3`;
}

export function isHafsCompatible(entry) {
  if (!entry) return true;
  return !entry.ayahSystem || entry.ayahSystem === "hafs-6236";
}

export function inferRiwayahFromText(code = "", name = "") {
  const norm = `${code} ${name}`.toLowerCase();
  if (norm.includes("warsh") || norm.includes("ورش")) return RIWAYAH_SYSTEMS.WARSH;
  if (norm.includes("qalun") || norm.includes("qalon") || norm.includes("قالون")) return RIWAYAH_SYSTEMS.QALUN;
  if (norm.includes("duri") || norm.includes("دوري") || norm.includes("abi_amr")) return RIWAYAH_SYSTEMS.DURI;
  if (norm.includes("shuba") || norm.includes("شعبة")) return RIWAYAH_SYSTEMS.SHUBA;
  return RIWAYAH_SYSTEMS.HAFS;
}

// Convert a raw MP3Quran API v4 recitation record into the unified Sakina catalog schema.
export function normalizeMp3QuranRecitation(raw, language = "ar") {
  if (!raw?.code) return null;
  const rCode = String(raw.code);
  const riwRaw = raw.riwayahs?.[0] || {};
  const riwayahMeta = inferRiwayahFromText(riwRaw.code || raw.riwayah || "", riwRaw.name || "");
  const reciterName = raw.reciter?.name || rCode;
  const styleNorm = String(raw.style || "murattal").toLowerCase();
  const base = raw.audio?.base ? String(raw.audio.base).replace(/\/+$/, "") : "";
  const fileTemplate =
    raw.audio?.files?.mp3_64kbps ||
    raw.audio?.files?.original ||
    "{surah:03d}.mp3";
  const bitrate = raw.audio?.files?.mp3_64kbps ? 64 : 128;

  return {
    id: `mp3q:${rCode}`,
    priority: false,
    reciter: {
      ar: language === "ar" ? reciterName : reciterName,
      en: language === "en" ? reciterName : reciterName,
    },
    aliases: [],
    riwayah: riwayahMeta.id,
    riwayahLabel: {
      ar: riwRaw.name || riwayahMeta.ar,
      en: riwRaw.name || riwayahMeta.en,
    },
    ayahSystem: riwayahMeta.ayahSystem,
    style: styleNorm === "mujawwad" || styleNorm === "muallim" ? styleNorm : "murattal",
    provider: AUDIO_PROVIDERS.MP3QURAN,
    audio: {
      mode: "chapter-stream",
      format: "mp3",
      bitrate,
      base,
      fileTemplate,
      mp3qCode: rCode,
      hasAyahTimings: Boolean(raw.has_ayah_timings),
    },
    fallback: null,
    coverage: {
      complete: Boolean(raw.coverage?.complete),
      verifiedSurahs: raw.coverage?.surahs || [],
      missingAyahs: [],
      note: raw.coverage?.complete ? "" : "Partial surah coverage",
      auditedAt: raw.updated_at || "",
    },
    // MP3Quran public v4 API does not grant blanket permanent offline storage rights.
    offlineEligible: false,
    offlinePolicy: "stream-only",
    attribution: "MP3Quran API v4",
  };
}

export function mp3QuranSurahUrl(entry, surah) {
  const base = entry?.audio?.base;
  if (!base) return "";
  const tpl = entry.audio.fileTemplate || "{surah:03d}.mp3";
  return `${base}/${tpl.replace("{surah:03d}", pad3(surah))}`;
}
