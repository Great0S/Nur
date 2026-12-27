import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronLeft, MapPin, Navigation } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { useTheme } from "@/lib/theme";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { listEditions } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/onboarding")({
  head: () => ({ meta: [{ title: "مرحبًا بك في سكينة" }] }),
  component: OnboardingPage,
});

const THEMES = [
  { id: "light", label: "فاتح", note: "ورق دافئ" },
  { id: "dark", label: "داكن", note: "مساء هادئ" },
  { id: "amoled", label: "أسود", note: "أسود تمامًا" },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const { prefs, update } = usePrefs();
  const { setMode } = useTheme();
  const [step, setStep] = useState(0);
  const [locating, setLocating] = useState(false);

  const { data: reciters } = useAsync(
    () => cachedRead("reciters", () => listEditions({ data: { type: "audio", language: "ar" } })),
    [],
    { initial: [] }
  );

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
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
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
        className="pointer-events-none absolute -right-20 -top-24 h-[380px] w-[380px] opacity-20"
      >
        <circle cx="100" cy="100" r="96" style={{ stroke: "hsl(41 55% 65%)" }} strokeWidth="0.6" />
        <circle cx="100" cy="100" r="70" style={{ stroke: "hsl(41 55% 65%)" }} strokeWidth="0.5" />
        <circle cx="100" cy="100" r="44" style={{ stroke: "hsl(41 55% 65%)" }} strokeWidth="0.4" />
      </svg>

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-8 pt-10">
        <div className="flex items-center justify-between">
          <p className="text-[10px] uppercase tracking-[0.34em] text-white/50">Sakina</p>
          <button
            type="button"
            onClick={finish}
            className="text-[11px] text-white/50 transition hover:text-white/80"
          >
            تخطي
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
              <h1 className="mt-8 font-display text-[38px] font-light leading-[1.1] tracking-tight">
                سكينة،
                <br />
                في كل آية.
              </h1>
              <p className="mt-5 max-w-xs text-[13.5px] leading-relaxed text-white/60">
                بيت هادئ للقرآن والصلاة والحديث الصحيح. اقرأ بتأنٍّ، واستمع بعمق، وعُد كثيرًا.
              </p>
              <p className="mt-8 font-quran text-[22px] leading-loose text-white/70" dir="rtl">
                أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ
              </p>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="animate-fade-up">
              <p className="text-[10px] uppercase tracking-[0.3em] text-white/45">اللغة</p>
              <h2 className="mt-3 font-display text-[26px] font-light">اختر لغتك</h2>
              <div className="mt-6 space-y-2.5">
                {[
                  { id: "ar", label: "العربية", note: "من اليمين إلى اليسار" },
                  { id: "en", label: "English", note: "Left to right" },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => update({ language: option.id })}
                    className={cn(
                      "flex w-full items-center justify-between rounded-2xl border px-4 py-4 text-left transition",
                      prefs.language === option.id
                        ? "border-[hsl(41_55%_65%)] bg-white/10"
                        : "border-white/12 bg-white/[0.03]"
                    )}
                  >
                    <span>
                      <span className="block text-[14px]">{option.label}</span>
                      <span className="mt-0.5 block text-[11px] text-white/45">{option.note}</span>
                    </span>
                    {prefs.language === option.id ? <Check className="h-4 w-4" /> : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="animate-fade-up">
              <p className="text-[10px] uppercase tracking-[0.3em] text-white/45">المظهر</p>
              <h2 className="mt-3 font-display text-[26px] font-light">كيف تحب أن يكون؟</h2>
              <div className="mt-6 grid gap-2.5">
                {THEMES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setMode(option.id)}
                    className={cn(
                      "flex items-center justify-between rounded-2xl border px-4 py-4 text-left transition",
                      "border-white/12 bg-white/[0.03] hover:border-white/25"
                    )}
                  >
                    <span>
                      <span className="block text-[14px]">{option.label}</span>
                      <span className="mt-0.5 block text-[11px] text-white/45">{option.note}</span>
                    </span>
                    <span
                      className="h-6 w-6 rounded-full border border-white/20"
                      style={{
                        background:
                          option.id === "light"
                            ? "#faf8f3"
                            : option.id === "dark"
                              ? "#0f1c17"
                              : "#000000",
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="animate-fade-up">
              <p className="text-[10px] uppercase tracking-[0.3em] text-white/45">التلاوة</p>
              <h2 className="mt-3 font-display text-[26px] font-light">اختر قارئك</h2>
              <p className="mt-2 text-[12px] text-white/50">يمكنك تغييره في أي وقت من المشغّل.</p>
              <div className="no-scrollbar mt-5 max-h-[300px] space-y-2 overflow-y-auto pr-1">
                {(reciters || []).slice(0, 20).map((reciter) => (
                  <button
                    key={reciter.id}
                    type="button"
                    onClick={() => update({ reciter: reciter.id })}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-[13px] transition",
                      prefs.reciter === reciter.id
                        ? "border-[hsl(41_55%_65%)] bg-white/10"
                        : "border-white/12 bg-white/[0.03]"
                    )}
                  >
                    <span className="truncate">{reciter.englishName || reciter.name}</span>
                    {prefs.reciter === reciter.id ? <Check className="h-4 w-4 shrink-0" /> : null}
                  </button>
                ))}
                {!reciters?.length ? (
                  <p className="text-[12px] text-white/45">جارٍ تحميل القرّاء…</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="animate-fade-up">
              <p className="text-[10px] uppercase tracking-[0.3em] text-white/45">أوقات الصلاة</p>
              <h2 className="mt-3 font-display text-[26px] font-light">أين تصلي؟</h2>
              <p className="mt-2 text-[12.5px] leading-relaxed text-white/50">
                يبقى موقعك على هذا الجهاز، ويُستخدم فقط لحساب أوقات الصلاة واتجاه القبلة.
              </p>
              <button
                type="button"
                onClick={requestLocation}
                disabled={locating}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-[13px] text-[#0c3a2b] disabled:opacity-70"
              >
                {locating ? <MapPin className="h-4 w-4 animate-pulse" /> : <Navigation className="h-4 w-4" />}
                {locating ? "جارٍ تحديد الموقع…" : "استخدم موقعي"}
              </button>
              {prefs.coords ? (
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-white/60">
                  <Check className="h-3.5 w-3.5" /> {prefs.coords.label}
                </p>
              ) : null}
              <button
                type="button"
                onClick={finish}
                className="mt-4 w-full text-[11.5px] text-white/45 underline-offset-4 hover:underline"
              >
                ليس الآن
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-8">
          <div className="mb-5 flex justify-center gap-1.5">
            {[0, 1, 2, 3, 4].map((index) => (
              <span
                key={index}
                className="h-1 rounded-full transition-all duration-300"
                style={{
                  width: index === step ? 22 : 6,
                  backgroundColor: index === step ? "hsl(41 55% 65%)" : "rgba(255,255,255,0.2)",
                }}
              />
            ))}
          </div>
          <div className="flex items-center gap-3">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((value) => value - 1)}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 text-white/70"
                aria-label="رجوع"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => (step === 4 ? finish() : setStep((value) => value + 1))}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-white text-[13px] font-medium text-[#0c3a2b]"
            >
              {step === 4 ? "ادخل سكينة" : "متابعة"}
              <ArrowRight className="h-4 w-4 rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}