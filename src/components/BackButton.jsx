import { useNavigate, useRouter } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export default function BackButton({ fallback = "/", label = "رجوع", className }) {
  const router = useRouter();
  const navigate = useNavigate();

  const go = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.history.back();
      return;
    }
    navigate({ to: fallback });
  };

  return (
    <button
      type="button"
      onClick={go}
      aria-label={label}
      className={cn(
        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95",
        className
      )}
    >
      <ChevronRight className="h-5 w-5 ltr:rotate-180" strokeWidth={1.7} />
    </button>
  );
}