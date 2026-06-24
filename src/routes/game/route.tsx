/**
 * `/game` route guard.
 *
 * Pathless layout that calls `me()` in `beforeLoad`; an unauthenticated
 * visitor is redirected to `/login`. All `/game/*` children render via
 * the shared `<Outlet />`.
 */
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { me } from "@/routes/auth/me.functions";

export const Route = createFileRoute("/game")({
  beforeLoad: async () => {
    const profile = await me();
    if (!profile) {
      throw redirect({ to: "/login" });
    }
    return { profile };
  },
  component: () => <Outlet />,
});
