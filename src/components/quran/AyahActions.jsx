import {
  BookMarked,
  BookOpen,
  Copy,
  Download,
  ExternalLink,
  ListMusic,
  Repeat,
  Share2,
  StickyNote,
} from "lucide-react";
import BottomSheet from "@/components/ui/BottomSheet";
import { usePrefs } from "@/lib/prefs";
import { digits } from "@/lib/format";

const ACTIONS = [
  { id: "copy", ar: "نسخ", en: "Copy", icon: Copy },
  { id: "share", ar: "مشاركة", en: "Share", icon: Share2 },
  { id: "listen", ar: "استمع", en: "Listen", icon: ListMusic },
  { id: "loop", ar: "تكرار", en: "Loop", icon: Repeat },
  { id: "bookmark", ar: "حفظ", en: "Bookmark", icon: BookMarked },
  { id: "note", ar: "ملاحظة", en: "Note", icon: StickyNote },
  { id: "tafsir", ar: "التفسير", en: "Tafsir", icon: BookOpen },
  { id: "hadith", ar: "أحاديث", en: "Hadith", icon: BookOpen },
  { id: "google", ar: "ابحث في جوجل", en: "Search web", icon: ExternalLink },
  { id: "export", ar: "تنزيل", en: "Export", icon: Download },
];

export default function AyahActions({ ayah, open, onClose, onAction }) {
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const surahPrefix = isAr ? ayah?.arabicSurahName : ayah?.surahName;
  const label = ayah
    ? isAr
      ? `${surahPrefix ? `${surahPrefix} · ` : ""}الآية ${digits(ayah.ayah, prefs.language)}`
      : `${surahPrefix ? `${surahPrefix} · ` : ""}Ayah ${ayah.ayah}`
    : isAr
      ? "آية"
      : "Ayah";

  return (
    <BottomSheet open={open} onClose={onClose} title={label}>
      {ayah ? (
        <>
          <p dir="rtl" className="mb-4 line-clamp-2 font-quran text-[18px] leading-loose text-muted-foreground">
            {ayah.text || (isAr ? "جارٍ جلب نص الآية…" : "Loading verse text…")}
          </p>
          <div className="grid grid-cols-4 gap-2">
            {ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => onAction(action.id, ayah)}
                className="flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-border/60 bg-background/40 px-1 py-2.5 text-[10.5px] text-muted-foreground transition active:scale-[0.97] hover:border-gold/50 hover:text-foreground"
              >
                <action.icon className="h-[17px] w-[17px]" strokeWidth={1.6} />
                {isAr ? action.ar : action.en}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </BottomSheet>
  );
}