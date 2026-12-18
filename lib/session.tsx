"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { createClient } from "@/lib/supabase/client";

export type User = { name: string; avatar?: string };

type Session = {
  user: User | null;
  signOut: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  // Empieza en null (igual que el servidor) y se rellena tras hidratar.
  const [user, setUser] = useState<User | null>(null);
  const currentId = useRef<string | null>(null);

  useEffect(() => {
    const supabase = createClient();

    const load = async (
      id: string | null,
      fallback?: string,
      avatar?: string,
    ) => {
      currentId.current = id;
      if (!id) return setUser(null);
      const { data } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", id)
        .maybeSingle();
      const name = data?.username ?? fallback;
      // Descarta la respuesta si la sesión cambió mientras se consultaba.
      if (currentId.current === id) setUser(name ? { name, avatar } : null);
    };

    // INITIAL_SESSION se emite al suscribirse, así que cubre la carga inicial.
    // Se difiere con setTimeout: no se debe llamar a Supabase dentro del callback.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      const meta = u?.user_metadata;
      setTimeout(
        () =>
          load(u?.id ?? null, meta?.username, meta?.avatar_url ?? meta?.picture),
        0,
      );
    });

    return () => data.subscription.unsubscribe();
  }, []);

  const signOut = () => {
    currentId.current = null;
    setUser(null);
    void createClient().auth.signOut();
  };

  return (
    <SessionContext.Provider value={{ user, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): Session {
  const ctx = useContext(SessionContext);
  if (!ctx)
    throw new Error("useSession debe usarse dentro de <SessionProvider>");
  return ctx;
}
