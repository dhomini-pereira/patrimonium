import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  affiliateWithFamily,
  apiRequest,
  ApiError,
  authenticate,
  clearSession,
  restoreSession,
  saveSession,
  setSessionExpiredHandler,
  type StoredSession,
  type User,
} from "@/services/api";

interface SessionContextValue {
  user: User | null;
  familyId: string | null;
  accessToken: string | null;
  isLoading: boolean;
  needsFamilySetup: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<void>;
  affiliate(code: string): Promise<void>;
  skipFamilySetup(): Promise<void>;
  signOut(): Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: React.PropsWithChildren) {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setSessionExpiredHandler(() => setSession(null));
    return () => setSessionExpiredHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    restoreSession()
      .then((restored) => {
        if (active) setSession(restored);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await authenticate("/api/v1/auth/login", { email, password });
    const next = { ...result, needsFamilySetup: false };
    await saveSession(next);
    setSession(next);
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await authenticate("/api/v1/auth/register", {
        name,
        email,
        password,
      });
      const next = { ...result, needsFamilySetup: true };
      await saveSession(next);
      setSession(next);
    },
    [],
  );

  const affiliate = useCallback(async (code: string) => {
    await affiliateWithFamily(code);
    const restored = await restoreSession();
    if (!restored) throw new ApiError("Não foi possível atualizar sua sessão.", 401);
    setSession(restored);
  }, []);

  const skipFamilySetup = useCallback(async () => {
    if (!session) return;
    const next = { ...session, needsFamilySetup: false };
    await saveSession(next);
    setSession(next);
  }, [session]);

  const signOut = useCallback(async () => {
    let requestError: unknown;
    try {
      await apiRequest("/api/v1/auth/logout", { method: "POST" });
    } catch (error) {
      requestError = error;
    } finally {
      await clearSession();
      setSession(null);
    }
    if (requestError) throw requestError;
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      user: session?.user ?? null,
      familyId: session?.familyId ?? null,
      accessToken: session?.accessToken ?? null,
      isLoading,
      needsFamilySetup: session?.needsFamilySetup ?? false,
      signIn,
      signUp,
      affiliate,
      skipFamilySetup,
      signOut,
    }),
    [
      session,
      isLoading,
      signIn,
      signUp,
      affiliate,
      skipFamilySetup,
      signOut,
    ],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession precisa estar dentro de SessionProvider.");
  return value;
}
