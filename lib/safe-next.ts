// Devuelve una ruta interna segura para redirigir; cualquier otra cosa cae a "/".
// El parser de URLs decide qué hace el navegador (quita tabuladores y saltos de línea: `/%09/evil.com` → `//evil.com`).
export function safeNext(next: string, origin: string): string {
  if (!next.startsWith("/") || next.includes("\\")) return "/";
  try {
    const url = new URL(next, origin);
    if (url.origin !== origin) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
