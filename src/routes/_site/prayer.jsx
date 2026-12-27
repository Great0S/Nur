import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Compass, Loader2, MapPin, Navigation, RefreshCw, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { usePrefs } from "@/lib/prefs";
import { useAsync } from "@/lib/useAsync";
import { getPrayerTimes } from "@/lib/server-fns";
import {
  ALL_PRAYER_NAMES,
  DEFAULT_CUSTOM_TIMES,
  PRAYER_ORDER,
  formatHijri,
  localDateStamp,
  nextPrayerFrom,
  prayerLabel,
  resolveTimings,
} from "@/lib/prayer";
import SelectSheet from "@/components/ui/SelectSheet";
import PrayerSubNav from "@/components/prayer/PrayerSubNav";
import { AZAN_PRAYERS, AZAN_VOICES, DEFAULT_AZAN_VOICE, azanUrl } from "@/lib/azan";
import { digits, formatClock } from "@/lib/format";

export const Route = createFileRoute("/_site/prayer")({
  head: () => ({
    meta: [
      { title: "أوقات الصلاة — سكينة" },
      {
        name: "description",
        content: "أوقات صلاة دقيقة لموقعك، مع القبلة وتنبيه الأذان وإمكانية ضبط أوقاتك الخاصة.",
      },
    ],
  }),
  component: PrayerPage,
});

function PrayerPage() {
  const { prefs, update, t } = usePrefs();
  const [now, setNow] = useState(null);
  const [locating, setLocating] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState(prefs.customTimes || DEFAULT_CUSTOM_TIMES);
  const azanAudioRef = useRef(null);

  const playAzan = useCallback(async (voice) => {
    try {
      azanAudioRef.current?.pause();
      const audio = new Audio(azanUrl(voice));
      azanAudioRef.current = audio;
      await audio.play();
      return true;
    } catch {
      toast.error("تعذّر تشغيل الأذان");
      return false;
    }
  }, []);

  useEffect(() => () => azanAudioRef.current?.pause(), []);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const coords = prefs.coords;

  const dayStamp = now ? localDateStamp(now) : "";
  const { data, loading, error, reload } = useAsync(
    () =>
      coords
        ? getPrayerTimes({
            data: {
              latitude: coords.latitude,
              longitude: coords.longitude,
              method: prefs.prayerMethod,
              date: dayStamp || localDateStamp(),
            },
          })
        : Promise.resolve(null),
    [coords?.latitude, coords?.longitude, prefs.prayerMethod, dayStamp]
  );

  const timings = useMemo(() => resolveTimings(data?.timings, prefs), [data, prefs]);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      toast.error("لا يمكن لهذا الجهاز مشاركة الموقع");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        let label = `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;
        try {
          const response = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=ar`
          );
          const place = await response.json();
          label = [place.city || place.locality, place.countryName].filter(Boolean).join("، ") || label;
        } catch {
          /* keep coordinates */
        }
        update({ coords: { latitude, longitude, label } });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setManualOpen(true);
        toast.error("لم يُشارك الموقع. يمكنك إدخاله يدويًا.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  }, [update]);

  useEffect(() => {
    if (!prefs.azanEnabled || !timings) return undefined;
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
    const id = window.setInterval(() => {
      const current = new Date();
      // Fire within a 2-minute catch-up window instead of an exact-minute match:
      // throttled timers in backgrounded tabs routinely skip the target minute.
      const hit = PRAYER_ORDER.find((name) => {
        const raw = (timings[name] || "").slice(0, 5);
        if (!/^\d{2}:\d{2}$/.test(raw)) return false;
        const [h, m] = raw.split(":").map(Number);
        const target = new Date(current);
        target.setHours(h, m, 0, 0);
        const elapsed = current - target;
        return elapsed >= 0 && elapsed < 2 * 60 * 1000;
      });
      if (!hit) return;
      const key = `sakina.azan.${current.toDateString()}.${hit}`;
      if (sessionStorage.getItem(key)) return;
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(`${prayerLabel(hit, t)} — سكينة`, { body: "حان وقت الصلاة." });
      }
      const fallbackVoice = AZAN_VOICES.some((voice) => voice.id === prefs.azanVoice)
        ? prefs.azanVoice
        : DEFAULT_AZAN_VOICE;
      const voice = (prefs.azanReciters || {})[hit] || fallbackVoice;
      // Mark fired only after playback actually starts, so a blocked autoplay
      // gets retried on the next tick inside the window.
      playAzan(voice).then((played) => {
        if (played) sessionStorage.setItem(key, "1");
      });
    }, 30000);
    return () => window.clearInterval(id);
  }, [prefs.azanEnabled, prefs.azanVoice, prefs.azanReciters, timings, t, playAzan]);

  const next = useMemo(
    () => nextPrayerFrom(timings, now || undefined, data?.timezone),
    [timings, now, data?.timezone]
  );

  const countdown = useMemo(() => {
    if (!next || !now) return "";
    const [h, m] = (next.time || "00:00").split(":").map(Number);
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    if (target < now) target.setDate(target.getDate() + 1);
    const total = Math.max(0, Math.round((target - now) / 1000));
    return `${String(Math.floor(total / 3600)).padStart(2, "0")}:${String(
      Math.floor((total % 3600) / 60)
    ).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }, [next, now]);

  const showTimes = Boolean(coords || prefs.useCustomTimes);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 sm:px-6 lg:pb-20">
      <header className="">
        <p className="text-[12px] font-medium text-muted-foreground">
          {t("prayer.title")}
        </p>
        <h1 className="mt-2 font-display text-[30px] font-light tracking-tight sm:text-[36px]">
          {coords?.label || (prefs.useCustomTimes ? t("prayer.custom") : t("prayer.noLocation"))}
        </h1>
        <p className="mt-1.5 text-[12px] text-muted-foreground">
          {now ? formatHijri(now, prefs.language) : ""}
        </p>
      </header>

      <PrayerSubNav className="mt-4" />

      {!coords && !prefs.useCustomTimes ? (
        <section className="card-soft mt-5 p-6 text-center">
          <MapPin className="mx-auto h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="mt-3 text-[14px]">{t("prayer.noLocation")}</p>
          <p className="mt-1 text-[11.5px] text-muted-foreground">{t("prayer.privacy")}</p>
          <button
            type="button"
            onClick={requestLocation}
            disabled={locating}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-[12.5px] text-primary-foreground disabled:opacity-70"
          >
            {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
            {locating ? t("prayer.locating") : t("prayer.useLocation")}
          </button>
          <button
            type="button"
            onClick={() => setManualOpen((value) => !value)}
            className="mt-3 block w-full text-[11.5px] text-muted-foreground underline-offset-4 hover:underline"
          >
            {t("prayer.manual")}
          </button>
          {manualOpen ? (
            <div className="mt-3 flex gap-2">
              <input
                value={manualLat}
                onChange={(event) => setManualLat(event.target.value)}
                placeholder={t("prayer.latitude")}
                inputMode="decimal"
                className="w-full rounded-xl border border-border/70 bg-background px-3 py-2 text-[16px] sm:text-[13px]"
              />
              <input
                value={manualLng}
                onChange={(event) => setManualLng(event.target.value)}
                placeholder={t("prayer.longitude")}
                inputMode="decimal"
                className="w-full rounded-xl border border-border/70 bg-background px-3 py-2 text-[16px] sm:text-[13px]"
              />
              <button
                type="button"
                onClick={() => {
                  const latText = manualLat.trim();
                  const lngText = manualLng.trim();
                  const latitude = Number(latText);
                  const longitude = Number(lngText);
                  if (
                    !latText ||
                    !lngText ||
                    !Number.isFinite(latitude) ||
                    !Number.isFinite(longitude) ||
                    latitude < -90 ||
                    latitude > 90 ||
                    longitude < -180 ||
                    longitude > 180
                  ) {
                    toast.error("أدخل إحداثيات صحيحة (خط العرض -90..90، خط الطول -180..180)");
                    return;
                  }
                  update({
                    coords: {
                      latitude,
                      longitude,
                      label: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
                    },
                  });
                }}
                className="rounded-xl bg-primary px-4 text-[12px] text-primary-foreground"
              >
                {t("prayer.set")}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {showTimes ? (
        <section
          className="mt-5 overflow-hidden rounded-[28px] px-6 py-7 text-white"
          style={{
            background: "radial-gradient(130% 120% at 8% 0%, #1a5741 0%, #0e3d2d 46%, #06231a 100%)",
          }}
        >
          <p className="text-[12px] font-medium text-white/55">
            {t("prayer.nextPrayer")}
          </p>
          <p className="mt-2 font-display text-[42px] font-light leading-none tabular-nums">
            {countdown ? digits(countdown, prefs.language) : "··:··:··"}
          </p>
          <p className="mt-2 text-[13px] text-white/70">
            {next
              ? `${prayerLabel(next.name, t)} · ${formatClock(next.time, prefs.language)}`
              : t("common.loading")}
          </p>
          <div className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {ALL_PRAYER_NAMES.map((name) => {
              const active = next?.name === name;
              return (
                <div
                  key={name}
                  className={
                    active
                      ? "rounded-xl border border-white/20 bg-white/10 px-2 py-2 text-center"
                      : "rounded-xl border border-white/10 px-2 py-2 text-center"
                  }
                >
                  <p className="text-[9px] tracking-[0.08em] text-white/50">{prayerLabel(name, t)}</p>
                  <p className="mt-1 text-[12px] tabular-nums text-white/85">
                    {formatClock(timings?.[name], prefs.language) || "--:--"}
                  </p>
                </div>
              );
            })}
          </div>
          {prefs.useCustomTimes ? (
            <p className="mt-3 text-[10.5px] text-white/50">{t("prayer.customHint")}</p>
          ) : null}
        </section>
      ) : null}

      {coords && loading ? (
        <p className="mt-4 flex items-center gap-2 text-[12px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {t("prayer.loadingTimes")}
        </p>
      ) : error ? (
        <div className="mt-4 rounded-2xl border border-border/70 bg-card/60 p-4 text-center">
          <p className="text-[12.5px] text-muted-foreground">{t("prayer.error")}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11.5px] text-primary-foreground"
          >
            <RefreshCw className="h-3 w-3" /> {t("common.retry")}
          </button>
        </div>
      ) : null}

      <section className="card-soft mt-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[13px]">{t("prayer.custom")}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
              {t("prayer.customHint")}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.useCustomTimes}
            onClick={() => update({ useCustomTimes: !prefs.useCustomTimes })}
            className={
              prefs.useCustomTimes
                ? "relative mt-1 h-7 w-12 shrink-0 rounded-full bg-primary transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']"
                : "relative mt-1 h-7 w-12 shrink-0 rounded-full bg-border transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']"
            }
          >
            <span
              className={
                prefs.useCustomTimes
                  ? "absolute start-1 top-1 h-5 w-5 rounded-full bg-primary-foreground transition-transform duration-200 ltr:translate-x-5 rtl:-translate-x-5"
                  : "absolute start-1 top-1 h-5 w-5 translate-x-0 rounded-full bg-background transition-transform duration-200"
              }
            />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCustomOpen((value) => !value)}
          className="mt-3 text-[11.5px] text-primary underline-offset-4 hover:underline"
        >
          {customOpen ? t("common.close") : "تعديل الأوقات"}
        </button>

        {customOpen ? (
          <div className="mt-3 space-y-2">
            {ALL_PRAYER_NAMES.map((name) => (
              <label key={name} className="flex items-center justify-between gap-3">
                <span className="text-[12.5px] text-muted-foreground">{prayerLabel(name, t)}</span>
                <input
                  type="time"
                  value={draft[name] || ""}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, [name]: event.target.value }))
                  }
                  className="w-28 rounded-xl border border-border/70 bg-background px-2.5 py-1.5 text-center text-[12.5px] tabular-nums"
                />
              </label>
            ))}
            <button
              type="button"
              onClick={() => {
                update({ customTimes: draft, useCustomTimes: true });
                setCustomOpen(false);
                toast.success("تم حفظ أوقاتك الخاصة");
              }}
              className="mt-2 w-full rounded-xl bg-primary py-2.5 text-[12.5px] text-primary-foreground"
            >
              {t("prayer.saveTimes")}
            </button>
          </div>
        ) : null}
      </section>

      <section className="card-soft mt-3 p-5">
        <p className="text-[12px] font-medium text-muted-foreground">
          صوت الأذان لكل صلاة
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          اختر لكل صلاة الأذان الذي تحب سماعه، واستمع إليه قبل أن تحفظه.
        </p>
        <div className="mt-3 space-y-2">
          {AZAN_PRAYERS.map((name) => {
            const voice = (prefs.azanReciters || {})[name] || DEFAULT_AZAN_VOICE;
            return (
              <div key={name} className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-[12px] text-muted-foreground">
                  {prayerLabel(name, t)}
                </span>
                <div className="min-w-0 flex-1">
                  <SelectSheet
                    value={voice}
                    onChange={(next) =>
                      update({
                        azanReciters: { ...(prefs.azanReciters || {}), [name]: next },
                      })
                    }
                    title={prayerLabel(name, t)}
                    searchable
                    options={AZAN_VOICES.map((item) => ({
                      value: item.id,
                      label: item.label,
                    }))}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => playAzan(voice)}
                  aria-label={`استمع إلى أذان ${prayerLabel(name, t)}`}
                  className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition hover:text-foreground after:absolute after:-inset-1 after:content-['']"
                >
                  <Volume2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {coords ? (
        <section className="card-soft mt-3 p-5">
          <p className="text-[12px] font-medium text-muted-foreground">
            {t("prayer.method")}
          </p>
          <div className="mt-2">
            <SelectSheet
              value={prefs.prayerMethod}
              onChange={(next) => update({ prayerMethod: Number(next) })}
              title={t("prayer.method")}
              searchable
              options={[
                { value: 3, label: "رابطة العالم الإسلامي" },
                { value: 2, label: "الجمعية الإسلامية لأمريكا الشمالية" },
                { value: 13, label: "رئاسة الشؤون الدينية التركية" },
                { value: 4, label: "أم القرى، مكة المكرمة" },
                { value: 5, label: "الهيئة المصرية العامة للمساحة" },
                { value: 1, label: "جامعة كراتشي" },
                { value: 8, label: "منطقة الخليج" },
                { value: 15, label: "لجنة رؤية الهلال" },
                { value: 17, label: "جاكيم (ماليزيا)" },
                { value: 20, label: "كيميناج (إندونيسيا)" },
              ]}
            />
          </div>

          <label className="mt-4 flex items-center justify-between gap-4">
            <span>
              <span className="block text-[13px]">{t("prayer.azan")}</span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                {t("prayer.azanHint")}
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.azanEnabled}
              onClick={() => {
                const nextValue = !prefs.azanEnabled;
                update({ azanEnabled: nextValue });
                if (nextValue && typeof Notification !== "undefined") {
                  Notification.requestPermission();
                }
              }}
              className={
                prefs.azanEnabled
                  ? "relative h-7 w-12 shrink-0 rounded-full bg-primary transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']"
                  : "relative h-7 w-12 shrink-0 rounded-full bg-border transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']"
              }
            >
              <span
                className={
                  prefs.azanEnabled
                    ? "absolute start-1 top-1 h-5 w-5 rounded-full bg-primary-foreground transition-transform duration-200 ltr:translate-x-5 rtl:-translate-x-5"
                    : "absolute start-1 top-1 h-5 w-5 translate-x-0 rounded-full bg-background transition-transform duration-200"
                }
              />
            </button>
          </label>

          <button
            type="button"
            onClick={requestLocation}
            className="mt-4 text-[11.5px] text-muted-foreground underline-offset-4 hover:underline"
          >
            {t("prayer.updateLocation")}
          </button>
        </section>
      ) : null}

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <Link
          to="/qibla"
          className="flex items-center justify-between rounded-2xl border border-border/60 bg-card/60 px-4 py-3.5"
        >
          <span className="text-[13px]">{t("prayer.qibla")}</span>
          <Compass className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
        </Link>
        <Link
          to="/calendar"
          className="flex items-center justify-between rounded-2xl border border-border/60 bg-card/60 px-4 py-3.5"
        >
          <span className="text-[13px]">{t("prayer.calendar")}</span>
          <span className="text-[11px] text-muted-foreground">
            {now ? formatHijri(now, prefs.language) : ""}
          </span>
        </Link>
      </div>
    </div>
  );
}