"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type SyntheticEvent } from "react";
import { authMessage, OAUTH_ERROR } from "@/lib/auth-errors";
import { isPwnedPassword, PWNED_MESSAGE } from "@/lib/pwned-password";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/client";

const USERNAME_RE = /^[A-Z0-9_]{3,10}$/;

export function AuthForm() {
  const params = useSearchParams();
  const errorParam = params.get("error");
  // Solo en manejadores de eventos: `location` no existe en el servidor.
  const next = () => safeNext(params.get("next") ?? "/", location.origin);
  const confirmUrl = () =>
    `${location.origin}/auth/confirm?next=${encodeURIComponent(next())}`;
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
  const [oauth, setOauth] = useState<"google" | "github" | null>(null);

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
    // Carga completa: el router puede tener en caché la redirección a `/auth`.
    location.assign(next());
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
    if (await isPwnedPassword(pass)) return setError(PWNED_MESSAGE);

    const { data, error } = await supabase.auth.signUp({
      email,
      password: pass,
      options: {
        data: { username },
        emailRedirectTo: confirmUrl(),
      },
    });
    // Correo ya registrado: misma pantalla que un alta nueva, para no revelar qué correos tienen cuenta.
    // Con "Confirm email" activo no da error: vuelve sin identidades.
    const exists =
      error?.code === "email_exists" ||
      error?.code === "user_already_exists" ||
      data.user?.identities?.length === 0;
    if (error && !exists) return setError(authMessage(error));
    setSent(true);
  };

  const social = async (provider: "google" | "github") => {
    setError(null);
    setOauth(provider);
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: { redirectTo: confirmUrl() },
    });
    // Sin error el navegador ya está yendo al proveedor: el botón sigue deshabilitado.
    if (error) {
      setOauth(null);
      setError(OAUTH_ERROR);
    }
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
            Si el correo es válido, te enviamos un enlace a {email}. Confírmalo
            para activar tu cuenta e iniciar sesión. Si ya tienes cuenta,{" "}
            <button
              type="button"
              style={{
                color: "var(--cyan)",
                font: "inherit",
                background: "none",
                border: 0,
                padding: 0,
                cursor: "pointer",
              }}
              onClick={() => {
                setSent(false);
                switchTab("in");
              }}
            >
              inicia sesión
            </button>{" "}
            o{" "}
            <Link href="/auth/olvide" style={{ color: "var(--cyan)" }}>
              recupera tu contraseña
            </Link>
            .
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

            <div className="auth-social">
              <button
                type="button"
                className="btn ghost"
                disabled={oauth !== null}
                onClick={() => social("google")}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                  <path
                    fill="#4285F4"
                    d="M23 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.17a5.27 5.27 0 0 1-2.29 3.46v2.87h3.7C21.74 18.8 23 15.8 23 12.27z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23.5c3.1 0 5.7-1.03 7.58-2.79l-3.7-2.87c-1.03.69-2.34 1.1-3.88 1.1-2.98 0-5.5-2.01-6.4-4.72H1.78v2.96A11.5 11.5 0 0 0 12 23.5z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.6 14.22a6.9 6.9 0 0 1 0-4.44V6.82H1.78a11.5 11.5 0 0 0 0 10.36l3.82-2.96z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.06c1.69 0 3.2.58 4.39 1.72l3.29-3.29A11.04 11.04 0 0 0 12 .5 11.5 11.5 0 0 0 1.78 6.82l3.82 2.96C6.5 7.07 9.02 5.06 12 5.06z"
                  />
                </svg>
                {oauth === "google" ? "UN MOMENTO…" : "CONTINUAR CON GOOGLE"}
              </button>
              <button
                type="button"
                className="btn ghost"
                disabled={oauth !== null}
                onClick={() => social("github")}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden
                >
                  <path d="M12 .5A11.5 11.5 0 0 0 8.36 22.9c.58.1.79-.25.79-.55v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.66.8.55A11.5 11.5 0 0 0 12 .5z" />
                </svg>
                {oauth === "github" ? "UN MOMENTO…" : "CONTINUAR CON GITHUB"}
              </button>
            </div>
            <div className="auth-or" aria-hidden>
              O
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
