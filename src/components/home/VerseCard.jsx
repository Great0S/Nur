import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Bookmark, BookmarkCheck, Play, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/lib/AuthContext";
import { usePlayer } from "@/lib/player";
import { account } from "@/lib/account";
import { getSurahReader } from "@/lib/server-fns";
import { cachedRead } from "@/lib/offlineCache";
import { surahItem } from "@/lib/quran";
import { CornerFiligree } from "@/components/ui/IslamicPatterns";

export default function VerseCard({ arabic, translation, reference, surahId, surahName, ayahNumber }) {
  const { t, prefs } = usePrefs();
  const isAr = prefs.language === "ar";
  const savedLabel = isAr ? "تم الحفظ" : "Saved";
  const { isAuthenticated } = useAuth();
  const player = usePlayer();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setSaved(false);
    if (!isAuthenticated || !surahId || !ayahNumber) return undefined;
    let alive = true;
    account.entities.Bookmark.filter({ kind: "ayah", surah_id: surahId, ayah_number: ayahNumber })
      .then((rows) => {
        if (alive && rows?.length) setSaved(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isAuthenticated, surahId, ayahNumber]);

  const onSave = async () => {
    if (saved || saving) return;
    if (!isAuthenticated) {
      toast.error(isAr ? "سجّل الدخول لحفظ الآيات" : "Sign in to save verses");
      return;
    }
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
      const surah = await cachedRead(`surah.${surahId}.${prefs.translation}`, () =>
        getSurahReader({ data: { surahId, translation: prefs.translation } })
      );
      const item = surahItem(surah, prefs.reciter, prefs.downloadQuality, prefs.language);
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
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      className="surface-tile relative overflow-hidden px-5 py-10 text-center sm:px-10 sm:py-12"
    >
      <CornerFiligree className="absolute -start-px -top-px rtl:-scale-x-100" />
      <CornerFiligree className="absolute -end-px -top-px ltr:-scale-x-100" />
      <CornerFiligree className="absolute -bottom-px -start-px -scale-y-100 rtl:-scale-x-100" />
      <CornerFiligree className="absolute -bottom-px -end-px -scale-y-100 ltr:-scale-x-100" />

      <div className="flex items-center justify-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-gold-ink" strokeWidth={1.6} />
        <span className="text-[12px] font-medium text-gold-ink">
          {t("home.verseOfDay")}
        </span>
      </div>

      <p
        className="mx-auto mt-7 max-w-[24ch] select-text break-words font-quran text-[clamp(26px,7vw,44px)] leading-[1.9] text-foreground"
        dir="rtl"
      >
        {arabic}
      </p>

      <div className="mt-7 flex items-center justify-center gap-2">
        <span className="h-px w-8 bg-gold/45" />
        <span className="h-1.5 w-1.5 rotate-45 bg-gold/70" />
        <span className="h-px w-8 bg-gold/45" />
      </div>

      <p className="mx-auto mt-6 max-w-xl select-text break-words text-[14.5px] leading-[1.85] text-muted-foreground">
        «{translation}»
      </p>
      <p className="mt-4 text-[12.5px] font-medium text-gold-ink">{reference}</p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.93 }}
          onClick={onListen}
          disabled={playing}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 text-[12.5px] font-medium text-primary-foreground shadow-sm transition disabled:opacity-60"
        >
          <Play className="h-3.5 w-3.5" strokeWidth={1.8} />
          {t("common.listen")}
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={onSave}
          disabled={saving}
          aria-pressed={saved}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border/80 bg-background/80 px-4 text-[12.5px] font-medium text-foreground transition hover:border-gold/55"
        >
          {saved ? (
            <BookmarkCheck className="h-4 w-4 text-gold-ink" strokeWidth={1.8} />
          ) : (
            <Bookmark className="h-4 w-4" strokeWidth={1.6} />
          )}
          {saved ? savedLabel : t("common.save")}
        </motion.button>

        <Link
          to="/quran/$surahId"
          params={{ surahId: String(surahId) }}
          search={{ ayah: ayahNumber }}
          className="inline-flex min-h-[44px] items-center px-3 text-[12.5px] font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("common.read")}
        </Link>
      </div>
    </motion.section>
  );
}
