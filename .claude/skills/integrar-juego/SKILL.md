---
name: integrar-juego
description: Porta un juego de references/started-games (Tetris, Arkanoid, etc.) o un juego nuevo a un motor TypeScript, lo integra en el reproductor de Arcade Vault y lo conecta al leaderboard de Supabase. Úsala cuando se pida "integrar", "portar" o "añadir un juego", o se nombre una carpeta de started-games.
argument-hint: <carpeta de started-games, p. ej. 03-tetris>
---

# Integrar un juego en Arcade Vault

Repite el patrón de las SPEC 05 (motor + reproductor), 06 (Supabase) y 07 (catálogo, portada, leaderboard compartido). Léelas si dudas: `specs/05-*.md`, `specs/06-*.md`, `specs/07-*.md`.

Entrada: `$ARGUMENTS` = carpeta en `references/started-games/` o descripción de un juego nuevo.

Antes de escribir código lee la guía relevante en `node_modules/next/dist/docs/` (Next 16 / `cacheComponents`), como exige `CLAUDE.md`. Responde en español.

## 1. Entender el juego

Lee su `CLAUDE.md`, `README.md`, `game.js` y, si existen, `levels.js` y `assets/`. Anota: tamaño del canvas, controles, qué HUD tiene (vidas, nivel, líneas), cómo puntúa y cómo termina.

## 2. Spec primero (el proyecto usa Spec Driven Design)

**Antes de crear el archivo de la spec, lee la skill `/spec`**: `~/.claude/skills/spec/SKILL.md` y su `template.md` (misma carpeta). Tiene `disable-model-invocation`, así que no se puede lanzar con la herramienta Skill: léela con Read y sigue su flujo tú mismo. Si no existe en esa ruta, avisa al usuario y no inventes el formato.

Aplica lo que dice `/spec`, con estos ajustes para este proyecto:

- **Fases 1–2 (contexto y preguntas):** lee `CLAUDE.md` y las dos specs más recientes de `specs/` (convenciones e idioma: español). Haz las preguntas de la fase 2 con `AskUserQuestion`, en bloques de 3–5, dando por resueltas las que ya salen del juego de referencia. Imprescindibles: `id` (minúsculas; será la ruta y `games.id`), título visible, categoría/color, qué estadísticas muestra el HUD (vidas, nivel, líneas…) y si el canvas no es 4:3.
- **Fase 3 (redacción):** sigue la estructura de `template.md`, apoyándote en las specs 05–07 como modelo de contenido (alcance dentro/fuera, modelo de datos, plan, criterios, decisiones, riesgos).
- **Fase 4 (guardado):** número secuencial, fecha leída de `date +%F`, estado `Borrador` (o la palabra que usen las specs existentes) y `specs/.spec-config.yml` solo si falta. No la marques como aprobada tú.
- **Reglas duras de `/spec`:** no escribas código mientras redactas la spec y no propongas implementarla al guardarla.

**Detente tras guardar la spec y pide aprobación al usuario**; solo continúa con el paso 3 cuando la apruebe (o ejecute `/spec-impl NN-slug`).

## 3. Motor: `lib/<id>/engine.ts`

Copia la forma de `lib/asteroids/engine.ts`:

- `create<Juego>(canvas, callbacks)` devuelve `{ pause, resume, restart, end, destroy }`.
- Callbacks: `onScore` y `onGameOver(finalScore)` siempre; `onLives` / `onLevel` (u otros, p. ej. líneas) solo si el juego los tiene.
- Sin `document` ni globals de módulo: todo el estado en la clausura. Listeners en `window`, quitados en `destroy()` junto con `cancelAnimationFrame`.
- `dt` con tope de 50 ms; al reanudar, `lastTime = null` para que el primer `dt` sea 0.
- `preventDefault` de las teclas del juego (flechas, Espacio) salvo si el foco está en `input`/`textarea` (copia `swallow`), para que el modal de nombre siga funcionando.
- Elimina HUD, overlays de pausa/GAME OVER y reinicio con tecla del original: los pone la plataforma.
- Resolución lógica fija; el escalado lo hace CSS.
- Assets (`assets/`) a `public/<id>/`; `levels.js` a un módulo TS.
- Estética original dentro del marco `.crt`; sin rediseño.

## 4. Pantalla: `components/<id>-screen.tsx`

Copia `components/asteroids-screen.tsx`: callbacks en `cbRef`, un único `useEffect` que crea y destruye el motor (compatible con Strict Mode), y efectos que traducen las props `paused`, `runId` y `endSignal` a `pause/resume`, `restart` y `end`.

## 5. Reproductor: registro de pantallas por id

Registra la pantalla en el mapa `SCREENS` de `components/game-player.tsx` **con `next/dynamic`**, nunca con un `import` estático (SPEC 13: cada ruta descarga solo su motor):

```tsx
<id>: dynamic(
  () => import("@/components/<id>-screen").then((m) => m.<Juego>Screen),
  { loading },
),
```

Añade también los valores iniciales de vidas, nivel y líneas en el mapa `HUD` del mismo archivo, iguales a los del motor: se pintan antes de que el motor descargue. En la pantalla, `lastEndSignal` empieza en `useRef(0)` para no perder un FIN pulsado mientras cargaba.

El HUD muestra vidas/nivel solo si el juego los emite; el resto (pausa, FIN, modal, `submitScore`, `Leaderboard`) no cambia. Si el canvas no es 4:3 (p. ej. Tetris 300×600), ajusta el aspecto de `.crt-screen` por juego; si hace falta CSS nuevo, diseña con `/frontend-design`.

### Mando táctil

Define el mapa del juego en `PADS` de `components/touch-controls.tsx` (clave = `id`): a qué tecla (`code`) y etiqueta corresponde cada hueco: la cruceta (`up`, `left`, `right`, `down`) y los botones `a` (magenta, acción principal) y `b` (cian, secundaria). Los huecos sin tecla quedan atenuados y deshabilitados. El aspecto es el mando neón (SPEC 12) y no cambia por juego. El mando emite `keydown`/`keyup` sobre `window`, así que el motor debe leer esas teclas. Si el motor mueve una vez por `keydown` (sin estado de tecla pulsada), añade el juego a la repetición del mando. Si el juego usa el ratón, pásalo a `pointermove` y pon `touch-action: none` en el canvas. Anota el mapa en `references/implemented-games.md`.

## 6. Catálogo

Añade la entrada en `lib/games.ts` (`id`, `title`, `short`, `long`, `cat`, `cover: "/covers/<id>.png"`, `color`). Rutas, `generateStaticParams`, tarjeta, Home, detalle y estadísticas salen de `GAMES`; no hay que tocarlos.

## 7. Supabase (MCP `supabase`)

- `apply_migration`: `insert into public.games (id, title) values ('<id>', '<TÍTULO>');`. No se crean tablas ni políticas: `scores` y su RLS ya sirven a todos los juegos.
- Verifica con `execute_sql` y `get_advisors` (seguridad).
- El tope de la BD es `score <= 10000000`; comprueba que el juego no lo supere.
- Se reutilizan sin cambios: `submitScore`, `fetchLeaderboard`, `getLeaderboard`, `getGameStats`, `getGames`, `components/leaderboard.tsx`. `/salon` crea la pestaña a partir de `games`.

## 8. Portada

Con la app corriendo, usa Playwright MCP para capturar el canvas de `/juegos/<id>/jugar` y guárdalo en `public/covers/<id>.png`. Revisa que se vea bien en tarjeta, `MiniCard` y detalle.

## 9. Verificación (no declares terminado sin esto)

- `npm run lint` y `npm run build` sin errores; aparece la ruta nueva.
- Playwright MCP (capturas en `./playwright-sreenshots`): controles (también el mando táctil, emulando `pointer: coarse` en 360×740 y 740×360), PAUSA/REANUDAR, FIN, JUGAR DE NUEVO sin acelerar el juego, salir y volver sin bucles duplicados.
- Terminar partida y GUARDAR PUNTUACIÓN crea fila con `game_id='<id>'` y aparece en el leaderboard sin recargar; mismo top en tarjeta, detalle, pantalla de juego y `/salon`.
- Asteroids y los demás juegos siguen igual.
- 375 px sin scroll horizontal; consola sin errores ni avisos de hidratación.
- `grep` de `service_role` y `sb_secret` en `app/`, `components/`, `lib/` sin resultados.
- Marca la spec como `Implementado` y tilda sus criterios.

## Fuera de alcance por defecto

Sonido, gamepad, Auth, antitrampas o moderación, cambios de jugabilidad, tests automatizados (no hay framework).
