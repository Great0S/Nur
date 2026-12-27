import { Lock, Mail, UserPlus } from "lucide-react";
import { useState } from "react";
import { account } from "@/lib/account";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, AuthLink, SubmitButton } from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safeReturnTo } from "@/lib/authReturnTo";
import { usePrefs } from "@/lib/prefs";

// Local account creation: no email verification step, stored on this device only.
export function RegisterPage() {
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function register(e) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(isAr ? "كلمتا المرور غير متطابقتين" : "Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const result = await account.auth.register({ email, password });
      if (result?.access_token) account.auth.setToken(result.access_token);
      window.location.href = returnTo;
    } catch (err) {
      setError(err?.message || (isAr ? "تعذّر إنشاء الحساب" : "Registration failed"));
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title={isAr ? "إنشاء حساب محلي" : "Create a local account"}
      subtitle={isAr ? "تُحفظ محفوظاتك وتقدمك على هذا الجهاز فقط" : "Saved on this device only — no cloud sync"}
    >
      <AuthError>{error}</AuthError>
      <form onSubmit={register} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="register-email">{isAr ? "البريد الإلكتروني" : "Email"}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 ps-10 text-[16px] sm:text-sm"
              disabled={busy}
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="register-password">{isAr ? "كلمة المرور" : "Password"}</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 ps-10 text-[16px] sm:text-sm"
              disabled={busy}
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="register-confirm">{isAr ? "تأكيد كلمة المرور" : "Confirm password"}</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="h-12 ps-10 text-[16px] sm:text-sm"
              disabled={busy}
              required
            />
          </div>
        </div>
        <SubmitButton busy={busy} busyLabel={isAr ? "جارٍ الإنشاء..." : "Creating account..."}>
          {isAr ? "إنشاء الحساب" : "Create account"}
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {isAr ? "لديك حساب بالفعل؟ " : "Already have an account? "}
        <AuthLink to="/login" returnTo={returnTo}>
          {isAr ? "تسجيل الدخول" : "Log in"}
        </AuthLink>
      </p>
    </AuthLayout>
  );
}
