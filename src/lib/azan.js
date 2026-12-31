import { digits } from "@/lib/format";

// Ten recorded adhans, numbered so nothing is claimed about who is calling.
export const AZAN_VOICES = Array.from({ length: 10 }, (_, position) => ({
  id: `azan${position + 1}`,
  number: position + 1,
  label: `الأذان ${digits(position + 1, "ar")}`,
  labelEn: `Azan ${position + 1}`,
  url: `https://www.islamcan.com/audio/adhan/azan${position + 1}.mp3`,
}));

export const DEFAULT_AZAN_VOICE = AZAN_VOICES[0].id;

export const AZAN_PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

export function azanVoiceOptions(language = "ar") {
  const isAr = language === "ar";
  return AZAN_VOICES.map((voice) => ({
    value: voice.id,
    label: isAr ? voice.label : voice.labelEn,
  }));
}

export function azanUrl(voiceId) {
  const voice = AZAN_VOICES.find((item) => item.id === voiceId);
  return (voice || AZAN_VOICES[0]).url;
}