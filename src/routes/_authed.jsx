import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import AppShell from "@/components/AppShell";

// Instant local-first mode: Saved & Local Hub routes open immediately without a login gate.
export const Route = createFileRoute("/_authed")({
  ssr: false,
  component: LocalWorkspaceLayout,
});

function LocalWorkspaceLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <AppShell>
      <div key={pathname} className="route-enter">
        <Outlet />
      </div>
    </AppShell>
  );
}