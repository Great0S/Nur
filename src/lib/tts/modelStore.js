// On-device Model Manager for Sakina TTS.
// Downloads model weights directly from pinned Hugging Face revisions,
// stores them separately from generated audio (OPFS preferred, IDB chunk fallback),
// supports real byte progress, HTTP Range resume, cancel/retry, delete, and SHA-256 verification.
import { getTtsModel } from "./models.js";

const MODEL_DB_NAME = "sakina.tts.models";
const MODEL_DB_VERSION = 1;
const MANIFEST_STORE = "manifests";
const FILE_CHUNK_STORE = "file_chunks";
const OPFS_ROOT_DIR = "sakina-tts-models";
const IDB_CHUNK_SIZE = 4 * 1024 * 1024; // 4 MiB chunks for safe IDB storage

let modelDbPromise = null;
const activeDownloads = new Map();

function hasIdb() {
  return typeof window !== "undefined" && Boolean(window.indexedDB);
}

async function hasOpfsWritable() {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.getDirectory) return false;
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(OPFS_ROOT_DIR, { create: true });
    return Boolean(dir && typeof dir.getFileHandle === "function");
  } catch {
    return false;
  }
}

export async function requestPersistentStorage() {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return { supported: false, persisted: false };
  }
  try {
    const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    if (already) return { supported: true, persisted: true };
    const granted = await navigator.storage.persist();
    return { supported: true, persisted: Boolean(granted) };
  } catch {
    return { supported: true, persisted: false };
  }
}

export async function isStoragePersisted() {
  if (typeof navigator === "undefined" || !navigator.storage?.persisted) {
    return false;
  }
  try {
    return Boolean(await navigator.storage.persisted());
  } catch {
    return false;
  }
}

function openModelDb() {
  if (!hasIdb()) {
    return Promise.reject(new Error("IndexedDB is unavailable."));
  }
  if (!modelDbPromise) {
    modelDbPromise = new Promise((resolve, reject) => {
      const req = window.indexedDB.open(MODEL_DB_NAME, MODEL_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MANIFEST_STORE)) {
          db.createObjectStore(MANIFEST_STORE, { keyPath: "modelId" });
        }
        if (!db.objectStoreNames.contains(FILE_CHUNK_STORE)) {
          const store = db.createObjectStore(FILE_CHUNK_STORE, { keyPath: "key" });
          store.createIndex("by_file", "fileKey", { unique: false });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          modelDbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          modelDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        modelDbPromise = null;
        reject(req.error || new Error("Could not open TTS model store."));
      };
    });
  }
  return modelDbPromise;
}

async function getManifest(modelId) {
  if (!hasIdb()) return null;
  try {
    const db = await openModelDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(MANIFEST_STORE, "readonly");
      const req = tx.objectStore(MANIFEST_STORE).get(modelId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function putManifest(manifest) {
  if (!hasIdb()) return;
  const db = await openModelDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(MANIFEST_STORE, "readwrite");
    tx.objectStore(MANIFEST_STORE).put(manifest);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteManifest(modelId) {
  if (!hasIdb()) return;
  const db = await openModelDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(MANIFEST_STORE, "readwrite");
    tx.objectStore(MANIFEST_STORE).delete(modelId);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

export async function listDownloadedManifests() {
  if (!hasIdb()) return [];
  try {
    const db = await openModelDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(MANIFEST_STORE, "readonly");
      const req = tx.objectStore(MANIFEST_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function getOpfsModelDir(modelId, create = false) {
  const root = await navigator.storage.getDirectory();
  const base = await root.getDirectoryHandle(OPFS_ROOT_DIR, { create });
  return base.getDirectoryHandle(modelId, { create });
}

async function getOpfsPartialSize(modelId, partName) {
  try {
    const dir = await getOpfsModelDir(modelId, false);
    const fh = await dir.getFileHandle(partName, { create: false });
    const file = await fh.getFile();
    return file.size;
  } catch {
    return 0;
  }
}

async function deleteOpfsFile(modelId, fileName) {
  try {
    const dir = await getOpfsModelDir(modelId, false);
    await dir.removeEntry(fileName);
  } catch {
    /* ignore missing */
  }
}

async function readIdbChunks(fileKey) {
  const db = await openModelDb();
  const rows = await new Promise((resolve, reject) => {
    const tx = db.transaction(FILE_CHUNK_STORE, "readonly");
    const req = tx.objectStore(FILE_CHUNK_STORE).index("by_file").getAll(fileKey);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  rows.sort((a, b) => a.index - b.index);
  return rows;
}

async function getIdbFileSize(fileKey) {
  const rows = await readIdbChunks(fileKey);
  return rows.reduce((sum, r) => sum + (r.data?.byteLength || 0), 0);
}

async function appendIdbChunk(fileKey, index, uint8) {
  const db = await openModelDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(FILE_CHUNK_STORE, "readwrite");
    tx.objectStore(FILE_CHUNK_STORE).put({
      key: `${fileKey}#${index}`,
      fileKey,
      index,
      data: uint8.buffer.slice(uint8.byteOffset, uint8.byteOffset + uint8.byteLength),
    });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteIdbFile(fileKey) {
  if (!hasIdb()) return;
  const rows = await readIdbChunks(fileKey).catch(() => []);
  if (!rows.length) return;
  const db = await openModelDb();
  await new Promise((resolve) => {
    const tx = db.transaction(FILE_CHUNK_STORE, "readwrite");
    const store = tx.objectStore(FILE_CHUNK_STORE);
    for (const row of rows) store.delete(row.key);
    tx.oncomplete = resolve;
    tx.onerror = resolve;
  });
}

// Compact incremental SHA-256 (FIPS 180-4) so 163 MB–612 MB ONNX files can be
// verified in 4 MiB slices without loading the whole file into JS heap RAM.
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function createSha256() {
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const block = new Uint8Array(64);
  const w = new Uint32Array(64);
  let blockLen = 0;
  let totalBytes = 0;

  const compress = (bytes, offset) => {
    for (let i = 0; i < 16; i += 1) {
      const j = offset + i * 4;
      w[i] =
        ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i += 1) {
      const x = w[i - 15];
      const y = w[i - 2];
      const s0 = (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) >>> 0;
      const s1 = (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i += 1) {
      const S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  };

  return {
    update(chunk) {
      const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
      totalBytes += bytes.byteLength;
      let off = 0;
      if (blockLen > 0) {
        const take = Math.min(64 - blockLen, bytes.byteLength);
        block.set(bytes.subarray(0, take), blockLen);
        blockLen += take;
        off += take;
        if (blockLen === 64) {
          compress(block, 0);
          blockLen = 0;
        }
      }
      while (off + 64 <= bytes.byteLength) {
        compress(bytes, off);
        off += 64;
      }
      if (off < bytes.byteLength) {
        block.set(bytes.subarray(off), 0);
        blockLen = bytes.byteLength - off;
      }
    },
    hex() {
      const bitLenHi = Math.floor(totalBytes / 0x20000000);
      const bitLenLo = (totalBytes << 3) >>> 0;
      block[blockLen++] = 0x80;
      if (blockLen > 56) {
        block.fill(0, blockLen, 64);
        compress(block, 0);
        blockLen = 0;
      }
      block.fill(0, blockLen, 56);
      const view = new DataView(block.buffer);
      view.setUint32(56, bitLenHi, false);
      view.setUint32(60, bitLenLo, false);
      compress(block, 0);
      return [h0, h1, h2, h3, h4, h5, h6, h7]
        .map((v) => v.toString(16).padStart(8, "0"))
        .join("");
    },
  };
}

async function sha256HexFromBuffer(buffer) {
  if (typeof crypto !== "undefined" && crypto.subtle?.digest) {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const bytes = new Uint8Array(digest);
    let out = "";
    for (let i = 0; i < bytes.length; i += 1) {
      out += bytes[i].toString(16).padStart(2, "0");
    }
    return out;
  }
  const hasher = createSha256();
  hasher.update(buffer);
  return hasher.hex();
}

async function sha256HexFromOpfsFile(modelId, fileName) {
  const dir = await getOpfsModelDir(modelId, false);
  const fh = await dir.getFileHandle(fileName, { create: false });
  const file = await fh.getFile();
  const hasher = createSha256();
  for (let off = 0; off < file.size; off += IDB_CHUNK_SIZE) {
    const slice = await file.slice(off, Math.min(off + IDB_CHUNK_SIZE, file.size)).arrayBuffer();
    hasher.update(slice);
  }
  return { sha256: hasher.hex(), size: file.size };
}

async function sha256HexFromIdbFile(fileKey) {
  const rows = await readIdbChunks(fileKey);
  if (!rows.length) throw new Error(`Missing stored file: ${fileKey}`);
  const hasher = createSha256();
  let size = 0;
  for (const row of rows) {
    hasher.update(row.data);
    size += row.data?.byteLength || 0;
  }
  return { sha256: hasher.hex(), size };
}

async function commitOpfsPartFile(modelId, partName, finalName) {
  const dir = await getOpfsModelDir(modelId, true);
  const partHandle = await dir.getFileHandle(partName, { create: false });
  if (typeof partHandle.move === "function") {
    try {
      await partHandle.move(finalName);
      return;
    } catch {
      /* fall back to chunked streaming copy */
    }
  }
  const partFile = await partHandle.getFile();
  const finalHandle = await dir.getFileHandle(finalName, { create: true });
  const writable = await finalHandle.createWritable();
  try {
    for (let off = 0; off < partFile.size; off += IDB_CHUNK_SIZE) {
      const chunk = await partFile
        .slice(off, Math.min(off + IDB_CHUNK_SIZE, partFile.size))
        .arrayBuffer();
      await writable.write(chunk);
    }
    await writable.close();
  } catch (err) {
    try {
      await writable.close();
    } catch {
      /* ignore */
    }
    throw err;
  }
  await deleteOpfsFile(modelId, partName);
}

async function readOpfsFileBuffer(modelId, fileName) {
  const dir = await getOpfsModelDir(modelId, false);
  const fh = await dir.getFileHandle(fileName, { create: false });
  const file = await fh.getFile();
  return file.arrayBuffer();
}

async function readIdbFileBuffer(fileKey) {
  const rows = await readIdbChunks(fileKey);
  if (!rows.length) throw new Error(`Missing stored file: ${fileKey}`);
  const total = rows.reduce((sum, r) => sum + (r.data?.byteLength || 0), 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const row of rows) {
    const view = new Uint8Array(row.data);
    out.set(view, offset);
    offset += view.byteLength;
  }
  return out.buffer;
}

export async function readModelFileBuffer(modelId, fileName) {
  const manifest = await getManifest(modelId);
  const backend = manifest?.storageBackend || ((await hasOpfsWritable()) ? "opfs" : "idb");
  if (backend === "opfs") {
    try {
      return await readOpfsFileBuffer(modelId, fileName);
    } catch {
      return readIdbFileBuffer(`${modelId}/${fileName}`);
    }
  }
  return readIdbFileBuffer(`${modelId}/${fileName}`);
}

export async function getModelDownloadState(modelId) {
  const model = getTtsModel(modelId);
  if (!model) {
    return { status: "not-downloaded", downloadedBytes: 0, totalBytes: 0 };
  }
  const manifest = await getManifest(modelId);
  if (manifest?.status === "ready") {
    if (model.version && manifest.version && manifest.version !== model.version) {
      return {
        status: "not-downloaded",
        outdatedVersion: manifest.version,
        downloadedBytes: 0,
        totalBytes: model.totalBytes || 0,
      };
    }
    return {
      status: "ready",
      downloadedBytes: manifest.totalBytes || model.totalBytes || 0,
      totalBytes: manifest.totalBytes || model.totalBytes || 0,
      verified: Boolean(manifest.verified),
      localImport: Boolean(manifest.localImport),
      storageBackend: manifest.storageBackend || "opfs",
      version: manifest.version || model.version,
      updatedAt: manifest.updatedAt || null,
    };
  }

  // Check partial bytes on disk so Resume shows real progress
  const opfsOk = await hasOpfsWritable();
  let partialBytes = 0;
  for (const file of model.files || []) {
    if (opfsOk) {
      const doneSize = await getOpfsPartialSize(modelId, file.name);
      const partSize = await getOpfsPartialSize(modelId, `${file.name}.part`);
      partialBytes += doneSize || partSize;
    } else {
      partialBytes += await getIdbFileSize(`${modelId}/${file.name}`).catch(() => 0);
    }
  }

  if (manifest?.status === "error") {
    return {
      status: "error",
      error: manifest.error || "Download failed.",
      downloadedBytes: partialBytes,
      totalBytes: model.totalBytes || 0,
    };
  }

  if (partialBytes > 0) {
    return {
      status: "paused",
      downloadedBytes: partialBytes,
      totalBytes: model.totalBytes || 0,
    };
  }

  return {
    status: "not-downloaded",
    downloadedBytes: 0,
    totalBytes: model.totalBytes || 0,
  };
}

async function fetchWithFallback(url, fallbackUrl, headers, signal) {
  try {
    const res = await fetch(url, { headers, signal });
    if (res.ok || res.status === 206 || res.status === 416) return res;
    if (!fallbackUrl) return res;
  } catch (err) {
    if (err?.name === "AbortError" || !fallbackUrl) throw err;
  }
  return fetch(fallbackUrl, { headers, signal });
}

/**
 * Downloads (or resumes) all model files from pinned Hugging Face URLs,
 * streams bytes into OPFS (or IDB chunks), and validates SHA-256 checksums.
 */
export async function downloadModel(modelId, { onProgress, signal } = {}) {
  const model = getTtsModel(modelId);
  if (!model || !model.available || model.importOnly) {
    throw new Error(
      model?.importOnly
        ? "This variant must be converted with the Colab notebook and imported locally."
        : "This voice model is not available for download yet."
    );
  }
  if (!model.files?.length) {
    throw new Error("No downloadable files are configured for this model.");
  }
  if (activeDownloads.has(modelId)) {
    return activeDownloads.get(modelId);
  }

  const controller = new AbortController();
  const abortAll = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", abortAll, { once: true });
  }

  const runPromise = (async () => {
    const useOpfs = await hasOpfsWritable();
    const storageBackend = useOpfs ? "opfs" : "idb";
    const totalBytes = model.files.reduce((sum, f) => sum + (Number(f.sizeBytes) || 0), 0);
    let completedFilesBytes = 0;

    try {
      const existingManifest = await getManifest(modelId);
      if (existingManifest?.version && model.version && existingManifest.version !== model.version) {
        await deleteModel(modelId);
      }
      await putManifest({
        modelId,
        version: model.version,
        status: "downloading",
        storageBackend,
        totalBytes,
        updatedAt: Date.now(),
      });

      for (let idx = 0; idx < model.files.length; idx += 1) {
        const file = model.files[idx];
        const partName = `${file.name}.part`;
        const fileKey = `${modelId}/${file.name}`;

        // 1. Check if this file is already fully stored & checksum-valid (streamed in 4 MiB slices)
        let alreadyStored = false;
        if (useOpfs) {
          const existingFinal = await getOpfsPartialSize(modelId, file.name);
          if (existingFinal > 0 && (!file.sizeBytes || existingFinal === file.sizeBytes)) {
            onProgress?.({
              modelId,
              phase: "verifying",
              fileName: file.name,
              fileIndex: idx + 1,
              totalFiles: model.files.length,
              loadedBytes: completedFilesBytes + existingFinal,
              totalBytes,
            });
            if (file.sha256) {
              const { sha256: digest } = await sha256HexFromOpfsFile(modelId, file.name);
              if (digest === file.sha256) alreadyStored = true;
              else await deleteOpfsFile(modelId, file.name);
            } else {
              alreadyStored = true;
            }
          }
        } else {
          const existingIdb = await getIdbFileSize(fileKey);
          if (existingIdb > 0 && (!file.sizeBytes || existingIdb === file.sizeBytes)) {
            onProgress?.({
              modelId,
              phase: "verifying",
              fileName: file.name,
              fileIndex: idx + 1,
              totalFiles: model.files.length,
              loadedBytes: completedFilesBytes + existingIdb,
              totalBytes,
            });
            if (file.sha256) {
              const { sha256: digest } = await sha256HexFromIdbFile(fileKey);
              if (digest === file.sha256) alreadyStored = true;
              else await deleteIdbFile(fileKey);
            } else {
              alreadyStored = true;
            }
          }
        }

        if (alreadyStored) {
          completedFilesBytes += file.sizeBytes || 0;
          continue;
        }

        // 2. Determine resume offset
        let existingBytes = 0;
        let nextChunkIdx = 0;
        if (useOpfs) {
          existingBytes = await getOpfsPartialSize(modelId, partName);
        } else {
          const chunks = await readIdbChunks(fileKey);
          existingBytes = chunks.reduce((s, c) => s + (c.data?.byteLength || 0), 0);
          nextChunkIdx = chunks.length;
        }

        const headers = existingBytes > 0 ? { Range: `bytes=${existingBytes}-` } : {};
        const response = await fetchWithFallback(
          file.url,
          file.fallbackUrl,
          headers,
          controller.signal
        );

        if (response.status === 416 && file.sizeBytes && existingBytes >= file.sizeBytes) {
          // Entire file already fetched in .part / chunks; proceed to verify
        } else if (!response.ok && response.status !== 206) {
          throw new Error(`HTTP ${response.status} while downloading ${file.name}`);
        } else {
          const isResumed = response.status === 206 && existingBytes > 0;
          if (!isResumed && existingBytes > 0) {
            // Server ignored Range and returned full 200 OK -> reset partial state
            existingBytes = 0;
            nextChunkIdx = 0;
            if (useOpfs) await deleteOpfsFile(modelId, partName);
            else await deleteIdbFile(fileKey);
          }

          const reader = response.body?.getReader();
          if (!reader) {
            throw new Error(`Streaming body unavailable for ${file.name}`);
          }

          let loadedThisFile = existingBytes;
          let lastProgressEmit = 0;
          const emitProgress = (force = false) => {
            if (!onProgress) return;
            const now = Date.now();
            if (!force && now - lastProgressEmit < 120) return;
            lastProgressEmit = now;
            onProgress({
              modelId,
              phase: "downloading",
              fileName: file.name,
              fileIndex: idx + 1,
              totalFiles: model.files.length,
              loadedBytes: completedFilesBytes + loadedThisFile,
              totalBytes,
            });
          };

          if (useOpfs) {
            const dir = await getOpfsModelDir(modelId, true);
            const fh = await dir.getFileHandle(partName, { create: true });
            const writable = await fh.createWritable({ keepExistingData: isResumed });
            if (isResumed) await writable.seek(existingBytes);
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (controller.signal.aborted) {
                  throw new DOMException("Download cancelled", "AbortError");
                }
                await writable.write(value);
                loadedThisFile += value.byteLength;
                emitProgress();
              }
              emitProgress(true);
              await writable.close();
            } catch (err) {
              try {
                await writable.close();
              } catch {
                /* ignore close error after abort */
              }
              throw err;
            }
          } else {
            let pendingBuf = new Uint8Array(0);
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (controller.signal.aborted) {
                throw new DOMException("Download cancelled", "AbortError");
              }
              const combined = new Uint8Array(pendingBuf.byteLength + value.byteLength);
              combined.set(pendingBuf, 0);
              combined.set(value, pendingBuf.byteLength);
              pendingBuf = combined;
              while (pendingBuf.byteLength >= IDB_CHUNK_SIZE) {
                const slice = pendingBuf.subarray(0, IDB_CHUNK_SIZE);
                await appendIdbChunk(fileKey, nextChunkIdx, slice);
                nextChunkIdx += 1;
                pendingBuf = pendingBuf.subarray(IDB_CHUNK_SIZE);
              }
              loadedThisFile += value.byteLength;
              emitProgress();
            }
            if (pendingBuf.byteLength > 0) {
              await appendIdbChunk(fileKey, nextChunkIdx, pendingBuf);
            }
            emitProgress(true);
          }
        }

        // 3. Verify SHA-256 checksum in 4 MiB slices before committing file (prevents OOM)
        onProgress?.({
          modelId,
          phase: "verifying",
          fileName: file.name,
          fileIndex: idx + 1,
          totalFiles: model.files.length,
          loadedBytes: completedFilesBytes + (file.sizeBytes || 0),
          totalBytes,
        });

        const verifiedInfo = useOpfs
          ? await sha256HexFromOpfsFile(modelId, partName)
          : await sha256HexFromIdbFile(fileKey);

        if (file.sha256 && verifiedInfo.sha256 !== file.sha256) {
          if (useOpfs) await deleteOpfsFile(modelId, partName);
          else await deleteIdbFile(fileKey);
          throw new Error(
            `Checksum mismatch for ${file.name} (expected ${file.sha256.slice(0, 12)}, got ${verifiedInfo.sha256.slice(0, 12)}).`
          );
        }

        // Commit .part -> final file in OPFS without buffering full file into JS heap
        if (useOpfs) {
          await commitOpfsPartFile(modelId, partName, file.name);
        }

        completedFilesBytes += verifiedInfo.size;
      }

      const readyManifest = {
        modelId,
        version: model.version,
        status: "ready",
        verified: true,
        storageBackend,
        totalBytes: completedFilesBytes,
        updatedAt: Date.now(),
      };
      await putManifest(readyManifest);
      return readyManifest;
    } catch (error) {
      if (error?.name === "AbortError") {
        await putManifest({
          modelId,
          version: model.version,
          status: "paused",
          storageBackend,
          totalBytes,
          updatedAt: Date.now(),
        }).catch(() => {});
        throw error;
      }
      const message = error?.message || "Model download failed.";
      await putManifest({
        modelId,
        version: model.version,
        status: "error",
        error: message,
        storageBackend,
        totalBytes,
        updatedAt: Date.now(),
      }).catch(() => {});
      throw error;
    } finally {
      activeDownloads.delete(modelId);
      if (signal) signal.removeEventListener("abort", abortAll);
    }
  })();

  activeDownloads.set(modelId, runPromise);
  return runPromise;
}

/**
 * Imports user-exported local ONNX files (e.g. SILMA FP16 WebGPU bundle from Colab)
 * and fetches the licensed reference WAV if not provided locally.
 */
export async function importLocalModelFiles(modelId, fileList, onProgress) {
  const model = getTtsModel(modelId);
  if (!model) throw new Error(`Unknown model: ${modelId}`);
  const useOpfs = await hasOpfsWritable();
  const storageBackend = useOpfs ? "opfs" : "idb";

  const byName = new Map();
  for (const file of fileList) {
    byName.set(file.name, file);
  }

  let totalBytes = 0;
  let allChecksumsVerified = true;

  for (const spec of model.files) {
    const provided = byName.get(spec.name);
    if (provided) {
      if (spec.sha256) {
        onProgress?.({
          modelId,
          phase: "verifying",
          fileName: spec.name,
          loadedBytes: totalBytes,
          totalBytes: model.totalBytes,
        });
        const hasher = createSha256();
        for (let off = 0; off < provided.size; off += IDB_CHUNK_SIZE) {
          const slice = await provided
            .slice(off, Math.min(off + IDB_CHUNK_SIZE, provided.size))
            .arrayBuffer();
          hasher.update(slice);
        }
        if (hasher.hex() !== spec.sha256) {
          throw new Error(`Checksum mismatch for ${spec.name}.`);
        }
      } else {
        allChecksumsVerified = false;
      }

      if (useOpfs) {
        const dir = await getOpfsModelDir(modelId, true);
        const fh = await dir.getFileHandle(spec.name, { create: true });
        const writable = await fh.createWritable();
        try {
          for (let off = 0; off < provided.size; off += IDB_CHUNK_SIZE) {
            const slice = await provided
              .slice(off, Math.min(off + IDB_CHUNK_SIZE, provided.size))
              .arrayBuffer();
            await writable.write(slice);
          }
          await writable.close();
        } catch (err) {
          try {
            await writable.close();
          } catch {
            /* ignore */
          }
          throw err;
        }
      } else {
        const fileKey = `${modelId}/${spec.name}`;
        await deleteIdbFile(fileKey);
        let idx = 0;
        for (let off = 0; off < provided.size; off += IDB_CHUNK_SIZE) {
          const slice = await provided
            .slice(off, Math.min(off + IDB_CHUNK_SIZE, provided.size))
            .arrayBuffer();
          await appendIdbChunk(fileKey, idx, new Uint8Array(slice));
          idx += 1;
        }
      }
      totalBytes += provided.size;
      continue;
    }

    if (spec.url) {
      onProgress?.({
        modelId,
        phase: "downloading",
        fileName: spec.name,
        loadedBytes: totalBytes,
        totalBytes: model.totalBytes,
      });
      const res = await fetchWithFallback(spec.url, spec.fallbackUrl, {});
      if (!res.ok) throw new Error(`Could not fetch ${spec.name} (${res.status})`);
      const buffer = await res.arrayBuffer();
      if (spec.sha256) {
        const digest = await sha256HexFromBuffer(buffer);
        if (digest !== spec.sha256) {
          throw new Error(`Checksum mismatch for ${spec.name}.`);
        }
      } else {
        allChecksumsVerified = false;
      }

      if (useOpfs) {
        const dir = await getOpfsModelDir(modelId, true);
        const fh = await dir.getFileHandle(spec.name, { create: true });
        const writable = await fh.createWritable();
        await writable.write(buffer);
        await writable.close();
      } else {
        const fileKey = `${modelId}/${spec.name}`;
        await deleteIdbFile(fileKey);
        const view = new Uint8Array(buffer);
        let idx = 0;
        for (let off = 0; off < view.byteLength; off += IDB_CHUNK_SIZE) {
          await appendIdbChunk(fileKey, idx, view.subarray(off, off + IDB_CHUNK_SIZE));
          idx += 1;
        }
      }
      totalBytes += buffer.byteLength;
    } else if (spec.required) {
      throw new Error(`Missing required file: ${spec.name}`);
    }
  }

  const readyManifest = {
    modelId,
    version: model.version,
    status: "ready",
    verified: allChecksumsVerified,
    localImport: true,
    storageBackend,
    totalBytes,
    updatedAt: Date.now(),
  };
  await putManifest(readyManifest);
  return readyManifest;
}

export async function deleteModel(modelId) {
  const model = getTtsModel(modelId);
  try {
    const root = await navigator.storage.getDirectory();
    const base = await root.getDirectoryHandle(OPFS_ROOT_DIR, { create: false });
    await base.removeEntry(modelId, { recursive: true });
  } catch {
    /* ignore missing OPFS dir */
  }
  for (const file of model?.files || []) {
    await deleteIdbFile(`${modelId}/${file.name}`).catch(() => {});
  }
  await deleteManifest(modelId).catch(() => {});
}

export async function getModelsStorageBytes() {
  const manifests = await listDownloadedManifests();
  return manifests
    .filter((m) => m.status === "ready")
    .reduce((sum, m) => sum + (Number(m.totalBytes) || 0), 0);
}
