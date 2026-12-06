# SPEC 12 — Mando neón (Gamepad MK-II) en móvil

> **Estado:** Implementado
> **Depende de:** SPEC 11 (controles táctiles y reproductor móvil)
> **Fecha:** 2026-12-06
> **Objetivo:** Sustituir el diseño del mando táctil actual por el «Gamepad MK-II» neón de `references/gamepad-assets/` (cruceta con hub central y botones redondos A y B), sin cambiar cómo se emiten las teclas.

---

## Alcance

**Dentro:**

1. **Nuevo aspecto del mando** en `components/touch-controls.tsx` y los estilos `.touch-*` de `app/globals.css`, copiando de `references/gamepad-assets/gamepad.html`:
   - Carcasa `.gp`: degradado oscuro, borde cian tenue, marco interior y trama de puntos.
   - Cruceta de 4 botones cuadrados con flecha SVG, hub central con gema cian pulsante (`pulse-led`).
   - Dos botones redondos: **B** (cian) y **A** (magenta), con anillo discontinuo al pulsar.
   - Estado pulsado: el botón baja 3–4 px y se ilumina (cian la cruceta, su color los A/B).
2. **Acciones reducidas a A y B.** Desaparecen los huecos `top`, `west`, `east` y `wide`.
3. **Mapa `PADS` nuevo** (ver «Modelo de datos»). Un botón sin tecla se ve atenuado y deshabilitado, como en la SPEC 11.
4. **Fuente `--pixel`** (Press Start 2P, ya cargada en el sitio) para las letras A y B. No se vuelven a cargar fuentes.
5. **Layout:** se mantienen las reglas de la SPEC 11 (solo `pointer: coarse`, nunca encima del canvas, sin scroll).
   - Vertical: una sola carcasa debajo de la pantalla, cruceta a la izquierda y A/B a la derecha, como en la captura.
   - Horizontal: cruceta a la izquierda de la pantalla y A/B a la derecha, sin carcasa común.
6. **Documentación:** actualizar `references/implemented-games.md` (controles táctiles) y el paso del mapa del mando en `.claude/skills/integrar-juego/`.

**Fuera de alcance (para specs futuras):**

- Que el mando cambie con la skin del juego (clásico / neón / retro): siempre es neón.
- Cambios en `game-player.tsx`, motores, HUD, skins o `select` de skin.
- Entrada por teclado físico (WASD, Z/J, X/K) o su resalte, que sí trae la referencia: es solo para escritorio.
- Vibración, sonido, gamepad físico, ocultar o mover el mando, más botones.
- Mando en escritorio con ratón: sigue sin verse.
- Resto del sitio en móvil.

---

## Modelo de datos

No hay datos persistidos nuevos. Cambian el tipo `Slot` y el mapa `PADS` de `touch-controls.tsx`:

```ts
type Slot = "up" | "left" | "right" | "down" | "a" | "b";
```

| `id`        | Cruceta                             | A (magenta)      | B (cian)  |
| ----------- | ----------------------------------- | ---------------- | --------- |
| `asteroids` | `←` `→` rotar, `↑` propulsar        | `Space` disparar | sin uso   |
| `tetris`    | `←` `→` mover, `↓` bajar, `↑` rotar | `Space` caída    | `X` rotar |
| `arkanoid`  | `←` `→`                             | sin uso          | sin uso   |
| `snake`     | `←` `→` `↑` `↓`                     | sin uso          | sin uso   |

Sin cambios: `emit`, la repetición de Tetris (`REPEATS`, 170 ms y luego 50 ms), `press`/`release`, y la suelta de teclas en `blur`, `visibilitychange`, desmontaje, pausa y fin.

---

## Plan de implementación

1. **Marcado.** En `touch-controls.tsx`, cambiar `Slot` y `PADS`, y renderizar la carcasa (`.gp`), la cruceta con hub y los botones A y B con anillo. Conservar los eventos de puntero con captura, `aria-label`, `disabled` y `onContextMenu`. Las flechas son SVG de la referencia. El sistema queda funcional con estilos todavía antiguos.
2. **Estilos.** Reemplazar las reglas `.touch-*` de `app/globals.css` por las del mando neón, con variables propias (`--ab-mid`, `--ab-deep`, `--ab-glow`) y los tokens `--cyan`, `--magenta`, `--pixel` existentes. Incluir `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y la atenuación de `:disabled`.
3. **Tamaños y orientación.** Escalar cruceta y botones con `svh` y `clamp()` para que quepan en 360×740 y 740×360 (la referencia usa 144 px de cruceta y 64 px de botón en pantallas pequeñas como máximo). Vertical: carcasa única. Horizontal: cruceta y A/B a los lados de la pantalla, sin marco.
4. **Respeto a `prefers-reduced-motion`.** Desactivar la animación de la gema en ese caso.
5. **Documentación.** Actualizar `references/implemented-games.md` y `.claude/skills/integrar-juego/` (el mapa pasa de 8 huecos a A y B).

---

## Criterios de aceptación

- [x] En un dispositivo táctil, el mando tiene el aspecto de `gamepad-neon.png`: cruceta con hub y gema, B cian y A magenta.
- [x] En escritorio con ratón no se ve el mando y el reproductor no cambia.
- [x] Asteroids: cruceta rota y propulsa, A dispara; B está atenuado y deshabilitado.
- [x] Tetris: A = caída (`Space`), B = rotar (`X`), `↑` también rota; mantener `←`, `→` o `↓` repite el movimiento.
- [x] Arkanoid y Snake: A y B atenuados y deshabilitados; Snake usa las 4 direcciones y Arkanoid `←` `→`.
- [x] En Asteroids se puede rotar, propulsar y disparar a la vez (multitáctil).
- [x] Al pulsar, el botón baja y se ilumina; al soltar, vuelve y se emite el `keyup`.
- [x] Un botón pulsado no queda atascado al pausar, terminar la partida, cambiar de app o cancelar el toque.
- [x] En 360×740 y 740×360, HUD, pantalla y mando caben sin scroll en los cuatro juegos, y el mando no tapa el canvas.
- [x] Tocar los botones no selecciona texto, no hace zoom ni abre el menú contextual.
- [x] Con `prefers-reduced-motion: reduce`, la gema no pulsa.
- [x] `grep` de `top`, `west`, `east` y `wide` en `touch-controls.tsx` y `globals.css` no encuentra restos del diseño anterior.
- [x] `npm run lint` y `npm run build` pasan.
- [x] Verificado con Playwright MCP emulando un dispositivo táctil (capturas en `./playwright-sreenshots`).

---

## Decisiones

- **Sí:** solo A y B, como la referencia. **No:** conservar los 4 huecos de la SPEC 11 ni añadir un botón ancho: se aleja del diseño y la tabla de teclas ya cabe en 2 botones.
- **Sí:** en Tetris A = caída (`Space`) y B = rotar (`X`). **No:** invertirlos; A es la acción principal y `↑` ya rota.
- **Sí:** siempre neón. **No:** variantes por skin: multiplica el trabajo de diseño y no lo pidió el usuario.
- **Sí:** hub con gema pulsante, desactivada con `prefers-reduced-motion`. **No:** hub estático.
- **Sí:** botones sin uso atenuados y deshabilitados (SPEC 11). **No:** ocultarlos, para que la forma del mando sea igual en los cuatro juegos.
- **Sí:** mismo mecanismo de entrada (eventos `keydown`/`keyup` sobre `window`). **No:** tocar los motores.
- **Sí:** vertical con carcasa única y horizontal con mitades a los lados de la pantalla. **No:** carcasa de ancho completo en horizontal: roba alto a la pantalla del juego.
- **Sí:** reutilizar `--pixel`, `--cyan` y `--magenta` del sitio. **No:** copiar las fuentes y variables de `gamepad.html`.

---

## Riesgos

| Riesgo                                                | Mitigación                                                                                 |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| La cruceta de 144 px no cabe en 740×360               | Escalar con `svh` y `clamp()`; comprobar el alto total con HUD y pantalla.                 |
| Botones más pequeños son más difíciles de pulsar      | Mantener un área táctil mínima de 44 px por botón de cruceta y 56 px por botón A/B.        |
| `box-shadow` y filtros `drop-shadow` pesan en móviles | Usar el brillo solo en estado pulsado; si hay tirones, quitar el `filter` de la flecha.    |
| Quedan referencias a los huecos antiguos en la skill  | Buscar `wide`, `top`, `west` y `east` en `.claude/skills/integrar-juego/` al actualizarla. |

---

## Lo que **no** está en esta spec

- Mando que cambie con las skins.
- Teclado físico, vibración, sonido o gamepad físico.
- Interruptor para ocultar o recolocar el mando.
- Cambios en el HUD, el reproductor, los motores o el resto del sitio.

Cada uno, si llega, va en su propia spec.
