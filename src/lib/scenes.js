// The home screen lives inside one nature scene that follows the prayer window,
// so the app shifts with the day instead of sitting on a flat surface.
export const SCENES = {
  fajr: {
    id: "fajr",
    gradient: "linear-gradient(180deg, #132839 0%, #7d483e 48%, #473230 100%)",
    motes: true,
  },
  day: {
    id: "day",
    gradient: "linear-gradient(180deg, #1f5470 0%, #2f6c82 48%, #3c4f44 100%)",
    motes: true,
  },
  asr: {
    id: "asr",
    gradient: "linear-gradient(180deg, #693c1e 0%, #7b5324 46%, #453726 100%)",
    motes: true,
  },
  maghrib: {
    id: "maghrib",
    gradient: "linear-gradient(180deg, #2d1847 0%, #7a3430 52%, #4a2a24 100%)",
    motes: true,
  },
  night: {
    id: "night",
    gradient: "linear-gradient(180deg, #070d18 0%, #15233d 55%, #1d3348 100%)",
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