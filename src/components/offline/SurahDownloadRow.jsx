import { Download, Loader2, Trash2 } from "lucide-react";
import { digits } from "@/lib/format";
import { formatBytes } from "@/lib/storageSchema";

export default function SurahDownloadRow({ surah, downloaded, busy, onDownload, onDelete, language }) {
  const isAr = language !== "en";
  const name = isAr ? surah.name : surah.englishName;

  return (
    <div className="ledger-row flex min-h-[64px] items-center gap-4 py-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-card text-[11.5px] tabular-nums text-muted-foreground">
        {digits(surah.number, language)}
      </span>

      <div className="min-w-0 flex-1">
        <p
          className={
            isAr
              ? "truncate font-arabic text-[19px] font-bold leading-snug text-foreground"
              : "truncate text-[14.5px] font-medium text-foreground"
          }
          dir={isAr ? "rtl" : undefined}
        >
          {name}
        </p>
        <p className="mt-0.5 text-[12px] tabular-nums text-muted-foreground">
          {busy
            ? `${digits(busy.done, language)} / ${digits(busy.total, language)}`
            : downloaded
              ? `${formatBytes(downloaded.bytes, language)} · ${isAr ? "محفوظة" : "Saved"}`
              : `${digits(surah.ayahs, language)} ${isAr ? "آية" : "ayahs"}`}
        </p>
        {busy ? (
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-secondary">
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
        <span className="flex h-11 w-11 shrink-0 items-center justify-center text-gold">
          <Loader2 className="h-4 w-4 animate-spin" />
        </span>
      ) : downloaded ? (
        <button
          type="button"
          onClick={() => onDelete(downloaded)}
          aria-label={isAr ? `احذف تنزيل ${name}` : `Remove ${name} download`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-destructive active:scale-95"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.6} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onDownload(surah)}
          aria-label={isAr ? `نزّل ${name}` : `Download ${name}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-primary transition hover:bg-secondary active:scale-95"
        >
          <Download className="h-4 w-4" strokeWidth={1.7} />
        </button>
      )}
    </div>
  );
}