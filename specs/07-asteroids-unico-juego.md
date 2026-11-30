# SPEC 07 — Asteroids como único juego de la biblioteca, con portada real y leaderboard real

> **Estado:** Implementado
> **Depende de:** SPEC 05 (Asteroids real, id `asteroids`), SPEC 06 (tablas `games`/`scores` y `lib/supabase/scores.ts`)
> **Fecha:** 2026-11-30
> **Objetivo:** Dejar Asteroids como el único juego del catálogo, con su captura real como portada y con el mismo leaderboard y las mismas cifras reales de Supabase en la tarjeta, el detalle, la pantalla de juego y el Salón de la Fama.

---

## Por qué existe esta spec

Tras las SPEC 05 y 06 Asteroids es real y guarda en Supabase, pero la app sigue mostrando 8 juegos, 7 de ellos simulados, con una portada CSS que no se parece al juego, el nombre `ROCAS` y números inventados (`best: 41200`, `plays: "15.6K"`, `seededScores` en el detalle). Esta spec cierra esa deuda: lo que se ve en cualquier pantalla sale de la misma tabla `scores`, y lo simulado desaparece.

El usuario pidió cuatro cambios (biblioteca, portada, detalle, pantalla de juego). Se hacen en una sola spec porque tocan los mismos archivos (`lib/games.ts`, `game-card.tsx`, detalle, reproductor) y comparten una única fuente de datos.

## Alcance

**Dentro:**

1. **Catálogo solo con Asteroids.** `lib/games.ts` queda con una entrada. Se eliminan los otros 7 juegos, sus clases `cover-*` en `app/globals.css`, la arena simulada y la puntuación aleatoria de `GamePlayer`, `seededScores` y `saveScore`/`localStorage` (`lib/scores.ts` se borra).
2. **Nombre.** `ROCAS` pasa a `ASTEROIDS` en `lib/games.ts`, en `games.title` de Supabase (migración `update`) y, por tanto, en la pestaña de `/salon`. `short` y `long` se reescriben sin la palabra "rocas" ni la mención a OVNIs (el juego no los tiene).
3. **Portada real.** Captura PNG del juego real (fondo negro, asteroides poligonales blancos, nave) guardada en `public/covers/asteroids.png`, usada en la tarjeta de `/juegos`, el `MiniCard` del Home y la portada del detalle. Se elimina `cover-rocas`.
4. **Biblioteca `/juegos`.** Sin buscador ni chips de categoría (con un juego no filtran nada). Se elimina `components/library.tsx` y `CATS`; la página renderiza la tarjeta directamente.
5. **Cifras reales.** La tarjeta y el detalle muestran:
   - **Mejor puntuación / Mejor global** = `MAX(score)` de `scores` para el juego, `—` si no hay filas.
   - **Partidas** (solo en el detalle) = número de filas de `scores` del juego (puntuaciones guardadas, no partidas iniciadas), formateado `es-ES`, `0` si no hay.
   - **Dificultad** se mantiene como está (es editorial, no un dato).
6. **Detalle `/juegos/asteroids`.** El panel MEJORES PUNTUACIONES lee el top 10 real con `getLeaderboard`; se quita `seededScores`. Misma portada, mismos textos y mismas cifras que la tarjeta.
7. **Pantalla de juego `/juegos/asteroids/jugar`.** Muestra el top 10 real de Asteroids **debajo del CRT**. Se recarga al guardar una puntuación, de modo que la nueva aparece sin recargar la página.
8. **Estados explícitos** en los tres sitios donde hay leaderboard (detalle, pantalla de juego, ya existente en `/salon`): cargando, vacío (`AÚN NO HAY PUNTUACIONES`) y error de conexión con reintento. En las tarjetas, si Supabase falla, la tarjeta se renderiza igual con `—`.

**Fuera de alcance (para specs futuras):**

- Datos inventados del Home (`STATS`, `RECENT_SCORES`, `TOP_PLAYERS` en `lib/home-data.ts`), que seguirán citando juegos que ya no existen. Solo cambia la sección "JUEGOS DISPONIBLES AHORA" por mostrar el único juego.
- Un contador de partidas iniciadas (nueva tabla o columna).
- Supabase Auth, `user_id`, "TU MEJOR MARCA".
- Nuevos juegos, registro de motores, filtros de categoría.
- Realtime del ranking, paginación, ranking global, antitrampas, moderación de nombres.
- Migrar lo que ya hay en `localStorage` (`av_scores`): queda huérfano y se ignora.
- Cambios en `/salon` salvo el título que viene de `games.title`.
- Cambios de jugabilidad del motor.
- Tests automatizados (el proyecto no tiene framework de tests).

## Modelo de datos

Sin tablas ni columnas nuevas. Un cambio de datos:

```sql
update public.games set title = 'ASTEROIDS' where id = 'asteroids';
```

Se aplica con `apply_migration` (rol administrador del MCP; no hay política `update` para clientes y no se añade).

Cambios de tipos en código:

```ts
// lib/games.ts — se eliminan best y plays; cover pasa a ser una ruta de imagen
export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string; // "/covers/asteroids.png"
  color: "cyan" | "magenta" | "yellow" | "green";
};

// lib/supabase/scores.ts — función nueva (servidor)
export type GameStats = { best: number | null; plays: number };
export async function getGameStats(gameId: string): Promise<GameStats>;

// lib/supabase/fetch-leaderboard.ts — función nueva (navegador, para recargar tras guardar)
export async function fetchLeaderboard(
  gameId: string,
  limit?: number,
): Promise<{ rows: LeaderboardRow[]; error: string | null }>; // limit por defecto 10
```

Convenciones:

- Mismo orden en todas partes: `score` descendente y, en empate, `created_at` ascendente; top 10; fecha `DD/MM/AAAA`.
- `getGameStats` lanza error si Supabase falla; quien la llama decide el degradado (`—` en tarjeta, mensaje de error en detalle).
- `components/leaderboard.tsx` (nuevo, presentacional) renderiza filas, vacío y error; lo usan el detalle (datos del servidor) y la pantalla de juego (datos del navegador). Reutiliza las clases `.leaderboard` / `.lb-row`.

## Plan de implementación

Cada paso deja la app compilando.

1. Leer en `node_modules/next/dist/docs/` lo relativo a `next/image` con imágenes locales, Server Components con datos dinámicos y `<Suspense>` bajo `cacheComponents` (ver `CLAUDE.md`).
2. **Portada.** Con la app corriendo y Playwright MCP, capturar el canvas de `/juegos/asteroids/jugar` (800×600) y guardarlo en `public/covers/asteroids.png`. Revisar que se vea como el juego real (fondo negro, asteroides blancos, nave).
3. **Migración.** `apply_migration` con el `update` del título; verificar con `execute_sql` que `games` tiene `asteroids` / `ASTEROIDS`.
4. **Datos.** Añadir `getGameStats` en `lib/supabase/scores.ts` y crear `lib/supabase/fetch-leaderboard.ts` (cliente de navegador).
5. **Catálogo.** Reducir `lib/games.ts` a Asteroids (título `ASTEROIDS`, textos nuevos, `cover: "/covers/asteroids.png"`, sin `best`/`plays`, sin `CATS`). Reemplazar `<div className="cover-bg …">` por `next/image` con `fill` en `game-card.tsx`, `mini-card.tsx` y el detalle.
6. **Biblioteca.** Borrar `components/library.tsx`. `app/juegos/page.tsx` lee `getGameStats` dentro de `<Suspense>` (con `try/catch` → `best: null`) y renderiza `GameCard` en `.av-grid`; `GameCard` recibe `best` y navega con `useRouter`. Eliminar CSS sin uso (`.av-filters`, `.av-search`, `.chip`).
7. **Componente `Leaderboard`.** Crear `components/leaderboard.tsx` con filas, vacío y error con reintento. Diseñarlo con `/frontend-design` como indica `CLAUDE.md`, coherente con el Salón de la Fama.
8. **Detalle.** En `app/juegos/[id]/page.tsx` sustituir `seededScores` y las cifras fijas por `getLeaderboard` + `getGameStats` (dentro de `<Suspense>`, con degradado a error), usando `Leaderboard`.
9. **Pantalla de juego.** En `components/game-player.tsx`: eliminar `real`, el `setInterval` aleatorio, la arena simulada, `saveScore` y `useSession` si queda sin uso real (el nombre sigue saliendo de la sesión); montar `Leaderboard` bajo el `.crt` cargando con `fetchLeaderboard` al montar y de nuevo cuando `saved` pasa a `true`.
10. **Limpieza.** Borrar `lib/scores.ts`, CSS muerto (`.cover-*`, `.game-arena`, `.grid-floor`, `.player-ship`, `.enemy`, `drift` si queda sin uso) y confirmar con `grep` que no quedan referencias.
11. **Pasada final.** `npm run lint`, `npm run build` y verificación manual con Playwright MCP (capturas en `./playwright-sreenshots` según la memoria del proyecto): `/`, `/juegos`, `/juegos/asteroids`, `/juegos/asteroids/jugar` (incluido guardar una puntuación) y `/salon`; ancho 375 px incluido.

## Criterios de aceptación

- [x] `lib/games.ts` contiene exactamente un juego, `asteroids`, con título `ASTEROIDS`.
- [x] `grep -ri "roca"` sobre `app/`, `components/` y `lib/` no devuelve resultados, y `games.title` en Supabase es `ASTEROIDS`.
- [x] `/juegos` muestra una sola tarjeta (Asteroids), sin buscador ni chips de categoría.
- [x] La portada de la tarjeta, del `MiniCard` del Home y del detalle es `public/covers/asteroids.png`: fondo negro, asteroides poligonales blancos y nave, igual que el juego en `/juegos/asteroids/jugar`.
- [x] `short` y `long` de Asteroids no mencionan "rocas" ni OVNIs.
- [x] La mejor puntuación de la tarjeta y el "Mejor global" del detalle son iguales al primer puesto de `/salon` y de los leaderboards de detalle y pantalla de juego.
- [x] "Partidas" en el detalle es igual a `select count(*) from scores where game_id = 'asteroids'`, sin sufijos tipo `K`.
- [ ] Con `scores` vacío para Asteroids: tarjeta y detalle muestran `—` como mejor puntuación y `0` partidas, y los leaderboards muestran `AÚN NO HAY PUNTUACIONES` sin datos falsos.
- [x] `/juegos/asteroids` muestra el top 10 real (nombre, puntuación, fecha `DD/MM/AAAA`), ordenado de mayor a menor; no hay nombres de `seededScores`.
- [x] `/juegos/asteroids/jugar` muestra el top 10 real bajo el CRT; el canvas conserva la proporción 4:3 y el ancho que tenía.
- [x] Al terminar una partida y pulsar GUARDAR PUNTUACIÓN, la nueva fila aparece en el leaderboard de la pantalla de juego sin recargar la página.
- [x] Con Supabase inaccesible, la tarjeta se sigue mostrando con `—`, y el detalle y la pantalla de juego muestran un error con reintento en vez de pantalla en blanco; el juego sigue siendo jugable.
- [x] No existe `/juegos/<otro id>` ni `/juegos/<otro id>/jugar`: muestran la página 404 (`noindex`). Con `partialPrefetching` activo la primera petición a un id nuevo responde HTTP 200 y las siguientes 404 desde caché; aceptado, apagar el flag queda descartado.
- [x] `GamePlayer` ya no contiene puntuación aleatoria, arena simulada ni `saveScore`; `lib/scores.ts` ya no existe y nada importa `seededScores`.
- [x] `app/globals.css` ya no contiene `.cover-*`, `.game-arena` ni los estilos del buscador y los chips.
- [x] Las pestañas de `/salon` muestran `ASTEROIDS`.
- [x] A 375 px de ancho `/juegos`, `/juegos/asteroids` y `/juegos/asteroids/jugar` no tienen scroll horizontal.
- [x] La consola del navegador no muestra errores ni avisos de hidratación en `/`, `/juegos`, `/juegos/asteroids`, `/juegos/asteroids/jugar` y `/salon`.
- [ ] `npm run lint` y `npm run build` terminan sin errores; las rutas generadas son las anteriores menos las de los 7 juegos eliminados.

## Decisiones tomadas y descartadas

- **Sí:** una sola spec para los cuatro cambios. Comparten archivos y fuente de datos. (Decisión del usuario.)
- **No:** dos o cuatro specs; obligaría a tocar dos veces `game-card`, detalle y `lib/games.ts`.
- **Sí:** portada como captura PNG del juego real en `public/covers/`. (Decisión del usuario.) Es literalmente cómo se ve el juego.
- **No:** réplica en SVG/CSS (es una imitación) ni canvas animado en la tarjeta (pesa y complica la tarjeta).
- **Sí:** eliminar por completo los 7 juegos y todo lo simulado (arena, puntuación aleatoria, `seededScores`, `saveScore`, CSS asociado). (Decisión del usuario: "ya no más simulaciones".)
- **No:** solo ocultarlos o dejar la simulación como código muerto; es deuda sin uso, y volverían desde el historial de git si hicieran falta.
- **Sí:** "Mejor" = `MAX(score)` y "Partidas" = filas de `scores`. (Decisión del usuario.) **Matiz aceptado:** "Partidas" cuenta puntuaciones guardadas, no partidas iniciadas.
- **No:** contador de partidas iniciadas; requiere esquema nuevo y escritura anónima extra.
- **Sí:** leaderboard de la pantalla de juego debajo del CRT y recargado al guardar. (Decisión del usuario.) No estrecha el canvas 4:3 y funciona igual en móvil.
- **No:** columna lateral (encoge el canvas) ni carga solo al entrar (la puntuación recién guardada no aparece).
- **Sí:** quitar buscador y chips de categoría; se reponen con más juegos. (Decisión del usuario.)
- **Sí:** título `ASTEROIDS` en todas partes, incluido `games.title` en Supabase, y textos reescritos sin "rocas" ni OVNIs. (Decisión del usuario.)
- **Sí:** el Home queda fuera salvo la sección de juegos. (Decisión del usuario.)
- **Sí:** la pantalla de juego recarga el ranking con un cliente de navegador (`fetchLeaderboard`) y el detalle lo lee en servidor. Propuesto por mí: evita depender de cómo `router.refresh()` interactúa con `cacheComponents` para ver la fila nueva al instante. **Pendiente de confirmar al revisar.**
- **Sí:** `Leaderboard` como componente presentacional compartido entre detalle y pantalla de juego (dos usos reales, no abstracción prematura). **Pendiente de confirmar al revisar.**
- **Sí:** si Supabase falla, la tarjeta se degrada a `—` en vez de romper la biblioteca. **Pendiente de confirmar al revisar.**
- **Sí:** `Dificultad ★ ★ ★ ☆ ☆` del detalle se mantiene (valor editorial, no una cifra de usuarios). **Pendiente de confirmar al revisar.**

## Riesgos

| Riesgo                                                                                                      | Mitigación                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| El Home sigue citando juegos eliminados (`RECENT_SCORES`, `TOP_PLAYERS`, `STATS`) y contradice el catálogo. | Fuera de alcance por decisión del usuario; queda anotado para una spec posterior.                                                        |
| "Partidas" subestima las partidas reales (solo cuenta las guardadas).                                       | Aceptado y documentado; un contador real exigiría esquema nuevo.                                                                         |
| Las filas de prueba ya guardadas en `scores` aparecen como "reales".                                        | Se muestran tal cual; limpiarlas con `delete` por MCP es decisión del usuario, no de esta spec.                                          |
| La captura queda desfasada si cambia el aspecto del juego.                                                  | Es un PNG estático regenerable con el mismo procedimiento del paso 2.                                                                    |
| La captura no encaja en los tres formatos de portada (tarjeta ~4:3, detalle apaisado, `MiniCard`).          | `object-fit: cover` con `next/image fill`; revisar los tres en la pasada final y ajustar `object-position` si recorta nave o asteroides. |
| Borrar CSS de los 7 juegos rompe estilos compartidos (p. ej. `drift`, `.cover-bg`).                         | Comprobar con `grep` cada clase antes de borrarla y revisar visualmente las pantallas en la pasada final.                                |
| `cacheComponents: true` choca con lecturas dinámicas fuera de `<Suspense>` en `/juegos` y en el detalle.    | Lecturas dentro de `<Suspense>` como en SPEC 06; revisar documentación local en el paso 1.                                               |
| Doble recarga o carrera al guardar (la tabla se pisa con una respuesta antigua).                            | `fetchLeaderboard` solo se dispara al montar y cuando `saved` pasa a `true`; se ignora la respuesta de una carga obsoleta.               |
| Sesiones con `av_scores` en `localStorage` conservan datos huérfanos.                                       | Se ignoran; no se leen ni se migran.                                                                                                     |

## Qué **no** está en esta spec

- Datos falsos del Home (`lib/home-data.ts`).
- Contador de partidas iniciadas.
- Auth, `user_id` y "TU MEJOR MARCA".
- Nuevos juegos, registro de motores, filtros de categoría.
- Realtime, paginación, ranking global, antitrampas y moderación.
- Migrar `localStorage`.
- Cambios de jugabilidad o de `/salon` (salvo el título).
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propia spec.
