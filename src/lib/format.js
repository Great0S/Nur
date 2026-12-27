const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function arabicDigits(value) {
  return String(value ?? "").replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)]);
}

export function digits(value, language = "ar") {
  return language === "ar" ? arabicDigits(value) : String(value ?? "");
}

export function formatNumber(value, language = "ar") {
  return digits(value, language);
}

// Prayer times read as "٥:١٢ ص" in Arabic; other languages keep 24-hour time.
export function formatClock(value, language = "ar") {
  const raw = String(value || "").slice(0, 5);
  if (!/^\d{1,2}:\d{2}$/.test(raw)) return raw;
  if (language !== "ar") return raw;
  const [hour, minute] = raw.split(":").map(Number);
  const suffix = hour < 12 ? "ص" : "م";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${arabicDigits(hour12)}:${arabicDigits(String(minute).padStart(2, "0"))} ${suffix}`;
}