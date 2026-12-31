import { useEffect, useState } from "react";
import { Play, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import SelectSheet from "@/components/ui/SelectSheet";
import { usePrefs } from "@/lib/prefs";
import { listDeviceVoices, speak, stopSpeaking } from "@/lib/speech";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";

const SAMPLE_AR = "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى.";
const SAMPLE_EN = "Actions are judged by intentions, and every person will have what they intended.";

export default function HadithVoiceSection() {
  const { prefs, update } = usePrefs();
  const isAr = prefs.language !== "en";
  const [voices, setVoices] = useState([]);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const load = () => setVoices(listDeviceVoices());
    load();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.addEventListener?.("voiceschanged", load);
      return () => {
        window.speechSynthesis.removeEventListener?.("voiceschanged", load);
        stopSpeaking();
      };
    }
    return undefined;
  }, []);

  const voiceOptions = [
    { value: "", label: isAr ? "تلقائي (أفضل صوت متاح على الجهاز)" : "Auto (best available device voice)" },
    ...voices.map((v) => ({
      value: v.voiceURI,
      label: `${v.name} · ${v.lang}`,
    })),
  ];

  const rate = Number(prefs.hadithSpeechRate) || 0.95;
  const pitch = Number(prefs.hadithSpeechPitch) || 1;
  const endpoint = prefs.hadithTtsEndpoint || "";
  const voiceMode = prefs.hadithVoiceMode || "device";

  const togglePreview = () => {
    if (testing) {
      stopSpeaking();
      setTesting(false);
      return;
    }
    setTesting(true);
    const ok = speak(
      isAr ? SAMPLE_AR : SAMPLE_EN,
      isAr ? "ar-SA" : "en-US",
      () => setTesting(false),
      {
        voiceURI: voiceMode === "device" ? prefs.hadithVoiceURI : "",
        voice: voiceMode === "open-source" ? prefs.hadithTtsVoice || "" : "",
        rate,
        pitch,
        endpoint: voiceMode === "open-source" ? endpoint : "",
      }
    );
    if (!ok) {
      setTesting(false);
      toast.error(
        isAr ? "لا يدعم هذا المتصفح قراءة الحديث صوتيًا" : "Speech synthesis is unavailable on this device"
      );
    }
  };

  return (
    <section id="hadith-voice" className="scroll-mt-24 border-b border-border/70 pb-8">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Volume2 className="h-[18px] w-[18px] text-gold" strokeWidth={1.7} />
          <h2 className="font-display text-[21px] font-normal text-foreground">
            {isAr ? "صوت قارئ الحديث" : "Hadith reader voice"}
          </h2>
        </div>
        <button
          type="button"
          onClick={togglePreview}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-gold/50 bg-gold-soft/35 px-4 text-[12.5px] font-medium text-foreground transition hover:bg-gold-soft/60 active:scale-95"
        >
          {testing ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {testing ? (isAr ? "إيقاف" : "Stop") : isAr ? "تجربة الصوت" : "Preview"}
        </button>
      </div>

      <div className="mt-5 space-y-6">
        <div>
          <p className="mb-2 text-[13.5px] font-medium text-foreground">
            {isAr ? "مصدر الصوت" : "Voice source"}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { value: "device", label: isAr ? "صوت الجهاز" : "Device voice" },
              { value: "open-source", label: isAr ? "نموذج مفتوح" : "Open-source model" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={voiceMode === option.value}
                onClick={() => update({ hadithVoiceMode: option.value })}
                className={cn(
                  "min-h-11 rounded-lg border px-3 text-[13px] transition",
                  voiceMode === option.value
                    ? "border-gold/60 bg-gold-soft/35 font-medium text-foreground"
                    : "border-border/70 text-muted-foreground hover:text-foreground"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {voiceMode === "device" ? (
          <div>
            <p className="mb-1.5 text-[13.5px] font-medium text-foreground">
              {isAr ? "الصوت المثبّت على الجهاز" : "Device voice"}
            </p>
            <SelectSheet
              value={prefs.hadithVoiceURI || ""}
              onChange={(next) => update({ hadithVoiceURI: next })}
              title={isAr ? "اختر صوت قارئ الحديث" : "Choose hadith voice"}
              searchable
              options={voiceOptions}
            />
            <p className="mt-2 text-[12px] text-muted-foreground">
              {voices.length
                ? isAr
                  ? `${digits(voices.length, "ar")} صوتًا متاحًا على هذا الجهاز`
                  : `${voices.length} voices detected on this device`
                : isAr
                  ? "لم يُعثر على أصوات محلية بعد؛ يمكنك استخدام رابط نموذج مفتوح المصدر."
                  : "No local voices reported yet; you can configure an open-source endpoint."}
            </p>
          </div>
        ) : null}

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <div className="flex items-baseline justify-between">
              <p className="text-[13.5px] font-medium text-foreground">
                {isAr ? "سرعة القراءة" : "Speech rate"}
              </p>
              <span className="text-[12px] tabular-nums text-muted-foreground">
                {digits(rate.toFixed(2), prefs.language)}×
              </span>
            </div>
            <div className="mt-3 px-0.5">
              <Slider
                value={[rate]}
                min={0.5}
                max={1.6}
                step={0.05}
                onValueChange={([val]) => update({ hadithSpeechRate: Number(val.toFixed(2)) })}
                aria-label={isAr ? "سرعة قراءة الحديث" : "Hadith speech rate"}
              />
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <p className="text-[13.5px] font-medium text-foreground">
                {isAr ? "طبقة الصوت" : "Voice pitch"}
              </p>
              <span className="text-[12px] tabular-nums text-muted-foreground">
                {digits(pitch.toFixed(2), prefs.language)}
              </span>
            </div>
            <div className="mt-3 px-0.5">
              <Slider
                value={[pitch]}
                min={0.6}
                max={1.4}
                step={0.05}
                onValueChange={([val]) => update({ hadithSpeechPitch: Number(val.toFixed(2)) })}
                aria-label={isAr ? "طبقة صوت الحديث" : "Hadith voice pitch"}
              />
            </div>
          </div>
        </div>

        {voiceMode === "open-source" ? (
          <div className="space-y-3">
            <label htmlFor="hadith-tts-endpoint" className="block text-[13.5px] font-medium text-foreground">
              {isAr
                ? "خادم نموذج مفتوح المصدر (اختياري)"
                : "Open-source TTS endpoint (optional)"}
            </label>
            <input
              id="hadith-tts-endpoint"
              type="url"
              dir="ltr"
              value={endpoint}
              onChange={(event) => update({ hadithTtsEndpoint: event.target.value })}
              placeholder="https://tts.example.com/synthesize"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border/80 bg-card px-3 text-[16px] outline-none focus:border-gold/70 sm:text-[13px]"
            />
            <label htmlFor="hadith-tts-voice" className="mt-3 block text-[13.5px] font-medium text-foreground">
              {isAr ? "اسم الصوت في الخادم" : "Server voice / speaker name"}
            </label>
            <input
              id="hadith-tts-voice"
              type="text"
              dir="ltr"
              value={prefs.hadithTtsVoice || ""}
              onChange={(event) => update({ hadithTtsVoice: event.target.value })}
              placeholder={isAr ? "اختياري حسب إعداد الخادم" : "Optional; depends on your server"}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border/80 bg-card px-3 text-[16px] outline-none focus:border-gold/70 sm:text-[13px]"
            />
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
              {isAr
                ? "متوافق مع خوادم الصوت المفتوحة مثل Piper أو Kokoro أو Coqui."
                : "Compatible with self-hosted open-source engines (Piper, Kokoro, Coqui)."}
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
