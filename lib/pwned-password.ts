/**
 * Consulta HaveIBeenPwned por k-anonymity: solo salen los 5 primeros caracteres
 * del SHA-1. Ante cualquier fallo devuelve false: un tercero caído no bloquea el registro.
 */
export async function isPwnedPassword(password: string): Promise<boolean> {
  try {
    // crypto.subtle no existe en http:// fuera de localhost: cae en el catch.
    const digest = await crypto.subtle.digest(
      "SHA-1",
      new TextEncoder().encode(password),
    );
    const hash = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    )
      .join("")
      .toUpperCase();
    const res = await fetch(
      `https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`,
      {
        headers: { "Add-Padding": "true" },
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!res.ok) return false;
    const suffix = hash.slice(5);
    // Cada línea es SUFIJO:CONTADOR; las de relleno traen contador 0.
    return (await res.text()).split("\n").some((line) => {
      const [s, count] = line.split(":");
      return s === suffix && Number(count) > 0;
    });
  } catch {
    return false;
  }
}

export const PWNED_MESSAGE =
  "Esa contraseña aparece en filtraciones conocidas. Elige otra.";
