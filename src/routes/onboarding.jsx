import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronLeft, MapPin, Navigation } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { useTheme } from "@/lib/theme";
import { RECITERS, reciterNameFor } from "@/lib/reciters";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/onboarding")({
  head: () => ({ meta: [{ title: "Welcome to Sakina by Nurway" }] }),
  component: OnboardingPage,
});

const THEMES = [
  { id: "light", ar: "فاتح", en: "Light", noteAr: "ورق دافئ", noteEn: "Warm paper" },
  { id: "dark", ar: "داكن", en: "Dark", noteAr: "مساء هادئ", noteEn: "Calm evening" },
  { id: "amoled", ar: "أسود", en: "AMOLED", noteAr: "أسود تمامًا", noteEn: "True black" },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const { prefs, update } = usePrefs();
  const { mode, setMode } = useTheme();
  const isAr = prefs.language !== "en";
  const [step, setStep] = useState(0);
  const [locating, setLocating] = useState(false);

  const finish = () => {
    update({ onboarded: true });
    navigate({ to: "/", replace: true });
  };

  const requestLocation = () => {
    if (!navigator.geolocation) return;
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
          label = [place.city || place.locality, place.countryName].filter(Boolean).join(", ") || label;
        } catch {
          /* keep coordinates */
        }
        update({ coords: { latitude, longitude, label } });
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 10000, maximumAge: 600000 }
    );
  };

  return (
    <div
      className="relative flex min-h-screen flex-col overflow-hidden text-white"
      style={{
        background: "radial-gradient(120% 90% at 15% 0%, #1c5c45 0%, #0c3a2b 45%, #04160f 100%)",
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 200 200"
        fill="none"
        className="pointer-events-none absolute -end-20 -top-24 h-[380px] w-[380px] opacity-20"
      >
        <circle cx="100" cy="100" r="96" style={{ stroke: "hsl(41 55% 65%)" }} strokeWidth="0.6" />
        <circle cx="100" cy="100" r="70" style={{ stroke: "hsl(41 55% 65%)" }} strokeWidth="0.5" />
        <circle cx="100" cy="100" r="44" style={{ stroke: "hsl(41 55% 65%)" }} strokeWidth="0.4" />
      </svg>

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-8 pt-10">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-medium text-white/65">Sakina · Nurway</p>
          <button
            type="button"
            onClick={finish}
            className="min-h-11 px-2 text-[12px] text-white/65 transition hover:text-white"
          >
            {isAr ? "تخطي" : "Skip"}
          </button>
        </div>

        <div className="mt-10 flex-1">
          {step === 0 ? (
            <div className="animate-fade-up">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.2">
                  <path d="M12 3c-1.8 2.6-4.5 4.3-7.5 4.6 1 5.6 4.2 10.4 7.5 13.4 3.3-3 6.5-7.8 7.5-13.4C16.5 7.3 13.8 5.6 12 3Z" />
                </svg>
              </div>
              <h1 className="mt-8 font-display text-[38px] font-light leading-[1.15] tracking-tight">
                {isAr ? (
                  <>
                    سكينة،
                    <br />
                    في كل آية.
                  </>
                ) : (
                  <>
                    Stillness,
                    <br />
                    in every ayah.
                  </>
                )}
              </h1>
              <p className="mt-5 max-w-xs text-[13.5px] leading-relaxed text-white/70">
                {isAr
                  ? "بيت هادئ للقرآن والصلاة والحديث الصحيح. بلا إعلانات، بلا حساب إلزامي، وبلا تشويش."
                  : "A quiet home for the Quran, prayer times, and authentic hadith. No ads, no required account, no distractions."}
              </p>
              <p className="mt-8 font-quran text-[22px] leading-loose text-white/80" dir="rtl">
                أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ
              </p>
              <p className="mt-3 text-[11px] text-white/45">
                {isAr ? "من نورواي — يُحفظ كل شيء على جهازك" : "By Nurway · Everything stays on your device"}
              </p>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="animate-fade-up">
              <p className="text-[12px] font-medium text-white/55">{isAr ? "اللغة" : "Language"}</p>
              <h2 className="mt-3 font-display text-[26px] font-light">
                {isAr ? "اختر لغتك" : "Choose your language"}
              </h2>
              <div className="mt-6 space-y-2.5">
                {[
                  { id: "ar", label: "العربية", note: "من اليمين إلى اليسار" },
                  { id: "en", label: "English", note: "Left to right" },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={prefs.language === option.id}
                    onClick={() => update({ language: option.id })}
                    className={cn(
                      "flex min-h-[60px] w-full items-center justify-between rounded-2xl border px-4 py-4 text-start transition",
                      prefs.language === option.id
                        ? "border-[hsl(41_55%_65%)] bg-white/12"
                        : "border-white/15 bg-white/[0.04] hover:border-white/30"
                    )}
                  >
                    <span>
                      <span className="block text-[14px] font-medium">{option.label}</span>
                      <span className="mt-0.5 block text-[11px] text-white/55">{option.note}</span>
                    </span>
                    {prefs.language === option.id ? <Check className="h-4 w-4 text-[hsl(42_75%_74%)]" /> : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="animate-fade-up">
              <p className="text-[12px] font-medium text-white/55">{isAr ? "المظهر" : "Appearance"}</p>
              <h2 className="mt-3 font-display text-[26px] font-light">
                {isAr ? "كيف تحب أن يكون؟" : "Choose your theme"}
              </h2>
              <div className="mt-6 grid gap-2.5">
                {THEMES.map((option) => {
                  const selected = mode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setMode(option.id)}
                      className={cn(
                        "flex min-h-[60px] items-center justify-between rounded-2xl border px-4 py-4 text-start transition",
                        selected
                          ? "border-[hsl(41_55%_65%)] bg-white/12"
                          : "border-white/15 bg-white/[0.04] hover:border-white/30"
                      )}
                    >
                      <span>
                        <span className="block text-[14px] font-medium">
                          {isAr ? option.ar : option.en}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-white/55">
                          {isAr ? option.noteAr : option.noteEn}
                        </span>
                      </span>
                      <span className="flex items-center gap-2.5">
                        {selected ? <Check className="h-4 w-4 text-[hsl(42_75%_74%)]" /> : null}
                        <span
                          className={cn(
                            "h-6 w-6 rounded-full border",
                            selected ? "border-[hsl(41_55%_65%)]" : "border-white/25"
                          )}
                          style={{
                            background:
                              option.id === "light"
                                ? "#faf8f3"
                                : option.id === "dark"
                                  ? "#0f1c17"
                                  : "#000000",
                          }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="animate-fade-up">
              <p className="text-[12px] font-medium text-white/55">{isAr ? "التلاوة" : "Recitation"}</p>
              <h2 className="mt-3 font-display text-[26px] font-light">
                {isAr ? "اختر قارئك" : "Choose your reciter"}
              </h2>
              <p className="mt-2 text-[12px] text-white/60">
                {isAr
                  ? "يمكنك تغييره في أي وقت من المشغّل أو الإعدادات."
                  : "You can change this anytime from the player or settings."}
              </p>
              <div className="no-scrollbar mt-5 max-h-[300px] space-y-2 overflow-y-auto pe-1">
                {RECITERS.map((reciter) => {
                  const selected = prefs.reciter === reciter.id;
                  return (
                    <button
                      key={reciter.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => update({ reciter: reciter.id, playerReciter: reciter.id })}
                      className={cn(
                        "flex min-h-[48px] w-full items-center justify-between rounded-xl border px-4 py-3 text-start text-[13px] transition",
                        selected
                          ? "border-[hsl(41_55%_65%)] bg-white/12"
                          : "border-white/15 bg-white/[0.04] hover:border-white/30"
                      )}
                    >
                      <span className="truncate">{reciterNameFor(reciter.id, prefs.language)}</span>
                      {selected ? <Check className="h-4 w-4 shrink-0 text-[hsl(42_75%_74%)]" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="animate-fade-up">
              <p className="text-[12px] font-medium text-white/55">{isAr ? "أوقات الصلاة" : "Prayer times"}</p>
              <h2 className="mt-3 font-display text-[26px] font-light">
                {isAr ? "أين تصلي؟" : "Where do you pray?"}
              </h2>
              <p className="mt-2 text-[12.5px] leading-relaxed text-white/60">
                {isAr
                  ? "يبقى موقعك على هذا الجهاز، ويُستخدم فقط لحساب أوقات الصلاة واتجاه القبلة."
                  : "Your location stays on this device and is only used for prayer times and Qibla."}
              </p>
              <button
                type="button"
                onClick={requestLocation}
                disabled={locating}
                className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-[13px] font-medium text-[#0c3a2b] disabled:opacity-70"
              >
                {locating ? <MapPin className="h-4 w-4" /> : <Navigation className="h-4 w-4" />}
                {locating
                  ? isAr
                    ? "جارٍ تحديد الموقع…"
                    : "Locating…"
                  : isAr
                    ? "استخدم موقعي"
                    : "Use my location"}
              </button>
              {prefs.coords ? (
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-white/75">
                  <Check className="h-3.5 w-3.5 text-[hsl(42_75%_74%)]" /> {prefs.coords.label}
                </p>
              ) : null}
              <button
                type="button"
                onClick={finish}
                className="mt-4 min-h-11 w-full text-[12px] text-white/55 underline-offset-4 hover:underline"
              >
                {isAr ? "ليس الآن" : "Not now"}
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-8">
          <div className="mb-5 flex justify-center gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((index) => (
              <span
                key={index}
                className="h-1 rounded-full transition-all duration-300"
                style={{
                  width: index === step ? 22 : 6,
                  backgroundColor: index === step ? "hsl(41 55% 65%)" : "rgba(255,255,255,0.22)",
                }}
              />
            ))}
          </div>
          <div className="flex items-center gap-3">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((value) => value - 1)}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-white/80 transition hover:bg-white/10"
                aria-label={isAr ? "رجوع" : "Back"}
              >
                <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => (step === 4 ? finish() : setStep((value) => value + 1))}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-white text-[13px] font-medium text-[#0c3a2b] transition active:scale-[0.98]"
            >
              {step === 4
                ? isAr
                  ? "ادخل سكينة"
                  : "Enter Sakina"
                : isAr
                  ? "متابعة"
                  : "Continue"}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}