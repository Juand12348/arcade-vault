# SPEC — DISCO DUELO: catálogo, leaderboard y documentación

> **Estado:** Aprobado
> **Depende de:** `01-motor.md`, SPEC 06 (tablas `games`/`scores`), SPEC 07 (catálogo, portada y leaderboard compartido)
> **Fecha:** 2026-12-04
> **Objetivo:** Publicar `disco-duelo` en el catálogo y conectarlo al leaderboard de Supabase igual que los demás juegos.

---

## Alcance

**Dentro:**

1. **Catálogo:** entrada al final de `GAMES` en `lib/games.ts` (primer juego de categoría `VERSUS`).
2. **Supabase:** migración `insert` en `public.games`. Sin tablas ni políticas nuevas.
3. **Portada:** captura PNG del canvas real (800×600), en pleno juego con ambos mazos y el disco visibles, en `public/covers/disco-duelo.png`.
4. **Leaderboard:** tarjeta, detalle, pantalla de juego y `/salon` muestran el top real con los componentes y funciones existentes, sin cambios.
5. **Documentación:** fila y sección en `references/implemented-games.md`; en `CLAUDE.md`, "cuatro juegos reales" pasa a "cinco" e incluye DISCO DUELO.

**Fuera de alcance (para specs futuras):**

- Cambios en `lib/home-data.ts`.
- Filtros por categoría en `/juegos`.
- Mover la entrada de `references/game-suggestions-todo.md`: lo gestiona `@game-planner`.
- Auth, antitrampas, moderación.

## Modelo de datos

Sin tablas ni columnas nuevas. Una fila:

```sql
insert into public.games (id, title) values ('disco-duelo', 'DISCO DUELO');
```

Entrada del catálogo, con el tipo `Game` existente:

```ts
// lib/games.ts
{
  id: "disco-duelo",
  title: "DISCO DUELO",
  short: "Marca antes que la máquina.",
  long: "Hockey de mesa contra la CPU. Gana cinco partidos a tres goles ante un rival cada vez más rápido y preciso. Cuanto antes y con más ventaja ganes, más puntos. Si pierdes uno, se acabó.",
  cat: "VERSUS",
  cover: "/covers/disco-duelo.png",
  color: "cyan",
},
```

Fila para la tabla de `references/implemented-games.md`:

| `id`          | Categoría / color | Canvas  | HUD extra | Controles        |
| ------------- | ----------------- | ------- | --------- | ---------------- |
| `disco-duelo` | VERSUS / cyan     | 800×600 | Nivel     | Flechas o `WASD` |

La sección `## Disco Duelo` indica: spec en `specs/game-jam/disco-duelo/`, creado desde cero, 5 partidos a 3 goles contra la CPU, resumen de la puntuación y que perder un partido termina la partida.

## Plan de implementación

1. Añadir la entrada en `lib/games.ts`.
2. Aplicar la migración con `apply_migration`; verificar con `execute_sql` y `get_advisors` (seguridad).
3. Capturar la portada con Playwright MCP y revisar tarjeta, `MiniCard` y detalle.
4. Actualizar `references/implemented-games.md` y `CLAUDE.md`.
5. `npm run lint`, `npm run build` y verificación con Playwright MCP (capturas en `./playwright-sreenshots`), incluido guardar una puntuación y 375 px.

## Criterios de aceptación

- [ ] `/juegos` muestra la tarjeta DISCO DUELO con categoría `VERSUS`, y `/juegos/disco-duelo` carga su detalle.
- [ ] `games` contiene una fila `disco-duelo` con título `DISCO DUELO`, y las anteriores siguen intactas.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'disco-duelo'` y aparece en el leaderboard sin recargar.
- [ ] El mismo top se ve en tarjeta, detalle, pantalla de juego y la pestaña DISCO DUELO de `/salon`.
- [ ] `public/covers/disco-duelo.png` es una captura real y se ve bien en tarjeta, `MiniCard` y detalle.
- [ ] A 375 px `/juegos`, `/juegos/disco-duelo` y `/juegos/disco-duelo/jugar` no tienen scroll horizontal.
- [ ] Asteroids, Tetris, Arkanoid y Snake funcionan igual que antes.
- [ ] `references/implemented-games.md` y `CLAUDE.md` describen el quinto juego.
- [ ] `get_advisors` de seguridad no reporta avisos nuevos.
- [ ] `npm run lint` y `npm run build` sin errores; `grep` de `service_role` y `sb_secret` en `app/`, `components/`, `lib/` sin resultados.

## Decisiones tomadas y descartadas

- **Sí:** `id` `disco-duelo`, título `DISCO DUELO`, categoría `VERSUS`. (Vienen del to-do de sugerencias.) `VERSUS` ya existe en el tipo `Category`.
- **Sí:** color `cyan`, el mismo del mazo del jugador, aunque Tetris ya lo use: solo hay cuatro colores. **No:** añadir un color nuevo.
- **Sí:** aspecto 4:3 por defecto, sin campo `aspect`.
- **Sí:** reutilizar sin cambios `submitScore`, `Leaderboard` y las lecturas de Supabase.

## Riesgos

| Riesgo                                                    | Mitigación                                                           |
| --------------------------------------------------------- | -------------------------------------------------------------------- |
| La entrada del catálogo se publica sin la fila en `games` | Aplicar la migración en la misma entrega y probar un guardado.       |
| La migración va contra el proyecto remoto.                | Es un único `insert`; comprobar antes con `execute_sql` que no está. |
| La portada, muy oscura, no se distingue en `MiniCard`.    | Capturar con disco y mazos visibles y revisar los tres formatos.     |
| Puntuaciones falsas enviadas desde el cliente.            | Riesgo ya asumido en la plataforma; solo aplica el límite de la BD.  |

## Qué **no** está en esta spec

- Reglas, motor y pantalla (`01-motor.md`).
- Cambios en el Home o filtros por categoría.
- Auth, antitrampas, moderación, tests con framework.
