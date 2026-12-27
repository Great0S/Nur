import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import BackButton from "@/components/BackButton";
import SelectSheet from "@/components/ui/SelectSheet";
import SurahDownloadRow from "@/components/offline/SurahDownloadRow";
import { usePrefs } from "@/lib/prefs";
import { cachedRead } from "@/lib/offlineCache";
import { getSurahReader, listSurahs } from "@/lib/server-fns";
import { surahItem } from "@/lib/quran";
import { RECITERS, reciterNameFor } from "@/lib/reciters";
import { useAsync } from "@/lib/useAsync";
import {
  downloadKey,
  downloadSurah,
  keepStoragePersistent,
  listDownloads,
  removeDownload,
} from "@/lib/offlineAudio";

export const Route = createFileRoute("/_site/offline")({
  head: () => ({
    meta: [{ title: "المكتبة دون إنترنت — سكينة" }],
  }),
  component: OfflinePage,
});

const DOWNLOADABLE = RECITERS.filter((reciter) => reciter.source === "everyayah");

export default function OfflinePage() {
  const { prefs, update, t } = usePrefs();
  const language = prefs.language;
  const { data: surahs, loading } = useAsync(() => cachedRead("surahs", () => listSurahs()), []);
  const [downloads, setDownloads] = useState([]);
  const [downloadsLoaded, setDownloadsLoaded] = useState(false);
  const [busy, setBusy] = useState(null);
  const [term, setTerm] = useState("");

  const reciter = DOWNLOADABLE.some((item) => item.id === prefs.reciter)
    ? prefs.reciter
    : DOWNLOADABLE[0].id;

  useEffect(() => {
    listDownloads()
      .then(setDownloads)
      .finally(() => setDownloadsLoaded(true));
  }, []);

  const totalBytes = downloads.reduce((sum, item) => sum + (item.bytes || 0), 0);

  const filtered = useMemo(() => {
    const list = surahs || [];
    const needle = term.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(
      (surah) =>
        surah.name.includes(term.trim()) ||
        String(surah.number) === needle ||
        surah.englishName.toLowerCase().includes(needle)
    );
  }, [surahs, term]);

  const downloadedFor = (surahId) =>
    downloads.find((item) => item.key === downloadKey(reciter, surahId)) || null;

  const start = async (surah) => {
    const key = downloadKey(reciter, surah.number);
    setBusy({ key, done: 0, total: 0 });
    keepStoragePersistent();
    // What is saved is what will play: the reader follows the same reciter.
    if (prefs.reciter !== reciter) update({ reciter });
    try {
      const reader = await cachedRead(`surah.${surah.number}.${prefs.translation}`, () =>
        getSurahReader({ data: { surahId: surah.number, translation: prefs.translation } })
      );
      const item = surahItem(reader, reciter, "128", language);
      const urls = (item.parts || []).map((part) => part.url).filter(Boolean);
      if (!urls.length) throw new Error("No audio");
      const meta = await downloadSurah({
        reciter,
        surahId: surah.number,
        title: item.title,
        urls,
        onProgress: (progress) => setBusy({ key, ...progress }),
      });
      setDownloads((current) => [...current.filter((row) => row.key !== meta.key), meta]);
      toast.success(`تم حفظ ${item.title} للاستماع دون اتصال`);
    } catch {
      toast.error("تعذّر إكمال التنزيل، تحقّق من الاتصال وأعد المحاولة");
    } finally {
      setBusy(null);
    }
  };

  const drop = async (meta) => {
    await removeDownload(meta);
    setDownloads((current) => current.filter((row) => row.key !== meta.key));
    toast.success("تم حذف التنزيل");
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-4 sm:px-6 lg:pb-24">
      <div className="flex items-center gap-2">
        <BackButton fallback="/" />
      </div>

      <header className="mt-3">
        <h1 className="font-display text-[26px] font-light leading-tight">{t("home.offline")}</h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
          نزّل تلاوة السورة على جهازك مرة واحدة، ثم استمع إليها في الطائرة أو حيث لا شبكة.
        </p>
      </header>

      <section className="card-soft mt-5 flex items-center justify-between gap-3 p-4">
        <div>
          <p className="text-[13px]">
            {!downloadsLoaded
              ? "جارٍ قراءة المحفوظات…"
              : downloads.length
                ? `${downloads.length} سورة محفوظة`
                : "لم تحفظ أي تلاوة بعد"}
          </p>
          <p className="mt-0.5 text-[11.5px] text-muted-foreground">
            {downloadsLoaded
              ? `${(totalBytes / 1048576).toFixed(1)} ميجابايت على هذا الجهاز`
              : "—"}
          </p>
        </div>
        <span
          className="flex h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: "hsl(var(--gold) / 0.16)" }}
        >
          <Check className="h-4 w-4" style={{ color: "hsl(var(--gold))" }} strokeWidth={1.8} />
        </span>
      </section>

      <section className="mt-4">
        <p className="mb-2 text-[12px] font-medium text-muted-foreground">
          القارئ
        </p>
        <SelectSheet
          value={reciter}
          onChange={(next) => update({ reciter: next })}
          title="القارئ"
          options={DOWNLOADABLE.map((item) => ({
            value: item.id,
            label: reciterNameFor(item.id, language) || item.en,
          }))}
        />
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          القارئ المختار يُستخدم للتنزيل والاستماع معًا، فما تحفظه يعمل بلا اتصال.
        </p>
      </section>

      {downloads.length ? (
        <section className="mt-6">
          <p className="mb-2 text-[12px] font-medium text-muted-foreground">
            المحفوظ على هذا الجهاز
          </p>
          <div className="space-y-2">
            {downloads.map((item) => (
              <div
                key={item.key}
                className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 px-3.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {reciterNameFor(item.reciter, language)} ·{" "}
                    {(item.bytes / 1048576).toFixed(1)} م.ب
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => drop(item)}
                  aria-label={`احذف ${item.title}`}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-6">
        <div className="mb-2 flex items-center gap-2 rounded-xl border border-border/70 bg-background px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="ابحث عن سورة"
            className="w-full bg-transparent text-[16px] outline-none placeholder:text-muted-foreground sm:text-[13px]"
          />
        </div>

        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="h-[66px] rounded-2xl shimmer" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((surah) => {
              const meta = downloadedFor(surah.number);
              return (
                <SurahDownloadRow
                  key={surah.number}
                  surah={surah}
                  downloaded={meta}
                  busy={busy?.key === downloadKey(reciter, surah.number) ? busy : null}
                  onDownload={start}
                  onDelete={drop}
                  language={language}
                />
              );
            })}
            {filtered.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted-foreground">لا نتائج</p>
            ) : null}
          </div>
        )}
      </section>

      <p className="mt-8 px-1 text-[11px] leading-relaxed text-muted-foreground">
        نصوص القرآن والحديث تُخزَّن على جهازك عند فتحها، والتلاوة تعمل من الملفات المحفوظة.
        حديث بصوت الجهاز يعمل دون اتصال بعد فتح الباب مرة واحدة.
      </p>
    </div>
  );
}