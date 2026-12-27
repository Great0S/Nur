// The editions endpoint lists far more reciters than the audio CDN actually
// serves, so this is a hand-checked catalogue: every entry here has audio that
// plays. "cdn" reciters serve one file per ayah from islamic.network; the
// "everyayah" ones publish the whole mushaf the same way, from their own mirror.
export const RECITERS = [
  { id: "ar.alafasy", ar: "مشاري راشد العفاسي", en: "Mishary Rashid Alafasy", source: "cdn", qualities: [128, 64] },
  { id: "ghamdi", ar: "سعد الغامدي", en: "Saad Al-Ghamdi", source: "everyayah", folder: "Ghamadi_40kbps" },
  { id: "ar.abdurrahmaansudais", ar: "عبد الرحمن السديس", en: "Abdul Rahman Al-Sudais", source: "cdn", qualities: [64] },
  { id: "ar.saoodshuraym", ar: "سعود الشريم", en: "Saud Al-Shuraim", source: "cdn", qualities: [64] },
  { id: "ar.mahermuaiqly", ar: "ماهر المعيقلي", en: "Maher Al-Muaiqly", source: "cdn", qualities: [128, 64] },
  { id: "ar.husary", ar: "محمود خليل الحصري", en: "Mahmoud Khalil Al-Husary", source: "cdn", qualities: [128, 64] },
  { id: "ar.minshawi", ar: "محمد صديق المنشاوي", en: "Mohamed Siddiq Al-Minshawi", source: "cdn", qualities: [128] },
  { id: "ar.abdulbasitmurattal", ar: "عبد الباسط عبد الصمد (مرتل)", en: "Abdul Basit (Murattal)", source: "cdn", qualities: [64] },
  { id: "ar.shaatree", ar: "أبو بكر الشاطري", en: "Abu Bakr Ash-Shaatree", source: "cdn", qualities: [128, 64] },
  { id: "ar.ahmedajamy", ar: "أحمد بن علي العجمي", en: "Ahmed Al-Ajamy", source: "cdn", qualities: [128, 64] },
  { id: "ar.hudhaify", ar: "علي بن عبد الرحمن الحذيفي", en: "Ali Al-Hudhaify", source: "cdn", qualities: [128, 64] },
  {
    id: "yasser-dossari",
    ar: "ياسر الدوسري",
    en: "Yasser Al-Dosari",
    source: "everyayah",
    folder: "Yasser_Ad-Dussary_128kbps",
    aliases: ["ar.yasseraldossari"],
  },
  {
    id: "nasser-qatami",
    ar: "ناصر القطامي",
    en: "Nasser Al-Qatami",
    source: "everyayah",
    folder: "Nasser_Alqatami_128kbps",
    aliases: ["ar.nasseralqatami"],
  },
  {
    id: "fares-abbad",
    ar: "فارس عباد",
    en: "Fares Abbad",
    source: "everyayah",
    folder: "Fares_Abbad_64kbps",
    aliases: ["ar.faresabbad"],
  },
  { id: "ali-jaber", ar: "علي جابر", en: "Ali Jaber", source: "everyayah", folder: "Ali_Jaber_64kbps" },
  {
    id: "tablawi",
    ar: "محمد الطبلاوي",
    en: "Mohammed Al-Tablaway",
    source: "everyayah",
    folder: "Mohammad_al_Tablaway_128kbps",
    aliases: ["ar.mohamedtablawi"],
  },
  {
    id: "mustafa-ismail",
    ar: "مصطفى إسماعيل",
    en: "Mustafa Ismail",
    source: "everyayah",
    folder: "Mustafa_Ismail_48kbps",
    aliases: ["ar.mustafaismail"],
  },
  {
    id: "budair",
    ar: "صلاح البدير",
    en: "Salah Al-Budair",
    source: "everyayah",
    folder: "Salah_Al_Budair_128kbps",
    aliases: ["ar.salahalbudair"],
  },
  {
    id: "juhani",
    ar: "عبد الله عواد الجهني",
    en: "Abdullah Awad Al-Juhani",
    source: "everyayah",
    folder: "Abdullaah_3awwaad_Al-Juhaynee_128kbps",
    aliases: ["ar.abdullahawadaljuhani"],
  },
  { id: "ar.hanirifai", ar: "هاني الرفاعي", en: "Hani Ar-Rifai", source: "cdn", qualities: [64] },
  { id: "ar.muhammadayyoub", ar: "محمد أيوب", en: "Muhammad Ayyoub", source: "cdn", qualities: [128] },
  { id: "ar.muhammadjibreel", ar: "محمد جبريل", en: "Muhammad Jibreel", source: "cdn", qualities: [128] },
  {
    id: "abdul-kareem",
    ar: "محمد عبد الكريم",
    en: "Muhammad Abdul-Kareem",
    source: "everyayah",
    folder: "Muhammad_AbdulKareem_128kbps",
    aliases: ["ar.muhammadabdulkareem"],
  },
  { id: "ar.abdullahbasfar", ar: "عبد الله بصفر", en: "Abdullah Basfar", source: "cdn", qualities: [64] },
  { id: "ar.aymanswoaid", ar: "أيمن سويد", en: "Ayman Sowaid", source: "cdn", qualities: [64] },
  { id: "ar.husarymujawwad", ar: "الحصري (مجوّد)", en: "Al-Husary (Mujawwad)", source: "cdn", qualities: [128, 64] },
  { id: "ar.minshawimujawwad", ar: "المنشاوي (مجوّد)", en: "Al-Minshawi (Mujawwad)", source: "cdn", qualities: [64] },
  { id: "ar.abdulsamad", ar: "عبد الباسط عبد الصمد", en: "Abdul Basit Abdus-Samad", source: "cdn", qualities: [64] },
  {
    id: "qasim",
    ar: "عبد المحسن القاسم",
    en: "Abdul Muhsin Al-Qasim",
    source: "everyayah",
    folder: "Muhsin_Al_Qasim_192kbps",
    aliases: ["ar.abdulmuhsinalqasim"],
  },
  {
    id: "bukhatir",
    ar: "صلاح بو خاطر",
    en: "Salah Bukhatir",
    source: "everyayah",
    folder: "Salaah_AbdulRahman_Bukhatir_128kbps",
    aliases: ["ar.salahbukhatir"],
  },
  {
    id: "yaser-salamah",
    ar: "ياسر سلامة",
    en: "Yaser Salamah",
    source: "everyayah",
    folder: "Yaser_Salamah_128kbps",
    aliases: ["ar.yasersalamah"],
  },
  {
    id: "matroud",
    ar: "عبد الله المطرود",
    en: "Abdullah Matroud",
    source: "everyayah",
    folder: "Abdullah_Matroud_128kbps",
    aliases: ["ar.abdullahmatroud"],
  },
  {
    id: "abdulbasit-mujawwad",
    ar: "عبد الباسط (مجوّد)",
    en: "Abdul Basit (Mujawwad)",
    source: "everyayah",
    folder: "Abdul_Basit_Mujawwad_128kbps",
    aliases: ["ar.abdulbasitmujawwad"],
  },
  {
    id: "husary-muallim",
    ar: "الحصري (المعلّم)",
    en: "Al-Husary (Muallim)",
    source: "everyayah",
    folder: "Husary_Muallim_128kbps",
  },
  {
    id: "neana",
    ar: "أحمد نعينع",
    en: "Ahmed Neana",
    source: "everyayah",
    folder: "Ahmed_Neana_128kbps",
    aliases: ["ar.ahmedneana"],
  },
  {
    id: "alaqimy",
    ar: "أكرم العلاقمي",
    en: "Akram Al-Alaqimy",
    source: "everyayah",
    folder: "Akram_AlAlaqimy_128kbps",
    aliases: ["ar.akramalaqimy"],
  },
  {
    id: "mansoori",
    ar: "كريم منصوري",
    en: "Karim Mansoori",
    source: "everyayah",
    folder: "Karim_Mansoori_40kbps",
    aliases: ["ar.karimmansoori"],
  },
  {
    id: "ali-hajjaj",
    ar: "علي حجاج السويسي",
    en: "Ali Hajjaj Al-Suesy",
    source: "everyayah",
    folder: "Ali_Hajjaj_AlSuesy_128kbps",
    aliases: ["ar.alihajjajsouissi"],
  },
  {
    id: "minshawi-teacher",
    ar: "المنشاوي (المعلّم)",
    en: "Al-Minshawi (Teacher)",
    source: "everyayah",
    folder: "Minshawy_Teacher_128kbps",
    aliases: ["ar.minshawiteacher"],
  },
  {
    id: "al-banna",
    ar: "محمود علي البنا",
    en: "Mahmoud Ali Al-Banna",
    source: "everyayah",
    folder: "mahmoud_ali_al_banna_32kbps",
    aliases: ["ar.mahmoudalialbanna"],
  },
  {
    id: "aziz-alili",
    ar: "عزيز عليلي",
    en: "Aziz Alili",
    source: "everyayah",
    folder: "aziz_alili_128kbps",
    aliases: ["ar.azizalili"],
  },
  {
    id: "tunaiji",
    ar: "خليفة الطنيجي",
    en: "Khalifa Al-Tunaiji",
    source: "everyayah",
    folder: "khalefa_al_tunaiji_64kbps",
    aliases: ["ar.khalifaaltunaiji"],
  },
  {
    id: "sahl-yassin",
    ar: "سهل ياسين",
    en: "Sahl Yassin",
    source: "everyayah",
    folder: "Sahl_Yassin_128kbps",
    aliases: ["ar.sahlyasin"],
  },
  {
    id: "qahtani",
    ar: "خالد القحطاني",
    en: "Khalid Al-Qahtani",
    source: "everyayah",
    folder: "Khaalid_Abdullaah_al-Qahtaanee_192kbps",
    aliases: ["ar.khaledalqahtani"],
  },
  {
    id: "nabil-rifai",
    ar: "نبيل الرفاعي",
    en: "Nabil Ar-Rifai",
    source: "everyayah",
    folder: "Nabil_Rifa3i_48kbps",
    aliases: ["ar.nabilarrifai"],
  },
];

export const DEFAULT_RECITER = "ar.alafasy";

const BY_ID = new Map();
for (const reciter of RECITERS) {
  BY_ID.set(reciter.id, reciter);
  for (const alias of reciter.aliases || []) BY_ID.set(alias, reciter);
}

export function reciterById(id) {
  return BY_ID.get(id) || null;
}

export function resolveReciter(id) {
  return reciterById(id) || reciterById(DEFAULT_RECITER);
}

export function reciterOptions(language = "ar") {
  return RECITERS.map((reciter) => ({
    value: reciter.id,
    label: language === "ar" ? reciter.ar : reciter.en,
  }));
}

export function reciterNameFor(id, language = "ar") {
  const reciter = reciterById(id);
  if (!reciter) return "";
  return language === "ar" ? reciter.ar : reciter.en;
}

const pad = (value, size) => String(value).padStart(size, "0");

// Everyayah mirrors one file per ayah, named by surah and ayah (002255.mp3).
export function reciterAudioUrl(reciterId, { globalNumber, surah, ayah }, quality = "128") {
  const reciter = resolveReciter(reciterId);
  if (reciter.source === "everyayah") {
    return `https://everyayah.com/data/${reciter.folder}/${pad(surah, 3)}${pad(ayah, 3)}.mp3`;
  }
  const wanted = Number(quality);
  const chosen = reciter.qualities.includes(wanted) ? wanted : reciter.qualities[0];
  return `https://cdn.islamic.network/quran/audio/${chosen}/${reciter.id}/${globalNumber}.mp3`;
}