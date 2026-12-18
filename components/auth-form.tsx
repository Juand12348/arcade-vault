"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type SyntheticEvent } from "react";
import { authMessage, OAUTH_ERROR } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";

const USERNAME_RE = /^[A-Z0-9_]{3,10}$/;

export function AuthForm() {
  const router = useRouter();
  const errorParam = useSearchParams().get("error");
  const [tab, setTab] = useState<"in" | "up">("in");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(
    errorParam === "oauth"
      ? OAUTH_ERROR
      : errorParam === "enlace"
        ? "El enlace ha caducado o no es válido. Si ya confirmaste tu correo, inicia sesión."
        : null,
  );
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const switchTab = (t: "in" | "up") => {
    setTab(t);
    setError(null);
  };

  const signIn = async () => {
    const { error } = await createClient().auth.signInWithPassword({
      email,
      password: pass,
    });
    if (error) return setError(authMessage(error));
    router.push("/");
    router.refresh();
  };

  const signUp = async () => {
    const username = user.trim().toUpperCase();
    if (!USERNAME_RE.test(username))
      return setError(
        "El usuario debe tener de 3 a 10 caracteres: letras, números o _.",
      );
    if (pass.length < 8)
      return setError("La contraseña debe tener al menos 8 caracteres.");

    const supabase = createClient();
    const { data: taken } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    if (taken) return setError("Ese usuario ya está en uso.");

    const { data, error } = await supabase.auth.signUp({
      email,
      password: pass,
      options: {
        data: { username },
        emailRedirectTo: `${location.origin}/auth/confirm?next=/`,
      },
    });
    if (error) return setError(authMessage(error));
    // Con "Confirm email" activo, un correo ya registrado no da error: vuelve sin identidades.
    if (data.user?.identities?.length === 0)
      return setError("Ese correo ya está registrado.");
    setSent(true);
  };

  const submit = async (e: SyntheticEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await (tab === "in" ? signIn() : signUp());
    } catch {
      setError(authMessage({}));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--ink-faint)",
              letterSpacing: "0.16em",
              marginTop: 6,
            }}
          >
            ACCESO AL SISTEMA · v2.6
          </div>
        </div>

        {sent ? (
          <div className="auth-msg ok" role="status">
            <strong>REVISA TU CORREO</strong>
            Te enviamos un enlace a {email}. Confírmalo para activar tu cuenta e
            iniciar sesión.
          </div>
        ) : (
          <>
            <div className="auth-tabs">
              <button
                type="button"
                className={tab === "in" ? "on" : ""}
                onClick={() => switchTab("in")}
              >
                INICIAR SESIÓN
              </button>
              <button
                type="button"
                className={tab === "up" ? "on" : ""}
                onClick={() => switchTab("up")}
              >
                CREAR CUENTA
              </button>
            </div>

            <form onSubmit={submit}>
              {tab === "up" && (
                <div className="field slide-in">
                  <label htmlFor="av-user">Usuario</label>
                  <input
                    id="av-user"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                    placeholder="PX_KAI"
                    maxLength={10}
                    autoComplete="username"
                    required
                  />
                </div>
              )}
              <div className="field">
                <label htmlFor="av-email">Correo electrónico</label>
                <input
                  id="av-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jugador@vault.gg"
                  autoComplete="email"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="av-pass">Contraseña</label>
                <input
                  id="av-pass"
                  type="password"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={
                    tab === "in" ? "current-password" : "new-password"
                  }
                  minLength={tab === "up" ? 8 : undefined}
                  required
                />
              </div>

              {error && (
                <div className="auth-msg err" role="alert">
                  {error}
                </div>
              )}

              <button
                className="btn lg"
                type="submit"
                disabled={loading}
                style={{ width: "100%", marginTop: 8 }}
              >
                {loading
                  ? "UN MOMENTO…"
                  : tab === "in"
                    ? "ENTRAR AL VAULT"
                    : "CREAR CUENTA"}
              </button>
            </form>

            {tab === "in" && (
              <div style={{ marginTop: 12, textAlign: "center", fontSize: 12 }}>
                <Link href="/auth/olvide" style={{ color: "var(--cyan)" }}>
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
            )}
          </>
        )}

        <button
          type="button"
          className="btn ghost"
          style={{ width: "100%", marginTop: 10 }}
          onClick={() => router.push("/")}
        >
          JUGAR COMO INVITADO
        </button>

        <div
          style={{
            marginTop: 18,
            textAlign: "center",
            fontSize: 11,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </div>
    </div>
  );
}
