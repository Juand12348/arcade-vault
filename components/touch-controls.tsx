"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";

type Slot = "up" | "left" | "right" | "down" | "a" | "b";
// code = KeyboardEvent.code que se emite; label = lo que se lee en el botón.
type Binding = { code: string; label: string };

const arrows = {
  up: { code: "ArrowUp", label: "Arriba" },
  left: { code: "ArrowLeft", label: "Izquierda" },
  right: { code: "ArrowRight", label: "Derecha" },
  down: { code: "ArrowDown", label: "Abajo" },
};

// Un hueco sin entrada se ve atenuado y deshabilitado.
const PADS: Record<string, Partial<Record<Slot, Binding>>> = {
  asteroids: {
    left: { code: "ArrowLeft", label: "Rotar a la izquierda" },
    right: { code: "ArrowRight", label: "Rotar a la derecha" },
    up: { code: "ArrowUp", label: "Propulsar" },
    a: { code: "Space", label: "Disparar" },
  },
  tetris: {
    left: arrows.left,
    right: arrows.right,
    down: { code: "ArrowDown", label: "Bajar" },
    up: { code: "ArrowUp", label: "Rotar" },
    a: { code: "Space", label: "Caída" },
    b: { code: "KeyX", label: "Rotar" },
  },
  arkanoid: { left: arrows.left, right: arrows.right },
  snake: arrows,
  frogger: arrows,
};

// El motor de Tetris mueve una vez por keydown: el mando imita la repetición del teclado.
const REPEATS = new Set(["ArrowLeft", "ArrowRight", "ArrowDown"]);
const REPEAT_DELAY = 170;
const REPEAT_EVERY = 50;

// Flechas de la referencia gamepad.html (viewBox 24×24).
const DPAD: [Slot, string][] = [
  ["up", "M12 4 L20 16 L4 16 Z"],
  ["right", "M8 4 L20 12 L8 20 Z"],
  ["down", "M4 8 L20 8 L12 20 Z"],
  ["left", "M16 4 L16 20 L4 12 Z"],
];
const ACTIONS: [Slot, string][] = [
  ["b", "B"],
  ["a", "A"],
];

// Los motores leen unos `key` y otros `code`, así que se envían los dos.
const emit = (type: "keydown" | "keyup", code: string) => {
  const key = code === "Space" ? " " : code === "KeyX" ? "x" : code;
  window.dispatchEvent(
    new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }),
  );
};

export function TouchControls({
  gameId,
  active,
}: {
  gameId: string;
  active: boolean;
}) {
  // Tecla pulsada → temporizador de su repetición (undefined si no repite).
  const held = useRef(new Map<string, number | undefined>());
  const pad = PADS[gameId] ?? {};

  const press = (code: string) => {
    if (!active || held.current.has(code)) return;
    const repeat = (delay: number) =>
      window.setTimeout(() => {
        emit("keydown", code);
        held.current.set(code, repeat(REPEAT_EVERY));
      }, delay);
    emit("keydown", code);
    held.current.set(
      code,
      gameId === "tetris" && REPEATS.has(code)
        ? repeat(REPEAT_DELAY)
        : undefined,
    );
  };
  const release = (code: string) => {
    if (!held.current.has(code)) return;
    window.clearTimeout(held.current.get(code));
    held.current.delete(code);
    emit("keyup", code);
  };

  // Suelta todo al pausar, terminar, desmontar o perder el foco de la app.
  useEffect(() => {
    const keys = held.current;
    const releaseAll = () => {
      keys.forEach((timer, code) => {
        window.clearTimeout(timer);
        emit("keyup", code);
      });
      keys.clear();
    };
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", releaseAll);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", releaseAll);
      releaseAll();
    };
  }, [active, gameId]);

  const button = (slot: Slot, children: ReactNode) => {
    const binding = pad[slot];
    const up = () => binding && release(binding.code);
    const isAction = slot === "a" || slot === "b";
    return (
      <button
        key={slot}
        type="button"
        className={`touch-btn ${isAction ? "ab" : "dp"} ${isAction ? slot : `dp-${slot}`}`}
        aria-label={binding?.label ?? "Sin uso"}
        disabled={!binding}
        onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
          e.preventDefault(); // sin foco: Espacio y flechas siguen siendo del juego
          e.currentTarget.setPointerCapture(e.pointerId);
          if (binding) press(binding.code);
        }}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onContextMenu={(e) => e.preventDefault()}
      >
        {children}
      </button>
    );
  };

  return (
    <div className="touch-pad gp" role="group" aria-label="Mando">
      <div className="touch-dpad gp-dpad">
        {DPAD.map(([slot, path]) =>
          button(
            slot,
            <svg className="dp-arrow" viewBox="0 0 24 24" aria-hidden="true">
              <path d={path} fill="currentColor" />
            </svg>,
          ),
        )}
        <div className="dp-hub" aria-hidden="true">
          <span className="dp-hub-gem" />
        </div>
      </div>
      <div className="touch-actions gp-actions">
        {ACTIONS.map(([slot, letter]) =>
          button(
            slot,
            <>
              <span className="ab-ring" aria-hidden="true" />
              <span className="ab-letter" aria-hidden="true">
                {letter}
              </span>
            </>,
          ),
        )}
      </div>
    </div>
  );
}
