"use client";
/**
 * Aetheria auth provider.
 *
 * Session lives in an httpOnly cookie the browser cannot read directly.
 * On mount we call /api/auth/me (Next.js Route Handler) to hydrate the
 * profile. `setProfile` is exposed so the login flow can install the profile
 * immediately after a successful sign-in.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PublicPlayerProfile } from "@lib/modules/players/types";

export interface AuthProfile {
  wallet: string;
  username: string;
  scrap: number;
  biolumen: number;
  level: number;
}

interface AuthState {
  profile: AuthProfile | null;
  loading: boolean;
  setProfile: (profile: AuthProfile | null) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

function toAuthProfile(p: PublicPlayerProfile): AuthProfile {
  return {
    wallet: p.wallet,
    username: p.username,
    scrap: p.scrap ?? 0,
    biolumen: p.biolumen ?? 0,
    level: p.level ?? 1,
  };
}

async function fetchMe(): Promise<PublicPlayerProfile | null> {
  const res = await fetch("/api/auth/me", { credentials: "include" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`[auth] me failed: ${res.status}`);
  return res.json() as Promise<PublicPlayerProfile | null>;
}

async function fetchLogout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const result = await fetchMe();
      setProfile(result ? toAuthProfile(result) : null);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await fetchLogout();
    } catch {
      /* ignore network errors — clear locally regardless */
    }
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({ profile, loading, setProfile, refresh, logout }),
    [profile, loading, refresh, logout],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
