import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BookOpen, Library, ListPlus, Loader2, Play } from "lucide-react";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import {
  getHadithSection,
  getHadithSections,
  getSurahReader,
  listHadithCollections,
  listSurahs,
} from "@/lib/server-fns";
import { resolveSurahAudioItem } from "@/lib/quran";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import { digits } from "@/lib/format";
import SelectSheet from "@/components/ui/SelectSheet";
import { cn } from "@/lib/utils";

const QUICK_SURAHS = [
  { id: 1, ar: "الفاتحة", en: "Al-Fatiha" },
  { id: 18, ar: "الكهف", en: "Al-Kahf" },
  { id: 36, ar: "يس", en: "Ya-Sin" },
  { id: 67, ar: "الملك", en: "Al-Mulk" },
  { id: 55, ar: "الرحمن", en: "Ar-Rahman" },
];

export default function QueuePicker({ onDone, compact = false }) {
  const { prefs, t } = usePrefs();
  const isAr = prefs.language === "ar";
  const player = usePlayer();
  const [tab, setTab] = useState("quran");
  const [surahId, setSurahId] = useState(1);
  const [collection, setCollection] = useState("bukhari");
  const [sectionId, setSectionId] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: surahs } = useAsync(() => cachedRead("surahs", () => listSurahs()), [], {
    initial: [],
  });

  const { data: collections } = useAsync(
    () => cachedRead("hadith.collections", () => listHadithCollections()),
    [],
    { initial: [] }
  );

  const { data: sections } = useAsync(
    () =>
      tab === "hadith"
        ? cachedRead(`hadith.sections.${collection}`, () =>
            getHadithSections({ data: { collection } })
          )
        : Promise.resolve(null),
    [tab, collection]
  );

  const surahOptions = useMemo(
    () =>
      (surahs || []).map((surah) => ({
        value: surah.number,
        label: isAr
          ? `${digits(surah.number, prefs.language)}. ${surah.name}`
          : `${surah.number}. ${surah.englishName} (${surah.name})`,
      })),
    [surahs, isAr, prefs.language]
  );

  const collectionOptions = useMemo(
    () =>
      (collections || []).map((item) => ({
        value: item.id,
        label: collectionLabel(item.id, item.name, prefs.language),
      })),
    [collections, prefs.language]
  );

  const sectionOptions = useMemo(
    () =>
      (sections?.sections || []).map((item) => ({
        value: String(item.id),
        label: `${digits(item.id, prefs.language)}. ${sectionLabel(collection, item.id, item.name, prefs.language)}`,
      })),
    [sections, collection, prefs.language]
  );

  const loadSurahItem = async (targetId = surahId) => {
    const surah = await cachedRead(`surah.${targetId}.${prefs.translation}`, () =>
      getSurahReader({ data: { surahId: Number(targetId), translation: prefs.translation } })
    );
    return resolveSurahAudioItem(
      surah,
      prefs.playerReciter || prefs.reciter,
      prefs.downloadQuality,
      prefs.language
    );
  };

  const loadHadithItem = async () => {
    const chosen = Number(sectionId || sections?.sections?.[0]?.id || 1);
    const data = await cachedRead(`hadith.section.${collection}.${chosen}`, () =>
      getHadithSection({ data: { collection, section: chosen } })
    );
    return {
      id: `hadith-${collection}-${chosen}`,
      kind: "hadith",
      title: sectionLabel(collection, chosen, data.sectionName, prefs.language),
      subtitle: collectionLabel(collection, data.collectionName, prefs.language),
      collection,
      section: chosen,
      parts: (data.hadiths || []).slice(0, 30).map((hadith) => ({
        id: `h${hadith.number}`,
        speech: hadith.arabic || hadith.text,
        arabic: hadith.arabic || hadith.text,
        translation: hadith.text,
        ayah: hadith.number,
      })),
    };
  };

  const run = async (mode, overrideSurahId) => {
    setBusy(true);
    try {
      const item =
        tab === "quran" || overrideSurahId
          ? await loadSurahItem(overrideSurahId || surahId)
          : await loadHadithItem();
      if (!item?.parts?.length) return;
      if (mode === "play") player.enqueueAndPlay([item]);
      else {
        player.enqueue([item]);
        toast.success(isAr ? `أُضيفت «${item.title}» إلى القائمة` : `Added ${item.title}`);
      }
      onDone?.();
    } catch {
      toast.error(isAr ? "تعذّر تحميل المحتوى" : "Could not load item");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={cn(!compact && "card-soft p-4")}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[12.5px] font-medium text-muted-foreground">
          {t("player.addToQueue")}
        </p>
        <div className="inline-flex rounded-full bg-secondary p-1">
          {[
            { id: "quran", label: t("player.surahs"), icon: BookOpen },
            { id: "hadith", label: t("player.hadiths"), icon: Library },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition active:scale-95",
                tab === item.id
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className="h-3.5 w-3.5" strokeWidth={1.7} />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "quran" ? (
        <div className="space-y-3">
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            {QUICK_SURAHS.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={busy}
                onClick={() => run("play", s.id)}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-secondary/60 px-3 text-[12px] font-medium text-foreground transition hover:border-gold/50 hover:bg-gold-soft/40 active:scale-95 disabled:opacity-60"
              >
                <Play className="h-3 w-3 text-gold" strokeWidth={2} />
                {isAr ? s.ar : s.en}
              </button>
            ))}
          </div>

          <SelectSheet
            value={surahId}
            onChange={(next) => setSurahId(Number(next))}
            title={isAr ? "اختر سورة" : "Choose a surah"}
            placeholder={isAr ? "اختر سورة" : "Choose a surah"}
            searchable
            options={surahOptions}
            className="min-h-[48px] bg-secondary/50"
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          <SelectSheet
            value={collection}
            onChange={(next) => {
              setCollection(next);
              setSectionId("");
            }}
            title={isAr ? "اختر المجموعة" : "Choose collection"}
            placeholder={isAr ? "اختر المجموعة" : "Choose collection"}
            options={collectionOptions}
            className="min-h-[48px] bg-secondary/50"
          />
          <SelectSheet
            value={sectionId || String(sections?.sections?.[0]?.id || "")}
            onChange={(next) => setSectionId(String(next))}
            title={isAr ? "اختر الباب" : "Choose chapter"}
            placeholder={isAr ? "اختر الباب" : "Choose chapter"}
            searchable
            options={sectionOptions}
            className="min-h-[48px] bg-secondary/50"
          />
        </div>
      )}

      <div className="mt-3.5 flex gap-2.5">
        <button
          type="button"
          onClick={() => run("play")}
          disabled={busy}
          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[13px] font-medium text-primary-foreground transition active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {t("player.play")}
        </button>
        <button
          type="button"
          onClick={() => run("add")}
          disabled={busy}
          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-border/80 bg-background px-4 text-[13px] font-medium text-foreground transition hover:bg-secondary active:scale-[0.98] disabled:opacity-60"
        >
          <ListPlus className="h-4 w-4" />
          {t("player.add")}
        </button>
      </div>
    </section>
  );
}
