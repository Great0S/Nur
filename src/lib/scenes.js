// The home screen lives inside one nature scene that follows the prayer window,
// so the app shifts with the day instead of sitting on a flat surface.
export const SCENES = {
  fajr: {
    id: "fajr",
    gradient: "linear-gradient(180deg, #1a3348 0%, #c57b68 46%, #f3d7c2 100%)",
    motes: true,
  },
  day: {
    id: "day",
    gradient: "linear-gradient(180deg, #7eb6d6 0%, #d7ecf4 48%, #efe6cf 100%)",
    motes: true,
  },
  asr: {
    id: "asr",
    gradient: "linear-gradient(180deg, #d9894a 0%, #e7c27a 46%, #f4e6c4 100%)",
    motes: true,
  },
  maghrib: {
    id: "maghrib",
    gradient: "linear-gradient(180deg, #3a2158 0%, #c45a4a 52%, #e8a06a 100%)",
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