"use client";

import { useEffect, useRef } from "react";
import { createTetris, type TetrisEngine } from "@/lib/tetris/engine";
import type { SkinId } from "@/lib/skins";

type Props = {
  paused: boolean;
  runId: number; // cambia en cada "JUGAR DE NUEVO" para reiniciar
  endSignal: number; // se incrementa al pulsar FIN
  skin: SkinId;
  onScore(n: number): void;
  onLevel?(n: number): void;
  onLines?(n: number): void;
  onGameOver(finalScore: number): void;
};

export function TetrisScreen({
  paused,
  runId,
  endSignal,
  skin,
  onScore,
  onLevel,
  onLines,
  onGameOver,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<TetrisEngine | null>(null);
  // El motor se crea una sola vez; los callbacks se leen siempre frescos desde aquí.
  const cbRef = useRef({ onScore, onLevel, onLines, onGameOver });
  const pausedRef = useRef(paused);
  const lastRunId = useRef(runId);
  const lastEndSignal = useRef(0); // 0: atiende un FIN pulsado mientras cargaba

  useEffect(() => {
    cbRef.current = { onScore, onLevel, onLines, onGameOver };
    pausedRef.current = paused;
  });

  useEffect(() => {
    const engine = createTetris(canvasRef.current!, {
      onScore: (n) => cbRef.current.onScore(n),
      onLevel: (n) => cbRef.current.onLevel?.(n),
      onLines: (n) => cbRef.current.onLines?.(n),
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

  return (
    <canvas
      ref={canvasRef}
      width={300}
      height={600}
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
}
