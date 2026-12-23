# SPEC 17 — Corrección de la seguridad de la autenticación

> **Estado:** Implementado
> **Depende de:** SPEC 14 (autenticación), SPEC 15 (Google y GitHub), SPEC 16 (medidas de seguridad)
> **Fecha:** 2026-12-23
> **Objetivo:** Cerrar la redirección abierta de `/auth/confirm` y la enumeración de correos en registro y login, y dejar verificados o documentados el resto de hallazgos de la revisión de seguridad de la autenticación.

---

## Contexto

Revisión del 2026-12-23 sobre `auth-form`, `forgot-form`, `reset-form`, `app/auth/confirm/route.ts`, `proxy.ts`, `lib/session.tsx`, `lib/pwned-password.ts`, `lib/auth-errors.ts` y las funciones y políticas de Supabase. Sin críticos. Coincide en parte con la auditoría `references/security/audits/2026-12-19.md` (M1 y B1), que sigue abierta en el checklist.

| #   | Gravedad | Hallazgo                                                                                                                                                            |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Media    | `next=/%09/evil.com` pasa la regex de `app/auth/confirm/route.ts:15`; el navegador elimina el tabulador y lo resuelve como `//evil.com`.                            |
| 2   | Media    | El registro responde «Ese correo ya está registrado» y el login distingue `email_not_confirmed` de `invalid_credentials`: se puede saber qué correos tienen cuenta. |
| 3   | Baja     | HaveIBeenPwned, el formato del usuario y la longitud mínima solo se validan en cliente.                                                                             |
| 4   | Baja     | No hay protección de fuerza bruta en el login más allá de los límites por defecto de Supabase.                                                                      |
| 5   | Baja     | La política de `signup_attempts` es `ALL` con `true`; no se había comprobado a qué roles aplica.                                                                    |

La auditoría del 2026-12-19 ya comprobó que `anon` y `authenticated` no leen ni escriben `signup_attempts` y no ejecutan el hook (puntos 3 y 6). El hallazgo 5 se vuelve a verificar con SQL antes de dar nada por bueno.

---

## Alcance

**Dentro:**

1. **Redirección abierta.** Validar `next` en `/auth/confirm` resolviéndolo con `new URL(next, origin)`: solo se acepta si empieza por `/`, no contiene `\` y el origen resultante es el propio. Se redirige a la ruta ya normalizada (`pathname + search + hash`).
2. **Registro sin enumeración.** Con correo ya registrado (`identities` vacío o error `email_exists`/`user_already_exists`) se muestra la misma pantalla «REVISA TU CORREO» que en un alta nueva.
3. **Login sin enumeración.** `invalid_credentials` y `email_not_confirmed` muestran un único mensaje: «Correo o contraseña incorrectos, o el correo aún no está confirmado.».
4. **Recuperar contraseña.** En `forgot-form` solo se muestra error con `over_request_rate_limit`; `over_email_send_rate_limit` se trata como enviado (B1 de la auditoría).
5. **Validaciones en cliente.** Comprobar en el panel que el mínimo de contraseña es 8 y que la constraint `profiles_username_check` rechaza un usuario inválido enviado directo a la API. No se cambia código.
6. **Fuerza bruta.** Documentar como riesgo aceptado; sin CAPTCHA.
7. **`signup_attempts`.** Consultar roles de la política y grants de la tabla. Si `anon` o `authenticated` tienen acceso, migración que restrinja la política a `supabase_auth_admin`.
8. **Documentación.** Actualizar `CLAUDE.md` y `references/security/checklist.md` (marcar M1 y B1), y dejar un informe nuevo con `@security-auditor`.

**Fuera de alcance:**

- CAPTCHA (Turnstile/hCaptcha) y límites propios de intentos de login.
- Validación en servidor de HaveIBeenPwned (requiere plan Pro o un endpoint propio).
- B2 (`scores`), B3 (cabeceras anticaché de `@supabase/ssr`), B4 (límite en contacto) y B5 (privilegios sobrantes) de la auditoría anterior: van en otra spec.
- Hacer indistinguible la respuesta de la API de Auth. Quien llame a la API directamente sigue pudiendo distinguir los casos; esta spec solo cierra lo que muestra la app.
- Cambiar el flujo de confirmación de correo o de OAuth.

---

## Modelo de datos

No introduce datos nuevos. Solo en el caso condicional del paso 6 del plan (el hallazgo 5 resulta cierto) se aplica una migración con `apply_migration` que sustituye la política de `signup_attempts` por una limitada `to supabase_auth_admin` y revoca los grants de `anon` y `authenticated`.

**Archivos que cambian**

| Archivo                                         | Cambio                                                                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `app/auth/confirm/route.ts`                     | Validación de `next` con `new URL` y redirección a la ruta normalizada.                                                  |
| `components/auth-form.tsx`                      | Correo ya registrado → pantalla `sent`; sin mensaje «ya está registrado».                                                |
| `lib/auth-errors.ts`                            | Mensaje único para `invalid_credentials` y `email_not_confirmed`; `email_exists` y `user_already_exists` salen del mapa. |
| `components/forgot-form.tsx`                    | Error solo con `over_request_rate_limit`.                                                                                |
| `CLAUDE.md`, `references/security/checklist.md` | Documentación.                                                                                                           |

---

## Plan de implementación

1. **Redirección abierta.** Leer la guía de `redirect` en `node_modules/next/dist/docs/`. En `route.ts`, sustituir la regex por una función `safeNext(next, origin)` y usarla en las dos ramas de redirección. Comprobar con un script de aserciones: `/`, `/auth/restablecer?x=1` pasan; `//evil.com`, `/\evil.com`, `/%09/evil.com` (con tabulador real), `/\n/evil.com`, `https://evil.com` y `evil` caen a `/`.
2. **Mensajes de login.** En `lib/auth-errors.ts`, unificar `invalid_credentials` y `email_not_confirmed` y quitar `email_exists` y `user_already_exists`.
3. **Registro.** En `auth-form.tsx`, quitar el `setError("Ese correo ya está registrado.")` y llamar a `setSent(true)` cuando `identities` venga vacío. Si `signUp` devuelve `email_exists`/`user_already_exists`, hacer lo mismo. Ajustar el texto de la pantalla `sent` para que sea válido en ambos casos («Si el correo es válido, te enviamos un enlace…»).
4. **Recuperar contraseña.** En `forgot-form.tsx`, restringir el error a `over_request_rate_limit`.
5. **Verificaciones sin código.**
   - En SQL (`execute_sql`): `select * from pg_policies where tablename='signup_attempts'` (columna `roles`) y `has_table_privilege` de `anon`/`authenticated` sobre la tabla y la secuencia.
   - API de Auth directa: `signUp` con contraseña de 7 caracteres es rechazado; `signUp` con `username` inválido falla por `profiles_username_check`.
   - Panel (manual, lo hace el usuario): mínimo de contraseña 8 y «Secure password change».
6. **Migración condicional.** Solo si el paso 5 demuestra acceso de `anon` o `authenticated` a `signup_attempts`.
7. **Cierre.** `npm run lint` y `npm run build`; probar con Playwright MCP registro con correo nuevo y repetido, login con credenciales malas y con correo sin confirmar, recuperar contraseña y un enlace `/auth/confirm?next=...` con un `next` malicioso (debe terminar en `/`). Actualizar `CLAUDE.md` y el checklist, y lanzar `@security-auditor`.

---

## Criterios de aceptación

- [x] `/auth/confirm?...&next=/%09/evil.com`, `//evil.com`, `/\evil.com` y `https://evil.com` terminan en `/` y nunca fuera del origen.
- [x] `next=/auth/restablecer` sigue funcionando en la recuperación de contraseña.
- [x] Registrar un correo ya existente muestra la misma pantalla que un alta nueva y no contiene «ya está registrado».
- [x] El login con contraseña incorrecta y con correo sin confirmar muestra el mismo mensaje.
- [x] `forgot-form` muestra el mismo resultado para un correo con cuenta y otro sin ella, salvo `over_request_rate_limit`.
- [x] Una consulta SQL confirma que `anon` y `authenticated` no tienen privilegios sobre `signup_attempts` ni la política aplica a sus roles; si no, la migración los corrige.
- [x] La API de Auth rechaza una contraseña de 7 caracteres y un `username` inválido.
- [x] El riesgo de fuerza bruta y el chequeo solo en cliente quedan escritos como aceptados en `CLAUDE.md`.
- [x] El checklist marca M1 y B1; el informe nuevo de `@security-auditor` no reporta M1 ni B1.
- [x] Registro, login, OAuth, recuperación y guardado de puntuación siguen funcionando.
- [x] `npm run lint` y `npm run build` pasan.

---

## Decisiones

- **Sí:** mensaje genérico en registro y login. **No:** mantener los mensajes específicos; la comodidad no compensa regalar la lista de cuentas.
- **Sí:** validar `next` con `new URL` y comparar origen. **No:** parchear la regex con una lista de caracteres de control; el parser de URLs es el que decide lo que hace el navegador.
- **Sí:** documentar la fuerza bruta como riesgo aceptado. **No:** CAPTCHA ahora; exige Cloudflare y cambios en todos los formularios (ya descartado en la SPEC 16).
- **Sí:** verificar los hallazgos 3 y 5 y corregir solo si falla. **No:** migrar a ciegas; la auditoría del 2026-12-19 ya los daba por buenos.
- **Sí:** aceptar que la API directa sigue distinguiendo cuentas. **No:** intentar ocultarlo con un proxy propio del registro.
- **Sí:** dejar B2–B5 para otra spec. **No:** mezclar permisos de `scores` y límite de contacto con la autenticación.

---

## Riesgos

| Riesgo                                                                                 | Mitigación                                                                                                        |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Quien ya tiene cuenta y «se registra» otra vez no ve ningún aviso y puede confundirse  | El texto de la pantalla `sent` incluye «Si ya tienes cuenta, inicia sesión o recupera tu contraseña» con enlaces. |
| Un usuario sin confirmar no sabe por qué falla el login                                | El mensaje único menciona la confirmación del correo.                                                             |
| `request.nextUrl.origin` no coincide con el dominio público detrás de un proxy         | Probar en el despliegue; si difiere, comparar contra el host de `NEXT_PUBLIC_SITE_URL`.                           |
| El username sigue siendo comprobable en el registro (`profiles` es de lectura pública) | Aceptado: los nombres ya se ven en los rankings.                                                                  |
| Cambios de texto rompen mensajes que Playwright o el usuario esperan                   | Actualizar `lib/auth-errors.ts` como única fuente de mensajes.                                                    |
