# SPEC 13 — Rendimiento: Lighthouse ≥ 90 en móvil

> **Estado:** Aprobado
> **Depende de:** SPEC 02 (Home), SPEC 08 (Tetris y registro de pantallas), SPEC 11 (reproductor móvil)
> **Fecha:** 2026-12-07
> **Objetivo:** Llegar a Performance ≥ 90 en Lighthouse móvil en Home, biblioteca y reproductor, medido sobre el build de producción y sin que cambie el aspecto del sitio.

---

## Contexto

El informe de partida (70 %) se tomó sobre `npm run dev` y con extensiones de Chrome activas. Los avisos de minificar JS y CSS, `next-devtools` y el WebSocket de la bfcache vienen de ese entorno. La línea base real se mide en el paso 1.

---

## Alcance

**Dentro:**

1. **Rutas:** `/`, `/juegos` y `/juegos/[id]/jugar` (se mide `/juegos/asteroids/jugar`).
2. **Medición** con `npx lighthouse` sobre `npm run build && npm start`: categoría Performance, perfil móvil por defecto, mediana de 3 pasadas, antes y después.
3. **Carga por juego (se aplica siempre):** en `components/game-player.tsx`, cada pantalla de `SCREENS` se carga con `next/dynamic`, de modo que solo se descarga el motor del juego abierto.
4. **Mejoras condicionales (solo si una ruta queda por debajo de 90)**, eligiendo según lo que señale su informe:
   - Animaciones y efectos de `app/globals.css` (por ejemplo `gridscroll`): animarlos con `transform` u `opacity` en lugar de propiedades que repintan.
   - Fuentes en `app/layout.tsx`: ajustar precarga y quitar solo pesos que ningún estilo use.
   - Imágenes de portada: prioridad y `sizes` de la que sea el LCP.
   - JavaScript de cliente: diferir lo que no haga falta en la primera carga (por ejemplo, Supabase en el reproductor).
   - HUD del reproductor: mostrar vidas, nivel y líneas con su valor inicial desde el primer pintado, sin esperar al motor (añadida durante la implementación, porque los corazones de vidas eran el LCP).
   - Top 10 del reproductor: lo envía el servidor por streaming (`getLeaderboard`) y el navegador solo lo vuelve a pedir al guardar o reintentar (añadida durante la implementación, porque la puntuación del ranking pasó a ser el LCP).
5. **Documentación:** añadir en `.claude/skills/integrar-juego/` que las pantallas nuevas se registran en `SCREENS` con `next/dynamic`.

**Fuera de alcance (para specs futuras):**

- Detalle (`/juegos/[id]`), Salón, Acerca y Auth.
- Perfil de escritorio como objetivo (se puede anotar, no condiciona).
- Accesibilidad, Best Practices y SEO.
- Cambios visuales: quitar o simplificar efectos, brillos, animaciones o familias de fuente.
- Despliegue, CDN, PWA, service worker y medición con usuarios reales.
- Reescribir los motores de juego.
- Presupuestos de rendimiento en CI.

---

## Modelo de datos

No hay datos nuevos. Los resultados se anotan en la sección «Mediciones» de esta spec.

---

## Plan de implementación

1. **Línea base.** `npm run build && npm start` y Lighthouse en las tres rutas. Anotar en «Mediciones» Performance, FCP, LCP, TBT y CLS. Guardar capturas de las tres rutas con Playwright en `./playwright-sreenshots` para comparar al final. Los informes de Lighthouse no se suben a git.
2. **Carga por juego.** Leer la guía de lazy loading en `node_modules/next/dist/docs/01-app/` y aplicar `next/dynamic` a las cinco pantallas, con un marcador de carga que ocupe el mismo tamaño que la pantalla (sin salto de layout). Comprobar que los cinco juegos arrancan, pausan, terminan y reinician.
3. **Segunda medición.** Repetir Lighthouse. Si las tres rutas están en 90 o más, saltar al paso 5.
4. **Mejoras condicionales.** En cada ruta por debajo de 90, aplicar una mejora de la lista del alcance, volver a medir y conservarla solo si mejora la métrica que atacaba. Repetir hasta llegar a 90 o agotar la lista. Si no se llega sin cambios visuales, parar y consultar.
5. **Cierre.** Anotar la medición final, actualizar la skill `integrar-juego`, comparar capturas y pasar `npm run lint` y `npm run build`.

---

## Criterios de aceptación

- [ ] La mediana de 3 pasadas de Lighthouse móvil da Performance ≥ 90 en `/`, `/juegos` y `/juegos/asteroids/jugar`.
- [ ] «Mediciones» tiene los valores de antes y después de las tres rutas.
- [ ] Al abrir `/juegos/snake/jugar` no se descarga el código de los otros cuatro motores.
- [ ] Los cinco juegos arrancan, pausan, terminan, reinician, cambian de skin y guardan puntuación como antes.
- [ ] El reproductor no da un salto de layout al cargar la pantalla del juego.
- [ ] El mando táctil sigue funcionando (SPEC 11 y 12).
- [ ] Las capturas de antes y después de las tres rutas no muestran diferencias visuales.
- [ ] La skill `integrar-juego` indica registrar las pantallas con `next/dynamic`.
- [ ] `npm run lint` y `npm run build` pasan, sin dependencias nuevas en `package.json`.

---

## Mediciones

| Ruta                      | Momento | Perf. | FCP   | LCP   | TBT    | CLS |
| ------------------------- | ------- | ----- | ----- | ----- | ------ | --- |
| `/`                       | Antes   | 94    | 0,8 s | 3,0 s | 47 ms  | 0   |
| `/`                       | Después |       |       |       |        |     |
| `/juegos`                 | Antes   | 99    | 0,8 s | 2,0 s | 52 ms  | 0   |
| `/juegos`                 | Después |       |       |       |        |     |
| `/juegos/asteroids/jugar` | Antes   | 73    | 0,8 s | 4,0 s | 570 ms | 0   |
| `/juegos/asteroids/jugar` | Después |       |       |       |        |     |

---

## Decisiones

- **Sí:** medir sobre el build de producción local. **No:** `next dev`, que no está minificado e incluye herramientas de desarrollo.
- **Sí:** objetivo ≥ 90 en móvil. **No:** ≥ 95 ni objetivo solo de escritorio.
- **Sí:** Home, biblioteca y reproductor. **No:** todas las rutas.
- **Sí:** sin cambios visibles. **No:** recortar estética para subir puntuación.
- **Sí:** carga por juego aunque la ruta ya cumpla, porque el coste crece con cada juego nuevo. **No:** aplicar el resto de mejoras sin que la medición las pida.
- **Sí:** `npx lighthouse`, sin instalarlo en el proyecto. **No:** medir a mano en DevTools.

---

## Riesgos

| Riesgo                                                                             | Mitigación                                                              |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| La puntuación varía entre pasadas                                                  | Mediana de 3, con el equipo sin otras cargas.                           |
| Pulsar PAUSA o FIN antes de que cargue la pantalla                                 | Probarlo con red lenta; el estado no debe perderse al montar el motor.  |
| `/juegos` depende de la respuesta de Supabase                                      | Anotar si el LCP varía por la red; las tarjetas ya salen sin esperarla. |
| Local en `localhost` no refleja la latencia desplegada                             | Se acepta; medir el despliegue queda fuera de esta spec.                |
| Lighthouse necesita Chrome y en Windows puede fallar al borrar su carpeta temporal | Comprobar que el informe se generó aunque el comando termine con error. |
