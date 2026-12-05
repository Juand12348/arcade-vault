# SPEC — DISCO DUELO: motor y pantalla

> **Estado:** Aprobado
> **Depende de:** SPEC 05 (motor + reproductor), SPEC 08 (registro de pantallas por id)
> **Fecha:** 2026-12-04
> **Objetivo:** Crear desde cero DISCO DUELO, un hockey de mesa contra la CPU con dificultad creciente, como motor TypeScript con su pantalla registrada en el reproductor.

---

## Alcance

**Dentro:**

1. **Motor `lib/disco-duelo/engine.ts`** con `createDiscoDuelo(canvas, callbacks)` que devuelve `{ pause, resume, restart, end, destroy }`.
2. **Mesa** (canvas 800×600, origen arriba a la izquierda):
   - Zona de juego: x de 20 a 780, y de 20 a 580. Línea central en x = 400.
   - Porterías en las paredes izquierda (jugador) y derecha (CPU), con boca de 180 px (y de 210 a 390).
   - Disco de radio 16. Mazos de radio 30.
3. **Controles:** flechas y `WASD`, mantenidas, en 8 direcciones. El mazo del jugador va a 520 px/s, sin inercia, con la diagonal normalizada. Teclas opuestas a la vez se anulan.
4. **Zonas de los mazos** (posición del centro): y de 50 a 550; jugador x de 50 a 370, CPU x de 430 a 750. Posición inicial: jugador (120, 300), CPU (680, 300).
5. **Física del disco:**
   - Subpasos fijos de 1/240 s.
   - Rozamiento: velocidad × `exp(-0.2 × h)` en cada subpaso de duración `h`.
   - Rebote en paredes con restitución 0,92. Los cuatro postes son puntos fijos contra los que el disco rebota.
   - Choque con un mazo: con distancia menor que 46 px, el disco se separa a 46 px en la dirección `n` (mazo a disco). Si `vn = (vDisco − vMazo) · n` es negativa, `vDisco −= 1,9 × vn × n`.
   - La velocidad del disco se limita al máximo del nivel.
   - Disco aprisionado: si tras devolverlo dentro de la mesa sigue solapado con un mazo, se aparta el mazo, no el disco.
6. **Gol:** el disco cruza por completo la línea de fondo (x < 4 o x > 796) por la boca. El autogol cuenta para el rival.
7. **Saque:** el disco queda quieto en la mitad de quien encajó el gol (jugador (300, 300), CPU (500, 300)), los mazos vuelven a su posición inicial y todo queda congelado 1 s. El primer saque de cada partido es del jugador.
8. **Retención:** si el disco pasa 7 s seguidos en la misma mitad, se coloca un saque en la mitad contraria, sin gol.
9. **Partidos y niveles:** 5 niveles; cada nivel es un partido a 3 goles contra una CPU más fuerte. Ganar pasa al siguiente. Al empezar cada partido se muestra `NIVEL n` en el canvas durante 2 s, con el juego congelado (sustituye al saque de 1 s).

   | Nivel | Velocidad CPU (px/s) | Reacción (ms) | Error de puntería (px) | Velocidad máx. del disco (px/s) |
   | ----- | -------------------- | ------------- | ---------------------- | ------------------------------- |
   | 1     | 220                  | 250           | ±60                    | 600                             |
   | 2     | 280                  | 200           | ±45                    | 675                             |
   | 3     | 340                  | 150           | ±32                    | 750                             |
   | 4     | 400                  | 110           | ±20                    | 825                             |
   | 5     | 460                  | 70            | ±10                    | 900                             |

10. **CPU:** cada intervalo de reacción elige un objetivo, con un error vertical al azar y uniforme dentro del rango del nivel, y se mueve hacia él a su velocidad, siempre dentro de su zona:
    - Disco en su mitad y `disco.x < cpu.x − 10`: **ataca**; objetivo = posición del disco.
    - Disco en su mitad y por detrás o a su altura: **rodea**; objetivo x = `disco.x + 60`, y = `disco.y ± 60` (hacia el lado donde ya está el mazo), para no empujarlo a su portería.
    - Disco en la mitad del jugador: **defiende**; x = 700, y = `disco.y` limitada a 210–390.
11. **Puntuación** (`n` = nivel actual):

    | Suceso                  | Puntos                                                       |
    | ----------------------- | ------------------------------------------------------------ |
    | Gol a favor             | 100 × n                                                      |
    | Ganar el partido        | 500 × n                                                      |
    | Diferencia de goles     | 200 × n × (3 − goles de la CPU)                              |
    | Rapidez (solo al ganar) | 10 × n × max(0, 60 − segundos de juego del partido, al alza) |

    El tiempo de juego no cuenta la pausa ni las congelaciones. Tocar el disco no puntúa. El máximo teórico queda por debajo de 30000.

12. **Fin de partida:** la CPU marca su tercer gol (derrota), el jugador gana el nivel 5 (tras sumar sus bonus) o se pulsa FIN. No hay vidas.
13. **Dibujo:** solo formas de canvas, sin sprites. Fondo `#07090f`, líneas de mesa tenues, mazo y portería del jugador en cian `#00e5ff`, los de la CPU en magenta `#ff2bd6`, disco amarillo `#ffe600`. El marcador del partido (`0 — 0`) se dibuja centrado arriba, semitransparente.
14. **Pantalla `components/disco-duelo-screen.tsx`**, con la estructura de `snake-screen.tsx`, canvas 800×600.
15. **Registro:** `"disco-duelo": DiscoDueloScreen` en `SCREENS` de `components/game-player.tsx`. El HUD muestra Puntuación y Nivel.

**Fuera de alcance (para specs futuras):**

- Sonido.
- Ratón, controles táctiles o gamepad.
- Dos jugadores, power-ups, selector de dificultad, partículas o estelas.
- Catálogo, base de datos y portada (ver `02-integracion.md`).

## Modelo de datos

El motor no toca la base de datos (no hay SQL en esta spec). Tipos nuevos:

```ts
// lib/disco-duelo/engine.ts
export type DiscoDueloCallbacks = {
  onScore: (score: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void; // derrota, nivel 5 ganado o end()
};
export type DiscoDueloEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // 0 puntos, nivel 1, marcador 0 — 0
  end(): void;
  destroy(): void;
};
export function createDiscoDuelo(
  canvas: HTMLCanvasElement,
  callbacks: DiscoDueloCallbacks,
): DiscoDueloEngine;
```

Convenciones:

- Todo el estado vive en la clausura de `createDiscoDuelo`: sin globals de módulo ni `document`.
- Listeners (`keydown`, `keyup`, `blur`) en `window`, retirados en `destroy()` junto con `cancelAnimationFrame`.
- `dt` con tope de 50 ms; al reanudar, `lastTime = null`. El resto de `dt` menor que un subpaso se acumula para el siguiente frame.
- Las congelaciones, el reloj del partido, la retención y la reacción de la CPU se miden con `dt` acumulado, nunca con `setTimeout`.
- Las teclas mantenidas se olvidan en `blur`, `pause()` y `restart()`.
- `preventDefault` en flechas y `WASD` salvo que el foco esté en `input`/`textarea`; se ignoran las pulsaciones con `Ctrl`, `Meta` o `Alt`.
- `onGameOver` se llama una sola vez por partida.
- El motor no dibuja puntuación, pausa ni GAME OVER: los pone la plataforma. Solo dibuja el marcador del partido y el rótulo de nivel.

## Plan de implementación

Cada paso deja la app compilando.

1. Leer en `node_modules/next/dist/docs/` lo relativo a Client Components y `cacheComponents`.
2. Crear `lib/disco-duelo/engine.ts`: mesa, dibujo, bucle y movimiento del jugador.
3. Añadir física del disco, goles, saques y retención.
4. Añadir CPU, niveles, puntuación y fin de partida.
5. Crear `components/disco-duelo-screen.tsx`.
6. Registrar la pantalla en `SCREENS`.
7. Probar con una entrada temporal de `disco-duelo` en `lib/games.ts` (sin ella la ruta da 404) y quitarla al terminar; la definitiva es de `02-integracion.md`. Sin la fila en `public.games` no se prueba el guardado.
8. `npm run lint`, `npm run build` y verificación con Playwright MCP (capturas en `./playwright-sreenshots`).

## Criterios de aceptación

- [ ] `/juegos/disco-duelo/jugar` muestra mesa, dos mazos, disco, marcador y el rótulo `NIVEL 1`; consola sin errores ni avisos de hidratación.
- [ ] Flechas y `WASD` mueven el mazo en 8 direcciones sin salir de su mitad; la página no hace scroll.
- [ ] El disco rebota en paredes, postes y mazos, y no los atraviesa a 900 px/s.
- [ ] Un disco apretado contra una pared o esquina no sale de la mesa ni queda atrapado más de 7 s.
- [ ] Un gol actualiza el marcador y el saque es para quien lo encajó.
- [ ] Con el disco 7 s en una mitad, el saque pasa a la otra sin cambiar el marcador.
- [ ] En el nivel 1, cada gol a favor suma 100; ganar 3 a 0 en menos de 20 s de juego suma además 500 + 600 + al menos 400 por rapidez.
- [ ] Ganar un partido sube el HUD de Nivel y la CPU usa las cifras de la tabla.
- [ ] El tercer gol de la CPU y la victoria del nivel 5 abren el modal de FIN DEL JUEGO; `onGameOver` se dispara una sola vez.
- [ ] La CPU defiende, ataca y no se queda parada con el disco quieto en su mitad.
- [ ] PAUSA congela disco, CPU y relojes; REANUDAR continúa sin salto ni teclas pegadas; FIN abre el modal.
- [ ] JUGAR DE NUEVO empieza con 0 puntos, nivel 1 y marcador 0 — 0.
- [ ] Salir y volver deja un único bucle y un único juego de listeners.
- [ ] Escribir el nombre en el modal con `WASD` y flechas funciona.
- [ ] El HUD muestra Puntuación y Nivel, sin Vidas ni Líneas.
- [ ] `npm run lint` y `npm run build` sin errores.

## Decisiones tomadas y descartadas

- **Sí:** hockey de mesa contra CPU con dificultad creciente. (Viene de `references/game-suggestions-todo.md`.)
- **Sí:** mesa horizontal 800×600, para reutilizar el marco 4:3 sin CSS nuevo. **No:** mesa vertical.
- **Sí:** 5 partidos a 3 goles, y perder uno termina la partida; mantiene las partidas cortas. **No:** vidas, continuaciones ni nivel infinito.
- **Sí:** puntos solo por goles y victorias. **No:** puntos por toque; permitirían acumular sin límite.
- **Sí:** marcador dentro del canvas. **No:** callbacks o HUD nuevos en el reproductor.
- **Sí:** CPU por reglas simples con reacción, velocidad y error. **No:** predicción de rebotes.
- **Sí:** solo teclado.

## Riesgos

| Riesgo                                                 | Mitigación                                                    |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| El disco atraviesa un mazo o una pared.                | Subpasos de 1/240 s, velocidad máxima y `dt` con tope.        |
| El disco queda aprisionado o inalcanzable.             | Se aparta el mazo y la retención de 7 s lo recoloca.          |
| La CPU mete autogoles repetidos.                       | Estado de rodeo cuando el disco queda por detrás.             |
| Las cifras de dificultad resultan muy fáciles o duras. | Viven en una sola tabla del motor; se ajustan tras probarlas. |
| El marcador estorba la visión del disco.               | Se dibuja semitransparente y debajo del disco.                |
| Una tecla queda pegada al cambiar de ventana o pausar. | Se vacían las teclas en `blur`, `pause()` y `restart()`.      |

## Qué **no** está en esta spec

- Catálogo, Supabase, portada, leaderboard y documentación (`02-integracion.md`).
- Sonido, ratón, táctil o gamepad.
- Dos jugadores, power-ups ni otros modos.
- Auth, antitrampas, moderación, tests con framework.
