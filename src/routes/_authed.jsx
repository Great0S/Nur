import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { AuthGateError, requireSignedIn } from "@/components/auth/AuthGate";
import AppShell from "@/components/AppShell";

export const Route = createFileRoute("/_authed")({
  ssr: false,
  beforeLoad: requireSignedIn,
  errorComponent: AuthGateError,
  component: AuthedLayout,
});

function AuthedLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <AppShell>
      <div key={pathname} className="route-enter">
        <Outlet />
      </div>
    </AppShell>
  );
}