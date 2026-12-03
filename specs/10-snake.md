# SPEC 10 — Snake como cuarto juego real

> **Estado:** Implementado
> **Depende de:** SPEC 05 (motor + reproductor), SPEC 06 (tablas `games`/`scores`), SPEC 07 (catálogo, portada y leaderboard compartido), SPEC 08 (registro de pantallas por id)
> **Fecha:** 2026-12-03
> **Objetivo:** Crear desde cero un Snake clásico con las frutas de `references/source-assets/snake-assets` e integrarlo como `snake` en el catálogo, el reproductor y el leaderboard igual que los demás juegos.

---

## Alcance

**Dentro:**

1. **Motor `lib/snake/engine.ts`** con `createSnake(canvas, callbacks)` que devuelve `{ pause, resume, restart, end, destroy }`.
2. **Reglas:** canvas 800×600, rejilla de 20×15 celdas de 40 px. La serpiente empieza con 3 segmentos en el centro, moviéndose a la derecha.
3. **Puntuación y niveles:** cada fruta suma 10 puntos y alarga 1 segmento. Cada 5 frutas sube el nivel y la velocidad.
4. **Velocidad:** un paso cada 150 ms en el nivel 1; 10 ms menos por nivel, con mínimo de 60 ms.
5. **Fin de partida:** chocar con la pared o consigo misma (1 sola vida), o llenar el tablero.
6. **Controles:** flechas y `WASD`. No se permite girar 180°.
7. **Frutas:** una a la vez, en celda libre al azar y con sprite al azar de la fila pixel art.
8. **Sprites:** `fruits.png` se copia a `public/snake/fruits.png`; las coordenadas de `sprites.js` pasan a `lib/snake/sprites.ts`.
9. **Serpiente y fondo:** dibujados con rectángulos de canvas (no hay sprites para ellos), en verde neón sobre fondo oscuro.
10. **Pantalla `components/snake-screen.tsx`**, con la estructura de `asteroids-screen.tsx`.
11. **Registro:** entrada `snake` en `SCREENS` de `components/game-player.tsx`. El HUD muestra Puntuación y Nivel.
12. **Catálogo:** entrada en `lib/games.ts`: título `SNAKE`, categoría `ARCADE`, color `green`, `cover: "/covers/snake.png"`, aspecto 4:3.
13. **Supabase:** migración `insert` en `public.games`.
14. **Portada:** captura del canvas real en `public/covers/snake.png`.

**Fuera de alcance (para specs futuras):**

- Sonido.
- Controles táctiles o gamepad.
- Obstáculos, power-ups, valores distintos por fruta, bordes que envuelven.
- Auth, antitrampas, moderación, tests con framework.

## Modelo de datos

Sin tablas ni columnas nuevas. Una fila:

```sql
insert into public.games (id, title) values ('snake', 'SNAKE');
```

Tipos nuevos:

```ts
// lib/snake/engine.ts
export type SnakeCallbacks = {
  onScore: (score: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void;
};
export type SnakeEngine = {
  pause(): void;
  resume(): void;
  restart(): void;
  end(): void;
  destroy(): void;
};
```

Convenciones:

- Todo el estado vive en la clausura de `createSnake`; listeners retirados en `destroy()` junto con `cancelAnimationFrame`.
- `dt` con tope de 50 ms; al reanudar, `lastTime = null`.
- `preventDefault` en las flechas y `WASD` salvo que el foco esté en `input`/`textarea`.
- Los giros se encolan (máximo 2) para que dos teclas en el mismo paso no inviertan la serpiente.
- El motor no dibuja HUD, pausa ni GAME OVER: los pone la plataforma.
- La puntuación máxima posible (297 frutas × 10) está muy por debajo del tope de la BD.

## Plan de implementación

1. Leer en `node_modules/next/dist/docs/` lo relativo a Client Components y `cacheComponents`.
2. Copiar `fruits.png` a `public/snake/` y crear `lib/snake/sprites.ts`.
3. Crear `lib/snake/engine.ts`.
4. Crear `components/snake-screen.tsx`.
5. Registrar la pantalla en `SCREENS` y añadir la entrada en `lib/games.ts`.
6. Aplicar la migración; verificar con `execute_sql` y `get_advisors`.
7. Capturar la portada con Playwright MCP.
8. `npm run lint`, `npm run build` y verificación con Playwright MCP (capturas en `./playwright-sreenshots`).

## Criterios de aceptación

- [x] `/juegos/snake/jugar` muestra serpiente y fruta; consola sin errores ni avisos de hidratación.
- [x] Flechas y `WASD` cambian la dirección; no se puede girar 180°; la página no hace scroll.
- [x] Comer una fruta suma 10 puntos, alarga la serpiente y coloca otra fruta en una celda libre.
- [x] A las 5 frutas el HUD muestra nivel 2 y la serpiente va más rápido.
- [x] Chocar con la pared o consigo misma abre el modal de FIN DEL JUEGO.
- [x] PAUSA congela y REANUDAR continúa sin salto; FIN abre el modal; `onGameOver` se dispara una sola vez.
- [x] JUGAR DE NUEVO empieza con 0 puntos, nivel 1 y velocidad inicial.
- [x] Salir y volver deja un único bucle y un único juego de listeners.
- [x] Escribir el nombre en el modal con `WASD` y flechas funciona.
- [x] GUARDAR PUNTUACIÓN crea una fila con `game_id = 'snake'` y aparece en el leaderboard sin recargar.
- [x] El mismo top se ve en tarjeta, detalle, pantalla de juego y `/salon`.
- [x] `public/covers/snake.png` es una captura real y se ve bien en tarjeta, `MiniCard` y detalle.
- [x] A 375 px no hay scroll horizontal.
- [x] Asteroids, Tetris y Arkanoid funcionan igual que antes.
- [x] `get_advisors` de seguridad no reporta avisos nuevos.
- [x] `npm run lint` y `npm run build` sin errores; `grep` de `service_role` y `sb_secret` en `app/`, `components/`, `lib/` sin resultados.

## Decisiones tomadas y descartadas

- **Sí:** color `green`, categoría `ARCADE`. (Decisión del usuario.)
- **Sí:** reglas clásicas con 1 vida. (Decisión del usuario.) **No:** bordes que envuelven ni 3 vidas.
- **Sí:** niveles cada 5 frutas. (Decisión del usuario.)
- **Sí:** frutas pixel art. (Decisión del usuario.)
- **Sí:** 800×600, para reutilizar el marco 4:3 sin CSS nuevo.
- **No:** nombres de fruta de `sprites.js` como dato del juego; varios no coinciden con el dibujo y solo se usan los recortes.

## Riesgos

| Riesgo                                                              | Mitigación                                                                         |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Los recortes de `sprites.js` no cuadran con la hoja.                | Revisar visualmente cada recorte y corregir coordenadas en `lib/snake/sprites.ts`. |
| La imagen tarda o falla al cargar.                                  | La fruta se dibuja como cuadrado hasta que la imagen esté lista.                   |
| La imagen proviene de spriters-resource (arte del Snake de Google). | Válido para un curso; sustituirla antes de un uso público o comercial.             |

## Qué **no** está en esta spec

- Sonido, táctil o gamepad.
- Obstáculos, power-ups ni otros modos.
- Auth, antitrampas, moderación, tests con framework.
