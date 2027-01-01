import { DIACRITIZER_ENGINES } from "./registry.js";
import { diacritizeWithLibtashkeel, normalizeLibtashkeelOptions } from "../providers/libtashkeel.js";
import { diacritizeWithMishkal, normalizeMishkalOptions } from "./mishkal.js";
import { diacritizeWithShakkala, normalizeShakkalaOptions } from "./shakkala.js";
import { diacritizeWithShakkelha, normalizeShakkelhaOptions } from "./shakkelha.js";
import { diacritizeWithCatt, normalizeCattOptions } from "./catt.js";

export { DIACRITIZER_ENGINES, getDiacritizerConfig } from "./registry.js";

/**
 * Unified dispatcher for Arabic diacritizers (libtashkeel, mishkal, shakkala, shakkelha, catt, none).
 */
export async function diacritizeArabicText({
  text,
  engine = "libtashkeel",
  options = {},
  ort = null,
  session = null,
}) {
  const source = String(text ?? "").trim();
  const activeEngine = DIACRITIZER_ENGINES[engine] ? engine : "libtashkeel";

  if (!source || activeEngine === "none") {
    return { text: source, applied: false, engine: "none" };
  }

  if (activeEngine === "mishkal") {
    return diacritizeWithMishkal(source, options);
  }
  if (activeEngine === "shakkala") {
    return diacritizeWithShakkala(source, options);
  }
  if (activeEngine === "shakkelha") {
    return diacritizeWithShakkelha(source, options);
  }
  if (activeEngine === "catt") {
    return diacritizeWithCatt(source, options);
  }

  // Default: libtashkeel (requires ort & session if running via worker)
  return diacritizeWithLibtashkeel({
    ort,
    session,
    text: source,
    options,
  });
}
