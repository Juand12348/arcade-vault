# SPEC 15 — Inicio de sesión con Google y GitHub

> **Estado:** Aprobado
> **Depende de:** SPEC 14 (autenticación con Supabase), SPEC 04 (conexión a Supabase)
> **Fecha:** 2026-12-18
> **Objetivo:** Permitir entrar y registrarse en `/auth` con Google o GitHub mediante Supabase Auth, reutilizando `/auth/confirm` y `profiles`, con el username generado automáticamente para las cuentas nuevas.

---

## Contexto

La SPEC 14 dejó el acceso con correo y contraseña y retiró los botones sociales (su «Fuera de alcance» apuntaba a esta spec). Ya está hecho el trabajo externo: los providers **Google** y **GitHub** están configurados en el panel de Supabase (Authentication → Providers) con sus apps OAuth.

Piezas que ya existen y se reutilizan:

- `app/auth/confirm/route.ts` canjea el `code` PKCE con `exchangeCodeForSession` y redirige a `next` (solo rutas internas); si falla, a `/auth?error=enlace`. El retorno de OAuth usa exactamente ese `code`, así que **no hace falta una ruta nueva**.
- `proxy.ts` refresca la sesión y redirige `/auth` a `/` si ya hay sesión.
- `lib/session.tsx` lee `profiles.username` por `id`; no distingue cómo se inició sesión.
- Las Redirect URLs del panel ya incluyen `http://localhost:3000/**` y la de producción (SPEC 14).

**Problema que resuelve esta spec:** el trigger `handle_new_user` inserta `new.raw_user_meta_data->>'username'` en `profiles.username` (`not null`, `check ^[A-Z0-9_]{3,10}$`). Un usuario de Google o GitHub no trae ese dato, así que el trigger fallaría y el registro devolvería «Database error saving new user». Hay que generar el username en la base de datos.

---

## Alcance

**Dentro:**

1. **Botones «Continuar con Google» y «Continuar con GitHub»** en `components/auth-form.tsx`, encima del formulario y visibles en las dos pestañas (login y registro), con un separador «O». Llaman a `supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/auth/confirm?next=/` } })`.
2. **Retorno OAuth por `/auth/confirm`** sin ruta nueva. Se distingue el fallo de OAuth (el usuario cancela o el proveedor devuelve `error`) del enlace de correo caducado, con un mensaje propio en español en `/auth`.
3. **Username generado en el trigger.** Migración que reemplaza `public.handle_new_user()` para que, cuando el registro **no** sea por correo, derive un username válido y único (ver «Modelo de datos»). El registro por correo no cambia.
4. **Vinculación automática de identidades:** si el correo (verificado por el proveedor) ya tiene cuenta, Supabase enlaza la identidad a esa cuenta; mismo perfil, mismo username. Comportamiento por defecto de Supabase, solo se verifica.
5. **Estados de carga y error** en los botones sociales (deshabilitados mientras redirigen, error si `signInWithOAuth` falla), con mensajes en español.
6. **Documentación:** actualizar `CLAUDE.md` (fila `/auth`, sección Supabase) y marcar como cumplido el punto «Google y GitHub» de la SPEC 14.

**Fuera de alcance (para specs futuras):**

- Vincular o desvincular identidades estando logueado (`linkIdentity`, `unlinkIdentity`) y cualquier página `/cuenta`.
- Avatar o foto del proveedor: no se guarda ni se muestra; el `Nav` sigue mostrando solo el username.
- Más proveedores (Discord, Apple, etc.).
- Cambiar el username (sigue sin poder editarse, como en la SPEC 14).
- Pantalla «Elige tu usuario» tras el primer login social.
- Tests e2e con OAuth real en Playwright (exigen credenciales y 2FA de terceros).
- Vincular `scores` a la cuenta; `scores` y su RLS **no cambian**.
- Cambios en `proxy.ts`, `lib/session.tsx` y `game-player.tsx`: no deberían hacer falta.

---

## Modelo de datos

No hay tablas ni columnas nuevas. Cambia solo la función del trigger (migración con `apply_migration` del MCP `supabase`; no hay carpeta local de migraciones).

**`public.handle_new_user()`** (sigue siendo `security definer`, `set search_path = ''`; el trigger `on_auth_user_created` no se toca):

- Si `new.raw_app_meta_data->>'provider' = 'email'` → comportamiento actual: usa `raw_user_meta_data->>'username'` tal cual. Si choca o no cumple el `check`, falla como hoy (el formulario ya comprueba disponibilidad antes).
- Si el proveedor es otro (`google`, `github`) → genera el username:
  1. **Base:** primer valor no vacío de `user_name`, `preferred_username`, `full_name`, `name` (de `raw_user_meta_data`) y, si no hay, la parte local del correo.
  2. **Normalizar:** pasar a mayúsculas, eliminar todo lo que no sea `A–Z`, `0–9` o `_`, y cortar a 10 caracteres.
  3. **Mínimo:** si quedan menos de 3 caracteres, usar `JUGADOR`.
  4. **Unicidad:** si ya existe, recortar la base y añadir un sufijo numérico aleatorio de 2–3 dígitos, reintentando hasta que sea libre (con un tope de intentos; si se agota, error claro en lugar de bucle infinito). El resultado siempre cumple `^[A-Z0-9_]{3,10}$`.

Ejemplos esperados: GitHub `juan-dev` → `JUANDEV`; Google «María López» → `MARALPEZ`; nombre vacío → `JUGADOR`; segundo `JUANDEV` → `JUANDEV482`.

**Configuración en el panel de Supabase** (ya hecha por el usuario; se verifica, no se cambia):

- Providers Google y GitHub activados con Client ID y Secret.
- Las apps OAuth de Google y GitHub tienen como callback la URL de Supabase `https://<proyecto>.supabase.co/auth/v1/callback`.
- URL Configuration: Site URL y Redirect URLs de la SPEC 14 (`/auth/confirm` cae dentro de `http://localhost:3000/**` y de la URL de producción).
- «Allow manual linking» no se necesita; el enlace automático por correo verificado es el comportamiento por defecto.

No hay variables de entorno nuevas: los secretos de los proveedores viven en Supabase, no en el repo.

---

## Plan de implementación

1. **Base de datos.** Leer la guía de Supabase Auth con OAuth (`search_docs`) y ejecutar `get_advisors` antes. Aplicar la migración que reemplaza `handle_new_user()` según «Modelo de datos». Probar la función con inserciones simuladas en `auth.users` dentro de una transacción con `rollback` (correo con username, GitHub, Google, nombre vacío, colisión) y ejecutar `get_advisors` de seguridad después. El sitio sigue funcionando: el registro por correo no cambia.
2. **Mensajes de error.** En `lib/auth-errors.ts` y `components/auth-form.tsx`, añadir el mensaje de fallo OAuth («No se pudo iniciar sesión con Google/GitHub. Inténtalo de nuevo») y diferenciarlo del de enlace caducado: `/auth/confirm` redirige a `/auth?error=oauth` cuando la URL trae `error` o `error_description` del proveedor, y a `/auth?error=enlace` en el resto de fallos.
3. **Botones sociales.** En `components/auth-form.tsx`, añadir los dos botones con icono (SVG propio, sin dependencias nuevas), separador «O» y estado de carga. Mantener `auth-card`, `field` y `btn`; si hace falta CSS nuevo en `app/globals.css`, diseñarlo con `/frontend-design`. Que se vean bien en móvil. Los botones no aparecen en el estado «Revisa tu correo».
4. **Verificación en navegador.** Con Playwright MCP: los botones redirigen a la pantalla de autorización de Google y de GitHub (comprobar la URL de destino, sin introducir credenciales); `/auth?error=oauth` y `/auth?error=enlace` muestran su mensaje; capturas en `./playwright-sreenshots`.
5. **Prueba manual con cuentas reales** (la hace el usuario): entrar con Google, con GitHub y con un correo ya registrado por contraseña; comprobar username, `Nav` y guardado de puntuación.
6. **Cierre.** Actualizar `CLAUDE.md` y la SPEC 14, ejecutar `npm run lint` y `npm run build`, y medir Lighthouse móvil de `/` y `/auth`.

---

## Criterios de aceptación

- [ ] La migración está aplicada: `handle_new_user()` genera username para proveedores distintos de `email`; `get_advisors` no reporta avisos de seguridad nuevos.
- [ ] Las pruebas SQL (con `rollback`) producen usernames que cumplen `^[A-Z0-9_]{3,10}$` en los casos: login de GitHub, nombre de Google con tildes y espacios, nombre vacío (`JUGADOR`) y colisión (sufijo numérico). No queda ningún usuario de prueba en `auth.users` ni en `profiles`.
- [ ] El registro por correo y contraseña sigue funcionando igual: crea `profiles` con el username elegido y rechaza uno repetido.
- [ ] `/auth` muestra «Continuar con Google» y «Continuar con GitHub» en las pestañas de login y de registro, y no en el aviso «Revisa tu correo».
- [ ] Pulsar cada botón navega a la pantalla de autorización del proveedor correspondiente y el botón queda deshabilitado mientras tanto.
- [ ] Un login social nuevo crea la cuenta, una fila en `profiles` con username generado válido, inicia sesión y redirige a `/`; el `Nav` muestra ese username.
- [ ] Un login social con un correo que ya tiene cuenta de contraseña entra en la **misma** cuenta (mismo `profiles.id` y username) y no crea un perfil duplicado.
- [ ] La sesión social sobrevive a recargar la página, y «Cerrar sesión» (escritorio y móvil) la elimina.
- [ ] Con sesión iniciada, `/auth` redirige a `/`; con el reproductor, se propone el username como nombre al guardar y el top 10 lo muestra.
- [ ] Cancelar en la pantalla del proveedor o un error del proveedor lleva a `/auth?error=oauth` con un mensaje en español, sin sesión; un enlace de correo caducado sigue mostrando el mensaje de `/auth?error=enlace`.
- [ ] `/auth/confirm` no admite redirecciones abiertas: `next` sigue limitado a rutas internas.
- [ ] «JUGAR COMO INVITADO» y las rutas públicas (`/`, `/juegos`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/salon`, `/acerca`) no cambian de comportamiento.
- [ ] No hay secretos de OAuth en el repo ni variables de entorno nuevas (`grep` de `client_secret` y similares).
- [ ] La puntuación de Lighthouse móvil de `/` y `/juegos/asteroids/jugar` no baja de 90 (SPEC 13).
- [ ] `npm run lint` y `npm run build` pasan.

---

## Decisiones

- **Sí:** username generado en el trigger para cuentas sociales, a partir del nombre del proveedor. **No:** pantalla «Elige tu usuario» ni username editable. Entra directo y se mantiene la regla de la SPEC 14 de que no se edita; coste aceptado: el nombre generado puede no ser el que la persona habría elegido.
- **Sí:** generar en SQL, en el mismo trigger que ya crea el perfil. **No:** crear el perfil desde el cliente o desde `/auth/confirm`, porque abriría una ventana con usuario sin perfil y el trigger seguiría fallando.
- **Sí:** el camino de correo conserva el username que eligió la persona (falla si choca). **No:** generar también para correo; ahí el formulario ya valida disponibilidad.
- **Sí:** vinculación automática por correo verificado (comportamiento por defecto de Supabase). **No:** cuentas separadas ni rechazo con mensaje. Riesgo aceptado: depende de que Google y GitHub devuelvan correo verificado, y de que el proveedor no permita correos sin verificar.
- **Sí:** reutilizar `/auth/confirm` para el retorno OAuth. **No:** crear `/auth/callback`; el `code` PKCE es el mismo y la ruta ya valida `next`.
- **Sí:** botones en ambas pestañas de `/auth`. **No:** solo en login; el flujo es idéntico y quien se registra por primera vez también los espera.
- **Sí:** `signInWithOAuth` desde el cliente, sin dependencias nuevas. **No:** server actions ni librerías de terceros.
- **Sí:** verificar con Playwright solo hasta la redirección al proveedor, y el resto a mano. **No:** automatizar el login real con credenciales de terceros.
- **Sí:** solo Google y GitHub, sin avatar ni gestión de identidades. **No:** ampliar el alcance; cada extra va en su propia spec.

---

## Riesgos

| Riesgo                                                                                          | Mitigación                                                                                                                                                |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El trigger falla y bloquea el registro social con «Database error saving new user»              | Probar todos los casos en SQL con `rollback` antes de abrir el login real; tope de reintentos con error claro; mapear el error genérico en el formulario. |
| Un fallo en el trigger rompe también el registro por correo                                     | Mantener la rama `email` idéntica a la actual y probarla en la misma batería.                                                                             |
| Callback del proveedor mal configurado (`redirect_uri_mismatch` en Google, 404 en GitHub)       | Verificar la URL de callback de Supabase en ambas apps OAuth y las Redirect URLs del panel; se detecta en la prueba manual del paso 5.                    |
| Enlace automático por correo permite secuestro si un proveedor devuelve un correo no verificado | Google y GitHub solo envían correos verificados a Supabase; no añadir proveedores sin revisar este punto.                                                 |
| Username generado ofensivo o que suplanta a otra persona en el ranking                          | Aceptado: derivado del nombre público del proveedor; la suplantación por invitados ya está documentada para una spec de antitrampas.                      |
| El usuario de GitHub tiene el correo privado y no llega `email`                                 | Comprobar que el provider pide el scope `user:email`; si no llega correo, mostrar el error OAuth en lugar de dejar la cuenta a medias.                    |
| Cancelar o error del proveedor deja al usuario en una pantalla sin explicación                  | Ruta `/auth?error=oauth` con mensaje propio (paso 2).                                                                                                     |
| Los botones empeoran el rendimiento o el diseño móvil de `/auth`                                | SVG en línea, sin imágenes ni librerías; revisar en móvil y medir Lighthouse (SPEC 13).                                                                   |

---

## Lo que **no** está en esta spec

- Gestión de identidades vinculadas, `/cuenta`, avatar, cambio de username.
- Proveedores adicionales.
- Puntuaciones ligadas a la cuenta y antitrampas.
- SMTP propio, plantillas de correo, 2FA, CAPTCHA.

Cada uno, si llega, va en su propia spec.
