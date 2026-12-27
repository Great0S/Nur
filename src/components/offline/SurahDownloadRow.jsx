import { Download, Loader2, Trash2 } from "lucide-react";
import { digits } from "@/lib/format";

export default function SurahDownloadRow({ surah, downloaded, busy, onDownload, onDelete, language }) {
  const name = language === "ar" ? surah.name : surah.englishName;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 px-3.5 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-[12px] tabular-nums text-muted-foreground">
        {digits(surah.number, language)}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px]">{name}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {busy
            ? `${digits(busy.done, language)} / ${digits(busy.total, language)}`
            : downloaded
              ? `${(downloaded.bytes / 1048576).toFixed(1)} م.ب محفوظة`
              : `${digits(surah.ayahs, language)} آية`}
        </p>
        {busy ? (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full w-full rounded-full bg-gold transition-transform duration-300 ltr:origin-left rtl:origin-right"
              style={{
                transform: `scaleX(${busy.total ? Math.max(0.06, busy.done / busy.total) : 0.06})`,
              }}
            />
          </div>
        ) : null}
      </div>

      {busy ? (
        <span className="flex h-11 w-11 items-center justify-center text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
        </span>
      ) : downloaded ? (
        <button
          type="button"
          onClick={() => onDelete(downloaded)}
          aria-label={`احذف تنزيل ${name}`}
          className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.6} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onDownload(surah)}
          aria-label={`نزّل ${name}`}
          className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        >
          <Download className="h-4 w-4" strokeWidth={1.6} />
        </button>
      )}
    </div>
  );
}