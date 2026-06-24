/**
 * `/game` route guard.
 *
 * Pathless layout that calls `me()` in `beforeLoad`; an unauthenticated
 * visitor is redirected to `/login`. All `/game/*` children render via
 * the shared `<Outlet />`.
 */
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { me } from "@/routes/auth/-me.functions";

export const Route = createFileRoute("/game")({
  beforeLoad: async () => {
    try {
      const profile = await me();
      if (!profile) {
        throw redirect({ to: "/login" });
      }
      return { profile };
    } catch (err) {
      // If it's already a redirect, re-throw it
      if (err && typeof err === "object" && "to" in err) throw err;
      // API server is unreachable — redirect to login
      throw redirect({ to: "/login" });
    }
  },
  component: () => <Outlet />,
});
