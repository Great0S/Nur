import { Link } from "@tanstack/react-router";
import { AlertTriangle, Lock } from "lucide-react";
import { useState } from "react";
import { account } from "@/lib/account";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, SubmitButton } from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePrefs } from "@/lib/prefs";

// The /reset-password page for local device accounts.
export function ResetPasswordPage() {
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  // Read raw: the router's search parser would turn an all-digit token into a number.
  const token = new URLSearchParams(window.location.search).get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(isAr ? "كلمتا المرور غير متطابقتين" : "Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      await account.auth.resetPassword({ resetToken: token, newPassword: password });
      window.location.href = "/login";
    } catch (err) {
      setError(err?.message || (isAr ? "تعذّر تحديث كلمة المرور" : "Failed to reset password"));
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout
        icon={AlertTriangle}
        title={isAr ? "رابط إعادة التعيين غير صالح" : "Invalid reset link"}
        subtitle={isAr ? "رمز إعادة التعيين مفقود أو منتهي الصلاحية" : "This reset token is missing or expired"}
        footer={
          <Link to="/forgot-password" className="font-medium text-primary hover:underline">
            {isAr ? "ابدأ من جديد" : "Start again"}
          </Link>
        }
      >
        <p className="text-center text-sm text-foreground">
          {isAr
            ? "ارجع إلى صفحة استعادة كلمة المرور وأدخل بريدك المحلي مرة أخرى."
            : "Return to the reset page and enter your local email again."}
        </p>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout
      icon={Lock}
      title={isAr ? "كلمة مرور جديدة" : "New password"}
      subtitle={isAr ? "أدخل كلمة المرور الجديدة أدناه" : "Enter your new password below"}
    >
      <AuthError>{error}</AuthError>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="reset-password">{isAr ? "كلمة المرور الجديدة" : "New password"}</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 ps-10 text-[16px] sm:text-sm"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reset-confirm">{isAr ? "تأكيد كلمة المرور" : "Confirm password"}</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="reset-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="h-12 ps-10 text-[16px] sm:text-sm"
              required
            />
          </div>
        </div>
        <SubmitButton busy={busy} busyLabel={isAr ? "جارٍ التحديث..." : "Resetting..."}>
          {isAr ? "حفظ كلمة المرور" : "Reset password"}
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
