// Shared dynamic CDN + offline Cache Storage loader for `@diffusionstudio/piper-wasm@1.0.0`
// (`piper_phonemize.wasm` + `piper_phonemize.data`) via `@mintplex-labs/piper-tts-web@1.0.5` ESM wrapper.
// Used inside the TTS Web Worker by both Piper Voices (clartts AR, joe EN) and Nabra-7M (Arabic).
// Zero WASM/data assets are bundled in the app JS build; once fetched, assets persist offline
// in Cache Storage (`sakina.tts.phonemizer.v1`).
// Upstream eSpeak-NG phoneme data/engine is GPL-3.0; wrapper scripts are MIT.

export const PIPER_PHONEMIZE_ESM_URL =
  "https://cdn.jsdelivr.net/npm/@mintplex-labs/piper-tts-web@1.0.5/dist/piper-o91UDS6e.js";
export const PIPER_PHONEMIZE_WASM_URL =
  "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm";
export const PIPER_PHONEMIZE_DATA_URL =
  "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data";

const PHONEMIZER_CACHE_NAME = "sakina.tts.phonemizer.v1";

let createFnPromise = null;
let cachedWasmBlobUrl = null;
let cachedDataBlobUrl = null;
let assetWarmPromise = null;

async function fetchAndCacheBlobUrl(cache, url, mimeType) {
  if (cache) {
    const cached = await cache.match(url).catch(() => null);
    if (cached && cached.ok) {
      const blob = await cached.blob();
      return URL.createObjectURL(blob);
    }
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching phonemizer asset: ${url}`);
  }
  const cloned = response.clone();
  const buf = await response.arrayBuffer();
  if (cache) {
    await cache.put(url, cloned).catch(() => {});
  }
  return URL.createObjectURL(new Blob([buf], { type: mimeType }));
}

async function ensurePhonemizerAssets(onStatus) {
  if (!createFnPromise) {
    createFnPromise = import(/* @vite-ignore */ PIPER_PHONEMIZE_ESM_URL)
      .then((mod) => {
        const fn = mod?.createPiperPhonemize || mod?.default?.createPiperPhonemize || mod?.default;
        if (typeof fn !== "function") {
          throw new Error("Loaded piper-wasm module is missing createPiperPhonemize.");
        }
        return fn;
      })
      .catch((err) => {
        createFnPromise = null;
        throw err;
      });
  }

  if (!assetWarmPromise) {
    assetWarmPromise = (async () => {
      onStatus?.({ fileName: "espeak-ng-data (18.7 MB)" });
      let cache = null;
      if (typeof caches !== "undefined") {
        cache = await caches.open(PHONEMIZER_CACHE_NAME).catch(() => null);
      }
      const [wasmUrl, dataUrl] = await Promise.all([
        fetchAndCacheBlobUrl(cache, PIPER_PHONEMIZE_WASM_URL, "application/wasm"),
        fetchAndCacheBlobUrl(cache, PIPER_PHONEMIZE_DATA_URL, "application/octet-stream"),
      ]);
      cachedWasmBlobUrl = wasmUrl;
      cachedDataBlobUrl = dataUrl;
    })().catch((err) => {
      assetWarmPromise = null;
      throw err;
    });
  }

  const [createPiperPhonemize] = await Promise.all([createFnPromise, assetWarmPromise]);
  return {
    createPiperPhonemize,
    wasmUrl: cachedWasmBlobUrl || PIPER_PHONEMIZE_WASM_URL,
    dataUrl: cachedDataBlobUrl || PIPER_PHONEMIZE_DATA_URL,
  };
}

export async function clearCachedPhonemizerAssets() {
  if (cachedWasmBlobUrl) {
    try {
      URL.revokeObjectURL(cachedWasmBlobUrl);
    } catch {
      /* ignore */
    }
    cachedWasmBlobUrl = null;
  }
  if (cachedDataBlobUrl) {
    try {
      URL.revokeObjectURL(cachedDataBlobUrl);
    } catch {
      /* ignore */
    }
    cachedDataBlobUrl = null;
  }
  assetWarmPromise = null;
  if (typeof caches !== "undefined") {
    await caches.delete(PHONEMIZER_CACHE_NAME).catch(() => false);
  }
}

/**
 * Runs eSpeak-NG + Piper phonemization in WASM for one chunk.
 * Returns `{ phonemes: string[], phonemeString: string, phonemeIds: number[] }`.
 */
export async function phonemizeWithEspeakWasm({
  text,
  voice = "ar",
  allowMissingPhonemes = true,
  onStatus,
} = {}) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) {
    return { phonemes: [], phonemeString: "", phonemeIds: [] };
  }

  const { createPiperPhonemize, wasmUrl, dataUrl } = await ensurePhonemizerAssets(onStatus);
  const inputJson = JSON.stringify([{ text: clean }]);

  const stdoutLines = [];
  const stderrLines = [];

  const module = await createPiperPhonemize({
    print: (line) => {
      if (line) stdoutLines.push(String(line));
    },
    printErr: (line) => {
      if (line) stderrLines.push(String(line));
    },
    locateFile: (url) => {
      if (url.endsWith(".wasm")) return wasmUrl;
      if (url.endsWith(".data")) return dataUrl;
      return url;
    },
  });

  const args = [
    "-l",
    voice || "ar",
    "--input",
    inputJson,
    "--espeak_data",
    "/espeak-ng-data",
  ];
  if (allowMissingPhonemes) {
    args.push("--allow_missing_phonemes");
  }

  module.callMain(args);

  const jsonLine = stdoutLines
    .map((l) => l.trim())
    .find((l) => l.startsWith("{") && l.endsWith("}"));

  if (!jsonLine) {
    const errText = stderrLines.join(" ").trim() || "eSpeak-NG WASM phonemizer returned no output.";
    throw new Error(errText);
  }

  const parsed = JSON.parse(jsonLine);
  const phonemes = Array.isArray(parsed.phonemes) ? parsed.phonemes : [];
  const phonemeIds = Array.isArray(parsed.phoneme_ids) ? parsed.phoneme_ids : [];
  return {
    phonemes,
    phonemeString: phonemes.join(""),
    phonemeIds,
  };
}
