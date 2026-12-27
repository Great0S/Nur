import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Download, LogIn, Loader2, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { usePrefs } from "@/lib/prefs";
import { useTheme } from "@/lib/theme";
import { useAsync } from "@/lib/useAsync";
import { cacheClear, cacheSet, cacheSize, cachedRead } from "@/lib/offlineCache";
import { getSurahReader, listEditions } from "@/lib/server-fns";
import { CALCULATION_METHODS } from "@/lib/prayer";
import { editionLabel } from "@/lib/labels";
import { reciterOptions } from "@/lib/reciters";
import SelectSheet from "@/components/ui/SelectSheet";
import DeleteAccountDialog from "@/components/DeleteAccountDialog";
import RecitationSection from "@/components/settings/RecitationSection";

export const Route = createFileRoute("/_site/settings")({
  head: () => ({ meta: [{ title: "الإعدادات — سكينة" }] }),
  component: SettingsPage,
});

const THEMES = [
  { id: "light", label: "فاتح" },
  { id: "dark", label: "داكن" },
  { id: "amoled", label: "أسود" },
];

const AZAN_VOICES = [
  { id: "makkah", label: "مكة المكرمة" },
  { id: "madinah", label: "المدينة المنورة" },
  { id: "alaqsa", label: "الأقصى" },
  { id: "egypt", label: "مصر" },
];

function Section({ title, children }) {
  return (
    <section className="card-soft p-5">
      <h2 className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">{title}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px]">{label}</p>
        {hint ? <span className="text-[10.5px] text-muted-foreground">{hint}</span> : null}
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function SettingsPage() {
  const { prefs, update, t } = usePrefs();
  const { mode, setMode } = useTheme();
  const { user, isAuthenticated, logout, navigateToLogin } = useAuth();
  const [storage, setStorage] = useState(0);
  const [download, setDownload] = useState({ running: false, done: 0 });

  useEffect(() => {
    setStorage(cacheSize());
  }, []);

  const { data: translations } = useAsync(
    () =>
      cachedRead("translations", () =>
        listEditions({ data: { type: "translation", language: "en" } })
      ),
    [],
    { initial: [] }
  );
  const { data: arabicTranslations } = useAsync(
    () =>
      cachedRead("translations-ar", () =>
        listEditions({ data: { type: "translation", language: "ar" } })
      ),
    [],
    { initial: [] }
  );
  const { data: tafsirs } = useAsync(
    () => cachedRead("tafsir-editions", () => listEditions({ data: { type: "tafsir" } })),
    [],
    { initial: [] }
  );
  const translationOptions = [...(arabicTranslations || []), ...(translations || [])];

  const downloadQuran = async () => {
    setDownload({ running: true, done: 0 });
    let quotaHit = false;
    for (let surah = 1; surah <= 114; surah += 1) {
      try {
        const data = await getSurahReader({
          data: { surahId: surah, translation: prefs.translation },
        });
        const stored = cacheSet(`surah.${surah}.${prefs.translation}.none`, data);
        if (stored === false) {
          quotaHit = true;
          break;
        }
      } catch {
        /* skip this surah and continue */
      }
      setDownload({ running: true, done: surah });
    }
    setDownload({ running: false, done: 0 });
    setStorage(cacheSize());
    if (quotaHit) toast.error("مساحة الجهاز ممتلئة — لم تُحفظ بعض السور");
    else toast.success("حُفظ القرآن للقراءة دون اتصال");
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 sm:px-6 lg:pb-20">
      <header className="animate-fade-up">
        <p className="text-[10px] uppercase tracking-[0.32em] text-muted-foreground">
          {t("settings.title")}
        </p>
        <h1 className="mt-2 font-display text-[30px] font-light tracking-tight sm:text-[36px]">
          اجعله على ذوقك.
        </h1>
      </header>

      <div className="mt-5 space-y-3">
        <Section title={t("settings.appearance")}>
          <Field label={t("common.theme")}>
            <div className="flex gap-2">
              {THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setMode(theme.id)}
                  className={
                    mode === theme.id
                      ? "flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px]"
                      : "flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
                  }
                >
                  {theme.label}
                </button>
              ))}
            </div>
          </Field>

          <Field label={t("settings.language")}>
            <div className="flex gap-2">
              {[
                { id: "ar", label: "العربية" },
                { id: "en", label: "English" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => update({ language: item.id })}
                  className={
                    prefs.language === item.id
                      ? "flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px]"
                      : "flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
          </Field>

          <Field label={t("quran.fontSize")} hint={`${Math.round(prefs.fontScale * 100)}%`}>
            <input
              type="range"
              min="0.8"
              max="1.8"
              step="0.05"
              value={prefs.fontScale}
              onChange={(event) => update({ fontScale: Number(event.target.value) })}
              className="h-1 w-full cursor-pointer appearance-none rounded-full bg-border accent-[hsl(var(--primary))]"
            />
          </Field>

          <Field label={t("quran.lineSpacing")} hint={String(prefs.lineHeight)}>
            <input
              type="range"
              min="1.6"
              max="3"
              step="0.05"
              value={prefs.lineHeight}
              onChange={(event) => update({ lineHeight: Number(event.target.value) })}
              className="h-1 w-full cursor-pointer appearance-none rounded-full bg-border accent-[hsl(var(--primary))]"
            />
          </Field>

          <Field label={t("quran.background")}>
            <div className="flex gap-2">
              {[
                { id: "paper", label: "ورقي" },
                { id: "plain", label: "بسيط" },
                { id: "sepia", label: "بني فاتح" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => update({ readingBackground: item.id })}
                  className={
                    prefs.readingBackground === item.id
                      ? "flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px]"
                      : "flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
          </Field>
        </Section>

        <Section title={t("settings.reading")}>
          <Field label={t("common.translation")}>
            <SelectSheet
              value={prefs.translation}
              onChange={(next) => update({ translation: next })}
              title={t("common.translation")}
              searchable
              options={
                translationOptions.length
                  ? translationOptions.map((item) => ({
                      value: item.id,
                      label: editionLabel(item.id, item.name || item.englishName, prefs.language),
                    }))
                  : [
                      {
                        value: prefs.translation,
                        label: editionLabel(prefs.translation, prefs.translation, prefs.language),
                      },
                    ]
              }
            />
          </Field>

          <Field label={t("common.tafsir")}>
            <SelectSheet
              value={prefs.tafsir}
              onChange={(next) => update({ tafsir: next })}
              title={t("common.tafsir")}
              searchable
              options={[
                { value: "", label: "بدون" },
                ...(tafsirs || []).map((item) => ({
                  value: item.id,
                  label: editionLabel(item.id, item.name || item.englishName, prefs.language),
                })),
              ]}
            />
          </Field>

          <Field label={t("common.reciter")}>
            <SelectSheet
              value={prefs.reciter}
              onChange={(next) => update({ reciter: next })}
              title={t("common.reciter")}
              searchable
              options={reciterOptions(prefs.language)}
            />
          </Field>

          <Field label="جودة الصوت" hint="التلاوة">
            <div className="flex gap-2">
              {[
                { id: "128", label: "عالية (128)" },
                { id: "64", label: "توفير البيانات (64)" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => update({ downloadQuality: item.id })}
                  className={
                    prefs.downloadQuality === item.id
                      ? "flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px]"
                      : "flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
          </Field>
        </Section>

        <RecitationSection />

        <Section title={t("settings.prayer")}>
          <Field label={t("prayer.method")}>
            <SelectSheet
              value={prefs.prayerMethod}
              onChange={(next) => update({ prayerMethod: Number(next) })}
              title={t("prayer.method")}
              searchable
              options={CALCULATION_METHODS.map((method) => ({
                value: method.id,
                label: method.label,
              }))}
            />
          </Field>

          <Field label={t("prayer.custom")}>
            <button
              type="button"
              onClick={() => update({ useCustomTimes: !prefs.useCustomTimes })}
              className={
                prefs.useCustomTimes
                  ? "flex w-full items-center justify-between rounded-xl border border-gold/60 bg-gold-soft/40 px-3 py-2.5 text-[12.5px]"
                  : "flex w-full items-center justify-between rounded-xl border border-border/70 px-3 py-2.5 text-[12.5px] text-muted-foreground"
              }
            >
              {prefs.useCustomTimes ? "مفعّل" : "متوقف"}
              {prefs.useCustomTimes ? <Check className="h-4 w-4" /> : null}
            </button>
          </Field>

          <Field label={t("prayer.azan")}>
            <button
              type="button"
              onClick={() => {
                const nextValue = !prefs.azanEnabled;
                update({ azanEnabled: nextValue });
                if (nextValue && typeof Notification !== "undefined") {
                  Notification.requestPermission();
                }
              }}
              className={
                prefs.azanEnabled
                  ? "flex w-full items-center justify-between rounded-xl border border-gold/60 bg-gold-soft/40 px-3 py-2.5 text-[12.5px]"
                  : "flex w-full items-center justify-between rounded-xl border border-border/70 px-3 py-2.5 text-[12.5px] text-muted-foreground"
              }
            >
              {prefs.azanEnabled ? "مفعّل" : "متوقف"}
              {prefs.azanEnabled ? <Check className="h-4 w-4" /> : null}
            </button>
          </Field>

          <Field label="صوت الأذان" hint="تفضيل محفوظ">
            <SelectSheet
              value={prefs.azanVoice}
              onChange={(next) => update({ azanVoice: next })}
              title="صوت الأذان"
              options={AZAN_VOICES.map((voice) => ({ value: voice.id, label: voice.label }))}
            />
          </Field>
        </Section>

        <Section title={t("common.offline")}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px]">المحفوظ على هذا الجهاز</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {(storage / 1024 / 1024).toFixed(1)} ميجابايت
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                cacheClear();
                setStorage(0);
                toast.success("تم مسح المكتبة المخزنة");
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-3.5 py-1.5 text-[11.5px] text-muted-foreground"
            >
              <Trash2 className="h-3.5 w-3.5" /> مسح
            </button>
          </div>

          <button
            type="button"
            onClick={downloadQuran}
            disabled={download.running}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-[12.5px] text-primary-foreground disabled:opacity-70"
          >
            {download.running ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                حفظ السورة {download.done} من 114
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" /> نزّل القرآن للقراءة دون اتصال
              </>
            )}
          </button>
          <Link
            to="/offline"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border/70 py-2.5 text-[12.5px]"
          >
            <Download className="h-3.5 w-3.5" /> مكتبة التلاوة دون اتصال
          </Link>
          <p className="text-[10.5px] leading-relaxed text-muted-foreground">
            تُخزَّن مجموعات الحديث تلقائيًا عند فتحها، ويُخزَّن التفسير لكل سورة عند تفعيله.
          </p>
        </Section>

        <Section title={t("settings.account")}>
          {isAuthenticated ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
                  <UserRound className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-[13px]">{user?.full_name || "قارئ"}</p>
                  <p className="text-[11px] text-muted-foreground">{user?.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/profile"
                  className="rounded-full border border-border/70 px-3.5 py-1.5 text-[11.5px]"
                >
                  {t("common.profile")}
                </Link>
                <Link
                  to="/saved"
                  className="rounded-full border border-border/70 px-3.5 py-1.5 text-[11.5px]"
                >
                  {t("common.saved")}
                </Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="rounded-full border border-border/70 px-3.5 py-1.5 text-[11.5px] text-muted-foreground"
                >
                  {t("common.signOut")}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px]">زامن قراءتك</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  المحفوظات والملاحظات وتقدم القراءة على كل أجهزتك.
                </p>
              </div>
              <button
                type="button"
                onClick={navigateToLogin}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-[11.5px] text-primary-foreground"
              >
                <LogIn className="h-3.5 w-3.5" /> {t("common.signIn")}
              </button>
            </div>
          )}
          {isAuthenticated ? <DeleteAccountDialog className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-destructive/40 py-2.5 text-[12px] text-destructive transition hover:bg-destructive/10" /> : null}
        </Section>

        <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">
          نص القرآن والترجمات والتفسير والتلاوات من نسخ Al Quran Cloud العامة، ونصوص الحديث
          وتخريجها من مجموعة hadith-api المفتوحة، وأوقات الصلاة محسوبة عبر خدمة AlAdhan حسب الطريقة
          التي تختارها.
        </p>
      </div>
    </div>
  );
}