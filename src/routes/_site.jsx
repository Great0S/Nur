import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import AppShell from "@/components/AppShell";

export const Route = createFileRoute("/_site")({
  component: SiteLayout,
});

function SiteLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <AppShell>
      <div key={pathname} className="route-enter">
        <Outlet />
      </div>
    </AppShell>
  );
}