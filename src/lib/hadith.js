import CHAPTERS from "./hadith-chapters.json";

const ARABIC_COLLECTIONS = {
  bukhari: "صحيح البخاري",
  muslim: "صحيح مسلم",
  abudawud: "سنن أبي داود",
  tirmidhi: "جامع الترمذي",
  nasai: "سنن النسائي",
  ibnmajah: "سنن ابن ماجه",
  malik: "موطأ مالك",
  nawawi: "الأربعون النووية",
  qudsi: "الأحاديث القدسية",
  dehlawi: "أربعون الدهلوي",
  riyadussalihin: "رياض الصالحين",
  shamail: "الشمائل المحمدية",
  ahmed: "مسند أحمد",
  darimi: "سنن الدارمي",
};

export function collectionLabel(id, fallback, language = "ar") {
  if (language !== "ar") return fallback || id;
  return ARABIC_COLLECTIONS[id] || fallback || id;
}

// The hadith source ships chapter titles in English only, so the Arabic titles
// travel with the app and the library reads as Arabic when Arabic is chosen.
export function sectionLabel(collection, section, fallback, language = "ar") {
  if (language !== "ar") return fallback || "";
  const chapters = CHAPTERS[collection];
  if (!chapters) return fallback || "";
  return chapters[section] || chapters[0] || fallback || "";
}