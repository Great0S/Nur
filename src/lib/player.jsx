import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { speak, stopSpeaking } from "@/lib/speech";
import { usePrefs } from "@/lib/prefs";
import { DEFAULT_RECITER, reciterAudioUrl } from "@/lib/reciters";
import { peekPlayableUrl, resolvePlayableUrl } from "@/lib/offlineAudio";

const PlayerContext = createContext(null);

// How many ayahs ahead are pulled into the browser's cache while one plays.
const WARM_AHEAD = 5;

// A queue entry is one surah or one hadith chapter; its parts are the ayahs or
// hadiths inside it. The player walks the parts, the queue shows the entries.
function trackFrom(item, partIndex) {
  if (!item) return null;
  const parts = item.parts || [];
  if (!parts.length) return null;
  const safe = Math.min(Math.max(partIndex, 0), parts.length - 1);
  const part = parts[safe];
  return {
    ...part,
    id: `${item.id}:${part.id ?? part.ayah ?? safe}`,
    itemId: item.id,
    kind: item.kind,
    title: item.title,
    subtitle: item.subtitle,
    surahId: item.surahId,
    surahName: item.surahName,
    collection: item.collection,
    section: item.section,
    partIndex: safe,
    partsCount: parts.length,
  };
}

// Two audio elements take turns. The next ayah is buffered in the idle one, so a
// surah runs on as a single recitation instead of starting a fresh file (and a
// fresh network request) at every ayah boundary.
export function PlayerProvider({ children }) {
  const { prefs, update: updatePrefs } = usePrefs();
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [part, setPart] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [speed, setSpeedState] = useState(() => {
    const saved = Number(prefs.playbackSpeed);
    return Number.isFinite(saved) && saved >= 0.5 && saved <= 2 ? saved : 1;
  });
  const [sleepAt, setSleepAt] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadToken, setLoadToken] = useState(0);
  const [volume, setVolumeState] = useState(() => {
    const saved = Number(prefs.playerVolume);
    return Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : 1;
  });
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const [audioError, setAudioError] = useState("");
  const [playbackClock, setPlaybackClock] = useState({ currentTime: 0, at: 0, playing: false, speed: 1 });
  const audioARef = useRef(null);
  const audioBRef = useRef(null);
  const activeKeyRef = useRef("a");
  const loadedRef = useRef({ a: "", b: "" });
  const sourceUrlRef = useRef({ a: "", b: "" });
  const sourceMetaRef = useRef({ a: null, b: null });
  const fadedRef = useRef({ a: "", b: "" });
  const fadeTimersRef = useRef({ a: 0, b: 0 });
  const trackRef = useRef(null);
  const queueRef = useRef(queue);
  const indexRef = useRef(index);
  const partRef = useRef(part);
  const loopRef = useRef(loop);
  const speedRef = useRef(speed);
  const isPlayingRef = useRef(isPlaying);
  const warmedRef = useRef(new Set());
  const errorStreakRef = useRef(0);
  const prefsSpeedSyncedRef = useRef(false);
  // Both come from the reader's own settings: nothing about the transition is
  // fixed in the player.
  const fadeRef = useRef(Number(prefs.ayahFadeMs) || 0);
  const continuousRef = useRef(prefs.continuousPlayback !== false);



  useEffect(() => {
    if (!prefs.ready || prefsSpeedSyncedRef.current) return;
    prefsSpeedSyncedRef.current = true;
    const saved = Number(prefs.playbackSpeed);
    if (Number.isFinite(saved) && saved >= 0.5 && saved <= 2) setSpeedState(saved);
    const savedVolume = Number(prefs.playerVolume);
    if (Number.isFinite(savedVolume)) setVolumeState(Math.min(1, Math.max(0, savedVolume)));
  }, [prefs.ready, prefs.playbackSpeed, prefs.playerVolume]);

  const setVolume = useCallback((nextVolume) => {
    const clamped = Math.min(1, Math.max(0, Number(nextVolume) || 0));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    updatePrefs({ playerVolume: clamped });
    [audioARef.current, audioBRef.current].forEach((audio) => {
      if (audio) audio.volume = clamped;
    });
  }, [updatePrefs]);

  const setSpeed = useCallback(
    (nextSpeed) => {
      const clamped = Math.min(2, Math.max(0.5, Number(nextSpeed) || 1));
      setSpeedState(clamped);
      updatePrefs?.({ playbackSpeed: clamped });
    },
    [updatePrefs]
  );

  const audioFor = (key) => (key === "a" ? audioARef.current : audioBRef.current);
  const activeAudio = () => audioFor(activeKeyRef.current);
  const idleKey = () => (activeKeyRef.current === "a" ? "b" : "a");
  const idleAudio = () => audioFor(idleKey());

  const clearFade = (key) => {
    if (fadeTimersRef.current[key]) {
      clearInterval(fadeTimersRef.current[key]);
      fadeTimersRef.current[key] = 0;
    }
  };

  const resetVolume = (key) => {
    clearFade(key);
    const element = audioFor(key);
    if (element) element.volume = volume;
  };

  // An ayah saved for offline listening plays from its local copy; anything else
  // streams. The player itself only ever deals in the original url.
  // The source is applied in the same tick the ayah is asked for: a verse must
  // never wait on device storage, or the element ends up sounding the previous
  // file while the queue walks on. A saved copy replaces it only if it is ready
  // before the verse has started.
  const setSource = (key, url, meta = null) => {
    const element = audioFor(key);
    if (!element || !url) return;
    loadedRef.current[key] = url;
    sourceUrlRef.current[key] = url;
    sourceMetaRef.current[key] = meta;
    fadedRef.current[key] = "";
    resetVolume(key);
    element.preload = "auto";
    const local = peekPlayableUrl(url);
    element.src = local || url;
    if (local) return;
    resolvePlayableUrl(url).then((playable) => {
      if (!playable || playable === url) return;
      if (loadedRef.current[key] !== url) return;
      if (!element.paused || element.currentTime > 0) return;
      element.src = playable;
    });
  };

  // The first instant of an ayah rises instead of snapping on, which is what
  // removes the click heard at the start of a verse.
  const fadeIn = (key) => {
    const element = audioFor(key);
    if (!element) return;
    clearFade(key);
    const ms = fadeRef.current;
    if (!ms) {
      element.volume = volume;
      return;
    }
    const started = performance.now();
    element.volume = 0;
    fadeTimersRef.current[key] = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - started) / ms);
      element.volume = progress * volume;
      if (progress >= 1) {
        element.volume = volume;
        clearFade(key);
      }
    }, 16);
  };

  // Only a verse that has not been heard yet fades in: resuming the same one
  // carries on at full volume instead of dipping.
  const startPart = (key, url) => {
    if (!url || fadedRef.current[key] === url) return;
    fadedRef.current[key] = url;
    fadeIn(key);
  };

  // Keeping the coming ayahs in the browser's cache is what lets the hand-off
  // between the two elements happen without a network round trip.
  const warmAhead = (entry, fromPart) => {
    const parts = entry?.parts || [];
    const until = Math.min(parts.length, fromPart + WARM_AHEAD);
    if (warmedRef.current.size > 64) warmedRef.current.clear();
    for (let i = fromPart + 1; i < until; i += 1) {
      const url = parts[i]?.url;
      if (!url || warmedRef.current.has(url) || peekPlayableUrl(url)) continue;
      warmedRef.current.add(url);
      resolvePlayableUrl(url).catch(() => {});
    }
  };
  queueRef.current = queue;
  indexRef.current = index;
  partRef.current = part;
  loopRef.current = loop;
  speedRef.current = speed;
  isPlayingRef.current = isPlaying;
  fadeRef.current = Number(prefs.ayahFadeMs) || 0;
  continuousRef.current = prefs.continuousPlayback !== false;

  const item = queue[index] || null;
  const track = useMemo(() => trackFrom(item, part), [item, part]);
  trackRef.current = track;

  useEffect(() => {
    setPlaybackClock((clock) => ({ ...clock, playing: isPlaying, speed }));
  }, [isPlaying, speed, track?.id]);

  // The part that follows the current one: the next ayah, then the next entry.
  const nextTarget = useMemo(() => {
    const parts = item?.parts || [];
    if (!parts.length) return null;
    if (part + 1 < parts.length) {
      return { index, part: part + 1, url: parts[part + 1]?.url || "" };
    }
    const following = queue[index + 1];
    if (following) return { index: index + 1, part: 0, url: following.parts?.[0]?.url || "" };
    return null;
  }, [queue, item, index, part]);

  const playQueue = useCallback((items, startIndex = 0, startPartAt = 0) => {
    if (!items || items.length === 0) return;
    setPlaybackClock({ currentTime: 0, at: performance.now(), playing: true, speed: speedRef.current });
    setAudioError("");
    setQueue(items);
    setIndex(Math.min(Math.max(startIndex, 0), items.length - 1));
    setPart(startPartAt);
    setIsPlaying(true);
  }, []);

  const playItem = useCallback(
    (nextItem, startPartAt = 0) => {
      if (!nextItem) return;
      playQueue([nextItem], 0, startPartAt);
    },
    [playQueue]
  );

  const enqueue = useCallback((items) => {
    if (!items || items.length === 0) return;
    setQueue((current) => [...current, ...items]);
  }, []);

  const enqueueAndPlay = useCallback((items) => {
    if (!items || items.length === 0) return;
    setPlaybackClock({ currentTime: 0, at: performance.now(), playing: true, speed: speedRef.current });
    setAudioError("");
    // Build from the ref (synced immediately) so two calls in one tick
    // cannot both compute the same start index.
    const start = queueRef.current.length;
    const nextQueue = [...queueRef.current, ...items];
    queueRef.current = nextQueue;
    setQueue(nextQueue);
    setIndex(start);
    setPart(0);
    setIsPlaying(true);
  }, []);

  const replaceQueue = useCallback((items) => {
    if (!items || items.length === 0) return;
    setQueue(items);
    const maxIndex = items.length - 1;
    if (indexRef.current > maxIndex) {
      setIndex(maxIndex);
      setPart(0);
    } else {
      const partsLen = items[indexRef.current]?.parts?.length || 0;
      if (partsLen > 0 && partRef.current >= partsLen) setPart(partsLen - 1);
    }
  }, []);

  // Starting the sound inside the press itself is what browsers (and Android
  // WebViews) accept; a play() from a later effect pass can be refused outright.
  const toggle = useCallback(() => {
    const nextValue = !isPlayingRef.current;
    const audio = activeAudio();
    const time = audio?.currentTime || 0;
    setPlaybackClock({ currentTime: time, at: performance.now(), playing: nextValue, speed: speedRef.current });
    setIsPlaying(nextValue);
    if (!audio) return;
    if (!nextValue) {
      audio.pause();
      return;
    }
    if (!audio.getAttribute("src")) return;
    // An ayah that already finished starts over, so the button never looks
    // pressed while the verse stays silent.
    if (audio.ended || (audio.duration && audio.currentTime >= audio.duration - 0.05)) {
      audio.currentTime = 0;
    }
    // Keep the user-selected recitation level; resetting to full volume here
    // made the visible volume control disagree with what was actually heard.
    audio.volume = volumeRef.current;
    const promise = audio.play(); 
    promise?.then?.(() => setPlaybackClock({ currentTime: audio.currentTime || 0, at: performance.now(), playing: true, speed: speedRef.current }));
    if (promise && promise.catch) {
      promise.catch((error) => {
        if (error?.name === "NotAllowedError") setIsPlaying(false);
      });
    }
  }, []);
  const pause = useCallback(() => setIsPlaying(false), []);
  const clear = useCallback(() => {
    stopSpeaking();
    warmedRef.current.clear();
    errorStreakRef.current = 0;
    sourceMetaRef.current = { a: null, b: null };
    setQueue([]);
    setIndex(0);
    setPart(0);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setAudioError("");
    setSleepAt(null);
  }, []);

  const step = useCallback(() => {
    const items = queueRef.current;
    const current = items[indexRef.current];
    const parts = current?.parts || [];
    if (partRef.current + 1 < parts.length) {
      setPart(partRef.current + 1);
      return;
    }
    if (indexRef.current + 1 < items.length) {
      setIndex(indexRef.current + 1);
      setPart(0);
      return;
    }
    if (loopRef.current && items.length) {
      setIndex(0);
      setPart(0);
      return;
    }
    setIsPlaying(false);
  }, []);

  const next = step;

  const prev = useCallback(() => {
    if (partRef.current > 0) {
      setPart(partRef.current - 1);
      return;
    }
    if (indexRef.current > 0) {
      setIndex(indexRef.current - 1);
      setPart(0);
    }
  }, []);

  const jumpTo = useCallback((nextIndex, startPartAt = 0) => {
    const length = queueRef.current.length;
    if (!length) return;
    setIndex(Math.min(Math.max(nextIndex, 0), length - 1));
    setPart(startPartAt);
  }, []);

  const removeAt = useCallback((removeIndex) => {
    const items = queueRef.current;
    const currentIndex = indexRef.current;
    const nextItems = items.filter((_, position) => position !== removeIndex);
    queueRef.current = nextItems;
    setQueue(nextItems);
    if (removeIndex < currentIndex) {
      setIndex(currentIndex - 1);
    } else if (removeIndex === currentIndex) {
      // The playing entry is gone: the next entry shifts into this slot and
      // starts at its first part. Removing the last entry stops instead of
      // leaving the index dangling past the end with isPlaying still true
      // (which would autoplay whatever is added next).
      setPart(0);
      if (nextItems.length === 0) {
        setIndex(0);
        setIsPlaying(false);
      } else if (removeIndex >= nextItems.length) {
        setIndex(nextItems.length - 1);
        setIsPlaying(false);
      }
    }
  }, []);

  const seek = useCallback((time) => {
    const audio = activeAudio();
    const numeric = Number(time);
    if (!Number.isFinite(numeric)) return;
    const cap = audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
    const clamped = Math.min(cap, Math.max(0, numeric));
    if (audio && audio.readyState > 0) {
      try {
        audio.currentTime = clamped;
        setCurrentTime(clamped);
        setPlaybackClock({ currentTime: clamped, at: performance.now(), playing: !audio.paused, speed: audio.playbackRate || speedRef.current });
      } catch {
        /* browser rejected seek before metadata */
      }
    } else {
      setCurrentTime(clamped);
      setPlaybackClock({ currentTime: clamped, at: performance.now(), playing: isPlayingRef.current, speed: speedRef.current });
    }
  }, []);

  const setSleepTimer = useCallback((minutes) => {
    setSleepAt(minutes ? Date.now() + minutes * 60000 : null);
  }, []);

  // The coming ayah is buffered in the element that is not sounding right now,
  // so at the boundary there is nothing left to download or decode from scratch.
  useEffect(() => {
    const url = nextTarget?.url;
    if (!url) return;
    const key = idleKey();
    const other = audioFor(key);
    if (!other || loadedRef.current[key] === url) return;
    const nextItem = queueRef.current[nextTarget.index];
    const nextPart = nextItem?.parts?.[nextTarget.part];
    setSource(
      key,
      url,
      nextPart
        ? { globalNumber: nextPart.globalNumber, surahId: nextItem?.surahId, ayah: nextPart.ayah }
        : null
    );
  }, [nextTarget?.url, nextTarget?.index, nextTarget?.part]);

  useEffect(() => {
    const audio = activeAudio();
    const other = idleAudio();
    if (!audio) return;
    audio.volume = volume;
    if (!track) {
      setIsPlaying(false);
      audioARef.current?.pause();
      audioBRef.current?.pause();
      audioARef.current?.removeAttribute("src");
      audioBRef.current?.removeAttribute("src");
      loadedRef.current = { a: "", b: "" };
      fadedRef.current = { a: "", b: "" };
      resetVolume("a");
      resetVolume("b");
      stopSpeaking();
      return;
    }
    if (track.speech && !track.url) {
      audio.pause();
      loadedRef.current[activeKeyRef.current] = "";
      setDuration(0);
      setCurrentTime(0);
      if (!isPlaying) {
        stopSpeaking();
        return;
      }
      // speak() returns false where speechSynthesis is unavailable; without
      // this the UI sits on "playing" in silence forever (onend never fires).
      if (!speak(track.speech, "ar-SA", step)) setIsPlaying(false);
      return;
    }
    // Only a change of track loads a new source: a part already waiting in this
    // element (the hand-off from the other one) plays the moment it is asked to.
    if (loadedRef.current[activeKeyRef.current] !== track.url) {
      setSource(activeKeyRef.current, track.url, {
        globalNumber: track.globalNumber,
        surahId: track.surahId,
        ayah: track.ayah,
      });
      setCurrentTime(0);
      setDuration(0);
      setPlaybackClock({ currentTime: 0, at: performance.now(), playing: false, speed });
    }
    audio.playbackRate = speed;
    if (isPlaying) {
      setAudioError("");
      setPlaybackClock({ currentTime: audio.currentTime || 0, at: performance.now(), playing: true, speed });
      warmAhead(queueRef.current[indexRef.current], partRef.current);
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
      startPart(activeKeyRef.current, track.url);
      const promise = audio.play();
      // A refused gesture is the only failure that stops playback here; a missing
      // file reaches the error handler, which keeps the surah going.
      if (promise && promise.catch) {
        promise.catch((error) => {
          if (error?.name === "NotAllowedError") setIsPlaying(false);
        });
      }
    } else {
      resetVolume("a");
      resetVolume("b");
      audio.pause();
      other?.pause();
    }
  }, [track, isPlaying, speed, step, loadToken, volume]);

  useEffect(() => {
    if (!sleepAt) return undefined;
    const check = () => {
      if (Date.now() >= sleepAt) {
        setIsPlaying(false);
        stopSpeaking();
        setSleepAt(null);
      }
    };
    const remaining = Math.max(0, sleepAt - Date.now());
    const id = window.setTimeout(check, remaining);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [sleepAt]);

  // Wire OS lock-screen / notification / headset controls on Android, iOS, and desktop.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return undefined;
    const session = navigator.mediaSession;
    if (!track) {
      session.metadata = null;
      session.playbackState = "none";
      return undefined;
    }
    try {
      if (typeof window !== "undefined" && typeof window.MediaMetadata === "function") {
        session.metadata = new window.MediaMetadata({
          title: track.title || "Sakina",
          artist: track.subtitle || "Sakina",
          album: track.kind === "hadith" ? "Hadith" : "Quran",
        });
      }
      session.playbackState = isPlaying ? "playing" : "paused";
      session.setActionHandler("play", () => setIsPlaying(true));
      session.setActionHandler("pause", () => setIsPlaying(false));
      session.setActionHandler("previoustrack", prev);
      session.setActionHandler("nexttrack", next);
      session.setActionHandler("seekto", (details) => {
        if (typeof details?.seekTime === "number") seek(details.seekTime);
      });
    } catch {
      /* browser/WebView rejected unsupported MediaSession handler */
    }
    return undefined;
  }, [track, isPlaying, prev, next, seek]);

  // Unmount cleanup so no fade interval or audio continues after provider teardown.
  useEffect(
    () => () => {
      clearFade("a");
      clearFade("b");
      audioARef.current?.pause();
      audioBRef.current?.pause();
      stopSpeaking();
    },
    []
  );

  const handleEnded = () => {
    errorStreakRef.current = 0;
    // An element holding no file cannot have finished a verse. Ignoring a stray
    // end event here is what keeps the queue from racing through the surah.
    const ended = activeAudio();
    if (ended && !ended.getAttribute("src")) return;
    if (loopRef.current) {
      const audio = activeAudio();
      if (audio) {
        audio.currentTime = 0;
        startPart(activeKeyRef.current, loadedRef.current[activeKeyRef.current]);
        audio.play().catch(() => setIsPlaying(false));
      }
      return;
    }
    // Ayah-by-ayah listening: the recitation waits for the reader at the end of
    // each verse instead of running on.
    if (!continuousRef.current) {
      setIsPlaying(false);
      return;
    }
    const key = idleKey();
    const other = audioFor(key);
    const target = nextTarget;
    // The next ayah is already sitting in the other element: switch to it in the
    // same tick, so the recitation carries on instead of stopping to load.
    if (target?.url && other && loadedRef.current[key] === target.url && !other.error) {
      activeKeyRef.current = key;
      other.currentTime = 0;
      other.playbackRate = speedRef.current;
      startPart(key, target.url);
      setCurrentTime(0);
      setPlaybackClock({ currentTime: 0, at: performance.now(), playing: true, speed: speedRef.current });
      if (Number.isFinite(other.duration) && other.duration > 0) setDuration(other.duration);
      setIndex(target.index);
      setPart(target.part);
      const promise = other.play();
      promise?.then?.(() => setPlaybackClock({ currentTime: other.currentTime || 0, at: performance.now(), playing: true, speed: speedRef.current }));
      if (promise && promise.catch) {
        promise.catch(() => {
          // A WebView can refuse the element that was never pressed: carry on in
          // the one that has already been allowed to sound instead of stopping.
          other.pause();
          try {
            other.currentTime = 0;
          } catch {
            /* ignore */
          }
          activeKeyRef.current = key === "a" ? "b" : "a";
          loadedRef.current[activeKeyRef.current] = "";
          setIndex(target.index);
          setPart(target.part);
          setLoadToken((value) => value + 1);
        });
      }
      return;
    }
    step();
  };

  const handleError = (audio) => {
    if (!audio) return;
    const key = audio === audioARef.current ? "a" : "b";
    const src = sourceUrlRef.current[key] || "";
    const resume = () => {
      if (isPlayingRef.current && audio === activeAudio()) {
        audio.play().catch(() => setIsPlaying(false));
      }
    };
    // islamic.network serves the same ayah at a lower quality, so a heavy file
    // is retried there before anything else is tried.
    if (src.includes("/128/")) {
      setSource(key, src.replace("/128/", "/64/"));
      resume();
      return;
    }
    const current = sourceMetaRef.current[key] || (audio === activeAudio() ? trackRef.current : null);
    // A reciter can be missing an ayah or two: the same verse from the default
    // reciter keeps the surah going instead of leaving it silent.
    if (current?.globalNumber && current?.surahId && !src.includes("/quran/audio/")) {
      const safe = reciterAudioUrl(
        DEFAULT_RECITER,
        { globalNumber: current.globalNumber, surah: current.surahId, ayah: current.ayah },
        "128"
      );
      if (src !== safe) {
        setSource(key, safe, current);
        resume();
        return;
      }
    }
    setAudioError("Could not load this recitation. Check your connection and retry.");
    // Nothing left to try for this verse: move on rather than stop the surah.
    // But a dead network would otherwise cascade-skip the whole queue in a
    // blink; stop after a short streak of consecutive failures instead.
    if (audio !== activeAudio()) return;
    errorStreakRef.current += 1;
    if (errorStreakRef.current >= 5) {
      errorStreakRef.current = 0;
      setIsPlaying(false);
      return;
    }
    if (isPlayingRef.current) step();
    else setIsPlaying(false);
  };

  const audioProps = (key) => ({
    preload: "auto",
    volume,
    onVolumeChange: (event) => {
      if (key !== activeKeyRef.current) return;
      const actual = event.currentTarget.volume;
      if (Math.abs(actual - volumeRef.current) > 0.01) {
        volumeRef.current = actual;
        setVolumeState(actual);
      }
    },
    onTimeUpdate: (event) => {
      if (key !== activeKeyRef.current) return;
      const current = event.currentTarget.currentTime;
      setCurrentTime(current);
      setPlaybackClock({ currentTime: current, at: performance.now(), playing: !event.currentTarget.paused, speed: event.currentTarget.playbackRate || speedRef.current });
    },
    onLoadedMetadata: (event) => {
      if (key !== activeKeyRef.current) return;
      setDuration(event.currentTarget.duration || 0);
    },
    onEnded: () => {
      if (key !== activeKeyRef.current) return;
      handleEnded();
    },
    onError: (event) => handleError(event.currentTarget),
  });

  const value = useMemo(
    () => ({
      queue,
      index,
      item,
      partIndex: part,
      track,
      isPlaying,
      loop,
      speed,
      sleepAt,
      currentTime,
      duration,
      volume,
      audioError,
      playbackClock,
      progress: duration > 0 ? currentTime / duration : 0,
      playQueue,
      playItem,
      enqueue,
      enqueueAndPlay,
      replaceQueue,
      toggle,
      pause,
      clear,
      next,
      prev,
      jumpTo,
      removeAt,
      seek,
      setLoop,
      setSpeed,
      setVolume,
      setSleepTimer,
    }),
    [
      queue,
      index,
      item,
      part,
      track,
      isPlaying,
      loop,
      speed,
      sleepAt,
      currentTime,
      duration,
      volume,
      audioError,
      playbackClock,
      playQueue,
      playItem,
      enqueue,
      enqueueAndPlay,
      replaceQueue,
      toggle,
      pause,
      clear,
      next,
      prev,
      jumpTo,
      removeAt,
      seek,
      setSpeed,
      setVolume,
      setSleepTimer,
    ]
  );

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio ref={audioARef} {...audioProps("a")} />
      <audio ref={audioBRef} {...audioProps("b")} />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}