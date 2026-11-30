# SPEC 05 — Juego Asteroids (ROCAS) integrado en el reproductor

> **Estado:** Implementado
> **Depende de:** SPEC 01 (rutas `/juegos/[id]/jugar`, `GamePlayer`, `lib/scores.ts`)
> **Fecha:** 2026-11-30
> **Objetivo:** Portar el Asteroids de `references/started-games/02-asteroids` a un motor TypeScript y montarlo dentro del reproductor de `/juegos/asteroids/jugar`, usando el HUD, la pausa y el modal de fin de juego de la plataforma.

---

## Por qué existe esta spec

Hoy `GamePlayer` simula la partida de todos los juegos con una puntuación aleatoria por intervalo. Esta es la primera spec que sustituye esa simulación por un juego real. El juego de referencia es un único `game.js` (510 líneas) que depende de `document.getElementById`, de listeners globales y de un bucle en el ámbito del módulo, así que no se puede copiar tal cual a un componente React: hay que encapsularlo para montarlo y desmontarlo sin fugas y para que la plataforma lo controle.

## Alcance

**Dentro:**

- Motor del juego en TypeScript (`lib/asteroids/engine.ts`) portado de `game.js` con la misma jugabilidad: clases `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`, tamaños de asteroide 1/2/3, power-up de triple disparo, invencibilidad al reaparecer, niveles (`3 + nivel` asteroides), 3 vidas, colisiones circulares y wrapping toroidal.
- El motor recibe un `HTMLCanvasElement` y callbacks, y expone un control (`pause`, `resume`, `restart`, `end`, `destroy`). No toca `document`, no usa globals de módulo y limpia sus listeners y su `requestAnimationFrame` en `destroy()`.
- Componente cliente `components/asteroids-screen.tsx` que monta el canvas (800×600 lógico, escalado por CSS al `.crt-screen` de aspecto 4:3) y gestiona el ciclo de vida del motor.
- Renombrar el `id` del juego de `"rocas"` a `"asteroids"` en `lib/games.ts` (la ruta `/juegos/[id]/jugar` se deriva del `id`, así que `/juegos/asteroids` y `/juegos/asteroids/jugar` sustituyen a las rutas `rocas`). El título visible `ROCAS` y la clase `cover-rocas` no cambian.
- Integración en `GamePlayer`: cuando `game.id === "asteroids"` se renderiza `AsteroidsScreen` en lugar de la arena simulada; el resto de juegos mantienen la simulación actual sin cambios.
- HUD de la plataforma alimentado por el motor: puntuación, vidas y nivel reales (hoy `vidas` es fijo y `nivel` se deriva de la puntuación). Se elimina el HUD dibujado en el canvas, salvo el indicador del power-up `3x` (ver Decisiones).
- Botones existentes conectados al motor: PAUSA/REANUDAR (pausa el bucle), FIN (termina la partida), JUGAR DE NUEVO (reinicia el motor).
- Fin de partida: al llegar a 0 vidas se abre el modal "FIN DEL JUEGO" existente con la puntuación real y `saveScore` (localStorage).
- Controles de teclado del original: `←`/`→` rotar, `↑` propulsar, `Espacio` disparar. Se evita el scroll de la página con `preventDefault` en esas teclas mientras el juego está montado.
- Estética original: trazos blancos sobre negro, power-up cian, dentro del marco `.crt` existente.
- Favicon, `index.html`, `README.md` y `CLAUDE.md` de la referencia no se portan.

**Fuera de alcance (para specs futuras):**

- Tetris (`03-tetris`) y Arkanoid (`04-arkanoid`), y cualquier otro juego de `started-games`.
- Registro genérico de motores por id (se extraerá cuando exista el segundo juego real).
- Controles táctiles o gamepad.
- Sonido y música.
- Guardar puntuaciones en Supabase ni cambios en `lib/scores.ts` o el Salón de la Fama.
- Overlay "GAME OVER" y reinicio con `Espacio` del canvas original (los sustituye el modal de la plataforma).
- Retoque visual (colores neón, `shadowBlur`) del canvas.
- Mejoras de jugabilidad (OVNIs mencionados en la descripción de ROCAS, nuevos power-ups, dificultad).
- Tests automatizados (el proyecto no tiene framework de tests).

## Modelo de datos

No introduce datos persistentes nuevos: se sigue usando `saveScore({ game, score, name })` de `lib/scores.ts` sin cambios.

Interfaz pública nueva (nombres propuestos al redactar la spec; ajustables al revisar):

```ts
// lib/asteroids/engine.ts
export type AsteroidsCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void; // al llegar a 0 vidas o al llamar a end()
};

export type AsteroidsEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // reinicia puntuación, vidas y nivel
  end(): void; // fuerza el fin de partida (botón FIN)
  destroy(): void; // quita listeners y cancela requestAnimationFrame
};

export function createAsteroids(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsEngine;
```

```tsx
// components/asteroids-screen.tsx  ("use client")
type Props = {
  paused: boolean;
  runId: number; // cambia en cada "JUGAR DE NUEVO" para reiniciar
  onScore(n: number): void;
  onLives(n: number): void;
  onLevel(n: number): void;
  onGameOver(finalScore: number): void;
  endSignal: number; // se incrementa al pulsar FIN
};
```

Constantes del juego (tomadas literalmente de `game.js`): `W=800`, `H=600`, `RADII=[0,16,30,50]`, `SPEEDS=[0,85,55,32]`, `POINTS=[0,100,50,20]`, `POWERUP_DROP_CHANCE=0.15`, `POWERUP_DURATION=5`, `POWERUP_TTL=12`, `TRIPLE_SPREAD=0.18`, `dt` máximo 50 ms, factor de colisión nave `0.82`.

## Plan de implementación

Cada paso deja la app compilando y `/juegos/asteroids/jugar` funcional.

1. Leer en `node_modules/next/dist/docs/` lo relativo a Client Components, `useEffect`/refs y `cacheComponents` (ver `CLAUDE.md`). La página `jugar` ya envuelve el reproductor en `<Suspense>`; no cambia.
2. Crear `lib/asteroids/engine.ts`: portar clases, estado y bucle de `game.js` a TypeScript dentro de `createAsteroids`, sustituyendo los globals por variables de la clausura y `document.getElementById` por el canvas recibido. Los listeners de teclado se registran en `window` y se quitan en `destroy()`. Emitir los callbacks cuando cambian puntuación, vidas, nivel y al terminar la partida. Eliminar el HUD y el overlay del canvas (conservar el indicador `3x`).
3. Crear `components/asteroids-screen.tsx`: canvas 800×600 con CSS `width:100%; height:100%`, crea el motor en `useEffect`, lo destruye al desmontar (compatible con Strict Mode: doble montaje sin duplicar bucles o listeners) y traduce las props (`paused`, `runId`, `endSignal`) a llamadas al motor.
4. Modificar `components/game-player.tsx`: cuando `game.id === "asteroids"`, renderizar `AsteroidsScreen` dentro de `.crt-screen`, mantener el estado `score`, `lives` y `level` desde los callbacks, apagar el `setInterval` de puntuación simulada para ese juego y abrir el modal al recibir `onGameOver`. `JUGAR DE NUEVO` incrementa `runId`; `FIN` incrementa `endSignal`. El resto de juegos no cambia.
5. Ajustes menores: HUD con vidas reales (`"♥ ".repeat(lives)`), `preventDefault` de flechas y `Espacio` solo mientras el juego está montado y sin que el foco esté en el `<input>` del modal, y `prefers-reduced-motion` no aplica (no hay animaciones CSS nuevas).
6. Pasada final: `npm run lint`, `npm run build`, verificación manual en navegador (Playwright MCP, capturas en `./playwright-sreenshots` según la memoria del proyecto) y comparación de la jugabilidad contra `references/started-games/02-asteroids/index.html`.

El diseño visual no cambia (se reutilizan `.crt`, `.hud-stat` y el modal); si hiciera falta CSS nuevo, se diseña con `/frontend-design` como indica `CLAUDE.md`.

## Criterios de aceptación

- [x] `npm run lint` termina sin errores.
- [x] `npm run build` termina sin errores y genera las mismas rutas que antes.
- [x] `/juegos/asteroids/jugar` muestra un canvas con la nave en el centro y 4 asteroides grandes, sin la arena simulada.
- [x] `←`/`→` rotan la nave, `↑` la propulsa (con llama) y `Espacio` dispara una bala; la página no hace scroll al pulsar `↑` o `Espacio`.
- [x] Destruir un asteroide grande, mediano y pequeño suma 20, 50 y 100 puntos y el HUD de la plataforma lo refleja; los grandes y medianos se dividen en dos de tamaño inferior.
- [x] Un choque con un asteroide resta una vida en el HUD y la nave reaparece tras 2 s con invencibilidad parpadeante.
- [x] Al limpiar todos los asteroides sube el nivel en el HUD y aparecen `3 + nivel` asteroides nuevos.
- [x] El power-up `3x` puede aparecer tras destruir asteroides, se recoge al tocarlo y dispara 3 balas durante 5 s con el contador visible en el canvas.
- [x] PAUSA detiene el movimiento y el tiempo del juego (los asteroides no se mueven) y REANUDAR continúa donde estaba; el texto "EN PAUSA" existente sigue apareciendo.
- [x] Al perder la tercera vida se abre el modal "FIN DEL JUEGO" con la puntuación real; GUARDAR PUNTUACIÓN escribe en `localStorage` (`av_scores`) con `game: "asteroids"` y esa puntuación.
- [x] FIN abre el modal con la puntuación actual; JUGAR DE NUEVO deja puntuación 0, 3 vidas y nivel 1 con un tablero nuevo, sin acelerar el juego (un solo bucle activo).
- [x] Salir de la pantalla (SALIR o navegación) y volver no deja listeners ni bucles duplicados (la velocidad del juego es la misma que en la primera visita).
- [x] La consola del navegador no muestra errores ni avisos de hidratación en `/juegos/asteroids/jugar`.
- [x] El resto de juegos (`/juegos/<otro id>/jugar`) sigue mostrando la arena simulada y la puntuación aleatoria como antes.
- [x] A 375 px de ancho la pantalla del juego no produce scroll horizontal y el canvas conserva la proporción 4:3.

## Decisiones tomadas y descartadas

- **Sí:** solo `asteroids` pasa a juego real; los otros 7 siguen simulados. Es el cambio mínimo y los siguientes juegos se enchufan después con el mismo patrón. (Decisión del usuario.)
- **Sí:** el `id` del juego pasa de `rocas` a `asteroids`, de modo que la ruta es `/juegos/asteroids/jugar`. (Decisión del usuario.) El título `ROCAS` se mantiene.
- **No:** mantener `rocas` como alias o redirección; la app aún no está publicada y no hay enlaces externos que romper.
- **No:** registro genérico de motores por id ahora. Con un solo juego real sería abstracción sin uso; se extrae al implementar el segundo.
- **No:** reemplazar el reproductor para todos los juegos con "PRÓXIMAMENTE".
- **Sí:** HUD de la plataforma alimentado por callbacks y botones de la plataforma controlando el motor. (Decisión del usuario.) Evita un HUD duplicado.
- **No:** mantener el HUD del canvas original ni ambos sincronizados.
- **Sí:** fin de partida con el modal de la plataforma y `saveScore`; se elimina el overlay "GAME OVER" y el reinicio con `Espacio`. (Decisión del usuario.)
- **Sí:** estética original (blanco sobre negro, power-up cian) dentro del marco CRT. (Decisión del usuario.) Cero rediseño.
- **No:** tintar con la paleta neón de la plataforma.
- **Sí:** el indicador del power-up `3x` se queda dibujado en el canvas, porque el HUD de la plataforma no tiene hueco para él y el jugador necesita ver el tiempo restante. **Pendiente de confirmar al revisar** (lo propuse yo).
- **Sí:** motor en TypeScript con clausura y `destroy()`, en `lib/asteroids/`, en lugar de copiar `game.js` y cargarlo con `<script>`. Un script global no se puede desmontar y se duplicaría con la navegación del App Router y el doble montaje de Strict Mode. **Pendiente de confirmar al revisar** los nombres de archivos y la forma de la API (los propuse yo).
- **Sí:** canvas con resolución lógica fija 800×600 escalado por CSS. Mantiene las constantes de velocidad y radios del original sin recalcular nada.
- **Sí:** las puntuaciones siguen en `localStorage` mediante `saveScore`; migrarlas a Supabase va en otra spec.

## Riesgos

| Riesgo                                                                                                      | Mitigación                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Doble montaje de Strict Mode o navegación crean dos bucles o listeners y el juego va al doble de velocidad. | El motor se crea y se destruye en un único `useEffect` con limpieza (`cancelAnimationFrame`, `removeEventListener`); criterio de aceptación explícito.                          |
| Las flechas y `Espacio` hacen scroll de la página o activan botones enfocados.                              | `preventDefault` solo para esas teclas mientras el juego está montado y el foco no está en un campo de texto; el modal del nombre usa un `<input>` que debe seguir funcionando. |
| Pausar con el botón no detiene los temporizadores del juego (`dt` acumulado al reanudar).                   | En pausa el bucle no avanza y al reanudar `lastTime` se reinicia, de modo que el primer `dt` es 0.                                                                              |
| Pestaña en segundo plano: `requestAnimationFrame` se detiene y el siguiente `dt` es enorme.                 | Se conserva el tope de `dt` a 50 ms del original.                                                                                                                               |
| `cacheComponents: true` afecta a la página.                                                                 | El motor solo vive en un Client Component bajo el `<Suspense>` ya existente; no hay datos cacheables nuevos. Confirmar en la documentación local.                               |
| El estado de React y el del motor se desincronizan (puntuación o vidas distintas en HUD y juego).           | La fuente de verdad es el motor; React solo refleja los callbacks y no calcula puntuación.                                                                                      |

## Qué **no** está en esta spec

- Tetris, Arkanoid u otros juegos.
- Registro genérico de motores.
- Controles táctiles, gamepad y sonido.
- Puntuaciones en Supabase.
- Rediseño visual del canvas.
- Cambios de jugabilidad (OVNIs, nuevos power-ups).
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propia spec.
