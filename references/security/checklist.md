## Checklist de seguridad básico

  - [x] RLS: Row Level Security habilitado en ambas tablas: `games` y `scores`
  - [ ] Minimum password length — mínimo 8 caracteres
  - [x] Leaked password protection — (el warning 4)
  - [ ] Max signup rate — limitar signups por IP (anti-bot)
  - [x] Headers de seguridad en Next.js
  
  Ej:

```ts
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

// En la config de Next.js:
headers: async () => [
  { source: '/(.*)', headers: securityHeaders }
]
```

## Por el ladod e Supabase:

- [x] TODO: vayan al panel de warnings y errores de Supabase

## Puntos auditados (ver `audits/`)

- [x] RLS y políticas en las cuatro tablas de `public`
- [x] Permisos de `signup_attempts`, el hook y `rls_auto_enable`
- [x] `security definer` con `search_path`, triggers y constraints
- [x] Pruebas de rol como `anon` y `authenticated`
- [x] Sin secretos en el repo
- [x] `/auth/confirm` sin redirección abierta (M1) — `lib/safe-next.ts`, SPEC 17
- [x] No revelar si un correo existe (B1) — registro, login y recuperación, SPEC 17
- [x] `signup_attempts`: secuencia sin privilegios para `anon` y `authenticated` (SPEC 17)
- [ ] `scores`: `anon` solo inserta `game_id`, `name` y `score` (B2)
- [ ] Cabeceras anticaché de `@supabase/ssr` en `proxy.ts` (B3)
- [ ] Límite de envíos en contacto (B4)
- [ ] Privilegios mínimos en `public` (B5)
- [x] Sesión con `getClaims`, validación en server actions y sin XSS
- [x] `npm audit --omit=dev` sin vulnerabilidades
- [ ] Panel (a mano): Confirm email, contraseña mínima de 8, hook «Before User Created», Redirect URLs, anonymous sign-ins desactivado, Secure password change
