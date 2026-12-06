# SPEC 11 — Controles táctiles y reproductor móvil

> **Estado:** Implementado
> **Depende de:** SPEC 05 (motor + reproductor), SPEC 08 (Tetris y registro de pantallas), SPEC 09 (Arkanoid), SPEC 10 (Snake)
> **Fecha:** 2026-12-05
> **Objetivo:** Poder jugar los cuatro juegos en un móvil con pantalla táctil, en vertical y horizontal, con un mando en pantalla (cruceta a la izquierda, botones de acción a la derecha).

---

## Alcance

**Dentro:**

1. **Componente `components/touch-controls.tsx`:** mando con cruceta de 4 direcciones a la izquierda y, a la derecha, 4 botones como en el boceto: arriba, izquierda, derecha y uno ancho abajo. Recibe el `id` del juego.
2. **Activación:** visible solo con `@media (pointer: coarse)`. En escritorio con ratón no se ve ni cambia nada.
3. **Posición:** en vertical, debajo de la pantalla del juego; en horizontal, cruceta a la izquierda de la pantalla y acciones a la derecha. Nunca encima del canvas.
4. **Entrada:** cada botón emite `keydown` al pulsar y `keyup` al soltar sobre `window`, con `key` y `code`. Los motores no cambian su lectura de teclado.
5. **Arkanoid:** además de `←` `→`, arrastrar el dedo sobre el canvas mueve la paleta (`mousemove` pasa a `pointermove`; el canvas lleva `touch-action: none`).
6. **Reproductor compacto** (solo `pointer: coarse` y solo en `/juegos/[id]/jugar`):
   - Se ocultan `Nav`, el pie de página y `.crt-bottom`.
   - El HUD (datos, skin y PAUSA / FIN / SALIR) ocupa como máximo dos filas en vertical.
   - Los tres botones de skin pasan a un `<select>` «SKIN» dentro del HUD.
   - Pantalla y mando caben sin scroll. El leaderboard queda debajo, accesible con scroll.

**Fuera de alcance (para specs futuras):**

- Resto del sitio en móvil (Home, biblioteca, detalle, Salón, Acerca, Auth).
- Gestos (swipe), salvo el arrastre de Arkanoid.
- Gamepad físico, vibración y sonido.
- Forzar orientación, pantalla completa y PWA.
- Interruptor para mostrar u ocultar el mando.

---

## Modelo de datos

No hay datos persistidos nuevos. Solo un mapa constante en `touch-controls.tsx`, de `id` de juego a la tecla de cada botón. Un botón sin tecla se ve atenuado y queda deshabilitado.

| `id`        | Cruceta                             | Botón ancho (abajo) | Botón arriba | Botones izquierda y derecha |
| ----------- | ----------------------------------- | ------------------- | ------------ | --------------------------- |
| `asteroids` | `←` `→` rotar, `↑` propulsar        | `Space` disparar    | sin uso      | sin uso                     |
| `tetris`    | `←` `→` mover, `↓` bajar, `↑` rotar | `Space` caída       | `X` rotar    | sin uso                     |
| `arkanoid`  | `←` `→`                             | sin uso             | sin uso      | sin uso                     |
| `snake`     | `←` `→` `↑` `↓`                     | sin uso             | sin uso      | sin uso                     |

Los botones de la cruceta sin uso en un juego también se atenúan.

---

## Plan de implementación

1. **Mando.** Crear `components/touch-controls.tsx` y sus estilos en `app/globals.css`, y montarlo en `components/game-player.tsx`. Usar eventos de puntero con captura, de modo que `pointerup`, `pointercancel` y `lostpointercapture` emitan el `keyup`. Soltar también las teclas al desmontar, pausar o terminar la partida. Cada botón es un `<button>` con `aria-label`, sin foco al tocarlo, sin selección de texto ni menú contextual (`touch-action: none`, `user-select: none`).
2. **Repetición en Tetris.** El motor de Tetris mueve una vez por `keydown` y depende de la repetición del teclado, así que el mando repite `keydown` mientras se mantiene `←`, `→` o `↓` en `tetris` (primera repetición a 170 ms, luego cada 50 ms). Rotar y caída no se repiten.
3. **Arrastre en Arkanoid.** Cambiar el listener en `lib/arkanoid/engine.ts` a `pointermove` (también en `destroy()`) y añadir `touch-action: none` en `components/arkanoid-screen.tsx`.
4. **HUD y skin.** En `game-player.tsx`, añadir el `<select>` de skin para `pointer: coarse`, reutilizando `chooseSkin`, y quitarle el foco tras elegir.
5. **Layout.** En `app/globals.css`, reglas de `pointer: coarse` y `orientation` para ocultar `Nav`, pie y `.crt-bottom` en el reproductor (por ejemplo con `body:has(.av-player)`) y dimensionar la pantalla con `svh`, tanto en 4:3 como en 1:2 (Tetris).
6. **Documentación.** Actualizar `references/implemented-games.md` (controles táctiles) y añadir en `.claude/skills/integrar-juego/` el paso de definir el mapa del mando para cada juego nuevo.

---

## Criterios de aceptación

- [x] En un dispositivo táctil, los cuatro juegos se pueden jugar de principio a fin solo con el dedo.
- [x] Cada botón hace lo que indica la tabla; los no usados se ven atenuados.
- [x] Mantener pulsado rota y propulsa en Asteroids y mueve la paleta en Arkanoid; al soltar, se detiene.
- [x] En Tetris, mantener `←`, `→` o `↓` repite el movimiento.
- [x] En Asteroids se puede rotar, propulsar y disparar a la vez (multitáctil).
- [x] En Arkanoid, arrastrar sobre el canvas mueve la paleta sin hacer scroll; el ratón sigue funcionando en escritorio.
- [x] En 360×740 (vertical) y 740×360 (horizontal), HUD, pantalla y mando caben sin scroll en los cuatro juegos.
- [x] El mando no tapa el canvas.
- [x] La skin se cambia desde el desplegable y se conserva al recargar.
- [x] Tocar los botones no selecciona texto, no hace zoom ni abre el menú contextual.
- [x] Al guardar la puntuación se puede escribir el nombre y enviar desde el móvil.
- [x] En escritorio con ratón, el reproductor se ve y se controla igual que antes.
- [x] `npm run lint` y `npm run build` pasan.
- [x] Verificado con Playwright MCP emulando un dispositivo táctil (capturas en `./playwright-sreenshots`) y probado en un móvil real.

---

## Decisiones

- **Sí:** mando en pantalla según el boceto del usuario. **No:** solo gestos o híbrido.
- **Sí:** mando fuera del canvas, para que los dedos no tapen el juego. **No:** superpuesto y semitransparente, aunque el boceto lo dibuja encima.
- **Sí:** misma forma de mando en los cuatro juegos, con botones atenuados. **No:** un mando distinto por juego.
- **Sí:** emitir eventos de teclado, para no tocar la lógica de los motores. **No:** añadir una API de entrada a cada motor.
- **Sí:** detección por `pointer: coarse`. **No:** por ancho de pantalla o con interruptor manual.
- **Sí:** vertical y horizontal. **No:** forzar una orientación.
- **Sí:** solo el reproductor. **No:** todo el sitio.
- **Sí (a confirmar al revisar):** skin como `<select>` en móvil, como en la captura del usuario. En escritorio siguen los tres botones.

---

## Riesgos

- **La captura del móvil no coincide con `main`:** muestra un desplegable «SKIN» que el código actual no tiene. Confirmar qué versión sirve ese servidor antes de implementar.
- **Teclas atascadas** si se pierde el evento de soltar (llamada entrante, cambio de app): soltar todo también en `blur` y `visibilitychange`.
- **Pantallas muy bajas en horizontal:** la barra del navegador resta alto; usar `svh`.
- **Probar en red local:** `next dev` necesita la IP del equipo en `allowedDevOrigins` (`next.config.ts`).
