# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Arcade Vault: plataforma para jugar online y competir por la mayor cantidad de puntos. Tiene cinco juegos reales (Asteroids, Tetris, Arkanoid, Snake y Frogger) con leaderboard en Supabase.

## Comandos

- `npm run dev` — servidor de desarrollo
- `npm run build` / `npm start` — build y servidor de producción
- `npm run lint` — ESLint (flat config en `eslint.config.mjs`)
- No hay framework de tests configurado: se verifica con lint, build y Playwright MCP (capturas en `./playwright-sreenshots`, ignorada por git).

## Next.js no es el que conoces

`AGENTS.md` advierte que esta versión (Next 16.4, React 19.3) tiene cambios incompatibles con lo que conoces. Antes de escribir código, lee la guía relevante en `node_modules/next/dist/docs/` (`01-app`, `02-pages`, `03-architecture`, `04-community`) y respeta los avisos de deprecación.

## Flujo de trabajo: Spec Driven Design

- Specs numeradas en `specs/NN-slug.md` (en español); de la 01 a la 10 son la historia del proyecto.
- Se redactan con `/spec` y se implementan con `/spec-impl` (skills de `Klerith/fernando-skills`, instaladas en `~/.claude/skills/`).
- `specs/.spec-config.yml`: `AutoCreateBranch: true` (rama `spec-NN-slug`), `AutoCommitSteps: false`.

## Skills

- Usa siempre `/frontend-design` para diseñar la interfaz de usuario.
- `/integrar-juego` (`.claude/skills/integrar-juego/`): porta o crea un juego, lo integra en el reproductor y lo conecta al leaderboard. Úsala para cualquier juego nuevo.
- `/spec` y `/spec-impl`: ver el flujo de arriba.
- `/spec-impl-game` (`.claude/skills/spec-impl-game/`): igual que `/spec-impl` para specs de juegos (también `specs/game-jam/`); al terminar lanza `@skin-designer` y después `@mobile-porter`, en ese orden.

## Agentes

- `@game-planner` (`.claude/agents/game-planner.md`): planifica y decide qué juego nuevo encaja en la plataforma; no implementa. Úsalo para sugerir, evaluar, aceptar o descartar juegos, antes de `/integrar-juego`.
- Su memoria es `references/game-suggestions-todo.md` (Pendientes, Aceptados, Implementados, Descartados). No borres entradas: solo cambian de sección.

- `@game-jam` (`.claude/agents/game-jam.md`): recibe un tema, diseña un juego arcade nuevo y escribe al menos dos specs en `specs/game-jam/<id>/`, fuera de la numeración `NN-slug`. No implementa.

- `@skin-designer` (`.claude/agents/skin-designer.md`): recibe uno o varios `id` y los trabaja de uno en uno; solo en esos juegos revisa que tengan las skins `clasico` (default), `neon` y `retro`, e implementa las que falten. Registra los juegos con skins en `references/game-with-themes.md`. Úsalo después de `/integrar-juego`.

- `@mobile-porter` (`.claude/agents/mobile-porter.md`): recibe uno o varios `id` y los trabaja de uno en uno; revisa que el reproductor se vea y se juegue bien en móvil (vertical y horizontal) según `specs/11-controles-tactiles.md` (mando en `PADS`, ratón → `pointermove`, layout compacto con `svh`) e implementa lo que falte. Sin navegador: lo visual se comprueba a mano. Úsalo después de `/integrar-juego`.

- `@game-performance` (`.claude/agents/game-performance.md`): recibe uno o varios `id` y los trabaja de uno en uno; revisa el rendimiento del reproductor según `specs/13-rendimiento-lighthouse.md`, implementa lo que falte y mide con Lighthouse móvil. Úsalo después de `/integrar-juego`.

- `@security-auditor` (`.claude/agents/security-auditor.md`): audita la base de datos Supabase y la app contra las SPEC 14–16; solo informa, no cambia nada. Deja el informe en `references/security/audits/` y actualiza `references/security/checklist.md`. Úsalo tras cada spec que toque BD, auth, rutas o server actions, y antes de desplegar.

## Hooks y MCP

- Hook `PostToolUse` en `Write|Edit` (`.claude/hooks/format-lint.mjs`): Prettier en el archivo tocado y `eslint --fix` en JS/TS. Los errores de ESLint vuelven como contexto.
- MCP `supabase` (`.mcp.json`): migraciones y consultas **solo contra el proyecto de desarrollo**. No hay Supabase CLI.
- Producción es otro proyecto Supabase, fuera del alcance de Claude: no pidas ni guardes sus credenciales. El usuario ejecuta allí el SQL a mano (`supabase/produccion/README.md`).
- Cada migración que apliques en dev se guarda con el mismo SQL en `supabase/migrations/<version>_<nombre>.sql`.

## Funcionalidades

| Ruta                 | Qué hace                                                                                                                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                  | Home. Sus cifras y rankings son datos de ejemplo (`lib/home-data.ts`)                                                                                                                                                               |
| `/juegos`            | Biblioteca con portada y mejor puntuación real                                                                                                                                                                                      |
| `/juegos/[id]`       | Detalle: mejor global, partidas guardadas y top 10                                                                                                                                                                                  |
| `/juegos/[id]/jugar` | Reproductor: HUD, pausa, FIN, guardar puntuación y top 10                                                                                                                                                                           |
| `/salon`             | Salón de la Fama: una pestaña por fila de `games` (`?juego=<id>`)                                                                                                                                                                   |
| `/acerca`            | Información y formulario de contacto (server action con Resend y honeypot)                                                                                                                                                          |
| `/auth`              | Registro y login con Supabase Auth (correo + contraseña, o Google y GitHub por OAuth; confirmación por correo, username en `profiles`). Subrutas `/auth/confirm`, `/auth/olvide`, `/auth/restablecer`. Jugar exige sesión (SPEC 18) |

## Arquitectura de juegos

- Catálogo: `lib/games.ts` (`GAMES`). Rutas, tarjetas, Home y detalle salen de ahí.
- Motor: `lib/<id>/engine.ts`, `create<Juego>(canvas, callbacks)` → `{ pause, resume, restart, end, destroy }`. Sin globals de módulo ni `document`; quita listeners y `requestAnimationFrame` en `destroy()`; `dt` con tope de 50 ms.
- Pantalla: `components/<id>-screen.tsx`, monta el motor y traduce las props `paused`, `runId` y `endSignal`.
- Registro: mapa `SCREENS` en `components/game-player.tsx`. El HUD muestra vidas, nivel y líneas solo si el juego los emite.
- Portada en `public/covers/<id>.png`; assets del juego en `public/<id>/`.
- Cada juego necesita además su fila en `public.games` (mismo `id`).

## Juegos implementados

El detalle de cada juego (controles, canvas, HUD, puntuación y origen) está en `references\implemented-games.md`. Léelo antes de tocar un juego y actualízalo al añadir o cambiar uno.

## Supabase

- Tablas `games` (`id`, `title`) y `scores` (`game_id`, `name` de 1–10 caracteres, `score` entre 0 y 10000000). RLS: lectura pública e inserción en `scores` solo con sesión; sin `update` ni `delete`.
- Lecturas en servidor: `lib/supabase/scores.ts` (`getLeaderboard`, `getGameStats`, `getGames`). En cliente: `fetch-leaderboard.ts` y `submit-score.ts`.
- Tabla `profiles` (`id` → `auth.users`, `username` único `^[A-Z0-9_]{3,10}$`), creada por el trigger `on_auth_user_created`; lectura pública y sin escritura desde cliente. `scores` no está ligada a la cuenta (sin `user_id`).
- `proxy.ts` (raíz, helper en `lib/supabase/proxy.ts`) refresca la sesión y redirige `/auth` a `/` si ya hay sesión y `/juegos/[id]/jugar` a `/auth?next=…` si no la hay; ninguna otra ruta exige login. `lib/session.tsx` expone `{ user, signOut }` leyendo Supabase Auth.
- OAuth (Google y GitHub): `signInWithOAuth` desde `components/auth-form.tsx` con retorno por `/auth/confirm` (mismo `code` PKCE); si el proveedor devuelve `error`, redirige a `/auth?error=oauth`. `handle_new_user()` genera el username (mayúsculas, `A-Z0-9_`, máx. 10, `JUGADOR` si queda corto, sufijo numérico si choca) cuando el proveedor no es `email`. Los secretos de los proveedores viven en el panel de Supabase. Vinculación automática por correo verificado.
- Avatar en el `Nav`: sale de `user_metadata.avatar_url`/`picture` (Google, GitHub) vía `lib/session.tsx`; sin foto (correo) se muestra la inicial del username.
- Ajustes de Auth en el panel (no por MCP): Confirm email activado, contraseña mínima de 8, Site URL y Redirect URLs, y plantillas apuntando a `/auth/confirm?token_hash=...&type=email|recovery`.
- Contraseñas filtradas: `lib/pwned-password.ts` consulta HaveIBeenPwned (k-anonymity) en el registro y al restablecer. Solo en cliente (la protección de Supabase requiere Pro, así que su warning sigue); si la consulta falla, deja pasar.
- Límite de registros: 5 cuentas por IP y hora con el hook `public.hook_before_user_created` (tabla `signup_attempts`, solo `supabase_auth_admin`). Se activa en el panel (Authentication → Hooks → Before User Created).
- Sin enumeración de cuentas (SPEC 17): el registro con correo ya existente muestra la misma pantalla «REVISA TU CORREO»; el login unifica `invalid_credentials` y `email_not_confirmed` en un solo mensaje (`lib/auth-errors.ts`, única fuente de mensajes); `forgot-form` solo muestra error con `over_request_rate_limit`. La API de Auth llamada directamente sigue distinguiendo los casos (aceptado). El username sigue siendo comprobable (`profiles` es pública).
- `/auth/confirm` valida `next` con `safeNext` (`lib/safe-next.ts`): `new URL` + mismo origen + sin `\`; si no, `/`. Si el origen detrás de un proxy no coincide, comparar con `NEXT_PUBLIC_SITE_URL`.
- Riesgos aceptados (SPEC 17): sin protección propia de fuerza bruta en el login (solo los límites por defecto de Supabase, sin CAPTCHA); HaveIBeenPwned, el formato del username y el mínimo de 8 se validan en cliente (el servidor impone el mínimo del panel y la constraint `profiles_username_check`).
- `rls_auto_enable()` (event trigger `ensure_rls`) activa RLS en cada tabla nueva de `public`; `anon` y `authenticated` no pueden ejecutarla.
- No hay antitrampas: un usuario registrado puede escribir el nombre de otra persona al guardar.

## Variables de entorno

Ver `.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `SUPABASE_DB_PASSWORD`. Las claves secretas nunca llevan el prefijo `NEXT_PUBLIC_`.

## Referencias

`references/` (excluida de Prettier): `implemented-games.md` (documentación de los juegos), `game-suggestions-todo.md` (to-do de `@game-planner`), `started-games/` (juegos originales), `source-assets/` y `templates/` (maquetas de diseño).

## Arquitectura / configuración no obvia

- App Router en `app/`. Alias `@/*` apunta a la raíz del repo.
- `next.config.ts` define los headers de seguridad (sin CSP) para todas las rutas.
- `next.config.ts` activa `cacheComponents: true`, `partialPrefetching: true` y `experimental.agentFeedback`. `cacheComponents` cambia el modelo de caché/renderizado: consulta la documentación local antes de usar fetch, datos dinámicos o `use cache`.
- Tailwind CSS v4 se procesa vía `@tailwindcss/turbopack` mediante una regla de Turbopack en `next.config.ts` (no hay `postcss.config`); los tokens de tema están en `app/globals.css` con `@theme inline`.
- Se usan los tipos globales de props de Next (`LayoutProps<"/">`, `PageProps<"/salon">`), sin importarlos.
