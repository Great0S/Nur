import { Lock, LogIn, Mail } from "lucide-react";
import { useState } from "react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, AuthLink, SubmitButton } from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { account } from "@/lib/account";
import { safeReturnTo } from "@/lib/authReturnTo";
import { usePrefs } from "@/lib/prefs";

// The /login page. Accounts are stored locally on this device only.
export function LoginPage() {
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await account.auth.loginViaEmailPassword(email, password);
      if (result?.access_token) account.auth.setToken(result.access_token);
      window.location.href = returnTo;
    } catch (err) {
      setError(
        err?.message || (isAr ? "البريد الإلكتروني أو كلمة المرور غير صحيحة" : "Invalid email or password")
      );
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      icon={LogIn}
      title={isAr ? "مرحبًا بعودتك" : "Welcome back"}
      subtitle={isAr ? "حسابك محفوظ محليًا على هذا الجهاز فقط" : "Your account stays on this device only"}
    >
      <AuthError>{error}</AuthError>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="login-email">{isAr ? "البريد الإلكتروني" : "Email"}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="login-email"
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
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">{isAr ? "كلمة المرور" : "Password"}</Label>
            <AuthLink to="/forgot-password" returnTo={returnTo} className="text-xs text-primary hover:underline">
              {isAr ? "نسيت كلمة المرور؟" : "Forgot password?"}
            </AuthLink>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 ps-10 text-[16px] sm:text-sm"
              required
            />
          </div>
        </div>
        <SubmitButton busy={busy} busyLabel={isAr ? "جارٍ الدخول..." : "Logging in..."}>
          {isAr ? "تسجيل الدخول" : "Log in"}
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {isAr ? "ليس لديك حساب؟ " : "Don't have an account? "}
        <AuthLink to="/register" returnTo={returnTo}>
          {isAr ? "إنشاء حساب" : "Create one"}
        </AuthLink>
      </p>
    </AuthLayout>
  );
}
