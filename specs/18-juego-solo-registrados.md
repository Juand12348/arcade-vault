# SPEC 18 — Solo los usuarios registrados pueden jugar

> **Estado:** Aprobado
> **Depende de:** SPEC 14 y 15 (autenticación), SPEC 17 (`safeNext`)
> **Fecha:** 2026-12-23
> **Objetivo:** Exigir cuenta para jugar y para guardar puntuaciones. Sustituye al modo invitado de la SPEC 14.

## Enfoques

- **Elegido:** guardia en `proxy.ts` (un solo sitio, conserva el prerenderizado) y RLS en `scores`.
- Descartado: comprobar la sesión en cada página (repite la lectura y complica el prerenderizado).
- Descartado: solo la pantalla, sin RLS (la API seguía aceptando puntuaciones anónimas).

## Pasos

1. `proxy.ts`: sin sesión, `/juegos/[id]/jugar` redirige a `/auth?next=<ruta>`.
2. `auth-form`: volver a `next` (validado con `safeNext`) tras entrar por correo, OAuth o confirmación; quitar «JUGAR COMO INVITADO».
3. Textos que prometen jugar sin cuenta (Home y FAQ) y nombre por defecto del reproductor.
4. Migración: `insert` en `scores` solo para `authenticated`.
5. `CLAUDE.md`.

## Criterios de aceptación

- [ ] Sin sesión, `/juegos/asteroids/jugar` redirige a `/auth?next=%2Fjuegos%2Fasteroids%2Fjugar`.
- [ ] `/`, `/juegos`, `/juegos/[id]`, `/salon` y `/acerca` siguen públicas.
- [ ] Al iniciar sesión se vuelve al juego elegido.
- [ ] Un `insert` anónimo en `scores` se rechaza; con sesión funciona.

## Fuera de alcance

Ligar `scores` a la cuenta (`user_id`) y antitrampas: un usuario registrado puede escribir cualquier nombre.
