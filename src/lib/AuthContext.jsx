import { createContext, useContext, useEffect, useMemo } from "react";
import { ensureLocalMigration } from "@/lib/account";

const LOCAL_USER = {
  id: "local-device",
  email: "",
  full_name: "Local Reader",
  role: "user",
  isLocal: true,
};

const AuthContext = createContext(null);

/**
 * Instant device-local context: Sakina by Nurway v1 has no required accounts
 * or login gate. All saved bookmarks, notes, reading progress, and tasbeeh logs
 * persist directly on this device in IndexedDB with JSON export/import backup.
 */
export function AuthProvider({ children }) {
  useEffect(() => {
    ensureLocalMigration().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      user: LOCAL_USER,
      isAuthenticated: true,
      isLocalOnly: true,
      isLoadingAuth: false,
      authError: null,
      refresh: async () => ({ user: LOCAL_USER, error: null }),
      logout: () => {},
      navigateToLogin: () => {
        if (typeof window !== "undefined") window.location.assign("/profile");
      },
    }),
    []
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
