/**
 * Mareth auth provider.
 *
 * Session lives in an httpOnly cookie that the browser cannot read directly.
 * On mount we call the `me()` server function to learn whether a session
 * exists and hydrate the profile. `setProfile` is exposed so the login flow
 * can install the profile immediately after a successful sign-in (the cookie
 * is already set by the server function).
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
import { me } from "@/routes/auth/-me.functions";
import { logout as logoutFn } from "@/routes/auth/-logout.functions";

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

function toAuthProfile(p: {
  wallet: string;
  username: string;
  scrap?: number;
  biolumen?: number;
  level?: number;
}): AuthProfile {
  return {
    wallet: p.wallet,
    username: p.username,
    scrap: p.scrap ?? 0,
    biolumen: p.biolumen ?? 0,
    level: p.level ?? 1,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const result = await me();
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
      await logoutFn();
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
