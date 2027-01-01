// Sentence-level streaming playback controller for continuous, low-latency narration.
// Splits text into sentences, generates & starts playing sentence 0 immediately,
// pre-generates upcoming sentences in the background, releases finished object URLs,
// and exposes play/pause/resume/stop/next/prev/seek controls.
import { chunkSpeechText } from "./normalize.js";

/**
 * Splits normalized narration text into ordered natural sentences for streaming playback.
 */
export function splitIntoSentences(text, maxChars = 190) {
  return chunkSpeechText(text, maxChars);
}

/**
 * Creates a reusable sentence queue player.
 * Caller supplies `synthesizeSentence(sentenceText, index, signal)` returning `{ wavBuffer, playbackRate }`.
 */
export function createSentenceQueuePlayer({
  sentences = [],
  synthesizeSentence,
  onStateChange,
  onError,
  onComplete,
}) {
  const controller = new AbortController();
  const urls = new Map(); // index -> blob URL (released after segment finishes or on stop)
  const inflight = new Map(); // index -> Promise<{ wavBuffer, playbackRate }>
  let currentIndex = 0;
  let audio = null;
  let status = "idle"; // idle | loading | playing | paused | stopped | completed
  let stopped = false;

  const emit = (extra = {}) => {
    onStateChange?.({
      status,
      index: currentIndex,
      total: sentences.length,
      currentTime: audio?.currentTime || 0,
      duration: Number.isFinite(audio?.duration) ? audio.duration : 0,
      ...extra,
    });
  };

  const releaseUrl = (idx) => {
    const u = urls.get(idx);
    if (u) {
      URL.revokeObjectURL(u);
      urls.delete(idx);
    }
  };

  const fetchSentence = (idx) => {
    if (idx < 0 || idx >= sentences.length || stopped) return Promise.resolve(null);
    if (inflight.has(idx)) return inflight.get(idx);
    const p = Promise.resolve()
      .then(() => synthesizeSentence(sentences[idx], idx, controller.signal))
      .catch((err) => {
        inflight.delete(idx);
        throw err;
      });
    inflight.set(idx, p);
    return p;
  };

  const cleanupAudio = () => {
    if (!audio) return;
    try {
      audio.pause();
      audio.onended = null;
      audio.onerror = null;
      audio.ontimeupdate = null;
      audio.removeAttribute("src");
    } catch {
      /* ignore */
    }
    audio = null;
  };

  const playIndex = async (idx) => {
    if (stopped) return;
    if (idx < 0) idx = 0;
    if (idx >= sentences.length) {
      cleanupAudio();
      status = "completed";
      emit({ currentTime: 0, duration: 0 });
      onComplete?.();
      return;
    }

    cleanupAudio();
    currentIndex = idx;
    status = "loading";
    emit({ currentTime: 0, duration: 0 });

    try {
      const res = await fetchSentence(idx);
      if (stopped || controller.signal.aborted || !res?.wavBuffer) return;

      // Immediately start pre-generating the next sentence while current plays
      if (idx + 1 < sentences.length) {
        fetchSentence(idx + 1).catch(() => {});
      }

      let url = urls.get(idx);
      if (!url) {
        const blob = new Blob([res.wavBuffer], { type: "audio/wav" });
        url = URL.createObjectURL(blob);
        urls.set(idx, url);
      }

      const el = new Audio(url);
      el.playbackRate = res.playbackRate || 1;
      audio = el;
      el.ontimeupdate = () => {
        if (!stopped && audio === el) emit();
      };
      el.onended = () => {
        if (stopped || audio !== el) return;
        releaseUrl(idx);
        inflight.delete(idx);
        playIndex(idx + 1);
      };
      el.onerror = () => {
        if (stopped || audio !== el) return;
        releaseUrl(idx);
        inflight.delete(idx);
        onError?.(new Error("Audio playback failed."));
        playIndex(idx + 1);
      };

      status = "playing";
      emit();
      await el.play();
    } catch (err) {
      if (err?.name === "AbortError" || stopped) return;
      status = "stopped";
      emit();
      onError?.(err);
    }
  };

  return {
    start: (fromIndex = 0) => playIndex(fromIndex),
    pause: () => {
      if (stopped || !audio) return;
      audio.pause();
      status = "paused";
      emit();
    },
    resume: () => {
      if (stopped || !audio) return;
      status = "playing";
      audio.play().catch((err) => onError?.(err));
      emit();
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      controller.abort();
      cleanupAudio();
      for (const u of urls.values()) URL.revokeObjectURL(u);
      urls.clear();
      inflight.clear();
      status = "stopped";
      emit({ currentTime: 0, duration: 0 });
    },
    next: () => {
      if (stopped) return;
      releaseUrl(currentIndex);
      playIndex(currentIndex + 1);
    },
    prev: () => {
      if (stopped) return;
      playIndex(Math.max(0, currentIndex - 1));
    },
    seek: (timeSec) => {
      if (!audio || !Number.isFinite(Number(timeSec))) return;
      const cap = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      audio.currentTime = Math.max(0, Math.min(cap, Number(timeSec)));
      emit();
    },
    getState: () => ({
      status,
      index: currentIndex,
      total: sentences.length,
      currentTime: audio?.currentTime || 0,
      duration: Number.isFinite(audio?.duration) ? audio.duration : 0,
    }),
  };
}
