# SPEC 06 — Tabla de juegos y leaderboard en Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 04 (clientes `lib/supabase/client.ts` y `server.ts`), SPEC 05 (Asteroids como único juego real)
> **Fecha:** 2026-11-30
> **Objetivo:** Crear en Supabase las tablas `games` y `scores` para que Asteroids guarde sus puntuaciones allí y el Salón de la Fama (`/salon`) muestre el ranking real de cada juego.

---

## Por qué existe esta spec

Hoy el Salón de la Fama muestra datos inventados (`seededScores`) y las puntuaciones reales de Asteroids solo viven en `localStorage` (`av_scores`), donde nadie más las ve. La SPEC 04 dejó la conexión lista sin tablas; esta es la primera spec que crea esquema. Se hace con una tabla `games` de referencia y una única `scores` con `game_id`, de modo que cada juego tiene su propio ranking y añadir un juego es insertar una fila, no crear una tabla.

## Alcance

**Dentro:**

- Migración en Supabase (aplicada con el MCP `apply_migration`) que crea:
  - `games`: referencias de los juegos reales. Solo se siembra la fila `asteroids`.
  - `scores`: una fila por puntuación guardada, con clave foránea a `games`.
- RLS activado en ambas tablas: lectura pública de `games` y `scores`; inserción pública (rol `anon`) solo en `scores`, con validaciones; sin `update` ni `delete` para clientes.
- `lib/supabase/scores.ts` con:
  - `submitScore` (cliente de navegador): inserta una puntuación.
  - `getLeaderboard` (cliente de servidor): lee el top de un juego.
  - `getGames` (cliente de servidor): lee los juegos que tienen ranking.
- Guardado: en `components/game-player.tsx`, el botón GUARDAR PUNTUACIÓN de Asteroids llama a `submitScore` y muestra estado de guardando, éxito y error (con reintento).
- `/salon`: lee de Supabase las pestañas desde `games` y el top 10 del juego elegido desde `scores`. Se eliminan los datos falsos y el bloque "TU MEJOR MARCA".
- Estados explícitos en `/salon`: cargando, ranking vacío y error de conexión con reintento. Sin datos falsos de relleno.
- El podio y la tabla se adaptan a tener menos de 3 filas.

**Fuera de alcance (para specs futuras):**

- Supabase Auth, `user_id` en las puntuaciones y el bloque "TU MEJOR MARCA" (vuelve con la spec de Auth).
- Sembrar los otros 7 juegos en `games`; los simulados no guardan en Supabase y mantienen el comportamiento actual.
- Mover el catálogo visual (`lib/games.ts`: portadas, descripciones, categorías) a la base de datos. `games` solo guarda la referencia.
- Reemplazar `seededScores` en `app/juegos/[id]/page.tsx` (el detalle del juego sigue con datos de ejemplo).
- Ranking global entre juegos, paginación, filtros por fecha o "mi posición".
- Antitrampas robustas (verificación de partidas en servidor, firmas, límites por IP). Solo se aplican las validaciones de la base de datos.
- Realtime (actualización en vivo del ranking).
- Migrar o importar lo que ya hay en `localStorage`.
- Supabase CLI, `supabase/migrations` local y tipos generados.
- Tests automatizados (el proyecto no tiene framework de tests).

## Modelo de datos

```sql
-- games: referencias de los juegos que tienen ranking
create table public.games (
  id         text primary key,          -- mismo id que lib/games.ts, p. ej. 'asteroids'
  title      text not null,
  created_at timestamptz not null default now()
);

-- scores: una fila por puntuación guardada
create table public.scores (
  id         uuid primary key default gen_random_uuid(),
  game_id    text not null references public.games(id),
  name       text not null check (char_length(name) between 1 and 10),
  score      integer not null check (score >= 0 and score <= 10000000),
  created_at timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at);
```

Datos semilla: `insert into games (id, title) values ('asteroids', 'ROCAS');`

Políticas RLS:

- `games`: `select` para `anon` y `authenticated`. Sin otras políticas.
- `scores`: `select` para `anon` y `authenticated`; `insert` para `anon` y `authenticated`. Sin `update` ni `delete`.

Tipos TypeScript (escritos a mano; no se generan tipos):

```ts
// lib/supabase/scores.ts
export type LeaderboardRow = {
  id: string;
  name: string;
  score: number;
  created_at: string;
};
export type GameRef = { id: string; title: string };

export async function submitScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<{ error: string | null }>;
export async function getLeaderboard(
  gameId: string,
  limit?: number,
): Promise<LeaderboardRow[]>; // limit por defecto 10
export async function getGames(): Promise<GameRef[]>;
```

Convenciones:

- `games.id` es el mismo `id` que `lib/games.ts` y que el segmento de la ruta (`asteroids`).
- Orden del ranking: `score` descendente y, en empate, `created_at` ascendente (el más antiguo gana).
- Un jugador puede aparecer varias veces: no hay unicidad por nombre.
- Fecha mostrada en `/salon`: `created_at` formateada `DD/MM/AAAA` (como hoy).

## Plan de implementación

Cada paso deja la app compilando.

1. Leer en `node_modules/next/dist/docs/` lo relativo a Server Components con datos dinámicos, `<Suspense>` y `cacheComponents` (ver `CLAUDE.md`), y las guías de RLS de Supabase (`search_docs`).
2. Aplicar la migración con `apply_migration`: tablas, índice, semilla de `asteroids` y políticas RLS. Verificar con `list_tables` y `get_advisors` (seguridad) que no quedan avisos de RLS.
3. Crear `lib/supabase/scores.ts` con `submitScore` (cliente de navegador), `getLeaderboard` y `getGames` (cliente de servidor).
4. Conectar `components/game-player.tsx`: cuando `game.id === "asteroids"`, GUARDAR PUNTUACIÓN llama a `submitScore`, deshabilita el botón mientras guarda, muestra `PUNTUACIÓN GUARDADA_` al éxito y un mensaje de error con reintento si falla. Los juegos simulados siguen con `saveScore` de `localStorage`.
5. Reestructurar `/salon`: `app/salon/page.tsx` (Server Component) lee `getGames` y recibe el juego elegido por `searchParams` (por defecto el primero); lee `getLeaderboard` dentro de `<Suspense>` con estado de carga. `components/hall-of-fame.tsx` pasa a recibir los datos por props, elimina `seededScores`, el bloque "TU MEJOR MARCA" y `useSession`, y renderiza los estados vacío y de error.
6. Adaptar el podio y la tabla a 0, 1 o 2 filas (huecos vacíos o podio parcial).
7. Pasada final: `npm run lint`, `npm run build` y verificación manual en navegador (Playwright MCP, capturas en `./playwright-sreenshots` según la memoria del proyecto). Si hace falta CSS nuevo para los estados vacío/error, se diseña con `/frontend-design` como indica `CLAUDE.md`.

## Criterios de aceptación

- [x] `list_tables` muestra `games` y `scores` en `public`, ambas con RLS activado.
- [x] `games` contiene exactamente una fila: `asteroids` (`ROCAS`).
- [x] `get_advisors` de seguridad no reporta tablas sin RLS ni políticas permisivas en `games` ni `scores`.
- [x] Con la clave publishable, `insert` en `scores` con `game_id = 'asteroids'`, nombre de 1–10 caracteres y puntuación válida tiene éxito.
- [x] Con la clave publishable, `insert` con nombre vacío, nombre de 11 caracteres, puntuación negativa o `game_id` inexistente es rechazado.
- [x] Con la clave publishable, `update` y `delete` sobre `scores` y cualquier `insert`/`update`/`delete` sobre `games` son rechazados.
- [x] Terminar una partida de Asteroids y pulsar GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'asteroids'`, el nombre y la puntuación mostrados en el modal.
- [x] Si falla el guardado (red cortada), el modal muestra un error y permite reintentar; no muestra `PUNTUACIÓN GUARDADA_`.
- [x] El botón GUARDAR queda deshabilitado mientras se guarda, y un doble clic no crea dos filas.
- [x] `/salon` muestra las puntuaciones reales de Asteroids ordenadas de mayor a menor, máximo 10, con nombre, puntuación y fecha `DD/MM/AAAA`.
- [x] La puntuación recién guardada aparece en `/salon` al recargar o navegar a él, sin reiniciar el servidor.
- [x] Con 0 filas, `/salon` muestra un estado vacío y no muestra datos falsos; con 1 o 2 filas, el podio no rompe el diseño.
- [x] `/salon` ya no muestra "TU MEJOR MARCA" y `components/hall-of-fame.tsx` ya no importa `seededScores` ni `useSession`.
- [x] Con Supabase inaccesible, `/salon` muestra un mensaje de error con opción de reintento en vez de una pantalla en blanco.
- [x] Las pestañas de `/salon` provienen de `games` (solo ROCAS) y los otros 7 juegos no aparecen.
- [x] Guardar una puntuación en un juego simulado (p. ej. `/juegos/caida/jugar`) sigue escribiendo en `localStorage` y no crea filas en Supabase.
- [x] `/juegos/[id]` (detalle) se comporta igual que antes.
- [x] La consola del navegador no muestra errores ni avisos de hidatación en `/salon` ni en `/juegos/asteroids/jugar`.
- [x] `npm run lint` y `npm run build` terminan sin errores y generan las mismas rutas que antes.
- [x] `grep` de `service_role` y `sb_secret` en `app/`, `components/` y `lib/` no devuelve resultados.

## Decisiones tomadas y descartadas

- **Sí:** una tabla `games` de referencia y una sola `scores` con `game_id`. El usuario pidió "un leaderboard por juego" y una tabla donde "mantener las referencias de los juegos"; filtrar por `game_id` da un ranking por juego sin una tabla por juego. (Decisión del usuario.)
- **No:** una tabla SQL por juego (`scores_asteroids`…). Cada juego nuevo exigiría migración y código nuevo.
- **Sí:** `games` solo con `asteroids`. Es el único juego real; los otros 7 son simulados y sus puntuaciones aleatorias no tienen sentido en un ranking. (Decisión del usuario.)
- **No:** sembrar los 8 juegos de `lib/games.ts`.
- **No:** mover el catálogo visual (`lib/games.ts`) a la base de datos. `games` es referencia mínima (`id`, `title`); portadas, categorías y textos siguen en código.
- **Sí:** escribir las puntuaciones en Supabase y dejar de usar `localStorage` para Asteroids. (Decisión del usuario.) Los juegos simulados conservan `saveScore` local porque no tienen ranking real.
- **No:** guardar en ambos sitios como respaldo. Duplica datos y código para un caso borde.
- **Sí:** nombre libre sin Auth; inserción pública con RLS y validaciones en la base de datos (nombre 1–10, puntuación 0–10 000 000, FK a `games`). (Decisión del usuario: Auth va en otra spec.) El límite de 10 caracteres coincide con el `maxLength` del modal actual.
- **No:** `update`/`delete` desde clientes: el ranking no se puede borrar ni editar con la clave publishable.
- **Sí:** vacío y error explícitos en `/salon`, sin datos falsos de relleno. (Decisión del usuario.)
- **Sí:** quitar "TU MEJOR MARCA" hasta que exista Auth. (Decisión del usuario.) Con nombre libre cualquiera puede usar tu nombre.
- **Sí:** top 10 por juego, orden `score desc, created_at asc`. **Pendiente de confirmar al revisar** (lo propuse yo; hoy `/salon` muestra 12 filas de ejemplo).
- **Sí:** `/salon` como Server Component que lee con el cliente de servidor, y el juego elegido por `searchParams` en vez de estado de cliente. **Pendiente de confirmar al revisar** (lo propuse yo, por la compatibilidad con `cacheComponents`).
- **Sí:** la migración se aplica por MCP sin carpeta `supabase/` local, en línea con la SPEC 04. **Pendiente de confirmar al revisar.**
- **Sí:** tope de puntuación 10 000 000 en la base de datos como barrera mínima contra valores absurdos. **Pendiente de confirmar al revisar** (valor propuesto por mí).

## Riesgos

| Riesgo                                                                                             | Mitigación                                                                                                                      |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Cualquiera puede insertar puntuaciones falsas con la clave publishable (sin Auth ni verificación). | Se acepta en esta spec; las validaciones de la BD acotan nombre y rango. Antitrampas y Auth quedan para specs posteriores.      |
| Abuso por inserciones masivas (spam en el ranking).                                                | Fuera de alcance; si aparece, se añade límite por tasa o una función en servidor en otra spec.                                  |
| `cacheComponents: true` choca con leer datos dinámicos fuera de `<Suspense>`.                      | Lectura dentro de `<Suspense>` y lectura de `searchParams` en el Server Component; revisar la documentación local en el paso 1. |
| El ranking queda desactualizado si la página se cachea.                                            | Criterio de aceptación explícito: la puntuación nueva aparece al navegar a `/salon` sin reiniciar el servidor.                  |
| Doble clic o reintento tras un fallo de red crea filas duplicadas.                                 | Botón deshabilitado mientras guarda; solo se marca como guardado tras confirmación de Supabase.                                 |
| Políticas RLS demasiado abiertas o ausentes exponen o permiten borrar datos.                       | Solo `select` e `insert` en `scores`, `select` en `games`; criterios de aceptación con pruebas de rechazo y `get_advisors`.     |
| Nombres ofensivos en un ranking público.                                                           | Sin moderación en esta spec; se abordará junto con Auth o una función en servidor.                                              |
| `games.id` y `lib/games.ts` se desincronizan (un juego existe en uno y no en el otro).             | `games.id` es el mismo `id` de la ruta; la semilla solo contiene `asteroids`, que ya existe en `lib/games.ts` tras la SPEC 05.  |

## Qué **no** está en esta spec

- Supabase Auth, `user_id` y "TU MEJOR MARCA".
- Los otros 7 juegos en `games` o en el ranking.
- Mover el catálogo visual de `lib/games.ts` a la base de datos.
- El top 10 del detalle `/juegos/[id]` (sigue con `seededScores`).
- Ranking global, paginación, filtros, realtime.
- Antitrampas, moderación de nombres y límites por tasa.
- Importar lo que hay en `localStorage`.
- Supabase CLI, migraciones locales y tipos generados.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propia spec.
