import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Loader2, Search } from "lucide-react";
import BottomSheet from "@/components/ui/BottomSheet";
import { usePrefs } from "@/lib/prefs";
import { listMp3QuranRecitations } from "@/lib/server-fns";
import {
  AUDIO_PROVIDERS,
  CURATED_CATALOG,
  STYLE_LABELS,
  isHafsCompatible,
  normalizeMp3QuranRecitation,
} from "@/lib/audioCatalog";
import {
  reciterById,
  reciterNameFor,
  registerCatalogEntries,
} from "@/lib/reciters";
import { cn } from "@/lib/utils";

const mp3qCatalogCache = new Map();
const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function normalizeSearch(value = "") {
  return String(value)
    .replace(ARABIC_MARKS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .toLowerCase()
    .trim();
}

function providerDisplay(provider) {
  if (provider === AUDIO_PROVIDERS.MP3QURAN) return "MP3Quran v4";
  if (provider === AUDIO_PROVIDERS.QURAN_FOUNDATION) return "Quran Foundation";
  if (provider === AUDIO_PROVIDERS.ALQURAN_CLOUD) return "AlQuran Cloud";
  return "EveryAyah";
}

export default function ReciterSelectSheet({
  value,
  onChange,
  title,
  placeholder,
  className,
  ariaLabel,
  offlineOnly = false,
}) {
  const { prefs } = usePrefs();
  const language = prefs.language || "ar";
  const isAr = language !== "en";
  const resolvedTitle = title || (isAr ? "قارئ التلاوة" : "Reciter");
  const resolvedPlaceholder = placeholder || (isAr ? "اختر قارئًا" : "Choose a reciter");

  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState("all");
  const [mp3qEntries, setMp3qEntries] = useState(() => mp3qCatalogCache.get(language) || []);
  const [loadingMp3q, setLoadingMp3q] = useState(false);
  const [mp3qError, setMp3qError] = useState(false);

  useEffect(() => {
    if (!open || offlineOnly) return undefined;
    if (mp3qCatalogCache.has(language)) {
      const cached = mp3qCatalogCache.get(language);
      registerCatalogEntries(cached);
      setMp3qEntries(cached);
      return undefined;
    }
    let alive = true;
    setLoadingMp3q(true);
    setMp3qError(false);
    listMp3QuranRecitations({
      data: { locale: isAr ? "ar" : "en", limit: 300 },
    })
      .then((res) => {
        if (!alive) return;
        const normalized = (res?.items || [])
          .map((raw) => normalizeMp3QuranRecitation(raw, language))
          .filter(Boolean);
        mp3qCatalogCache.set(language, normalized);
        registerCatalogEntries(normalized);
        setMp3qEntries(normalized);
      })
      .catch(() => {
        if (alive) setMp3qError(true);
      })
      .finally(() => {
        if (alive) setLoadingMp3q(false);
      });
    return () => {
      alive = false;
    };
  }, [open, offlineOnly, language, isAr]);

  const selectedEntry = reciterById(value);
  const selectedLabel =
    reciterNameFor(value, language) ||
    selectedEntry?.reciter?.[isAr ? "ar" : "en"] ||
    resolvedPlaceholder;

  const catalog = useMemo(() => {
    const base = offlineOnly
      ? CURATED_CATALOG.filter((item) => item.offlineEligible)
      : [...CURATED_CATALOG, ...mp3qEntries];
    return base;
  }, [offlineOnly, mp3qEntries]);

  const filters = useMemo(() => {
    if (offlineOnly) {
      return [
        { id: "all", ar: "الكل", en: "All" },
        { id: "priority", ar: "المختارة", en: "Featured" },
        { id: "muallim", ar: "معلّم", en: "Muallim" },
        { id: "mujawwad", ar: "مجوّد", en: "Mujawwad" },
      ];
    }
    return [
      { id: "all", ar: "الكل", en: "All" },
      { id: "hafs", ar: "حفص", en: "Hafs" },
      { id: "muallim", ar: "معلّم", en: "Muallim" },
      { id: "mujawwad", ar: "مجوّد", en: "Mujawwad" },
      { id: "mp3quran", ar: "MP3Quran", en: "MP3Quran" },
    ];
  }, [offlineOnly]);

  const filtered = useMemo(() => {
    const needle = normalizeSearch(term);
    return catalog.filter((entry) => {
      if (filter === "priority" && !entry.priority) return false;
      if (filter === "hafs" && !isHafsCompatible(entry)) return false;
      if (filter === "muallim" && entry.style !== "muallim") return false;
      if (filter === "mujawwad" && entry.style !== "mujawwad") return false;
      if (filter === "mp3quran" && entry.provider !== AUDIO_PROVIDERS.MP3QURAN) return false;

      if (!needle) return true;
      const hay = normalizeSearch(
        [
          entry.id,
          entry.reciter?.ar,
          entry.reciter?.en,
          entry.riwayahLabel?.ar,
          entry.riwayahLabel?.en,
          entry.riwayah,
          entry.provider,
          ...(entry.aliases || []),
        ]
          .filter(Boolean)
          .join(" ")
      );
      return hay.includes(needle);
    });
  }, [catalog, filter, term]);

  const choose = (entry) => {
    registerCatalogEntries([entry]);
    onChange?.(entry.id, entry);
    setOpen(false);
    setTerm("");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel || resolvedTitle}
        aria-haspopup="listbox"
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-background px-3 py-2.5 text-start text-[13px] transition hover:border-border",
          className
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className={cn("truncate", !selectedEntry && "text-muted-foreground")}>
            {selectedLabel}
          </span>
          {selectedEntry && !isHafsCompatible(selectedEntry) ? (
            <span className="shrink-0 rounded-full border border-gold/50 bg-gold-soft/40 px-1.5 py-0.5 text-[10px] font-medium text-gold-ink">
              {selectedEntry.riwayahLabel?.[isAr ? "ar" : "en"]?.split(" ")[0] ||
                (isAr ? "غير حفص" : "Non-Hafs")}
            </span>
          ) : null}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)} title={resolvedTitle}>
        <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-border/70 bg-background px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={
              isAr ? "ابحث باسم القارئ أو الرواية…" : "Search reciter or riwayah…"
            }
            className="w-full bg-transparent text-[16px] outline-none placeholder:text-muted-foreground sm:text-[13px]"
          />
        </div>

        <div className="no-scrollbar mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {filters.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 text-[11.5px] font-medium transition",
                  active
                    ? "border-gold/60 bg-gold-soft/45 text-foreground"
                    : "border-border/70 bg-card/60 text-muted-foreground hover:text-foreground"
                )}
              >
                {isAr ? tab.ar : tab.en}
                {tab.id === "mp3quran" && loadingMp3q ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : null}
              </button>
            );
          })}
        </div>

        <div
          role="listbox"
          className="overscroll-contain -mx-1 max-h-[52vh] space-y-1 overflow-y-auto px-1"
          style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))" }}
        >
          {filtered.map((entry) => {
            const active =
              String(entry.id) === String(value) ||
              (entry.aliases || []).includes(value);
            const name = isAr ? entry.reciter.ar : entry.reciter.en;
            const styleName = STYLE_LABELS[entry.style]?.[isAr ? "ar" : "en"] || "";
            const riwayahName =
              entry.riwayahLabel?.[isAr ? "ar" : "en"] ||
              (isAr ? "حفص عن عاصم" : "Hafs 'an Asim");
            const nonHafs = !isHafsCompatible(entry);
            const bitrate = entry.audio?.bitrate ? `${entry.audio.bitrate} kbps` : "";
            const metaParts = [styleName, riwayahName, bitrate, providerDisplay(entry.provider)].filter(
              Boolean
            );

            return (
              <button
                key={entry.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => choose(entry)}
                className={cn(
                  "flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start transition",
                  active
                    ? "bg-secondary text-foreground"
                    : "text-foreground/90 hover:bg-secondary/60"
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-medium">{name}</span>
                    {nonHafs ? (
                      <span className="shrink-0 rounded-full border border-gold/60 bg-gold-soft/45 px-2 py-0.5 text-[10px] font-medium text-gold-ink">
                        {isAr ? "ترقيم غير حفص" : "Non-Hafs numbering"}
                      </span>
                    ) : null}
                    {entry.audio?.hasAyahTimings ? (
                      <span className="shrink-0 rounded-full border border-primary/35 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                        {isAr ? "توقيت الآيات" : "Synced"}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                    {metaParts.join(" · ")}
                  </p>
                </div>
                {active ? <Check className="h-4 w-4 shrink-0 text-gold" /> : null}
              </button>
            );
          })}

          {filtered.length === 0 ? (
            <div className="py-8 text-center text-[12.5px] text-muted-foreground">
              {loadingMp3q
                ? isAr
                  ? "جارٍ تحميل مكتبة MP3Quran…"
                  : "Loading MP3Quran catalog…"
                : mp3qError && filter === "mp3quran"
                  ? isAr
                    ? "تعذّر جلب قائمة MP3Quran. تحقّق من الاتصال."
                    : "Could not reach MP3Quran catalog."
                  : isAr
                    ? "لا نتائج مطابقة"
                    : "No matching reciters"}
            </div>
          ) : null}
        </div>
      </BottomSheet>
    </>
  );
}
