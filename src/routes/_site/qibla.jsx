import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Compass, MapPin, Navigation } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { distanceToMakkah, qiblaBearing } from "@/lib/prayer";
import BackButton from "@/components/BackButton";
import PrayerSubNav from "@/components/prayer/PrayerSubNav";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/qibla")({
  head: () => ({ meta: [{ title: "القبلة — سكينة" }] }),
  component: QiblaPage,
});

const POINTS = ["ش", "ق", "ج", "غ"];

function QiblaPage() {
  const { prefs } = usePrefs();
  const [heading, setHeading] = useState(null);
  const [listening, setListening] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [denied, setDenied] = useState(false);
  const coords = prefs.coords;
  const bearing = coords ? qiblaBearing(coords.latitude, coords.longitude) : null;

  useEffect(() => {
    const api = typeof window === "undefined" ? null : window.DeviceOrientationEvent;
    // iOS shares the compass only after the reader allows it, and only from a tap.
    if (api && typeof api.requestPermission === "function") setNeedsPermission(true);
    else setListening(true);
  }, []);

  useEffect(() => {
    if (!listening) return undefined;
    const onOrientation = (event) => {
      const compass = event.webkitCompassHeading;
      if (typeof compass === "number" && Number.isFinite(compass)) {
        setHeading(compass);
        return;
      }
      if (event.alpha == null) return;
      // Only the absolute stream is a compass: a relative alpha is a gyro drift.
      const absolute = event.absolute || event.type === "deviceorientationabsolute";
      if (absolute) setHeading((360 - event.alpha + 360) % 360);
    };
    window.addEventListener("deviceorientationabsolute", onOrientation, true);
    window.addEventListener("deviceorientation", onOrientation, true);
    return () => {
      window.removeEventListener("deviceorientationabsolute", onOrientation, true);
      window.removeEventListener("deviceorientation", onOrientation, true);
    };
  }, [listening]);

  const askCompass = useCallback(async () => {
    try {
      const result = await window.DeviceOrientationEvent.requestPermission();
      if (result === "granted") {
        setNeedsPermission(false);
        setListening(true);
      } else {
        setDenied(true);
      }
    } catch {
      setDenied(true);
    }
  }, []);

  const rawRotation = bearing != null ? bearing - (heading ?? 0) : 0;
  const unwrappedRef = useRef(rawRotation);
  const delta = ((rawRotation - unwrappedRef.current + 540) % 360) - 180;
  unwrappedRef.current += delta;
  const rotation = unwrappedRef.current;
  const turn = ((rawRotation % 360) + 360) % 360;
  const aligned = heading != null && (turn < 6 || turn > 354);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-3 sm:px-6 lg:pb-20">
      <BackButton fallback="/prayer" />
      <PrayerSubNav className="mt-2 mb-5" />
      <header className="text-center">
        <p className="text-[12px] font-medium text-muted-foreground">القبلة</p>
        <h1 className="mt-2 font-display text-[28px] font-light tracking-tight">
          {coords?.label || "اتجاه الكعبة"}
        </h1>
      </header>

      {!coords ? (
        <div className="card-soft mt-6 p-6 text-center">
          <MapPin className="mx-auto h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="mt-3 text-[13.5px]">حدّد موقعك لمعرفة اتجاه القبلة</p>
          <Link
            to="/prayer"
            className="mt-4 inline-block rounded-full bg-primary px-5 py-2.5 text-[12.5px] text-primary-foreground"
          >
            تحديد الموقع
          </Link>
        </div>
      ) : (
        <>
          <div className="relative mx-auto mt-8 flex h-[300px] w-[300px] items-center justify-center">
            <div
              className={cn(
                "absolute inset-0 rounded-full border transition-colors duration-500",
                aligned ? "border-gold/70" : "border-border/60"
              )}
            />
            <div className="absolute inset-6 rounded-full border border-border/40" />
            <div className="absolute inset-12 rounded-full border border-border/30" />
            {POINTS.map((label, index) => (
              <span
                key={label}
                className="absolute text-[12px] font-medium text-muted-foreground"
                style={{
                  transform: `rotate(${index * 90}deg) translateY(-134px) rotate(-${index * 90}deg)`,
                }}
              >
                {label}
              </span>
            ))}
            <div
              className="absolute inset-0 transition-transform duration-150 ease-out"
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              <div className="absolute left-1/2 top-3 -translate-x-1/2">
                <div className="flex flex-col items-center">
                  <Compass className="h-7 w-7" strokeWidth={1.4} style={{ color: "hsl(var(--gold))" }} />
                  <div
                    className="mt-1 h-24 w-[2px] rounded-full"
                    style={{ background: "linear-gradient(to bottom, hsl(var(--gold)), transparent)" }}
                  />
                </div>
              </div>
            </div>
            <div className="text-center">
              <p className="font-display text-[34px] font-light tabular-nums">
                {bearing.toFixed(1)}°
              </p>
              <p className="mt-1 text-[11px] tracking-[0.1em] text-muted-foreground">
                من الشمال الحقيقي
              </p>
              {aligned ? (
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-gold-soft/60 px-2.5 py-1 text-[10.5px]">
                  <Navigation className="h-3 w-3" strokeWidth={1.8} /> أنت تواجه القبلة
                </p>
              ) : null}
            </div>
          </div>

          <p className="mt-6 text-center text-[12.5px] text-muted-foreground">
            {distanceToMakkah(coords.latitude, coords.longitude).toLocaleString("ar-EG")} كم إلى مكة المكرمة
          </p>

          {needsPermission && !listening && !denied ? (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={askCompass}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-[12.5px] text-primary-foreground active:scale-95"
              >
                <Compass className="h-4 w-4" strokeWidth={1.7} /> تمكين البوصلة
              </button>
            </div>
          ) : null}

          <p className="mx-auto mt-3 max-w-sm text-center text-[11px] leading-relaxed text-muted-foreground/80">
            {heading != null
              ? "يشير السهم نحو الكعبة. أبقِ الجهاز أفقيًا لأدق قراءة."
              : denied
                ? "لم يُسمح بالوصول إلى البوصلة. الزاوية أعلاه هي الاتجاه من الشمال الحقيقي، ويمكنك الاعتماد عليها مع بوصلة عادية."
                : "أمسك الجهاز أفقيًا وأدره ببطء. إن لم تتحرك البوصلة فجهازك لا يشارك اتجاه الشمال، والزاوية أعلاه هي الاتجاه من الشمال الحقيقي."}
          </p>
        </>
      )}
    </div>
  );
}