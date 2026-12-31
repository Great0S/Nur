import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Compass, Loader2, MapPin, Navigation, RefreshCw, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { usePrefs } from "@/lib/prefs";
import { useAsync } from "@/lib/useAsync";
import { getPrayerTimes } from "@/lib/server-fns";
import {
  ALL_PRAYER_NAMES,
  DEFAULT_CUSTOM_TIMES,
  PRAYER_ORDER,
  calculationMethodOptions,
  formatHijri,
  localDateStamp,
  nextPrayerFrom,
  prayerLabel,
  resolveTimings,
} from "@/lib/prayer";
import SelectSheet from "@/components/ui/SelectSheet";
import PrayerSubNav from "@/components/prayer/PrayerSubNav";
import { KhatamLattice } from "@/components/ui/IslamicPatterns";
import { AZAN_PRAYERS, AZAN_VOICES, DEFAULT_AZAN_VOICE, azanUrl, azanVoiceOptions } from "@/lib/azan";
import { digits, formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/prayer")({
  head: () => ({
    meta: [
      { title: "Prayer Times — Sakina by Nurway" },
      {
        name: "description",
        content: "Accurate prayer times for your location with Qibla direction, Azan reminders, and custom overrides.",
      },
    ],
  }),
  component: PrayerPage,
});

function PrayerPage() {
  const { prefs, update, t } = usePrefs();
  const isAr = prefs.language !== "en";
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
      toast.error(isAr ? "تعذّر تشغيل الأذان" : "Could not play Azan audio.");
      return false;
    }
  }, [isAr]);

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
      toast.error(isAr ? "لا يمكن لهذا الجهاز مشاركة الموقع" : "This device cannot share location.");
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
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=${isAr ? "ar" : "en"}`
          );
          const place = await response.json();
          label = [place.city || place.locality, place.countryName].filter(Boolean).join(isAr ? "، " : ", ") || label;
        } catch {
          /* keep coordinates */
        }
        update({ coords: { latitude, longitude, label } });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setManualOpen(true);
        toast.error(isAr ? "لم يُشارك الموقع. يمكنك إدخاله يدويًا." : "Location unavailable. Enter coordinates manually.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  }, [update, isAr]);

  useEffect(() => {
    if (!prefs.azanEnabled || !timings) return undefined;
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
    const id = window.setInterval(() => {
      const current = new Date();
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
        new Notification(`${prayerLabel(hit, t)} — ${isAr ? "سكينة" : "Sakina"}`, {
          body: isAr ? "حان وقت الصلاة." : "It is time for prayer.",
        });
      }
      const fallbackVoice = AZAN_VOICES.some((voice) => voice.id === prefs.azanVoice)
        ? prefs.azanVoice
        : DEFAULT_AZAN_VOICE;
      const voice = (prefs.azanReciters || {})[hit] || fallbackVoice;
      playAzan(voice).then((played) => {
        if (played) sessionStorage.setItem(key, "1");
      });
    }, 30000);
    return () => window.clearInterval(id);
  }, [prefs.azanEnabled, prefs.azanVoice, prefs.azanReciters, timings, t, playAzan, isAr]);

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
    <div className="mx-auto w-full max-w-7xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border/75 pb-6">
        <div>
          <p className="text-[12.5px] font-medium text-gold-ink">{t("prayer.title")}</p>
          <h1 className="mt-2 font-display text-[clamp(30px,4.8vw,44px)] font-normal leading-tight text-foreground">
            {coords?.label || (prefs.useCustomTimes ? t("prayer.custom") : t("prayer.noLocation"))}
          </h1>
          <p className="mt-1.5 text-[13.5px] text-muted-foreground">
            {now ? formatHijri(now, prefs.language) : "\u00A0"}
          </p>
        </div>
        <PrayerSubNav className="w-full sm:w-[320px]" />
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Dominant 7-column Countdown Sanctuary & Schedule */}
        <div className="space-y-6 lg:col-span-7">
          {!coords && !prefs.useCustomTimes ? (
            <section className="folio-plate rounded-[22px] p-7 text-center sm:p-10">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold/45 bg-gold-soft/30 text-gold-ink">
                <MapPin className="h-6 w-6" strokeWidth={1.6} />
              </div>
              <h2 className="mt-5 font-display text-[24px] font-normal text-foreground">
                {t("prayer.noLocation")}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-muted-foreground">
                {t("prayer.privacy")}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={requestLocation}
                  disabled={locating}
                  className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-6 text-[13px] font-medium text-primary-foreground disabled:opacity-70"
                >
                  {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                  <span>{locating ? t("prayer.locating") : t("prayer.useLocation")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setManualOpen((value) => !value)}
                  className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl border border-border bg-card px-5 text-[13px] font-medium text-foreground transition hover:border-gold/55"
                >
                  {t("prayer.manual")}
                </button>
              </div>
              {manualOpen ? (
                <div className="mx-auto mt-5 flex max-w-md flex-col gap-2 sm:flex-row">
                  <input
                    value={manualLat}
                    onChange={(event) => setManualLat(event.target.value)}
                    placeholder={t("prayer.latitude")}
                    inputMode="decimal"
                    className="h-11 flex-1 rounded-xl border border-border bg-card px-3 text-[15px] outline-none focus:border-gold"
                  />
                  <input
                    value={manualLng}
                    onChange={(event) => setManualLng(event.target.value)}
                    placeholder={t("prayer.longitude")}
                    inputMode="decimal"
                    className="h-11 flex-1 rounded-xl border border-border bg-card px-3 text-[15px] outline-none focus:border-gold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const latText = manualLat.trim();
                      const lngText = manualLng.trim();
                      const latitude = Number(latText);
                      const longitude = Number(lngText);
                      if (
                        !latText || !lngText ||
                        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
                        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
                      ) {
                        toast.error(
                          isAr
                            ? "أدخل إحداثيات صحيحة (خط العرض -90..90، خط الطول -180..180)"
                            : "Enter valid coordinates (lat -90..90, lng -180..180)."
                        );
                        return;
                      }
                      update({
                        coords: { latitude, longitude, label: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}` },
                      });
                    }}
                    className="min-h-[44px] rounded-xl bg-primary px-5 text-[13px] font-medium text-primary-foreground"
                  >
                    {t("prayer.set")}
                  </button>
                </div>
              ) : null}
            </section>
          ) : null}

          {showTimes ? (
            <section className="emerald-sanctuary rounded-[22px] p-6 sm:p-8">
              <KhatamLattice className="absolute inset-0 text-scene-gold opacity-[0.09] [mask-image:radial-gradient(circle_at_85%_15%,black_0%,transparent_65%)]" />
              <div className="relative z-10">
                <p className="text-[12.5px] font-medium text-white/70">{t("prayer.nextPrayer")}</p>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4">
                  <p className="font-display text-[clamp(40px,7vw,58px)] font-normal leading-none tabular-nums text-scene-gold">
                    {countdown ? digits(countdown, prefs.language) : "··:··:··"}
                  </p>
                  <p className="font-display text-[clamp(22px,4vw,30px)] font-normal text-white">
                    {next ? prayerLabel(next.name, t) : t("common.loading")}
                  </p>
                </div>
                {next ? (
                  <p className="mt-2 text-[13.5px] text-white/75 tabular-nums">
                    {formatClock(next.time, prefs.language)}
                  </p>
                ) : null}

                <div className="mt-7 grid grid-cols-3 gap-y-4 border-t border-white/15 pt-5 sm:grid-cols-6 sm:divide-x sm:divide-white/12 rtl:sm:divide-x-reverse">
                  {ALL_PRAYER_NAMES.map((name) => {
                    const active = next?.name === name;
                    return (
                      <div key={name} className="px-2 text-center">
                        <p className={cn("text-[11.5px] font-medium", active ? "text-scene-gold" : "text-white/65")}>
                          {prayerLabel(name, t)}
                        </p>
                        <p className={cn("mt-1 text-[14px] tabular-nums", active ? "font-semibold text-white" : "text-white/90")}>
                          {formatClock(timings?.[name], prefs.language) || "--:--"}
                        </p>
                      </div>
                    );
                  })}
                </div>
                {prefs.useCustomTimes ? (
                  <p className="mt-4 text-[12px] text-white/65">{t("prayer.customHint")}</p>
                ) : null}
              </div>
            </section>
          ) : null}

          {coords && loading ? (
            <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-gold" /> {t("prayer.loadingTimes")}
            </p>
          ) : error ? (
            <div className="border-y border-border/80 py-6 text-center">
              <p className="text-[13.5px] text-muted-foreground">{t("prayer.error")}</p>
              <button
                type="button"
                onClick={reload}
                className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-4 text-[12.5px] text-primary-foreground"
              >
                <RefreshCw className="h-3.5 w-3.5" /> {t("common.retry")}
              </button>
            </div>
          ) : null}

          {/* Related Tools Open Ledger */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Link
              to="/qibla"
              className="ledger-row flex min-h-[68px] items-center justify-between gap-3 border-y border-border/80 px-2 py-4"
            >
              <div>
                <p className="text-[14.5px] font-medium text-foreground">{t("prayer.qibla")}</p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {isAr ? "بوصلة الكعبة المشرفة" : "Astrolabe bearing to Makkah"}
                </p>
              </div>
              <Compass className="h-5 w-5 text-gold-ink" strokeWidth={1.6} />
            </Link>
            <Link
              to="/calendar"
              className="ledger-row flex min-h-[68px] items-center justify-between gap-3 border-y border-border/80 px-2 py-4"
            >
              <div>
                <p className="text-[14.5px] font-medium text-foreground">{t("prayer.calendar")}</p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {now ? formatHijri(now, prefs.language) : ""}
                </p>
              </div>
              <ArrowLeft className="h-4 w-4 text-muted-foreground ltr:rotate-180" strokeWidth={1.6} />
            </Link>
          </div>
        </div>

        {/* Side 5-column Hairline-Ruled Controls */}
        <aside className="space-y-7 lg:col-span-5">
          <section className="border-t border-border/80 pt-5">
            <p className="text-[12px] font-medium text-gold-ink">{t("prayer.method")}</p>
            <div className="mt-3">
              <SelectSheet
                value={prefs.prayerMethod}
                onChange={(next) => update({ prayerMethod: Number(next) })}
                title={t("prayer.method")}
                searchable
                options={calculationMethodOptions(prefs.language)}
              />
            </div>

            <div className="mt-5 flex items-center justify-between gap-4 border-t border-border/60 pt-4">
              <div>
                <p className="text-[14px] font-medium text-foreground">{t("prayer.azan")}</p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">{t("prayer.azanHint")}</p>
              </div>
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
                className={cn(
                  "relative h-7 w-12 shrink-0 rounded-full border border-border/70 transition-colors",
                  prefs.azanEnabled ? "bg-primary border-primary" : "bg-secondary"
                )}
              >
                <span
                  className={cn(
                    "absolute start-1 top-1 h-5 w-5 rounded-full transition-transform duration-200",
                    prefs.azanEnabled
                      ? "bg-primary-foreground ltr:translate-x-5 rtl:-translate-x-5"
                      : "bg-foreground/60 translate-x-0"
                  )}
                />
              </button>
            </div>

            {coords ? (
              <button
                type="button"
                onClick={requestLocation}
                className="mt-4 inline-flex min-h-[38px] items-center text-[12.5px] font-medium text-primary dark:text-gold-ink underline-offset-4 hover:underline"
              >
                {t("prayer.updateLocation")}
              </button>
            ) : null}
          </section>

          <section className="border-t border-border/80 pt-5">
            <p className="text-[12px] font-medium text-gold-ink">
              {isAr ? "صوت الأذان لكل صلاة" : "Azan voice per prayer"}
            </p>
            <div className="mt-3 space-y-2.5">
              {AZAN_PRAYERS.map((name) => {
                const voice = (prefs.azanReciters || {})[name] || DEFAULT_AZAN_VOICE;
                return (
                  <div key={name} className="flex items-center gap-2.5">
                    <span className="w-16 shrink-0 text-[13px] text-muted-foreground">{prayerLabel(name, t)}</span>
                    <div className="min-w-0 flex-1">
                      <SelectSheet
                        value={voice}
                        onChange={(next) =>
                          update({ azanReciters: { ...(prefs.azanReciters || {}), [name]: next } })
                        }
                        title={prayerLabel(name, t)}
                        searchable
                        options={azanVoiceOptions(prefs.language)}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => playAzan(voice)}
                      aria-label={isAr ? `استمع إلى أذان ${prayerLabel(name, t)}` : `Preview ${prayerLabel(name, t)} Azan`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition hover:border-gold/55 hover:text-foreground"
                    >
                      <Volume2 className="h-4 w-4" strokeWidth={1.6} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="border-t border-border/80 pt-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[14px] font-medium text-foreground">{t("prayer.custom")}</p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{t("prayer.customHint")}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.useCustomTimes}
                onClick={() => update({ useCustomTimes: !prefs.useCustomTimes })}
                className={cn(
                  "relative mt-1 h-7 w-12 shrink-0 rounded-full border border-border/70 transition-colors",
                  prefs.useCustomTimes ? "bg-primary border-primary" : "bg-secondary"
                )}
              >
                <span
                  className={cn(
                    "absolute start-1 top-1 h-5 w-5 rounded-full transition-transform duration-200",
                    prefs.useCustomTimes
                      ? "bg-primary-foreground ltr:translate-x-5 rtl:-translate-x-5"
                      : "bg-foreground/60 translate-x-0"
                  )}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCustomOpen((value) => !value)}
              className="mt-3 inline-flex min-h-[38px] items-center text-[12.5px] font-medium text-primary dark:text-gold-ink underline-offset-4 hover:underline"
            >
              {customOpen ? t("common.close") : isAr ? "تعديل الأوقات يدويًا" : "Edit times manually"}
            </button>

            {customOpen ? (
              <div className="mt-3 space-y-2">
                {ALL_PRAYER_NAMES.map((name) => (
                  <label key={name} className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-muted-foreground">{prayerLabel(name, t)}</span>
                    <input
                      type="time"
                      value={draft[name] || ""}
                      onChange={(event) => setDraft((current) => ({ ...current, [name]: event.target.value }))}
                      className="h-10 w-32 rounded-xl border border-border bg-card px-2.5 text-center text-[13px] tabular-nums"
                    />
                  </label>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    update({ customTimes: draft, useCustomTimes: true });
                    setCustomOpen(false);
                    toast.success(isAr ? "تم حفظ أوقاتك الخاصة" : "Custom prayer times saved.");
                  }}
                  className="mt-3 min-h-[44px] w-full rounded-xl bg-primary text-[13px] font-medium text-primary-foreground"
                >
                  {t("prayer.saveTimes")}
                </button>
              </div>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}