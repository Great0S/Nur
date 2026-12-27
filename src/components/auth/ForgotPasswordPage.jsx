import { ArrowLeft, KeyRound, Mail } from "lucide-react";
import { useState } from "react";
import { account } from "@/lib/account";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthLink, SubmitButton } from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safeReturnTo } from "@/lib/authReturnTo";
import { usePrefs } from "@/lib/prefs";

// Honest local password reset: no email is ever sent; matching accounts on this
// device open the reset screen directly.
export function ForgotPasswordPage() {
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await account.auth.resetPasswordRequest(email);
      if (result?.resetToken) {
        window.location.href = `/reset-password?token=${encodeURIComponent(result.resetToken)}`;
        return;
      }
    } catch {
      // Same calm response when no matching local account exists.
    } finally {
      setBusy(false);
      setChecked(true);
    }
  }

  return (
    <AuthLayout
      icon={KeyRound}
      title={isAr ? "استعادة كلمة المرور" : "Reset password"}
      subtitle={
        isAr
          ? "تتم إعادة التعيين مباشرة على هذا الجهاز دون إرسال رسائل بريد"
          : "Resets directly on this device — no emails are sent"
      }
    >
      {checked ? (
        <p className="text-center text-sm text-foreground">
          {isAr
            ? "لم يُعثر على حساب محلي بهذا البريد على هذا الجهاز."
            : "No local account was found with that email on this device."}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="forgot-email">{isAr ? "البريد الإلكتروني" : "Email address"}</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 ps-10 text-[16px] sm:text-sm"
                required
              />
            </div>
          </div>
          <SubmitButton busy={busy} busyLabel={isAr ? "جارٍ التحقّق..." : "Checking..."}>
            {isAr ? "متابعة" : "Continue"}
          </SubmitButton>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        <AuthLink to="/login" returnTo={returnTo} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          {isAr ? "العودة لتسجيل الدخول" : "Back to log in"}
        </AuthLink>
      </p>
    </AuthLayout>
  );
}
