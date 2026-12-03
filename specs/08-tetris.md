# SPEC 08 — Tetris como segundo juego real, con registro de pantallas por id

> **Estado:** Implementado
> **Depende de:** SPEC 05 (motor + reproductor de Asteroids), SPEC 06 (tablas `games`/`scores`), SPEC 07 (catálogo, portada y leaderboard compartido)
> **Fecha:** 2026-11-30
> **Objetivo:** Portar el Tetris de `references/started-games/03-tetris` a un motor TypeScript, añadirlo al catálogo como `tetris` y conectarlo al reproductor y al leaderboard de Supabase igual que Asteroids.

---

## Por qué existe esta spec

Es el primer juego que se añade tras fijar el patrón de las SPEC 05–07. Hay dos consecuencias que Asteroids no tenía: `GamePlayer` está atado a `AsteroidsScreen` (la SPEC 05 dejó el registro por id para "el segundo juego real") y Tetris no tiene vidas ni es 4:3 (canvas 300×600, HUD con líneas). Esta spec resuelve ambas con el mínimo cambio y deja el camino listo para el tercer juego.

## Alcance

**Dentro:**

1. **Motor `lib/tetris/engine.ts`** con `createTetris(canvas, callbacks)` que devuelve `{ pause, resume, restart, end, destroy }`, portado de `game.js`: tablero 10×20, bloque de 30 px, las 8 piezas originales (I, O, T, S, Z, J, L y la pieza N «tuerca» 3×3), rotación con wall kicks `[0, -1, 1, -2, 2]`, soft drop (+1 por fila), hard drop (+2 por celda), pieza fantasma, `LINE_SCORES × nivel`, nivel cada 10 líneas y `dropInterval = max(100, 1000 − (nivel−1)×90)`.
2. **Siguiente pieza dentro del canvas.** El motor la dibuja en un mini-recuadro en la esquina superior derecha del propio canvas 300×600; ya no hay segundo canvas.
3. **Pantalla `components/tetris-screen.tsx`**, copia de la estructura de `asteroids-screen.tsx` (callbacks en `cbRef`, un único `useEffect`, efectos para `paused`, `runId` y `endSignal`).
4. **Registro de pantallas por id.** Un mapa `id → componente de pantalla` que `GamePlayer` usa en lugar de `AsteroidsScreen` fijo. El HUD muestra Vidas solo si el juego emite `onLives`, Nivel solo si emite `onLevel` y Líneas solo si emite `onLines`.
5. **Aspecto por juego.** Campo `aspect` en `Game` (`"4/3"` por defecto, `"1/2"` para Tetris). El CRT de Tetris se estrecha y se centra con altura acotada para que la pantalla de juego no obligue a hacer scroll.
6. **Catálogo.** Entrada `tetris` en `lib/games.ts`: título `TETRIS`, categoría `PUZZLE`, color `cyan`, `cover: "/covers/tetris.png"`.
7. **Supabase.** Migración `insert into public.games (id, title) values ('tetris', 'TETRIS');`. Sin tablas ni políticas nuevas.
8. **Portada.** Captura PNG del canvas real en `public/covers/tetris.png`, usada en tarjeta, `MiniCard` y detalle.
9. **Leaderboard.** Tarjeta, detalle, pantalla de juego y `/salon` muestran el top real de Tetris con los componentes y funciones existentes, sin cambios.

**Fuera de alcance (para specs futuras):**

- Sonido, controles táctiles o gamepad.
- Selector de tema claro/oscuro del original (`theme-toggle`, `localStorage 'tetris-theme'`): la plataforma ya tiene su tema.
- Cambios de jugabilidad: reglas de piezas, bolsa de 7, nivel inicial, rotación antihoraria, «hold». La pieza N se conserva tal cual.
- Hacer `GamePlayer` genérico más allá del registro por id (p. ej. HUD configurable por datos).
- Auth, `user_id`, antitrampas, moderación, realtime, paginación.
- Cambios en el Home (`lib/home-data.ts`).
- Tests automatizados (el proyecto no tiene framework de tests).

## Modelo de datos

Sin tablas ni columnas nuevas. Una fila de datos:

```sql
insert into public.games (id, title) values ('tetris', 'TETRIS');
```

Cambios de tipos en código:

```ts
// lib/games.ts
export type Game = {
  // ...campos existentes
  aspect?: "4/3" | "1/2"; // por defecto "4/3"
};

// lib/tetris/engine.ts
export type TetrisCallbacks = {
  onScore: (score: number) => void;
  onLevel: (level: number) => void;
  onLines: (lines: number) => void;
  onGameOver: (finalScore: number) => void;
};
export type TetrisEngine = {
  pause(): void;
  resume(): void;
  restart(): void;
  end(): void;
  destroy(): void;
};
export function createTetris(
  canvas: HTMLCanvasElement,
  cb: TetrisCallbacks,
): TetrisEngine;

// components/game-player.tsx — registro por id (forma orientativa)
type ScreenProps = {
  paused: boolean;
  runId: number;
  endSignal: number;
  onScore: (n: number) => void;
  onLives?: (n: number) => void;
  onLevel?: (n: number) => void;
  onLines?: (n: number) => void;
  onGameOver: (finalScore: number) => void;
};
const SCREENS: Record<string, ComponentType<ScreenProps>> = {
  asteroids: AsteroidsScreen,
  tetris: TetrisScreen,
};
```

Convenciones:

- Canvas lógico fijo de 300×600; el escalado lo hace CSS. Estética del original dentro del marco `.crt`, sin rediseño.
- Todo el estado vive en la clausura de `createTetris`: sin `document` ni globals de módulo. Listeners en `window`, retirados en `destroy()` junto con `cancelAnimationFrame`.
- `dt` con tope de 50 ms; al reanudar, `lastTime = null` para que el primer `dt` sea 0. El acumulador `dropAccum` se conserva al pausar.
- `preventDefault` en flechas y Espacio salvo que el foco esté en `input`/`textarea`, para no romper el modal de nombre.
- Controles: `←` `→` mover, `↑` o `X` rotar, `↓` soft drop, `Espacio` hard drop. La tecla `P` y el reinicio con tecla del original se eliminan: pausa y reinicio los pone la plataforma.
- La plataforma pinta HUD, pausa y GAME OVER; el motor no dibuja overlays ni texto de puntuación.
- Fin de partida: al generar una pieza que colisiona, el motor llama a `onGameOver(score)` una sola vez.
- Puntuación máxima práctica muy por debajo del tope de la BD (`score <= 10000000`).

## Plan de implementación

Cada paso deja la app compilando.

1. Leer en `node_modules/next/dist/docs/` lo relativo a Client Components y `cacheComponents` (ver `CLAUDE.md`), y repasar `lib/asteroids/engine.ts` y `components/asteroids-screen.tsx` como modelo.
2. Crear `lib/tetris/engine.ts` con el motor portado, sin HUD, overlays, tema ni reinicio por tecla; con la siguiente pieza dibujada dentro del canvas.
3. Crear `components/tetris-screen.tsx` copiando la estructura de `asteroids-screen.tsx`.
4. Extraer en `components/game-player.tsx` el mapa `SCREENS` por id y renderizar `SCREENS[game.id]`. HUD condicional: Vidas, Nivel y Líneas solo si el juego los emite. Asteroids debe quedar idéntico.
5. Añadir `aspect` a `Game` y aplicarlo al `.crt-screen` en `GamePlayer` (variable CSS o estilo en línea); si hace falta CSS nuevo, diseñarlo con `/frontend-design` como indica `CLAUDE.md`.
6. Añadir la entrada `tetris` en `lib/games.ts` (con `cover` provisional hasta el paso 8).
7. Aplicar la migración con `apply_migration`; verificar con `execute_sql` y `get_advisors` (seguridad).
8. Con la app corriendo y Playwright MCP, capturar el canvas de `/juegos/tetris/jugar` y guardarlo en `public/covers/tetris.png`. Revisar tarjeta, `MiniCard` y detalle (ajustar `object-position` si recorta).
9. Pasada final: `npm run lint`, `npm run build` y verificación con Playwright MCP (capturas en `./playwright-sreenshots`), incluido guardar una puntuación y 375 px.

## Criterios de aceptación

- [x] `/juegos/tetris/jugar` carga el tablero y las piezas caen; la consola no muestra errores ni avisos de hidratación.
- [x] `←` `→` mueven, `↑` y `X` rotan, `↓` baja con +1 punto por fila, `Espacio` hace hard drop con +2 puntos por celda; la página no hace scroll con flechas ni Espacio.
- [x] Se generan las 8 piezas, incluida la N (anillo 3×3), y la pieza fantasma se ve al 20 % de opacidad.
- [x] La siguiente pieza se ve dentro del canvas y coincide con la que aparece a continuación.
- [x] Completar 1, 2, 3 y 4 líneas suma 100, 300, 500 y 800 × nivel; el nivel sube cada 10 líneas y la caída se acelera.
- [x] El HUD muestra Puntuación, Nivel y Líneas, y no muestra Vidas; el HUD de Asteroids sigue mostrando Vidas y Nivel, y no Líneas.
- [x] PAUSA congela la caída y REANUDAR continúa sin salto de tiempo; las teclas no mueven la pieza en pausa.
- [x] FIN y el tope del tablero muestran el modal de GAME OVER con la puntuación final; `onGameOver` se dispara una sola vez.
- [x] JUGAR DE NUEVO empieza con tablero vacío, puntuación 0, nivel 1 y 0 líneas, sin acelerar la caída ni duplicar bucles.
- [x] Salir y volver a `/juegos/tetris/jugar` (y Strict Mode en desarrollo) deja un único bucle de animación y un único juego de listeners.
- [x] Escribir el nombre en el modal con flechas y espacio funciona (el motor no las bloquea cuando el foco está en `input`).
- [x] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'tetris'` y aparece en el leaderboard de la pantalla de juego sin recargar.
- [x] El mismo top 10 aparece en la tarjeta (mejor), el detalle, la pantalla de juego y la pestaña TETRIS de `/salon`.
- [x] `games` contiene exactamente `asteroids` y `tetris`; `get_advisors` de seguridad no reporta avisos nuevos.
- [x] `public/covers/tetris.png` es una captura real del juego y se ve bien en tarjeta, `MiniCard` y detalle.
- [x] El CRT de Tetris respeta 1:2 y cabe en pantalla sin scroll vertical excesivo; el de Asteroids sigue 4:3 con el mismo ancho.
- [x] A 375 px de ancho `/juegos`, `/juegos/tetris` y `/juegos/tetris/jugar` no tienen scroll horizontal.
- [x] Asteroids funciona igual que antes (controles, vidas, guardado, leaderboard).
- [x] `/juegos/<otro id>` sigue mostrando 404.
- [x] `npm run lint` y `npm run build` terminan sin errores y la ruta `/juegos/tetris` y `/juegos/tetris/jugar` aparecen en la salida.
- [x] `grep` de `service_role` y `sb_secret` en `app/`, `components/` y `lib/` no devuelve resultados.

## Decisiones tomadas y descartadas

- **Sí:** conservar la pieza N «tuerca». (Decisión del usuario.) Es parte del juego original y la skill prohíbe cambios de jugabilidad.
- **No:** quitarla para dejar un Tetris clásico de 7 piezas.
- **Sí:** siguiente pieza dentro del canvas. (Decisión del usuario.) No exige callbacks ni canvas extra en el reproductor.
- **No:** segundo canvas en el HUD (`onNext` y CSS nuevo) ni omitirla (quita una ayuda de jugabilidad).
- **Sí:** aspecto por juego con un campo `aspect` en `Game`. (Decisión del usuario.) Es un dato del catálogo, no lógica del reproductor.
- **No:** marco 4:3 con bandas negras; el tablero quedaría pequeño.
- **Sí:** `id` `tetris`, título `TETRIS`, categoría `PUZZLE`, color `cyan`; HUD con Nivel y Líneas, sin Vidas. (Decisión del usuario.) El cian se distingue del amarillo de Asteroids.
- **Sí:** mapa `id → pantalla` simple en `game-player.tsx`. Es lo que dejó previsto la SPEC 05 para el segundo juego real.
- **No:** HUD configurable por datos o registro de motores genérico; con dos juegos sería abstracción prematura.
- **Sí:** eliminar `P`, el overlay, el reinicio con tecla y el selector de tema del original; los pone la plataforma. (Pauta de la skill `integrar-juego`.)
- **Sí:** reutilizar sin cambios `submitScore`, `fetchLeaderboard`, `getLeaderboard`, `getGameStats`, `getGames` y `Leaderboard`; `scores` y su RLS ya sirven a cualquier juego.
- **Sí:** el nombre del callback nuevo es `onLines`, opcional, igual que `onLives` y `onLevel`. **Pendiente de confirmar al revisar** (lo propuse yo).

## Riesgos

| Riesgo                                                                                   | Mitigación                                                                                                        |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Cambiar `GamePlayer` rompe Asteroids (vidas, nivel, guardado).                           | Cambio mínimo (mapa + HUD condicional) y criterio explícito de regresión de Asteroids.                            |
| Strict Mode crea dos motores o deja bucles/listeners duplicados.                         | Un solo `useEffect` que crea y destruye; `destroy()` quita listeners y cancela el RAF; verificado con Playwright. |
| El motor captura flechas/Espacio y bloquea el modal de nombre.                           | `preventDefault` solo si el foco no está en `input`/`textarea`.                                                   |
| Al reanudar o reiniciar, un `dt` enorme hace caer varias filas de golpe.                 | `dt` con tope de 50 ms y `lastTime = null` al reanudar.                                                           |
| La pieza N 3×3 (anillo) al rotar o hacer wall kick se comporta distinto al resto.        | Se porta tal cual el original; se comprueba a mano su aparición y rotación.                                       |
| El CRT 1:2 es muy alto en pantallas bajas o móviles.                                     | Altura acotada (~70 vh) y centrado; revisar a 375 px y en escritorio.                                             |
| La captura de portada vertical (1:2) recorta mal en tarjeta apaisada (~4:3).             | `object-fit: cover` con `object-position` ajustado; revisar los tres formatos en la pasada final.                 |
| El Home sigue sin mencionar el segundo juego y `lib/home-data.ts` mantiene datos falsos. | Fuera de alcance; solo cambia lo que sale de `GAMES`.                                                             |

## Qué **no** está en esta spec

- Sonido, controles táctiles, gamepad.
- Tema claro/oscuro del Tetris original.
- Cambios de jugabilidad (hold, bolsa de 7, nivel inicial, quitar la pieza N).
- Un reproductor o HUD genérico más allá del mapa por id.
- Auth, `user_id`, antitrampas, moderación, realtime, paginación.
- Cambios en `lib/home-data.ts`.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propia spec.
