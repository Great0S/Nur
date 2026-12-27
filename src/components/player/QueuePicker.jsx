import { useState } from "react";
import { ListPlus, Loader2, Play } from "lucide-react";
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
import { surahItem } from "@/lib/quran";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function QueuePicker() {
  const { prefs, t } = usePrefs();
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

  // One entry per surah, and one entry per hadith chapter: the ayahs and the
  // hadiths live inside the entry as its parts.
  const loadSurahItem = async () => {
    const surah = await cachedRead(`surah.${surahId}.${prefs.translation}`, () =>
      getSurahReader({ data: { surahId, translation: prefs.translation } })
    );
    return surahItem(surah, prefs.playerReciter || prefs.reciter, prefs.downloadQuality, prefs.language);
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

  const run = async (mode) => {
    setBusy(true);
    try {
      const item = tab === "quran" ? await loadSurahItem() : await loadHadithItem();
      if (!item?.parts?.length) return;
      if (mode === "play") player.enqueueAndPlay([item]);
      else player.enqueue([item]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">
          {t("player.addToQueue")}
        </p>
        <div className="flex gap-1.5">
          {[
            { id: "quran", label: t("player.surahs") },
            { id: "hadith", label: t("player.hadiths") },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "rounded-full px-3 py-1 text-[10.5px] transition",
                tab === item.id ? "bg-white/90 text-[#0d3b2c]" : "border border-white/15 text-white/65"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "quran" ? (
        <select
          value={surahId}
          onChange={(event) => setSurahId(Number(event.target.value))}
          className="mt-2.5 w-full rounded-xl border border-white/15 bg-transparent px-3 py-2 text-[12.5px] text-white outline-none"
        >
          {(surahs || []).map((surah) => (
            <option key={surah.number} value={surah.number} className="text-black">
              {digits(surah.number, prefs.language)}. {surah.name}
              {prefs.language === "ar" ? "" : ` · ${surah.englishName}`}
            </option>
          ))}
        </select>
      ) : (
        <div className="mt-2.5 space-y-2">
          <select
            value={collection}
            onChange={(event) => {
              setCollection(event.target.value);
              setSectionId("");
            }}
            className="w-full rounded-xl border border-white/15 bg-transparent px-3 py-2 text-[12.5px] text-white outline-none"
          >
            {(collections || []).map((item) => (
              <option key={item.id} value={item.id} className="text-black">
                {collectionLabel(item.id, item.name, prefs.language)}
              </option>
            ))}
          </select>
          <select
            value={sectionId}
            onChange={(event) => setSectionId(event.target.value)}
            className="w-full rounded-xl border border-white/15 bg-transparent px-3 py-2 text-[12.5px] text-white outline-none"
          >
            {(sections?.sections || []).map((item) => (
              <option key={item.id} value={item.id} className="text-black">
                {item.id}. {sectionLabel(collection, item.id, item.name, prefs.language)}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={() => run("play")}
          disabled={busy}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-[11.5px] text-[#0d3b2c] disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
          {t("player.play")}
        </button>
        <button
          type="button"
          onClick={() => run("add")}
          disabled={busy}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 py-2 text-[11.5px] text-white/80 disabled:opacity-60"
        >
          <ListPlus className="h-3.5 w-3.5" />
          {t("player.add")}
        </button>
      </div>
    </section>
  );
}