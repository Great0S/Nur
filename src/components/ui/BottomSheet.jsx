import { Drawer } from "vaul";
import { cn } from "@/lib/utils";

// Single draggable modal bottom sheet backed by Vaul: real velocity drag-to-dismiss,
// focus trap + restoration, Escape/scrim dismissal, and safe-area insets.
export default function BottomSheet({ open, onClose, title, children, className }) {
  return (
    <Drawer.Root
      open={Boolean(open)}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
      shouldScaleBackground={false}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Drawer.Content
          style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
          className={cn(
            "overscroll-contain fixed inset-x-0 bottom-0 z-50 flex max-h-[86dvh] flex-col rounded-t-[28px] border border-border/70 bg-card px-5 pt-3 shadow-[0_-20px_60px_-30px_rgba(0,0,0,0.5)] outline-none",
            className
          )}
        >
          <Drawer.Handle className="mx-auto mb-4 h-1 w-10 shrink-0 rounded-full bg-border" />
          {title ? (
            <Drawer.Title className="mb-4 shrink-0 font-display text-[17px] font-normal tracking-tight text-foreground">
              {title}
            </Drawer.Title>
          ) : (
            <Drawer.Title className="sr-only">Sheet</Drawer.Title>
          )}
          <div className="overscroll-contain min-h-0 flex-1 overflow-y-auto">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
