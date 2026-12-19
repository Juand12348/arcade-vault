# SPEC 16 — Medidas de seguridad básicas

> **Estado:** Implementado
> **Depende de:** SPEC 04 (conexión a Supabase), SPEC 14 (autenticación), SPEC 15 (Google y GitHub)
> **Fecha:** 2026-12-19
> **Objetivo:** Cubrir el checklist de `references/security/checklist.md`: RLS verificada, contraseñas de al menos 8 caracteres y no filtradas, límite de registros por IP, headers de seguridad y warnings de Supabase atendidos.

---

## Contexto

Estado comprobado el 2026-12-19 en el proyecto remoto y en el repo:

- RLS **ya está activa** en `games`, `scores` y `profiles`. Políticas: lectura pública en las tres e inserción pública solo en `scores`.
- El formulario de registro y el de restablecer ya exigen 8 caracteres en cliente.
- `next.config.ts` no define headers.
- El Security Advisor reporta 3 warnings: `anon_security_definer_function_executable` y `authenticated_security_definer_function_executable` (ambos sobre `public.rls_auto_enable()`) y `auth_leaked_password_protection`.

---

## Alcance

**Dentro:**

1. **RLS:** verificar que sigue activa en `games`, `scores` y `profiles` con las políticas actuales. No se cambian.
2. **Warnings de `rls_auto_enable()`:** revocar `execute` a `public`, `anon` y `authenticated`. La función se conserva.
3. **Longitud mínima de contraseña:** comprobar en el panel que el mínimo es 8 y que la API rechaza 7 caracteres.
4. **Contraseñas filtradas:** chequeo propio en cliente contra HaveIBeenPwned (k-anonymity) al registrarse y al restablecer.
5. **Límite de registros por IP:** hook «Before User Created» de Supabase, 5 cuentas nuevas por IP y hora, para correo, Google y GitHub.
6. **Headers de seguridad** en `next.config.ts` para todas las rutas.
7. **Documentación:** actualizar `CLAUDE.md` (sección Supabase y configuración) y marcar el checklist.

**Fuera de alcance:**

- Content-Security-Policy.
- CAPTCHA.
- Antitrampas y límite de inserciones en `scores`; `scores` y su RLS no cambian.
- Activar la protección de contraseñas filtradas de Supabase (requiere plan Pro).
- Límites propios para login, recuperación o el formulario de contacto.

---

## Modelo de datos

Migración con `apply_migration` del MCP `supabase` (no hay carpeta local de migraciones).

**Tabla `public.signup_attempts`**

| Columna      | Tipo          | Reglas                             |
| ------------ | ------------- | ---------------------------------- |
| `id`         | `bigint`      | PK, `generated always as identity` |
| `ip`         | `inet`        | `not null`                         |
| `created_at` | `timestamptz` | `not null default now()`           |

- Índice en `(ip, created_at)`.
- RLS activada, `revoke all` a `anon` y `authenticated`. `grant select, insert, delete` y políticas solo para `supabase_auth_admin`.

**Función `public.hook_before_user_created(event jsonb) returns jsonb`**

- `language plpgsql`, sin `security definer`, `set search_path = ''`.
- `grant execute` solo a `supabase_auth_admin`; `revoke execute` a `public`, `anon` y `authenticated`.
- Lee `event->'metadata'->>'ip_address'`. Toma `pg_advisory_xact_lock` por IP para evitar carreras.
- Borra las filas con más de 24 horas.
- Si la IP tiene 5 o más filas en la última hora, devuelve `{"error": {"http_code": 429, "message": "signup_rate_limit"}}`.
- Si no, inserta una fila y devuelve `{}`.

**Guarda IPs:** dato personal mínimo, se borra a las 24 horas (en el siguiente registro).

**Módulo `lib/pwned-password.ts`**

- `isPwnedPassword(password: string): Promise<boolean>`.
- SHA-1 con `crypto.subtle`; envía solo los 5 primeros caracteres del hash a `https://api.pwnedpasswords.com/range/<prefijo>` con el header `Add-Padding: true`.
- Devuelve `true` si el sufijo aparece con un contador mayor que 0 (las entradas de relleno traen 0).
- Si la petición falla, tarda más de 3 s (`AbortSignal.timeout`) o no hay `crypto.subtle`, devuelve `false`.

**Headers** (`source: '/(.*)'`)

| Header                      | Valor                                      |
| --------------------------- | ------------------------------------------ |
| `X-Content-Type-Options`    | `nosniff`                                  |
| `X-Frame-Options`           | `DENY`                                     |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`          |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains`      |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()` |

No hay variables de entorno ni dependencias nuevas.

---

## Plan de implementación

1. **Headers.** Leer la guía de `headers` en `node_modules/next/dist/docs/` y añadirlos en `next.config.ts` sin tocar el resto de la config. Verificar con `curl -I` sobre `npm run build && npm start`.
2. **Contraseñas filtradas.** Crear `lib/pwned-password.ts` y llamarlo en `components/auth-form.tsx` (`signUp`) y `components/reset-form.tsx` antes de enviar, con el mensaje «Esa contraseña aparece en filtraciones conocidas. Elige otra.». No se llama al iniciar sesión. Comprobar la función con un script de aserciones: `password123` da `true`, una cadena aleatoria larga da `false` y un fallo de red da `false`.
3. **Warnings de base de datos.** Revisar la definición de `rls_auto_enable()` y quién la usa, y aplicar la migración con el `revoke`. Comprobar que una tabla creada dentro de una transacción con `rollback` sigue recibiendo RLS.
4. **Hook de registro.** Leer la guía del hook (`search_docs`), aplicar la migración de tabla y función, y probarla con SQL dentro de una transacción con `rollback` (5 permitidos, 6º rechazado, otra IP permitida, filas antiguas borradas).
5. **Mensaje del límite.** En `lib/auth-errors.ts`, traducir el error del hook a «Demasiados registros desde tu red. Inténtalo de nuevo en una hora.».
6. **Panel de Supabase** (manual, lo hace el usuario; el MCP no lo alcanza):
   - Authentication → Hooks → «Before User Created» → Postgres → `public.hook_before_user_created`.
   - Authentication → Providers → Email: longitud mínima de contraseña 8.
   - Authentication → Rate Limits: revisar los valores actuales.
7. **Cierre.** Ejecutar `get_advisors` de seguridad, `npm run lint` y `npm run build`; verificar registro y restablecimiento con Playwright MCP; actualizar `CLAUDE.md` y el checklist.

---

## Criterios de aceptación

- [x] `games`, `scores`, `profiles` y `signup_attempts` tienen RLS activada.
- [x] `get_advisors` de seguridad solo reporta `auth_leaked_password_protection`.
- [x] Llamar a `signUp` directamente contra la API con 7 caracteres es rechazado.
- [x] Registrarse o restablecer con `password123` muestra el mensaje de contraseña filtrada y no llama a Supabase Auth.
- [x] Con `api.pwnedpasswords.com` bloqueado, el registro con una contraseña válida funciona.
- [x] La pestaña de red muestra que a HaveIBeenPwned solo se envían 5 caracteres del hash.
- [x] El 6º registro en una hora desde la misma IP se rechaza y en `/auth` se ve el mensaje del límite en español.
- [x] Ese rechazo también ocurre llamando a la API de Auth sin pasar por la app.
- [x] Un registro nuevo con Google o GitHub cuenta para el límite; iniciar sesión con una cuenta existente, por cualquier método, no.
- [x] `anon` y `authenticated` no pueden leer `signup_attempts` ni ejecutar el hook.
- [x] Las respuestas de `/`, `/juegos/asteroids/jugar` y `/auth` incluyen los 5 headers con los valores de la tabla.
- [x] Registro, login, login social, guardado de puntuación y los juegos siguen funcionando.
- [x] Lighthouse móvil de `/` y `/juegos/asteroids/jugar` no baja de 90 (SPEC 13).
- [x] `npm run lint` y `npm run build` pasan.

---

## Decisiones

- **Sí:** hook «Before User Created» en Postgres. **No:** server action de Next (se salta llamando a la API y no cubre OAuth) ni CAPTCHA (exige Cloudflare y cambios en los formularios).
- **Sí:** 5 cuentas por IP y hora. **No:** 3 por hora (molesta en redes compartidas) ni 10 por día.
- **Sí:** chequeo de filtradas en cliente, porque el de Supabase requiere Pro. Coste aceptado: se puede saltar llamando a la API y el warning sigue apareciendo.
- **Sí:** si HaveIBeenPwned falla, se deja pasar. **No:** bloquear el registro por la caída de un tercero.
- **Sí:** cinco headers sin CSP. **No:** CSP ahora, porque con Next 16 y `cacheComponents` exige pruebas propias.
- **Sí:** revocar permisos de `rls_auto_enable()`. **No:** borrarla.
- **Sí:** mantener la inserción anónima en `scores`. **No:** frenar spam aquí; va con antitrampas.

---

## Riesgos

| Riesgo                                                                         | Mitigación                                                                                          |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Un fallo en el hook bloquea todos los registros                                | Probar en SQL antes de activarlo; se desactiva desde el panel.                                      |
| La IP que recibe el hook no es la del usuario (proxy) y el límite es global    | Tras activarlo, revisar la IP guardada en `signup_attempts` con un registro de correo y otro OAuth. |
| Varias personas tras la misma IP alcanzan el límite                            | Margen de 5 y ventana de una hora.                                                                  |
| En registro social el rechazo llega como `/auth?error=oauth`, mensaje genérico | Aceptado.                                                                                           |
| El error del hook llega al cliente con un formato distinto al esperado         | Comprobar la respuesta real en el paso 5 antes de mapearla.                                         |
| `crypto.subtle` no existe en `http://` con IP de red local                     | El chequeo se omite en ese caso; en `localhost` y HTTPS funciona.                                   |
| HSTS con `includeSubDomains` obliga HTTPS en todos los subdominios del host    | Confirmar antes del despliegue que ningún subdominio sirve solo HTTP.                               |
| Las pruebas agotan el límite de correos del SMTP por defecto                   | Probar el límite de IP con las pruebas SQL y pocas cuentas reales.                                  |
