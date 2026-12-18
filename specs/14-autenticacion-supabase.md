# SPEC 14 — Registro, login y autenticación con Supabase Auth

> **Estado:** Implementado
> **Depende de:** SPEC 04 (conexión a Supabase), SPEC 06 (leaderboard y nombre en `scores`)
> **Fecha:** 2026-12-13
> **Objetivo:** Sustituir la sesión simulada (nombre en `localStorage`) por cuentas reales de Supabase Auth con correo y contraseña, confirmación por correo, username único en `profiles`, recuperación de contraseña y refresco de sesión con `proxy.ts`, sin quitar el modo invitado.

---

## Contexto

Hoy `/auth` solo guarda un nombre en `localStorage` (`lib/session.tsx`, clave `av_user`): cualquiera puede escribir cualquier nombre y no hay contraseña, correo ni cuenta. `useSession()` expone `{ user, login, signOut }` y lo consumen `components/nav.tsx` y `components/game-player.tsx` (el nombre por defecto al guardar puntuación es `user?.name ?? "INVITADO"`). `lib/supabase/server.ts` ya usa `@supabase/ssr`, pero no hay `proxy.ts` que refresque la sesión.

El inicio de sesión con Google y GitHub **no entra aquí**: va en una spec posterior (SPEC 15) porque exige crear apps OAuth externas.

---

## Alcance

**Dentro:**

1. **Registro** en `/auth` (pestaña «CREAR CUENTA»): username, correo y contraseña. Se crea el usuario con `supabase.auth.signUp` y su fila en `profiles`.
2. **Confirmación de correo obligatoria.** Tras registrarse se muestra el aviso «Revisa tu correo»; no hay sesión hasta pulsar el enlace. El enlace llega a `app/auth/confirm/route.ts`, que valida el `code` (PKCE) con `exchangeCodeForSession` o el `token_hash` con `verifyOtp`, y redirige.
3. **Login** en `/auth` (pestaña «INICIAR SESIÓN») con **correo + contraseña** (`signInWithPassword`). Si el correo no está confirmado se avisa con un mensaje claro.
4. **Logout** desde el botón del `Nav` (escritorio) y el panel móvil (`signOut` de Supabase).
5. **Recuperar contraseña:** enlace «¿Olvidaste tu contraseña?» en el login → `/auth/olvide` (pide el correo, `resetPasswordForEmail`) → enlace del correo a `/auth/confirm` (vía `redirectTo`) → `/auth/restablecer` (nueva contraseña, `updateUser`).
6. **Tabla `profiles`** (ver «Modelo de datos») creada por un trigger al registrarse. El username es único sin distinguir mayúsculas, se fija al registrarse y no se edita.
7. **`proxy.ts`** (convención de Next 16, no `middleware.ts`) que refresca la sesión en cada petición y redirige `/auth` a `/` si ya hay sesión. Ninguna otra ruta exige login.
8. **Sesión real en cliente:** `lib/session.tsx` pasa a leer Supabase Auth y mantiene `{ user, signOut }` con `user: { name } | null`, donde `name` es el username del perfil. `Nav` y `game-player` no cambian de contrato.
9. **Modo invitado:** el botón «JUGAR COMO INVITADO» sigue y solo navega a `/` sin sesión. El invitado guarda puntuaciones como hoy (`scores` anónimo).
10. **Mensajes de error en español** para los fallos habituales (credenciales inválidas, correo ya registrado, username ocupado, contraseña corta, correo sin confirmar, enlace caducado).
11. **Documentación:** actualizar `CLAUDE.md` (fila `/auth`, sección Supabase y nota de `proxy.ts`) y el comentario de `lib/supabase/server.ts`.

**Fuera de alcance (para specs futuras):**

- Inicio de sesión con Google y GitHub (SPEC 15). Los botones sociales se **retiran** del formulario hasta entonces. ✅ Cumplido en la SPEC 15: los botones vuelven a `/auth`.
- Vincular `scores` a la cuenta (`user_id`) o restringir el guardado a usuarios registrados: `scores` y su RLS **no cambian**.
- Página de cuenta (`/cuenta`), cambiar username, correo o contraseña estando logueado, borrar cuenta, avatar.
- Rutas protegidas (el sitio entero sigue siendo público) y roles.
- Magic link, autenticación en dos pasos, límite de intentos propio, CAPTCHA.
- SMTP propio y plantillas de correo con diseño (se usa el SMTP por defecto de Supabase).
- Migrar nombres antiguos de `localStorage`: la clave `av_user` se ignora.

---

## Modelo de datos

**Tabla `public.profiles`** (migración con `apply_migration` del MCP `supabase`; no hay carpeta local de migraciones):

| Columna      | Tipo          | Reglas                                                                        |
| ------------ | ------------- | ----------------------------------------------------------------------------- |
| `id`         | `uuid`        | PK, `references auth.users(id) on delete cascade`                             |
| `username`   | `text`        | `not null`, `check (username ~ '^[A-Z0-9_]{3,10}$')`, índice único (`unique`) |
| `created_at` | `timestamptz` | `not null default now()`                                                      |

- **Username en mayúsculas** (`A–Z`, `0–9`, `_`, de 3 a 10 caracteres): coincide con el límite de `scores.name` (1–10) y con el estilo actual del ranking. El formulario lo pasa a mayúsculas antes de enviar; la unicidad insensible a mayúsculas sale gratis.
- **Trigger** `on_auth_user_created` (`after insert on auth.users`, función `security definer` con `set search_path = ''`) que inserta la fila en `profiles` leyendo `raw_user_meta_data->>'username'`. El username viaja en `options.data.username` de `signUp`.
- **RLS:** lectura pública (`select using (true)`, para comprobar disponibilidad y mostrar nombres); **sin** políticas de `insert`, `update` ni `delete` (solo el trigger escribe).
- **Disponibilidad:** antes de llamar a `signUp`, el cliente consulta `profiles` por `username`; si existe, avisa sin crear la cuenta. El trigger y el índice único siguen siendo la garantía ante carreras.

**Tipo en cliente** (`lib/session.tsx`): `User = { name: string }` se mantiene. Se elimina `login` del contexto y la clave `av_user`.

**Configuración en el panel de Supabase** (el MCP no la alcanza; se anota en el paso 1 y se verifica a mano):

- Authentication → Providers → Email: **Confirm email** activado; contraseña mínima de 8.
- Authentication → URL Configuration: **Site URL** y **Redirect URLs** con `http://localhost:3000/**` y la URL de producción.
- Plantillas de correo: Supabase **no permite editarlas sin SMTP propio**, así que se usan las de por defecto. Los enlaces llegan a `/auth/confirm` con `redirectTo` (recuperación) y `emailRedirectTo` (registro), y llevan un `code` PKCE. Con SMTP propio se podrían usar plantillas con `token_hash` (`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/`).

No hay variables de entorno nuevas.

---

## Plan de implementación

1. **Base de datos y panel.** Leer antes la guía de `proxy` y de Supabase SSR en `node_modules/next/dist/docs/`. Inspeccionar `list_tables` (por si ya existe `profiles`), aplicar la migración (tabla, índice, RLS, trigger) y ejecutar `get_advisors` de seguridad. Configurar a mano los ajustes de Auth del panel. El sitio sigue funcionando porque nada lo usa todavía.
2. **Ruta de confirmación.** Crear `app/auth/confirm/route.ts` (`GET`: `verifyOtp({ token_hash, type })`, redirige a `next` si es una ruta interna o a `/auth?error=enlace` si falla).
3. **`proxy.ts`.** Crear `proxy.ts` en la raíz con un helper de refresco de sesión (`@supabase/ssr`, `getClaims`), el `matcher` que excluye estáticos e imágenes, y la redirección de `/auth` a `/` con sesión. Actualizar el comentario de `lib/supabase/server.ts`. Ninguna ruta pública cambia de comportamiento.
4. **Sesión real.** Reescribir `lib/session.tsx`: cliente de `lib/supabase/client.ts`, carga inicial con `getUser`, suscripción a `onAuthStateChange`, lectura del `username` en `profiles`, `signOut` con `supabase.auth.signOut()`. Mantiene el primer render en `null` (igual que el servidor) para no romper la hidratación ni `cacheComponents`.
5. **Formulario de acceso.** Reescribir `components/auth-form.tsx`: registro (username, correo, contraseña, validación y comprobación de disponibilidad), login, aviso «Revisa tu correo», estados de carga y errores en español, enlace «¿Olvidaste tu contraseña?», botón de invitado y retirada de los botones sociales. Mantener las clases y el estilo actuales (`auth-card`, `field`, `btn`); si hace falta CSS nuevo, usar `/frontend-design`.
6. **Recuperar contraseña.** Crear `app/auth/olvide/page.tsx` y `app/auth/restablecer/page.tsx` con sus componentes de formulario, reutilizando el estilo de `auth-card`.
7. **Nav.** En `components/nav.tsx`, el panel móvil muestra «Cerrar sesión» cuando hay sesión (hoy enlaza a `/auth`, que con `proxy.ts` redirigiría a `/`). Escritorio sin cambios: el botón con el username cierra sesión.
8. **Cierre.** Actualizar `CLAUDE.md`, ejecutar `npm run lint` y `npm run build`, y verificar los flujos con Playwright MCP (capturas en `./playwright-sreenshots`).

---

## Criterios de aceptación

- [ ] La migración existe en el proyecto: `profiles` con RLS activada, lectura pública y sin políticas de escritura; `get_advisors` no reporta avisos de seguridad nuevos.
- [ ] Registrar un usuario nuevo crea la cuenta, una fila en `profiles` con el username en mayúsculas y muestra «Revisa tu correo»; no hay sesión hasta confirmar.
- [ ] Iniciar sesión con una cuenta sin confirmar muestra un mensaje de correo sin confirmar y no crea sesión.
- [ ] Abrir el enlace de confirmación crea la sesión y redirige a `/`; el `Nav` muestra el username.
- [ ] Un `token_hash` caducado o inválido redirige a `/auth?error=enlace` con un mensaje en español, sin sesión.
- [ ] Un username repetido (también con otras mayúsculas), con caracteres no válidos o de menos de 3 / más de 10 caracteres se rechaza antes de crear la cuenta; un correo ya registrado y una contraseña de menos de 8 caracteres también.
- [ ] Iniciar sesión con correo y contraseña correctos entra y redirige a `/`; con datos incorrectos muestra «Correo o contraseña incorrectos» sin revelar cuál falló.
- [ ] La sesión sobrevive a recargar la página y a cerrar y reabrir el navegador.
- [ ] «Cerrar sesión» (botón de escritorio y panel móvil) elimina la sesión y el `Nav` vuelve a «Iniciar Sesión».
- [ ] Con sesión iniciada, abrir `/auth` redirige a `/`; sin sesión, `/auth` se ve.
- [ ] Recuperar contraseña: `/auth/olvide` envía el correo (misma respuesta exista o no la cuenta), el enlace lleva a `/auth/restablecer`, la nueva contraseña permite entrar y la antigua deja de valer.
- [ ] «JUGAR COMO INVITADO» entra sin sesión y el reproductor guarda puntuaciones con el nombre «INVITADO» o el escrito, como antes.
- [ ] Con sesión, el reproductor propone el username como nombre al guardar y el top 10 lo muestra tras guardar.
- [ ] Ninguna ruta pública (`/`, `/juegos`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/salon`, `/acerca`) cambia de comportamiento ni exige sesión.
- [ ] No quedan referencias a `av_user`, a `login` del contexto ni a los botones de Google/GitHub (`grep` en `lib/`, `components/` y `app/`).
- [ ] La puntuación de Lighthouse móvil de `/` y `/juegos/asteroids/jugar` no baja de 90 (SPEC 13).
- [ ] `npm run lint` y `npm run build` pasan, sin variables de entorno nuevas.

---

## Decisiones

- **Sí:** correo + contraseña con Supabase Auth. **No:** seguir con la sesión simulada ni crear un sistema propio de contraseñas.
- **Sí:** dividir en dos specs: esta sin OAuth y la SPEC 15 con Google/GitHub. **No:** meter OAuth aquí, porque depende de apps externas y callbacks que no se pueden verificar desde el repositorio. Los botones sociales se retiran en vez de dejarlos inertes.
- **Sí:** confirmación de correo obligatoria con enlace `token_hash` a `/auth/confirm`. **No:** entrada directa sin confirmar. Coste aceptado: depende del SMTP por defecto de Supabase, con límite bajo de correos por hora.
- **Sí:** login con correo; username solo para mostrar. **No:** login por username, que exigiría una función propia para resolver el correo.
- **Sí:** tabla `profiles` con username único en mayúsculas `^[A-Z0-9_]{3,10}$`, creada por trigger. **No:** guardar el username solo en `user_metadata` (no se puede garantizar su unicidad ni consultar).
- **Sí:** `scores` sin cambios; las puntuaciones siguen anónimas y el invitado puede guardar. **No:** `user_id` en `scores` ni exigir cuenta. Consecuencia aceptada: un invitado puede escribir el username de otra persona al guardar, igual que hoy con cualquier nombre. Se resolverá en una spec de antitrampas.
- **Sí:** `proxy.ts` solo refresca sesión y redirige `/auth`. **No:** proteger rutas; no hay ninguna que lo necesite.
- **Sí:** `useSession` conserva `{ user, signOut }`, con `user.name` = username. **No:** tocar `game-player.tsx` ni mantener ambas sesiones a la vez.
- **Sí:** llamadas a Supabase desde el cliente con el cliente de `@supabase/ssr` ya instalado. **No:** server actions para el formulario ni dependencias nuevas.
- **Sí:** el username no se edita. **No:** pantalla de cuenta, porque cambiarlo afecta a la unicidad y al historial del ranking.
- **Sí:** plantillas de correo por defecto con `redirectTo`/`emailRedirectTo` y canje del `code` PKCE en `/auth/confirm`. **No:** plantillas propias, porque exigen SMTP propio. Consecuencia aceptada: el enlace solo funciona en el mismo navegador que lo pidió.

---

## Riesgos

| Riesgo                                                                                      | Mitigación                                                                                                                                                |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El límite de correos del SMTP por defecto de Supabase corta el registro durante las pruebas | Probar con pocas cuentas; si se agota, esperar o usar el panel para confirmar el usuario de prueba.                                                       |
| Los ajustes del panel (Confirm email, URLs, plantillas) no se pueden aplicar por MCP        | Paso 1 los lista; el criterio de confirmación falla si están mal, así que se detecta al verificar.                                                        |
| Error de plantilla: el enlace del correo no apunta a `/auth/confirm`                        | Copiar las URLs exactas de «Modelo de datos»; probar el enlace real o `verifyOtp` con un token de prueba.                                                 |
| El trigger falla y bloquea el registro con «Database error saving new user»                 | Comprobar disponibilidad antes de `signUp`, mapear el error genérico a «No se pudo crear la cuenta» y probar carreras.                                    |
| `proxy.ts` rompe el `cacheComponents` o la precarga de rutas                                | Leer la guía local de `proxy`, excluir estáticos en el `matcher` y volver a medir Lighthouse (SPEC 13).                                                   |
| Desajuste de hidratación al leer la sesión en cliente                                       | Primer render en `null` y carga tras montar, como hace hoy `SessionProvider`.                                                                             |
| Enumeración de cuentas por el mensaje de error o por `/auth/olvide`                         | Mensaje único de credenciales incorrectas y misma respuesta en recuperación exista o no el correo. El username sí es público (lectura de `profiles`).     |
| Un invitado se hace pasar por un usuario registrado en el ranking                           | Aceptado y documentado; queda para una spec de antitrampas.                                                                                               |
| El `code` PKCE solo se canjea en el mismo navegador que pidió el correo                     | Documentado con un comentario `shortcut:`; se resuelve con SMTP propio y plantillas `token_hash`. Si falla, `/auth?error=enlace` invita a iniciar sesión. |

---

## Lo que **no** está en esta spec

- Google y GitHub (SPEC 15).
- Puntuaciones ligadas a la cuenta, perfil público, historial por jugador.
- Página `/cuenta`, edición o borrado de cuenta.
- SMTP propio, plantillas de correo con diseño, 2FA, CAPTCHA.

Cada uno, si llega, va en su propia spec.
