# Juegos implementados

Todos puntúan en la tabla `scores` de Supabase. Ninguno tiene sonido ni gamepad. Todos se juegan en móvil con el mando en pantalla (ver «Controles táctiles»).

| `id` | Categoría / color | Canvas | HUD extra | Controles |
|---|---|---|---|---|
| `asteroids` | SHOOTER / yellow | 800×600 | Vidas, nivel | `←` `→` rotar, `↑` propulsar, Espacio disparar |
| `tetris` | PUZZLE / cyan | 300×600 (`aspect: "1/2"`) | Nivel, líneas | `←` `→` mover, `↑`/`X` rotar, `↓` bajar, Espacio caída |
| `arkanoid` | ARCADE / magenta | 800×600 | Vidas, nivel | `←` `→` o ratón |
| `snake` | ARCADE / green | 800×600 | Nivel | Flechas o `WASD` |
| `frogger` | ARCADE / green | 640×560 | Vidas, nivel | Flechas (un salto por pulsación) |

## Asteroids

- Spec: `specs/05-asteroids-rocas.md`. Origen: `references/started-games/02-asteroids`.
- 3 vidas. Los asteroides se dividen: 20 puntos el grande, 50 el mediano, 100 el pequeño.
- Power-up de triple disparo (5 s).
- Skins `clasico` (por defecto), `neon` y `retro` (`lib/asteroids/skins.ts`). Se eligen con los botones sobre la pantalla; se guardan en `localStorage` (`av_skin_asteroids`).

## Tetris

- Spec: `specs/08-tetris.md`. Origen: `references/started-games/03-tetris`.
- Tablero 10×20, 8 piezas (incluida la «tuerca» 3×3), pieza fantasma y siguiente pieza dentro del canvas.
- Líneas: 100/300/500/800 × nivel. +1 por fila en soft drop, +2 en hard drop.
- Sube de nivel cada 10 líneas.
- Skins `clasico` (por defecto), `neon` y `retro` (`lib/tetris/skins.ts`). Se eligen con los botones sobre la pantalla; se guardan en `localStorage` (`av_skin_tetris`).

## Arkanoid

- Spec: `specs/09-arkanoid.md`. Origen: `references/started-games/04-arkanoid`.
- 3 vidas, 10 puntos por bloque.
- 5 niveles (`lib/arkanoid/levels.ts`), cada uno más rápido. Termina al perder las vidas o completar el nivel 5.
- Sprites en `public/arkanoid/`.
- Skins `clasico` (por defecto), `neon` y `retro` (`lib/arkanoid/skins.ts`). Se eligen con los botones sobre la pantalla; se guardan en `localStorage` (`av_skin_arkanoid`).

## Snake

- Spec: `specs/10-snake.md`. Creado desde cero.
- Rejilla 20×15, 10 puntos por fruta. Nivel y velocidad suben cada 5 frutas.
- Una sola vida.
- Frutas en `public/snake/fruits.png` y `lib/snake/sprites.ts` (origen: `references/source-assets/snake-assets`).
- Skins `clasico` (por defecto), `neon` y `retro` (`lib/snake/skins.ts`). Se eligen con los botones sobre la pantalla; se guardan en `localStorage` (`av_skin_snake`).

## Frogger

- Spec: `specs/game-jam/frogger/01-frogger-core.md`. Creado desde cero, sin imágenes.
- Rejilla 16×14: 5 carriles de carretera, 6 de río (troncos y tortugas que se sumergen: 3 s fuera, 1,5 s dentro) y 5 bocas.
- 10 puntos por cada fila nueva de la ronda, 50 por boca más 10 por segundo restante, 200 por ronda.
- 3 vidas. Cada rana tiene 15 s, 1 s menos por nivel (mínimo 8). La velocidad sube un 15 % por nivel.
- El canvas es 8:7 y se centra en el CRT 4:3 con `object-fit: contain`.
- Móvil: cruceta, un salto por toque (mantener no repite); A y B sin uso.
- Skins `clasico` (por defecto), `neon` y `retro` (`lib/frogger/skins.ts`). Se eligen con los botones sobre la pantalla; se guardan en `localStorage` (`av_skin_frogger`).

## Rendimiento

Lighthouse móvil sobre `/juegos/<id>/jugar` con el build de producción local, mediana de 3 pasadas (2026-12-08). «Antes» es previo a cargar Supabase con `import()` en el reproductor (SPEC 13). Arkanoid: 5 pasadas, tras decodificar el spritesheet con `decode()` (90 → 93, TBT 271 → 125 ms).

| `id` | Perf. antes | Perf. | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|
| `asteroids` | 84 | 92 | 0,8 s | 2,9 s | 101 ms | 0 |
| `tetris` | 100 | 98 | 0,8 s | 0,8 s | 164 ms | 0 |
| `arkanoid` | 81 | 93 | 0,8 s | 2,9 s | 125 ms | 0 |
| `snake` | 91 | 91 | 0,8 s | 3,3 s | 91 ms | 0 |
| `frogger` | 92 | 91 | 0,8 s | 3,1 s | 189 ms | 0 |

## Controles táctiles

Specs: `specs/11-controles-tactiles.md` y `specs/12-mando-neon-movil.md` (aspecto). Solo con `@media (pointer: coarse)` y solo en `/juegos/[id]/jugar`; en escritorio con ratón no cambia nada.

- **Mando:** `components/touch-controls.tsx`, montado en `game-player.tsx` fuera del canvas. Aspecto «Gamepad MK-II» neón (referencia en `references/gamepad-assets/`), siempre igual en todas las skins: cruceta con hub y gema pulsante a la izquierda (la gema no pulsa con `prefers-reduced-motion`) y dos botones redondos a la derecha, **B** (cian) y **A** (magenta). Cada botón emite `keydown` al pulsar y `keyup` al soltar sobre `window` (con `key` y `code`), así que los motores no cambian. Suelta todas las teclas al pausar, terminar, desmontar, `blur` y `visibilitychange`.
- **Mapa por juego** (constante `PADS`; un botón sin tecla se ve atenuado y deshabilitado):

| `id` | Cruceta | A (magenta) | B (cian) |
|---|---|---|---|
| `asteroids` | `←` `→` rotar, `↑` propulsar | `Space` disparar | sin uso |
| `tetris` | `←` `→` mover, `↓` bajar, `↑` rotar | `Space` caída | `X` rotar |
| `arkanoid` | `←` `→` | sin uso | sin uso |
| `snake` | `←` `→` `↑` `↓` | sin uso | sin uso |
| `frogger` | `←` `→` `↑` `↓` saltar | sin uso | sin uso |

- **Frogger:** un salto por pulsación, como con teclado; el mando no repite.
- **Tetris:** el motor mueve una vez por `keydown`, así que el mando repite `keydown` mientras se mantiene `←`, `→` o `↓` (primera repetición a 170 ms, luego cada 50 ms). Rotar y caída no se repiten.
- **Arkanoid:** además del mando, arrastrar el dedo sobre el canvas mueve la paleta (`pointermove`, canvas con `touch-action: none`).
- **Skin:** en táctil, los tres botones pasan a un `<select>` «SKIN» dentro del HUD.
- **Reproductor compacto:** se ocultan `Nav`, pie y `.crt-bottom`; el HUD ocupa dos filas en vertical; la pantalla se dimensiona con `svh`. El mando vertical es una carcasa única bajo la pantalla; en horizontal, cruceta a la izquierda y A/B a la derecha de la pantalla (`.play-area`), sin carcasa. Tamaños con `--dp` y `--ab` (`clamp()` con `svh`). El leaderboard queda debajo, con scroll.
