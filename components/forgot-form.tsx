"use client";

import Link from "next/link";
import { useState, type SyntheticEvent } from "react";
import { authMessage } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: SyntheticEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/auth/confirm?next=/auth/restablecer`,
      });
      // Misma respuesta exista o no la cuenta; solo `over_request_rate_limit` (por IP) se muestra.
      // `over_email_send_rate_limit` depende del correo y delataría que existe: se trata como enviado.
      if (error?.code === "over_request_rate_limit")
        setError(authMessage(error));
      else setSent(true);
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
          <h2 className="neon-cyan">RECUPERAR ACCESO</h2>
        </div>

        {sent ? (
          <div className="auth-msg ok" role="status">
            <strong>REVISA TU CORREO</strong>
            Si existe una cuenta con {email}, te enviamos un enlace para crear
            una contraseña nueva.
          </div>
        ) : (
          <form onSubmit={submit}>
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
              {loading ? "UN MOMENTO…" : "ENVIAR ENLACE"}
            </button>
          </form>
        )}

        <div style={{ marginTop: 16, textAlign: "center", fontSize: 12 }}>
          <Link href="/auth" style={{ color: "var(--cyan)" }}>
            Volver a iniciar sesión
          </Link>
        </div>
      </div>
    </div>
  );
}
