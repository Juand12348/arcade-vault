"use client";

import { useEffect, useRef } from "react";
import { createFrogger, type FroggerEngine } from "@/lib/frogger/engine";
import type { SkinId } from "@/lib/skins";

type Props = {
  paused: boolean;
  runId: number; // cambia en cada "JUGAR DE NUEVO" para reiniciar
  endSignal: number; // se incrementa al pulsar FIN
  skin: SkinId;
  onScore(n: number): void;
  onLives(n: number): void;
  onLevel(n: number): void;
  onGameOver(finalScore: number): void;
};

export function FroggerScreen({
  paused,
  runId,
  endSignal,
  skin,
  onScore,
  onLives,
  onLevel,
  onGameOver,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FroggerEngine | null>(null);
  // El motor se crea una sola vez; los callbacks se leen siempre frescos desde aquí.
  const cbRef = useRef({ onScore, onLives, onLevel, onGameOver });
  const pausedRef = useRef(paused);
  const lastRunId = useRef(runId);
  const lastEndSignal = useRef(0); // 0: atiende un FIN pulsado mientras cargaba

  useEffect(() => {
    cbRef.current = { onScore, onLives, onLevel, onGameOver };
    pausedRef.current = paused;
  });

  useEffect(() => {
    const engine = createFrogger(canvasRef.current!, {
      onScore: (n) => cbRef.current.onScore(n),
      onLives: (n) => cbRef.current.onLives(n),
      onLevel: (n) => cbRef.current.onLevel(n),
      onGameOver: (n) => cbRef.current.onGameOver(n),
    });
    if (pausedRef.current) engine.pause();
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Va después del efecto de montaje: también aplica la skin inicial.
  useEffect(() => {
    engineRef.current?.setSkin(skin);
  }, [skin]);

  useEffect(() => {
    if (paused) engineRef.current?.pause();
    else engineRef.current?.resume();
  }, [paused]);

  useEffect(() => {
    if (runId === lastRunId.current) return;
    lastRunId.current = runId;
    engineRef.current?.restart();
  }, [runId]);

  useEffect(() => {
    if (endSignal === lastEndSignal.current) return;
    lastEndSignal.current = endSignal;
    engineRef.current?.end();
  }, [endSignal]);

  // El canvas es 8:7 dentro de un CRT 4:3: contain evita que se deforme.
  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={560}
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        objectFit: "contain",
      }}
    />
  );
}
