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
  const { prefs } = usePrefs();
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [part, setPart] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [sleepAt, setSleepAt] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadToken, setLoadToken] = useState(0);
  const audioARef = useRef(null);
  const audioBRef = useRef(null);
  const activeKeyRef = useRef("a");
  const loadedRef = useRef({ a: "", b: "" });
  const sourceUrlRef = useRef({ a: "", b: "" });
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
  // Both come from the reader's own settings: nothing about the transition is
  // fixed in the player.
  const fadeRef = useRef(Number(prefs.ayahFadeMs) || 0);
  const continuousRef = useRef(prefs.continuousPlayback !== false);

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
    if (element) element.volume = 1;
  };

  // An ayah saved for offline listening plays from its local copy; anything else
  // streams. The player itself only ever deals in the original url.
  // The source is applied in the same tick the ayah is asked for: a verse must
  // never wait on device storage, or the element ends up sounding the previous
  // file while the queue walks on. A saved copy replaces it only if it is ready
  // before the verse has started.
  const setSource = (key, url) => {
    const element = audioFor(key);
    if (!element || !url) return;
    loadedRef.current[key] = url;
    sourceUrlRef.current[key] = url;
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
      element.volume = 1;
      return;
    }
    const started = performance.now();
    element.volume = 0;
    fadeTimersRef.current[key] = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - started) / ms);
      element.volume = progress;
      if (progress >= 1) {
        element.volume = 1;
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
    for (let i = fromPart + 1; i < until; i += 1) {
      const url = parts[i]?.url;
      if (!url || warmedRef.current.has(url)) continue;
      warmedRef.current.add(url);
      fetch(url, { mode: "no-cors" }).catch(() => {});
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
    const start = queueRef.current.length;
    setQueue((current) => [...current, ...items]);
    setIndex(start);
    setPart(0);
    setIsPlaying(true);
  }, []);

  const replaceQueue = useCallback((items) => {
    if (!items || items.length === 0) return;
    setQueue(items);
  }, []);

  // Starting the sound inside the press itself is what browsers (and Android
  // WebViews) accept; a play() from a later effect pass can be refused outright.
  const toggle = useCallback(() => {
    const nextValue = !isPlayingRef.current;
    setIsPlaying(nextValue);
    const audio = activeAudio();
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
    audio.volume = 1;
    const promise = audio.play();
    if (promise && promise.catch) {
      promise.catch((error) => {
        if (error?.name === "NotAllowedError") setIsPlaying(false);
      });
    }
  }, []);
  const pause = useCallback(() => setIsPlaying(false), []);
  const clear = useCallback(() => {
    stopSpeaking();
    setQueue([]);
    setIndex(0);
    setPart(0);
    setIsPlaying(false);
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
    setIndex(nextIndex);
    setPart(startPartAt);
  }, []);

  const removeAt = useCallback((removeIndex) => {
    setQueue((current) => current.filter((_, position) => position !== removeIndex));
    setIndex((current) => (removeIndex < current ? current - 1 : current));
  }, []);

  const seek = useCallback((time) => {
    const audio = activeAudio();
    if (audio) audio.currentTime = time;
    setCurrentTime(time);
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
    setSource(key, url);
  }, [nextTarget?.url]);

  useEffect(() => {
    const audio = activeAudio();
    const other = idleAudio();
    if (!audio) return;
    if (!track) {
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
      speak(track.speech, "ar-SA", step);
      return;
    }
    // Only a change of track loads a new source: a part already waiting in this
    // element (the hand-off from the other one) plays the moment it is asked to.
    if (loadedRef.current[activeKeyRef.current] !== track.url) {
      setSource(activeKeyRef.current, track.url);
      setCurrentTime(0);
      setDuration(0);
    }
    audio.playbackRate = speed;
    if (isPlaying) {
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
  }, [track, isPlaying, speed, step, loadToken]);

  useEffect(() => {
    if (!sleepAt) return undefined;
    const remaining = Math.max(0, sleepAt - Date.now());
    const id = window.setTimeout(() => {
      setIsPlaying(false);
      stopSpeaking();
      setSleepAt(null);
    }, remaining);
    return () => window.clearTimeout(id);
  }, [sleepAt]);

  const handleEnded = () => {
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
      if (Number.isFinite(other.duration) && other.duration > 0) setDuration(other.duration);
      setIndex(target.index);
      setPart(target.part);
      const promise = other.play();
      if (promise && promise.catch) {
        promise.catch(() => {
          // A WebView can refuse the element that was never pressed: carry on in
          // the one that has already been allowed to sound instead of stopping.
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
    const current = trackRef.current;
    // A reciter can be missing an ayah or two: the same verse from the default
    // reciter keeps the surah going instead of leaving it silent.
    if (current?.globalNumber && current?.surahId && !src.includes("/quran/audio/")) {
      const safe = reciterAudioUrl(
        DEFAULT_RECITER,
        { globalNumber: current.globalNumber, surah: current.surahId, ayah: current.ayah },
        "128"
      );
      if (src !== safe) {
        setSource(key, safe);
        resume();
        return;
      }
    }
    // Nothing left to try for this verse: move on rather than stop the surah.
    if (audio !== activeAudio()) return;
    if (isPlayingRef.current) step();
    else setIsPlaying(false);
  };

  const audioProps = (key) => ({
    preload: "auto",
    onTimeUpdate: (event) => {
      if (key !== activeKeyRef.current) return;
      setCurrentTime(event.currentTarget.currentTime);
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