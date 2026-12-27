// The home screen lives inside one nature scene that follows the prayer window,
// so the app shifts with the day instead of sitting on a flat surface.
export const SCENES = {
  fajr: {
    id: "fajr",
    image:
      "https://media.base44.com/images/public/6b0c3ffe354e5ae916adc19c/1b9618fc6606e9304e81823383a91d2a_generated_image.png",
    motes: true,
  },
  day: {
    id: "day",
    image:
      "https://media.base44.com/images/public/6b0c3ffe354e5ae916adc19c/9550585bf783cdfdf0cd17ac274339ee_generated_image.png",
    motes: true,
  },
  asr: {
    id: "asr",
    image:
      "https://media.base44.com/images/public/6b0c3ffe354e5ae916adc19c/b9fa5590b2db5d2739c6c0e3f485bc03_generated_image.png",
    motes: true,
  },
  maghrib: {
    id: "maghrib",
    image:
      "https://media.base44.com/images/public/6b0c3ffe354e5ae916adc19c/b485b5f1262c0c16124985dfc03e9e53_generated_image.png",
    motes: true,
  },
  night: {
    id: "night",
    image:
      "https://media.base44.com/images/public/6b0c3ffe354e5ae916adc19c/3731582e275a356bfd38bf24f3d83c61_generated_image.png",
    stars: true,
  },
};

const MARKS = [
  ["Fajr", "fajr"],
  ["Sunrise", "day"],
  ["Dhuhr", "day"],
  ["Asr", "asr"],
  ["Maghrib", "maghrib"],
  ["Isha", "night"],
];

function minutesOf(value) {
  const [hours, minutes] = String(value || "")
    .slice(0, 5)
    .split(":")
    .map(Number);
  return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : null;
}

export function sceneKeyFor(timings, date = new Date()) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  let scene = null;
  let scheduled = false;
  for (const [name, key] of MARKS) {
    const at = minutesOf(timings?.[name]);
    if (at == null) continue;
    scheduled = true;
    if (at <= minutes) scene = key;
  }
  if (scheduled) return scene || "night";
  // Without times yet the device clock still carries the scene.
  const hour = date.getHours();
  if (hour < 5) return "night";
  if (hour < 8) return "fajr";
  if (hour < 15) return "day";
  if (hour < 18) return "asr";
  if (hour < 20) return "maghrib";
  return "night";
}