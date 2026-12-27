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

const ACTIONS = [
  { id: "copy", label: "نسخ", icon: Copy },
  { id: "share", label: "مشاركة", icon: Share2 },
  { id: "listen", label: "استمع", icon: ListMusic },
  { id: "loop", label: "تكرار", icon: Repeat },
  { id: "bookmark", label: "حفظ", icon: BookMarked },
  { id: "note", label: "ملاحظة", icon: StickyNote },
  { id: "tafsir", label: "التفسير", icon: BookOpen },
  { id: "hadith", label: "أحاديث", icon: BookOpen },
  { id: "google", label: "ابحث في جوجل", icon: ExternalLink },
  { id: "export", label: "تنزيل", icon: Download },
];

export default function AyahActions({ ayah, open, onClose, onAction }) {
  return (
    <BottomSheet open={open} onClose={onClose} title={ayah ? `الآية ${ayah.ayah}` : "آية"}>
      {ayah ? (
        <>
          <p dir="rtl" className="mb-4 line-clamp-2 font-quran text-[18px] leading-loose text-muted-foreground">
            {ayah.text}
          </p>
          <div className="grid grid-cols-4 gap-2">
            {ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => onAction(action.id, ayah)}
                className="flex flex-col items-center gap-2 rounded-2xl border border-border/60 bg-background/40 px-1 py-3 text-[10.5px] text-muted-foreground transition active:scale-[0.97] hover:border-gold/50 hover:text-foreground"
              >
                <action.icon className="h-[17px] w-[17px]" strokeWidth={1.6} />
                {action.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </BottomSheet>
  );
}