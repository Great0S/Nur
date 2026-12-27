const RECITERS = {
  "ar.alafasy": "مشاري العفاسي",
  "ar.abdulbasitmurattal": "عبد الباسط عبد الصمد",
  "ar.abdulbasitmujawwad": "عبد الباسط عبد الصمد (مجوّد)",
  "ar.abdurrahmaansudais": "عبد الرحمن السديس",
  "ar.ahmedajamy": "أحمد بن علي العجمي",
  "ar.aymanswoaid": "أيمن سويد",
  "ar.hanirifai": "هاني الرفاعي",
  "ar.hudhaify": "علي الحذيفي",
  "ar.husary": "محمود خليل الحصري",
  "ar.husarymujawwad": "محمود خليل الحصري (مجوّد)",
  "ar.mahermuaiqly": "ماهر المعيقلي",
  "ar.minshawi": "محمد صديق المنشاوي",
  "ar.minshawimujawwad": "محمد صديق المنشاوي (مجوّد)",
  "ar.muhammadayyoub": "محمد أيوب",
  "ar.muhammadjibreel": "محمد جبريل",
  "ar.parhizgar": "پرهیزگار",
  "ar.saoodshuraym": "سعود الشريم",
  "ar.shaatree": "أبو بكر الشاطري",
};

export function reciterName(id, fallback, language = "ar") {
  if (language !== "ar") return fallback || id;
  return RECITERS[id] || fallback || id;
}

const EDITIONS = {
  "ar.muyassar": "التفسير الميسر",
  "ar.jalalayn": "تفسير الجلالين",
  "ar.miqbas": "تفسير ابن عباس",
  "ar.baghawi": "تفسير البغوي",
  "ar.qurtubi": "تفسير القرطبي",
  "ar.tabari": "تفسير الطبري",
  "ar.waseet": "التفسير الوسيط",
  "ar.saddi": "تفسير السعدي",
  "en.sahih": "الإنجليزية · صحيح إنترناشونال",
  "en.pickthall": "الإنجليزية · بيكثال",
  "en.yusufali": "الإنجليزية · يوسف علي",
  "fr.hamidullah": "الفرنسية · حميد الله",
  "tr.diyanet": "التركية · ديانت",
  "ur.jalandhry": "الأردية · جالندري",
  "ru.kuliev": "الروسية · كولييف",
  "id.indonesian": "الإندونيسية",
};

export function editionLabel(id, fallback, language = "ar") {
  if (language !== "ar") return fallback || id;
  if (EDITIONS[id]) return EDITIONS[id];
  if (/[\u0600-\u06FF]/.test(fallback || "")) return fallback;
  return fallback || id;
}

const GRADES = {
  Sahih: "صحيح",
  "Sahih - Agreed Upon": "صحيح متفق عليه",
  "Hasan": "حسن",
  "Hasan Sahih": "حسن صحيح",
  "Da'if": "ضعيف",
  "Sahih (Darussalam)": "صحيح (دار السلام)",
  "Sahih Muslim": "صحيح مسلم",
  "Sahih al-Bukhari": "صحيح البخاري",
};

export function gradeLabel(grade, language = "ar") {
  if (language !== "ar") return grade || "";
  return GRADES[grade] || grade || "";
}

const SCHOLARS = {
  "Al-Albani": "الألباني",
  "Zubair Ali Zai": "زبير علي زئي",
  "Darussalam": "دار السلام",
  "Salim al-Hilali": "سليم الهلالي",
  "Al-Bukhari": "البخاري",
  "Muslim": "مسلم",
  "Abu Dawud": "أبو داود",
  "At-Tirmidhi": "الترمذي",
  "An-Nasa'i": "النسائي",
  "Ibn Majah": "ابن ماجه",
  "Ahmad": "أحمد",
};

export function scholarLabel(name, language = "ar") {
  if (language !== "ar") return name || "";
  return SCHOLARS[name] || name || "";
}