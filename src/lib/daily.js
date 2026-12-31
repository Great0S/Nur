// Curated rotation of verses and authentic virtues. The verse text itself is
// always fetched from the Quran source, never stored here.

export const VERSE_REFS = [
  "13:28",
  "2:286",
  "94:5",
  "3:139",
  "39:53",
  "2:152",
  "65:3",
  "24:35",
  "55:13",
  "17:80",
  "20:114",
  "25:74",
  "49:13",
  "6:17",
  "14:7",
  "40:60",
  "2:186",
  "8:46",
  "59:22",
  "31:17",
];

export const VIRTUES = [
  {
    text: "The deeds most beloved to Allah are those done consistently, even if they are small.",
    ar: "أحب الأعمال إلى الله أدومها وإن قلّ.",
    source: "Bukhari & Muslim",
    sourceAr: "البخاري ومسلم",
  },
  {
    text: "Whoever believes in Allah and the Last Day should speak good or remain silent.",
    ar: "من كان يؤمن بالله واليوم الآخر فليقل خيرًا أو ليصمت.",
    source: "Bukhari & Muslim",
    sourceAr: "البخاري ومسلم",
  },
  {
    text: "The best of you are those who are best to their families.",
    ar: "خيركم خيركم لأهله.",
    source: "Tirmidhi",
    sourceAr: "الترمذي",
  },
  {
    text: "None of you truly believes until he loves for his brother what he loves for himself.",
    ar: "لا يؤمن أحدكم حتى يحب لأخيه ما يحب لنفسه.",
    source: "Bukhari & Muslim",
    sourceAr: "البخاري ومسلم",
  },
  {
    text: "Allah is gentle and loves gentleness in all matters.",
    ar: "إن الله رفيق يحب الرفق في الأمر كله.",
    source: "Muslim",
    sourceAr: "مسلم",
  },
  {
    text: "Make things easy and do not make them difficult; give glad tidings and do not repel people.",
    ar: "يسّروا ولا تعسّروا، وبشّروا ولا تنفّروا.",
    source: "Bukhari",
    sourceAr: "البخاري",
  },
  {
    text: "A kind word is charity.",
    ar: "الكلمة الطيبة صدقة.",
    source: "Bukhari & Muslim",
    sourceAr: "البخاري ومسلم",
  },
  {
    text: "The strong one is not the good wrestler; the strong one controls himself when angry.",
    ar: "ليس الشديد بالصرعة، إنما الشديد الذي يملك نفسه عند الغضب.",
    source: "Bukhari & Muslim",
    sourceAr: "البخاري ومسلم",
  },
  {
    text: "Whoever treads a path seeking knowledge, Allah makes easy for him a path to Paradise.",
    ar: "من سلك طريقًا يلتمس فيه علمًا سهّل الله له به طريقًا إلى الجنة.",
    source: "Muslim",
    sourceAr: "مسلم",
  },
  {
    text: "Do not belittle any good deed, even meeting your brother with a cheerful face.",
    ar: "لا تحقرن من المعروف شيئًا، ولو أن تلقى أخاك بوجه طلق.",
    source: "Muslim",
    sourceAr: "مسلم",
  },
];

export function dayIndex(length, date = new Date()) {
  const stamp = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000
  );
  return stamp % length;
}