"use client";

import { useEffect, useRef } from "react";
import { createSnake, type SnakeEngine } from "@/lib/snake/engine";

type Props = {
  paused: boolean;
  runId: number; // cambia en cada "JUGAR DE NUEVO" para reiniciar
  endSignal: number; // se incrementa al pulsar FIN
  onScore(n: number): void;
  onLevel(n: number): void;
  onGameOver(finalScore: number): void;
};

export function SnakeScreen({
  paused,
  runId,
  endSignal,
  onScore,
  onLevel,
  onGameOver,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SnakeEngine | null>(null);
  // El motor se crea una sola vez; los callbacks se leen siempre frescos desde aquí.
  const cbRef = useRef({ onScore, onLevel, onGameOver });
  const pausedRef = useRef(paused);
  const lastRunId = useRef(runId);
  const lastEndSignal = useRef(endSignal);

  useEffect(() => {
    cbRef.current = { onScore, onLevel, onGameOver };
    pausedRef.current = paused;
  });

  useEffect(() => {
    const engine = createSnake(canvasRef.current!, {
      onScore: (n) => cbRef.current.onScore(n),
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

  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={600}
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
}
