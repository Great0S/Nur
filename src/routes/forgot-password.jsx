import { Navigate, createFileRoute } from "@tanstack/react-router";

function LocalRedirect() {
  return <Navigate to="/profile" replace />;
}

export const Route = createFileRoute("/forgot-password")({
  ssr: false,
  component: LocalRedirect,
});