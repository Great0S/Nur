import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { base44 } from "@/api/base44Client";
import { cacheClear } from "@/lib/offlineCache";
import { deleteAccountData } from "@/lib/server-fns";

function purgeLocalCaches() {
  cacheClear();
  try {
    Object.keys(window.localStorage)
      .filter((key) => key.startsWith("sakina."))
      .forEach((key) => window.localStorage.removeItem(key));
    Object.keys(window.sessionStorage)
      .filter((key) => key.startsWith("sakina."))
      .forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    /* storage unavailable */
  }
}

export default function DeleteAccountDialog({ className }) {
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();

  const remove = async () => {
    setBusy(true);
    try {
      await deleteAccountData();
      purgeLocalCaches();
      queryClient.clear();
      await base44.auth.logout();
      window.location.href = "/login";
    } catch {
      setBusy(false);
      toast.error("تعذّر حذف الحساب. حاول مرة أخرى.");
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          type="button"
          disabled={busy}
          className={
            className ||
            "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-destructive/40 px-4 py-2 text-[11.5px] text-destructive transition hover:bg-destructive/10 disabled:opacity-60"
          }
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          حذف الحساب
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>حذف الحساب نهائيًا؟</AlertDialogTitle>
          <AlertDialogDescription>
            سيُحذف كل ما حفظته: المحفوظات والملاحظات وسجل التسبيح وتقدّم القراءة، ولا يمكن استعادته
            بعد الحذف. سيتم تسجيل خروجك من هذا الجهاز.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>إلغاء</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              remove();
            }}
            disabled={busy}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "نعم، احذف حسابي"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}