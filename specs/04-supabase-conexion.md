# SPEC 04 — Conexión de Supabase en la aplicación Next.js

> **Estado:** Implementado
> **Depende de:** SPEC 03 (reutiliza `.env.example` y la convención de variables de entorno)
> **Fecha:** 2026-11-30
> **Objetivo:** Dejar la app Next.js conectada a un proyecto de Supabase mediante clientes de servidor y de navegador configurados, sin crear tablas ni cambiar ninguna pantalla.

---

## Por qué existe esta spec

Hoy la sesión (`lib/session.tsx`) y las puntuaciones (`lib/scores.ts`) viven en `localStorage`. Antes de migrarlas hace falta la infraestructura de conexión. Esta spec es solo ese cimiento: dependencias, variables de entorno y clientes listos para usar. Autenticación, tablas y puntuaciones van en specs posteriores.

## Alcance

**Dentro:**

- Instalar `@supabase/supabase-js` y `@supabase/ssr`.
- Variables de entorno `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env` (local, ya ignorado por git) y documentadas vacías en `.env.example`.
- Cliente de navegador: `lib/supabase/client.ts`.
- Cliente de servidor (Server Components, Server Actions, Route Handlers): `lib/supabase/server.ts`, basado en `cookies()` de `next/headers`.
- Verificación de conexión (humo) contra el proyecto real, sin tablas.

**Fuera de alcance (para specs futuras):**

- Crear tablas, migraciones, políticas RLS, triggers o `supabase/migrations`.
- Supabase Auth: login, registro, cierre de sesión, reemplazo de `SessionProvider` y de `AuthForm`.
- `proxy.ts` para refrescar la sesión por cookies (solo tiene sentido con Auth).
- Migrar puntuaciones, Salón de la Fama o el formulario de contacto a Supabase.
- Tipos generados (`generate_typescript_types`): sin tablas no hay nada que tipar.
- Supabase CLI y entorno local con Docker.
- Clave `service_role` o cualquier secreto de servidor de Supabase.
- Tests automatizados (el proyecto no tiene framework de tests).

## Modelo de datos

No introduce datos nuevos: no se crean tablas ni estructuras persistentes.

Interfaz pública nueva:

```ts
// lib/supabase/client.ts
export function createClient(): SupabaseClient; // createBrowserClient

// lib/supabase/server.ts
export async function createClient(): Promise<SupabaseClient>; // createServerClient + cookies()
```

Variables de entorno (ambas son seguras para el navegador; la publishable key solo da acceso según RLS):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

`SUPABASE_DB_PASSWORD` ya existe en `.env.example`; no se usa en esta spec y nunca debe llevar `NEXT_PUBLIC_`.

## Plan de implementación

Cada paso deja la app compilando.

1. Leer en `node_modules/next/dist/docs/` lo relativo a variables de entorno, `cookies()` y `cacheComponents` (ver `CLAUDE.md`), y la guía de Supabase SSR para Next.js (`search_docs` del MCP de Supabase).
2. Instalar dependencias: `npm install @supabase/supabase-js @supabase/ssr`.
3. Obtener la URL y la publishable key del proyecto (MCP `get_project_url` y `get_publishable_keys`), guardarlas en `.env` y añadir las dos variables vacías a `.env.example` con un comentario.
4. Crear `lib/supabase/client.ts` con `createBrowserClient`.
5. Crear `lib/supabase/server.ts` con `createServerClient` y el adaptador de cookies (`getAll` / `setAll`; `setAll` tolera el error en Server Components, donde no se pueden escribir cookies).
6. Verificar la conexión con una comprobación temporal (Server Component o script no commiteado) que llame a `supabase.auth.getSession()` con ambos clientes y confirme que no devuelve error; eliminarla al terminar.
7. Pasada final: `npm run lint`, `npm run build` y `grep` para confirmar que no hay claves en el código fuente.

## Criterios de aceptación

- [x] `package.json` incluye `@supabase/supabase-js` y `@supabase/ssr`.
- [x] `.env.example` lista `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sin valores.
- [x] `.env` contiene ambos valores y `git status` no lo muestra como archivo a commitear.
- [x] Existen `lib/supabase/client.ts` y `lib/supabase/server.ts`, cada uno exporta `createClient`.
- [x] La comprobación de humo con el cliente de servidor termina sin error (`error === null`) contra el proyecto real.
- [x] La comprobación de humo con el cliente de navegador termina sin error en la consola del navegador.
- [x] `npm run lint` termina sin errores.
- [x] `npm run build` termina sin errores y genera las mismas rutas que antes.
- [x] `grep` de `service_role`, `sb_secret` y del valor de `SUPABASE_DB_PASSWORD` en `app/`, `components/` y `lib/` no devuelve resultados.
- [x] No se modificó ninguna pantalla ni `lib/session.tsx` / `lib/scores.ts`; la app se comporta igual que antes.
- [x] No se creó ninguna tabla, migración ni carpeta `supabase/`.

## Decisiones tomadas y descartadas

- **Sí:** solo la conexión. El usuario pidió explícitamente no crear tablas y limitarse al plan de integración.
- **Sí:** `@supabase/ssr` más `supabase-js`. Es el paquete oficial para App Router y gestiona las cookies que Auth necesitará después.
- **No:** `supabase-js` solo. Obligaría a rehacer los clientes cuando llegue Auth.
- **Sí:** nombre `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Es el nombre actual de la clave pública del proyecto; la `anon` clásica queda como alternativa si el proyecto solo tiene esa.
- **Sí:** dos clientes separados en `lib/supabase/`. Mantiene la frontera servidor/cliente explícita, en línea con la separación de la SPEC 03 (secretos solo en servidor).
- **No:** `proxy.ts` ahora. Refresca tokens de sesión; sin Auth no hace nada y añade superficie.
- **No:** Supabase CLI ni entorno local. El proyecto remoto ya existe y la spec no maneja esquema.
- **Sí:** comprobación de humo temporal en lugar de código permanente de prueba. El proyecto no tiene framework de tests y esta spec no debe dejar rutas de depuración.
- **Pendiente de confirmar al revisar:** estas decisiones técnicas (librería y nombres de variables) las propuse yo; el usuario no las eligió explícitamente.

## Riesgos

| Riesgo                                                                                              | Mitigación                                                                                                                                 |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Confundir la publishable key con una clave secreta, o exponer `service_role` / la contraseña de BD. | Solo se usan variables `NEXT_PUBLIC_` de la publishable key; criterio de aceptación con `grep` de secretos; `.env` está en `.gitignore`.   |
| `cookies()` es dinámico y choca con `cacheComponents: true` si se usa fuera de `Suspense`.          | Consultar la documentación local en el paso 1; `createClient()` de servidor solo se invoca desde código dinámico, nunca a nivel de módulo. |
| Sin RLS ni tablas, no hay forma de validar permisos aún.                                            | Fuera de alcance; la publishable key sin tablas no expone datos. Las políticas RLS se definen en la spec que cree tablas.                  |
| La publishable key o la URL no existen en el proyecto o están mal copiadas.                         | El paso 6 falla de forma visible; las claves se obtienen por MCP, no a mano.                                                               |
| Next 16.4 cambia APIs respecto a los ejemplos de Supabase (p. ej. `middleware` → `proxy`).          | Leer la guía local primero; solo se usa `cookies()` asíncrono.                                                                             |

## Qué **no** está en esta spec

- Tablas, migraciones, RLS y triggers.
- Autenticación con Supabase y reemplazo de la sesión simulada.
- Migrar puntuaciones, Salón de la Fama o contacto.
- `proxy.ts` y refresco de sesión.
- Tipos generados de la base de datos.
- Supabase CLI / entorno local.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propia spec.
