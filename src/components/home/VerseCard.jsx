import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Bookmark, BookmarkCheck, Play } from "lucide-react";
import { toast } from "sonner";
import { usePrefs } from "@/lib/prefs";
import { usePlayer } from "@/lib/player";
import { account } from "@/lib/account";
import { getSurahReader } from "@/lib/server-fns";
import { cachedRead } from "@/lib/offlineCache";
import { resolveSurahAudioItem } from "@/lib/quran";
import { CornerFiligree, DiamondDivider } from "@/components/ui/IslamicPatterns";

export default function VerseCard({ arabic, translation, reference, surahId, surahName, ayahNumber }) {
  const { t, prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const savedLabel = isAr ? "تم الحفظ" : "Saved";
  const player = usePlayer();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setSaved(false);
    if (!surahId || !ayahNumber) return undefined;
    let alive = true;
    account.entities.Bookmark.filter({ kind: "ayah", surah_id: surahId, ayah_number: ayahNumber })
      .then((rows) => {
        if (alive && rows?.length) setSaved(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [surahId, ayahNumber]);

  const onSave = async () => {
    if (saved || saving) return;
    setSaving(true);
    try {
      await account.entities.Bookmark.create({
        kind: "ayah",
        surah_id: surahId,
        surah_name: surahName,
        ayah_number: ayahNumber,
        arabic,
        translation,
        reference,
      });
      setSaved(true);
      toast.success(isAr ? "حُفظت في المحفوظات" : "Saved to bookmarks");
    } catch {
      toast.error(isAr ? "تعذّر الحفظ" : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const onListen = async () => {
    if (playing || !surahId) return;
    setPlaying(true);
    try {
      const surah = await cachedRead(`surah.${surahId}.${prefs.translation}.none`, () =>
        getSurahReader({ data: { surahId, translation: prefs.translation } })
      );
      const item = await resolveSurahAudioItem(
        surah,
        prefs.reciter,
        prefs.downloadQuality,
        prefs.language
      );
      const startPart = Math.max(0, (ayahNumber || 1) - 1);
      player.playItem(item, startPart);
      toast.success(isAr ? `جارٍ تلاوة ${surah.name}` : `Playing ${surah.englishName}`);
    } catch {
      toast.error(isAr ? "تعذّر تشغيل الآية" : "Could not play verse");
    } finally {
      setPlaying(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="folio-plate rounded-[22px] p-2.5 sm:p-4"
    >
      <div className="folio-plate-inner rounded-[14px] px-5 py-9 text-center sm:px-12 sm:py-12">
        <CornerFiligree className="absolute -start-px -top-px rtl:-scale-x-100" />
        <CornerFiligree className="absolute -end-px -top-px ltr:-scale-x-100" />
        <CornerFiligree className="absolute -bottom-px -start-px -scale-y-100 rtl:-scale-x-100" />
        <CornerFiligree className="absolute -bottom-px -end-px -scale-y-100 ltr:-scale-x-100" />

        <p className="text-[12.5px] font-medium text-gold-ink">{t("home.verseOfDay")}</p>

        <p
          className="mx-auto mt-7 max-w-[26ch] select-text break-words font-quran text-[clamp(27px,5.2vw,42px)] leading-[2.05] text-foreground"
          dir="rtl"
        >
          {arabic}
        </p>

        <DiamondDivider className="mt-7" />

        {translation ? (
          <p className="mx-auto mt-6 max-w-2xl select-text break-words text-[15px] leading-[1.85] text-muted-foreground">
            {translation}
          </p>
        ) : null}
        <p className="mt-4 text-[12.5px] font-medium text-gold-ink">
          <bdi>{reference}</bdi>
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onListen}
            disabled={playing}
            className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 text-[13px] font-medium text-primary-foreground shadow-sm transition hover:opacity-95 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>{t("common.listen")}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onSave}
            disabled={saving}
            aria-pressed={saved}
            className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-border bg-card px-4 text-[13px] font-medium text-foreground transition hover:border-gold/55"
          >
            {saved ? (
              <BookmarkCheck className="h-4 w-4 text-gold-ink" strokeWidth={1.8} />
            ) : (
              <Bookmark className="h-4 w-4" strokeWidth={1.6} />
            )}
            <span>{saved ? savedLabel : t("common.save")}</span>
          </motion.button>

          <Link
            to="/quran/$surahId"
            params={{ surahId: String(surahId) }}
            search={{ ayah: ayahNumber }}
            className="inline-flex min-h-[44px] items-center whitespace-nowrap px-3 text-[13px] font-medium text-primary dark:text-gold-ink underline-offset-4 hover:underline"
          >
            {t("common.read")}
          </Link>
        </div>
      </div>
    </motion.section>
  );
}
