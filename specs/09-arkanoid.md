# SPEC 09 — Arkanoid como tercer juego real

> **Estado:** Implementado
> **Depende de:** SPEC 05 (motor + reproductor), SPEC 06 (tablas `games`/`scores`), SPEC 07 (catálogo, portada y leaderboard compartido), SPEC 08 (registro de pantallas por id)
> **Fecha:** 2026-12-03
> **Objetivo:** Portar el Arkanoid de `references/started-games/04-arkanoid` a un motor TypeScript, añadirlo al catálogo como `arkanoid` y conectarlo al reproductor y al leaderboard de Supabase igual que Asteroids y Tetris.

---

## Alcance

**Dentro:**

1. **Motor `lib/arkanoid/engine.ts`** con `createArkanoid(canvas, callbacks)` que devuelve `{ pause, resume, restart, end, destroy }`, portado de `game.js`: canvas 800×600, paleta de 81×14, pelota de 16×16, bloques de 64×24, 3 vidas, 10 puntos por bloque, un bloque por frame y animación de explosión de 4 frames (150 ms).
2. **Niveles `lib/arkanoid/levels.ts`:** los 5 niveles de `levels.js` con sus multiplicadores de velocidad (1, 1.1, 1.21, 1.33, 1.46).
3. **Sprites:** `assets/spritesheet-breakout.png` se copia a `public/arkanoid/spritesheet.png`.
4. **Controles:** ratón sobre el canvas y flechas `←` `→`.
5. **Fin de partida:** al perder la última vida o al superar el nivel 5.
6. **Pantalla `components/arkanoid-screen.tsx`**, con la estructura de `asteroids-screen.tsx`.
7. **Registro:** entrada `arkanoid` en `SCREENS` de `components/game-player.tsx`. El HUD muestra Puntuación, Vidas y Nivel.
8. **Catálogo:** entrada en `lib/games.ts`: título `ARKANOID`, categoría `ARCADE`, color `magenta`, `cover: "/covers/arkanoid.png"`, aspecto 4:3 (por defecto).
9. **Supabase:** migración `insert` en `public.games`. Sin tablas ni políticas nuevas.
10. **Portada:** captura del canvas real en `public/covers/arkanoid.png`.

**Fuera de alcance (para specs futuras):**

- Sonido.
- Selector de nivel del menú de pausa del original.
- Controles táctiles o gamepad.
- Cambios de jugabilidad (power-ups, ángulo de rebote según la zona de la paleta, nivel infinito).
- Auth, antitrampas, moderación, tests automatizados.
- Cambios en `lib/home-data.ts`.

## Modelo de datos

Sin tablas ni columnas nuevas. Una fila:

```sql
insert into public.games (id, title) values ('arkanoid', 'ARKANOID');
```

Tipos nuevos:

```ts
// lib/arkanoid/engine.ts
export type ArkanoidCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void;
};
export type ArkanoidEngine = {
  pause(): void;
  resume(): void;
  restart(): void;
  end(): void;
  destroy(): void;
};
```

Convenciones:

- Todo el estado vive en la clausura de `createArkanoid`; listeners retirados en `destroy()` junto con `cancelAnimationFrame`.
- `dt` con tope de 50 ms; al reanudar, `lastTime = null`.
- `preventDefault` en las flechas salvo que el foco esté en `input`/`textarea`.
- En pausa o tras el fin, ratón y flechas no mueven la paleta.
- El motor no dibuja HUD, pausa ni GAME OVER: los pone la plataforma. Se eliminan las teclas `P` y `Escape`.
- La puntuación máxima posible (cientos de bloques × 10) está muy por debajo del tope de la BD.

## Plan de implementación

1. Leer en `node_modules/next/dist/docs/` lo relativo a Client Components y `cacheComponents`.
2. Copiar el spritesheet a `public/arkanoid/` y crear `lib/arkanoid/levels.ts`.
3. Crear `lib/arkanoid/engine.ts`.
4. Crear `components/arkanoid-screen.tsx`.
5. Registrar la pantalla en `SCREENS` y añadir la entrada en `lib/games.ts`.
6. Aplicar la migración; verificar con `execute_sql` y `get_advisors`.
7. Capturar la portada con Playwright MCP.
8. `npm run lint`, `npm run build` y verificación con Playwright MCP (capturas en `./playwright-sreenshots`).

## Criterios de aceptación

- [x] `/juegos/arkanoid/jugar` carga paleta, pelota y bloques del nivel 1; consola sin errores ni avisos de hidratación.
- [x] La paleta se mueve con ratón y con `←` `→` sin salirse del canvas; la página no hace scroll con las flechas.
- [x] Romper un bloque suma 10 puntos y muestra la explosión.
- [x] Perder la pelota resta una vida; sin vidas aparece el modal de FIN DEL JUEGO.
- [x] Limpiar un nivel carga el siguiente, con el HUD de Nivel actualizado; limpiar el nivel 5 termina la partida.
- [x] PAUSA congela el juego y REANUDAR continúa sin salto; FIN abre el modal; `onGameOver` se dispara una sola vez.
- [x] JUGAR DE NUEVO empieza con 0 puntos, 3 vidas y nivel 1, sin acelerar el juego.
- [x] Salir y volver deja un único bucle y un único juego de listeners.
- [x] Escribir el nombre en el modal con flechas funciona.
- [x] GUARDAR PUNTUACIÓN crea una fila con `game_id = 'arkanoid'` y aparece en el leaderboard sin recargar.
- [x] El mismo top se ve en tarjeta, detalle, pantalla de juego y `/salon`.
- [x] `public/covers/arkanoid.png` es una captura real y se ve bien en tarjeta, `MiniCard` y detalle.
- [x] A 375 px no hay scroll horizontal.
- [x] Asteroids y Tetris funcionan igual que antes.
- [x] `get_advisors` de seguridad no reporta avisos nuevos.
- [x] `npm run lint` y `npm run build` sin errores; `grep` de `service_role` y `sb_secret` en `app/`, `components/`, `lib/` sin resultados.

## Decisiones tomadas y descartadas

- **Sí:** color `magenta`, categoría `ARCADE`. (Decisión del usuario.)
- **Sí:** superar el nivel 5 termina la partida y permite guardar. (Decisión del usuario.) **No:** reiniciar en el nivel 1; cambia la jugabilidad.
- **Sí:** sin sonido, como los otros juegos. (Decisión del usuario.)
- **Sí:** ratón y flechas. (Decisión del usuario.) **No:** selector de nivel; permitiría saltar niveles antes de guardar la puntuación.
- **Sí:** reutilizar sin cambios `submitScore`, `Leaderboard` y las lecturas de Supabase.

## Riesgos

| Riesgo                                                                                | Mitigación                                                                              |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| El spritesheet tarda o falla al cargar.                                               | El bucle arranca al cargar la imagen; `destroy()` antes de la carga no deja bucle vivo. |
| Con `dt` grande la pelota atraviesa bloques o paleta.                                 | Tope de 50 ms.                                                                          |
| La física original (rebote solo vertical en bloques) se siente rara en los laterales. | Se porta tal cual; mejorarla es otra spec.                                              |

## Qué **no** está en esta spec

- Sonido, selector de nivel, táctil o gamepad.
- Cambios de jugabilidad.
- Auth, antitrampas, moderación, tests automatizados.
