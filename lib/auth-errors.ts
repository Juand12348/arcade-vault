/** `/auth?error=oauth`: el usuario canceló o el proveedor devolvió un error. */
export const OAUTH_ERROR =
  "No se pudo iniciar sesión con Google/GitHub. Inténtalo de nuevo.";

/** Traduce los errores de Supabase Auth a mensajes en español. */
export function authMessage(error: {
  code?: string;
  message?: string;
}): string {
  // Hook `hook_before_user_created`: se mira el mensaje porque el `code` lo decide Auth.
  if (error.message?.includes("signup_rate_limit"))
    return "Demasiados registros desde tu red. Inténtalo de nuevo en una hora.";

  switch (error.code) {
    case "invalid_credentials":
      return "Correo o contraseña incorrectos.";
    case "email_not_confirmed":
      return "Tu correo aún no está confirmado. Revisa tu bandeja de entrada.";
    case "user_already_exists":
    case "email_exists":
      return "Ese correo ya está registrado.";
    case "weak_password":
      return "La contraseña debe tener al menos 8 caracteres.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
    case "otp_expired":
      return "El enlace ha caducado o no es válido.";
    case "same_password":
      return "La nueva contraseña debe ser distinta de la anterior.";
    case "unexpected_failure": // el trigger de `profiles` falló
    case "database_error":
      return "No se pudo crear la cuenta.";
    default:
      return /database error/i.test(error.message ?? "")
        ? "No se pudo crear la cuenta."
        : "Algo salió mal. Inténtalo de nuevo.";
  }
}
