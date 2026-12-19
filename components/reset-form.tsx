"use client";

import { useRouter } from "next/navigation";
import { useState, type SyntheticEvent } from "react";
import { authMessage } from "@/lib/auth-errors";
import { isPwnedPassword, PWNED_MESSAGE } from "@/lib/pwned-password";
import { createClient } from "@/lib/supabase/client";

export function ResetForm() {
  const router = useRouter();
  const [pass, setPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: SyntheticEvent) => {
    e.preventDefault();
    setError(null);
    if (pass.length < 8)
      return setError("La contraseña debe tener al menos 8 caracteres.");
    setLoading(true);
    try {
      if (await isPwnedPassword(pass)) return setError(PWNED_MESSAGE);
      const { error } = await createClient().auth.updateUser({
        password: pass,
      });
      if (error) {
        // Sin sesión de recuperación (se abrió la página sin pasar por el enlace del correo).
        setError(
          error.code === "session_not_found" || error.status === 401
            ? "El enlace ha caducado o no es válido."
            : authMessage(error),
        );
        return;
      }
      router.push("/");
      router.refresh();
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
          <h2 className="neon-cyan">NUEVA CONTRASEÑA</h2>
        </div>

        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="av-pass">Contraseña nueva</label>
            <input
              id="av-pass"
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
              minLength={8}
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
            {loading ? "UN MOMENTO…" : "GUARDAR Y ENTRAR"}
          </button>
        </form>
      </div>
    </div>
  );
}
