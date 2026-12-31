import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Compass, MapPin, Navigation } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { distanceToMakkah, qiblaBearing } from "@/lib/prayer";
import { digits } from "@/lib/format";
import BackButton from "@/components/BackButton";
import PrayerSubNav from "@/components/prayer/PrayerSubNav";
import { AstrolabeDialSvg, KhatamLattice } from "@/components/ui/IslamicPatterns";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/qibla")({
  head: () => ({ meta: [{ title: "Qibla Direction — Sakina by Nurway" }] }),
  component: QiblaPage,
});

function QiblaPage() {
  const { prefs, t } = usePrefs();
  const isAr = prefs.language !== "en";
  const [heading, setHeading] = useState(null);
  const [listening, setListening] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [denied, setDenied] = useState(false);
  const coords = prefs.coords;
  const bearing = coords ? qiblaBearing(coords.latitude, coords.longitude) : null;
  const distanceKm = coords ? distanceToMakkah(coords.latitude, coords.longitude) : null;

  useEffect(() => {
    const api = typeof window === "undefined" ? null : window.DeviceOrientationEvent;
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

  const points = isAr ? ["ش", "ق", "ج", "غ"] : ["N", "E", "S", "W"];
  const rawRotation = bearing != null ? bearing - (heading ?? 0) : 0;
  const unwrappedRef = useRef(rawRotation);
  const delta = ((rawRotation - unwrappedRef.current + 540) % 360) - 180;
  unwrappedRef.current += delta;
  const rotation = unwrappedRef.current;
  const turn = ((rawRotation % 360) + 360) % 360;
  const aligned = heading != null && (turn < 6 || turn > 354);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20 lg:pt-8">
      <div className="mb-3">
        <BackButton fallback="/prayer" label={isAr ? "الصلاة" : "Prayer"} />
      </div>

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border/75 pb-6">
        <div>
          <p className="text-[12.5px] font-medium text-gold-ink">{t("prayer.qibla")}</p>
          <h1 className="mt-2 font-display text-[clamp(30px,4.8vw,44px)] font-normal leading-tight text-foreground">
            {coords?.label || (isAr ? "اتجاه الكعبة المشرفة" : "Direction to the Kaaba")}
          </h1>
        </div>
        <PrayerSubNav className="w-full sm:w-[320px]" />
      </header>

      <div className="mt-10 grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Dominant 7-column Engraved Astrolabe Dial */}
        <div className="relative flex items-center justify-center lg:col-span-7">
          <div className="relative flex h-[320px] w-[320px] items-center justify-center sm:h-[380px] sm:w-[380px]">
            <KhatamLattice className="absolute inset-4 rounded-full text-gold opacity-[0.07]" />
            <AstrolabeDialSvg
              muted={!coords}
              className={cn(
                "pointer-events-none absolute inset-0 transition-colors duration-500",
                aligned && "text-gold"
              )}
            />

            {aligned ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-gold/65"
              />
            ) : null}

            {/* Cardinal compass labels */}
            {points.map((label, index) => (
              <span
                key={label}
                className={cn(
                  "absolute text-[13px] font-semibold",
                  index === 0 ? "text-gold-ink" : "text-muted-foreground"
                )}
                style={{
                  transform: `rotate(${index * 90}deg) translateY(calc(-50% - 134px)) rotate(-${index * 90}deg)`,
                }}
              >
                {label}
              </span>
            ))}

            {coords ? (
              <>
                <div
                  className="absolute inset-0 transition-transform duration-150 ease-out"
                  style={{ transform: `rotate(${rotation}deg)` }}
                >
                  <div className="absolute left-1/2 top-5 -translate-x-1/2">
                    <div className="flex flex-col items-center">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-gold/60 bg-card shadow-sm">
                        <Navigation className="h-4 w-4 text-gold-ink" strokeWidth={2} />
                      </span>
                      <div
                        className="mt-1.5 h-24 w-[2px] rounded-full sm:h-28"
                        style={{ background: "linear-gradient(to bottom, hsl(var(--gold)), transparent)" }}
                      />
                    </div>
                  </div>
                </div>

                <div className="relative z-10 text-center">
                  <p className="font-display text-[clamp(38px,6vw,50px)] font-normal leading-none tabular-nums text-foreground">
                    {digits(bearing.toFixed(1), prefs.language)}°
                  </p>
                  <p className="mt-2 text-[12px] text-muted-foreground">
                    {isAr ? "من الشمال الحقيقي" : "from true north"}
                  </p>
                  {aligned ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-gold-ink">
                      <Navigation className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>{isAr ? "أنت تواجه القبلة" : "Aligned with Qibla"}</span>
                    </p>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="relative z-10 max-w-[200px] text-center">
                <MapPin className="mx-auto h-6 w-6 text-gold-ink" strokeWidth={1.6} />
                <p className="mt-3 font-display text-[20px] font-normal text-foreground">
                  {isAr ? "الموقع غير محدد" : "Location needed"}
                </p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
                  {isAr ? "حدّد مدينتك لحساب الزاوية الدقيقة." : "Set your city to compute bearing."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Secondary 5-column Bearing & Guidance Panel */}
        <aside className="space-y-6 lg:col-span-5">
          {coords ? (
            <>
              <dl className="divide-y divide-border/75 border-y border-border/80">
                <div className="flex items-baseline justify-between gap-4 py-4">
                  <dt className="text-[13px] text-muted-foreground">
                    {isAr ? "زاوية القبلة" : "Qibla bearing"}
                  </dt>
                  <dd className="font-display text-[24px] tabular-nums text-foreground">
                    {digits(bearing.toFixed(1), prefs.language)}°
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-4">
                  <dt className="text-[13px] text-muted-foreground">
                    {isAr ? "المسافة إلى مكة" : "Distance to Makkah"}
                  </dt>
                  <dd className="font-display text-[24px] tabular-nums text-foreground">
                    {Math.round(distanceKm).toLocaleString(isAr ? "ar-EG" : "en-US")} {isAr ? "كم" : "km"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-4">
                  <dt className="text-[13px] text-muted-foreground">
                    {isAr ? "الإحداثيات" : "Coordinates"}
                  </dt>
                  <dd className="text-[13px] tabular-nums text-foreground">
                    {coords.latitude.toFixed(2)}, {coords.longitude.toFixed(2)}
                  </dd>
                </div>
              </dl>

              {needsPermission && !listening && !denied ? (
                <button
                  type="button"
                  onClick={askCompass}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-[13.5px] font-medium text-primary-foreground active:scale-[0.98] sm:w-auto"
                >
                  <Compass className="h-4 w-4" strokeWidth={1.8} />
                  <span>{isAr ? "تمكين البوصلة" : "Enable live compass"}</span>
                </button>
              ) : null}

              <p className="text-[13.5px] leading-[1.75] text-muted-foreground">
                {heading != null
                  ? isAr
                    ? "يشير السهم الذهبي نحو الكعبة المشرفة. أبقِ الجهاز أفقيًا لأدق قراءة."
                    : "The brass needle points toward the Kaaba. Hold your device flat for the most accurate reading."
                  : denied
                    ? isAr
                      ? "لم يُسمح بالوصول إلى البوصلة. يمكنك استخدام الزاوية أعلاه مع بوصلة تقليدية."
                      : "Compass access was declined. Use the true-north bearing above with any standard compass."
                    : isAr
                      ? "أمسك الجهاز أفقيًا وأدره ببطء. إن لم يتحرك السهم فجهازك لا يشارك مستشعر البوصلة، ويمكنك الاعتماد على الزاوية الموضّحة."
                      : "Hold your device flat and rotate slowly. On desktop or devices without a magnetometer, follow the true-north bearing angle shown above."}
              </p>
            </>
          ) : (
            <div className="border-y border-gold/35 py-7">
              <p className="text-[12px] font-medium text-gold-ink">
                {isAr ? "حساب دقيق" : "Great-Circle Bearing"}
              </p>
              <h2 className="mt-2 font-display text-[26px] font-normal leading-snug text-foreground">
                {isAr ? "اعرف اتجاه القبلة من أي مكان" : "Find the direction to Makkah from anywhere"}
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                {isAr
                  ? "لا يُرسل موقعك إلى أي خادم خارجي. يُحسب اتجاه الكعبة المشرفة مباشرة على جهازك."
                  : "Your coordinates stay on this device and compute the exact bearing to the Kaaba locally."}
              </p>
              <Link
                to="/prayer"
                className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-6 text-[13px] font-medium text-primary-foreground"
              >
                <MapPin className="h-4 w-4" strokeWidth={1.8} />
                <span>{isAr ? "تحديد الموقع" : "Set location"}</span>
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}