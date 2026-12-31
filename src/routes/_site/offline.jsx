import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { HardDrive, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import BackButton from "@/components/BackButton";
import ReciterSelectSheet from "@/components/quran/ReciterSelectSheet";
import SurahDownloadRow from "@/components/offline/SurahDownloadRow";
import { CornerFiligree } from "@/components/ui/IslamicPatterns";
import { usePrefs } from "@/lib/prefs";
import { cachedRead } from "@/lib/offlineCache";
import { getSurahReader, listSurahs } from "@/lib/server-fns";
import { surahItem } from "@/lib/quran";
import { CURATED_CATALOG } from "@/lib/audioCatalog";
import { useAsync } from "@/lib/useAsync";
import { formatBytes } from "@/lib/storageSchema";
import { digits } from "@/lib/format";
import {
  downloadKey,
  downloadSurah,
  keepStoragePersistent,
  listDownloads,
  removeDownload,
} from "@/lib/offlineAudio";

export const Route = createFileRoute("/_site/offline")({
  head: () => ({
    meta: [{ title: "Offline Library — Sakina by Nurway" }],
  }),
  component: OfflinePage,
});

const DOWNLOADABLE = CURATED_CATALOG.filter((reciter) => reciter.offlineEligible);

function OfflinePage() {
  const { prefs, update, t } = usePrefs();
  const language = prefs.language;
  const isAr = language !== "en";
  const { data: surahs, loading } = useAsync(() => cachedRead("surahs", () => listSurahs()), []);
  const [downloads, setDownloads] = useState([]);
  const [downloadsLoaded, setDownloadsLoaded] = useState(false);
  const [busy, setBusy] = useState(null);
  const [term, setTerm] = useState("");

  const activeEntry =
    DOWNLOADABLE.find(
      (item) => item.id === prefs.reciter || (item.aliases || []).includes(prefs.reciter)
    ) || DOWNLOADABLE[0];
  const reciter = activeEntry.id;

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
    if (prefs.reciter !== reciter) update({ reciter });
    try {
      const reader = await cachedRead(`surah.${surah.number}.${prefs.translation}.none`, () =>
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
      toast.success(
        isAr
          ? `تم حفظ ${item.title} للاستماع دون اتصال`
          : `Saved ${item.title} for offline listening.`
      );
    } catch {
      toast.error(
        isAr
          ? "تعذّر إكمال التنزيل، تحقّق من الاتصال وأعد المحاولة"
          : "Download failed. Check your connection and retry."
      );
    } finally {
      setBusy(null);
    }
  };

  const drop = async (meta) => {
    await removeDownload(meta);
    setDownloads((current) => current.filter((row) => row.key !== meta.key));
    toast.success(isAr ? "تم حذف التنزيل" : "Download removed.");
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-4 sm:px-6 lg:px-10 lg:pb-24">
      <BackButton fallback="/more" />

      <header className="mt-3 border-b border-border/70 pb-5">
        <p className="text-[12.5px] font-medium text-gold-ink">
          {isAr ? "مكتبة الاستماع المحلية" : "On-device audio"}
        </p>
        <h1 className="mt-1.5 font-display text-[32px] font-normal leading-tight text-foreground sm:text-[38px]">
          {t("home.offline")}
        </h1>
        <p className="mt-1.5 max-w-xl text-[13.5px] text-muted-foreground">
          {isAr
            ? "نزّل تلاوة السورة على جهازك مرة واحدة، ثم استمع إليها في السفر أو دون شبكة."
            : "Download a surah once and listen anywhere without an internet connection."}
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        {/* Primary 8-column searchable Surah download ledger */}
        <section className="lg:col-span-8">
          <div className="mb-4 flex items-center gap-2.5 border-b border-border/80 pb-2">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder={isAr ? "ابحث باسم السورة أو رقمها…" : "Search by surah name or number…"}
              className="min-h-[40px] w-full bg-transparent text-[16px] outline-none placeholder:text-muted-foreground sm:text-[14px]"
            />
          </div>

          {loading ? (
            <div className="space-y-3 py-2">
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <div key={row} className="h-[58px] rounded-lg shimmer" />
              ))}
            </div>
          ) : (
            <div className="ledger-list">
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
                <p className="py-10 text-center text-[13px] text-muted-foreground">
                  {isAr ? "لا نتائج مطابقة" : "No matching surahs"}
                </p>
              ) : null}
            </div>
          )}
        </section>

        {/* Secondary 4-column Reciter & Device Storage rail */}
        <aside className="space-y-6 lg:col-span-4 lg:sticky lg:top-8">
          <div className="folio-plate relative overflow-hidden p-5 sm:p-6">
            <CornerFiligree className="absolute start-2.5 top-2.5 h-5 w-5 opacity-70" />
            <CornerFiligree className="absolute end-2.5 top-2.5 h-5 w-5 -scale-x-100 opacity-70" />

            <div className="flex items-center gap-2.5">
              <HardDrive className="h-[18px] w-[18px] text-gold" strokeWidth={1.7} />
              <h2 className="font-display text-[19px] font-normal text-foreground">
                {isAr ? "المساحة والقارئ" : "Storage & reciter"}
              </h2>
            </div>

            <div className="mt-4 flex items-baseline justify-between border-b border-border/60 pb-3">
              <span className="text-[13px] text-muted-foreground">
                {!downloadsLoaded
                  ? isAr
                    ? "جارٍ القراءة…"
                    : "Reading…"
                  : isAr
                    ? `${digits(downloads.length, language)} سورة محفوظة`
                    : `${downloads.length} surahs saved`}
              </span>
              <span className="font-display text-[22px] font-normal tabular-nums text-foreground">
                {downloadsLoaded ? formatBytes(totalBytes, language) : "—"}
              </span>
            </div>

            <div className="mt-4">
              <p className="mb-1.5 text-[12.5px] font-medium text-foreground">
                {isAr ? "القارئ" : "Reciter"}
              </p>
              <ReciterSelectSheet
                value={reciter}
                onChange={(next) => update({ reciter: next })}
                title={isAr ? "القارئ" : "Reciter"}
                offlineOnly
              />
              <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
                {isAr
                  ? `المصدر: ${activeEntry.attribution} · حفظ خاص داخل التطبيق دون إعادة نشر.`
                  : `Source: ${activeEntry.attribution} · Stored privately inside Sakina for offline listening.`}
              </p>
            </div>

            {downloads.length ? (
              <div className="mt-5 border-t border-border/60 pt-4">
                <p className="mb-2 text-[12.5px] font-medium text-foreground">
                  {isAr ? "المحفوظ حاليًا" : "Currently saved"}
                </p>
                <ul className="ledger-list">
                  {downloads.map((item) => (
                    <li
                      key={item.key}
                      className="ledger-row flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-foreground">
                          {item.title}
                        </p>
                        <p className="truncate text-[11.5px] tabular-nums text-muted-foreground">
                          {formatBytes(item.bytes, language)}
                          {item.attribution ? ` · ${item.attribution}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => drop(item)}
                        aria-label={isAr ? `احذف ${item.title}` : `Remove ${item.title}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <p className="px-1 text-[12px] leading-relaxed text-muted-foreground">
            {isAr
              ? "نصوص القرآن والحديث وصفحات المصحف تُخزَّن على جهازك في IndexedDB، والتلاوة تعمل من الملفات الصوتية المحفوظة."
              : "Quran text, Hadith collections, and Mushaf pages are stored locally in IndexedDB, and audio plays directly from downloaded files."}
          </p>
        </aside>
      </div>
    </div>
  );
}