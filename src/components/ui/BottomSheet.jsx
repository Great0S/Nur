import { useEffect } from "react";
import { cn } from "@/lib/utils";

export default function BottomSheet({ open, onClose, title, children, className }) {
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <div
      className={cn("fixed inset-0 z-50", open ? "pointer-events-auto" : "pointer-events-none")}
      aria-hidden={!open}
    >
      <div
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-black/45 transition-opacity duration-300",
          open ? "opacity-100" : "opacity-0"
        )}
      />
      <div
        role="dialog"
        aria-modal="true"
        style={{ paddingBottom: "calc(2rem + env(safe-area-inset-bottom))" }}
        className={cn(
          "overscroll-contain absolute inset-x-0 bottom-0 max-h-[86vh] overflow-y-auto rounded-t-[28px] border border-border/70 bg-card px-5 pt-3 shadow-[0_-20px_60px_-30px_rgba(0,0,0,0.5)] transition-transform duration-300 ease-out",
          open ? "translate-y-0" : "translate-y-full",
          className
        )}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
        {title ? <h2 className="mb-4 font-display text-[17px] font-normal tracking-tight">{title}</h2> : null}
        {children}
      </div>
    </div>
  );
}