# Pasar a producción

Todo lo de producción lo haces tú en los paneles. Claude solo tiene acceso a dev.

Se migra: esquema, permisos, funciones, triggers y los 5 juegos. No se migran puntuaciones ni usuarios.

## 0. Antes de empezar

- [ ] La SPEC 18 (solo usuarios registrados juegan) está en `main`. La base de producción rechaza las puntuaciones anónimas.

## 1. Aislar producción

- [ ] Borra `SUPABASE_DB_PASSWORD_PROD` de `.env`, cambia esa contraseña en prod (Database → Settings) y guárdala en un gestor de contraseñas.
- [ ] No cambies el `project_ref` de `.mcp.json`: limita el MCP a dev.
- [ ] Recomendado: pon prod en **otra organización** de Supabase, no autorizada en el MCP. El `project_ref` es un ajuste de la URL; la autorización se concede por organización.
- [ ] En este equipo no hagas `supabase login` ni `vercel env pull` de producción, ni abras el panel de prod en un navegador controlado por Claude.

## 2. Base de datos

- [ ] Confirma en el panel que estás en el proyecto de **producción** y que está vacío.
- [ ] SQL Editor → pega y ejecuta [`01-esquema.sql`](01-esquema.sql). Si algo falla, no se aplica nada. Si el editor avisa de operaciones destructivas, es por el `drop event trigger if exists` y los `revoke`.
- [ ] Ejecuta [`02-verificar.sql`](02-verificar.sql): todas las filas con `ok = true` (las que fallen salen arriba).
- [ ] Advisors → Security: como mucho, el aviso de contraseñas filtradas (igual que en dev).

## 3. Vercel (primer despliegue)

- [ ] Importa el repo con `main` como rama de producción y define las variables **antes** de desplegar:

| Variable                               | Production | Preview y Development |
| -------------------------------------- | ---------- | --------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | prod       | dev                   |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | prod       | dev                   |
| `RESEND_API_KEY`, `CONTACT_TO_EMAIL`   | sí         | opcional              |

- [ ] No subas contraseñas de base de datos ni la secret key: la app no las usa.
- [ ] Apunta la URL pública (`https://<app>.vercel.app`); la necesitas en el paso 4.

Las variables `NEXT_PUBLIC_*` se fijan durante el build: si las cambias, vuelve a desplegar. Tu `.env` local sigue apuntando a dev.

## 4. Auth (no viaja con el SQL)

Abre los paneles de dev y prod y copia los ajustes.

- [ ] Email: **Confirm email** activado, contraseña mínima de **8**, **Secure password change** igual que en dev.
- [ ] Anonymous sign-ins **desactivado**.
- [ ] Authentication → Hooks → Before User Created → Postgres → `public.hook_before_user_created`.
- [ ] URL Configuration: Site URL `https://<app>.vercel.app`; Redirect URLs solo `https://<app>.vercel.app/**`, sin localhost.
- [ ] GitHub: crea una OAuth App **nueva** con callback `https://<ref-prod>.supabase.co/auth/v1/callback`.
- [ ] Google: crea un cliente OAuth **nuevo** con ese callback y publica la pantalla de consentimiento (en modo prueba solo entran los usuarios de prueba).
- [ ] Pega Client ID y Secret en Authentication → Providers de prod.

Para probar el login en una preview, añade su URL a las Redirect URLs de **dev**.

## 5. Comprobar en la URL de producción

- [ ] `/juegos` y `/salon` muestran los 5 juegos con rankings vacíos.
- [ ] Sin sesión, `/juegos/asteroids/jugar` lleva a `/auth`.
- [ ] Login con Google y con GitHub: vuelve al juego elegido y crea una fila en `profiles`.
- [ ] Terminas una partida, guardas y aparece en el top 10. Esa fila está en prod y no en dev.
- [ ] `/acerca` envía el correo de contacto.

Si algo falla antes de tener usuarios, borra el proyecto de prod y repite: dev no se toca.

## Límite conocido: correo

Sin SMTP propio, Supabase solo envía correos a miembros de tu equipo. En producción, los demás no podrán registrarse por correo ni recuperar la contraseña; entrarán con Google o GitHub. El formulario sigue visible y mostrará un error.

Cuando tengas dominio: verifícalo en Resend, configura el SMTP en Auth, cambia las plantillas a `/auth/confirm?token_hash=...&type=email|recovery` y sustituye el remitente `onboarding@resend.dev` en `app/acerca/actions.ts`.

## Cambios futuros de base de datos

1. Claude aplica la migración en dev y guarda el mismo SQL en `supabase/migrations/<version>_<nombre>.sql`.
2. Revisas el archivo en el PR y lo pegas en el SQL Editor de prod.
3. Lo que **añade** va antes del despliegue; lo que **quita o restringe**, después.
4. Antes de un cambio destructivo, haz copia de los datos de prod.

Un juego nuevo es un caso de esto: su fila en `public.games` también necesita migración.
