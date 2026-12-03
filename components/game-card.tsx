"use client";

import { useRef, type MouseEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { Game } from "@/lib/games";

const BTN_COLOR: Partial<Record<Game["color"], string>> = { magenta: "magenta", yellow: "yellow" };

export function GameCard({ game, best }: { game: Game; best: number | null }) {
  const router = useRouter();
  const tiltRef = useRef<HTMLDivElement>(null);

  const onMove = (e: MouseEvent) => {
    const el = tiltRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `translateY(-6px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg)`;
  };
  const onLeave = () => {
    if (tiltRef.current) tiltRef.current.style.transform = "";
  };

  return (
    <div ref={tiltRef} className="card" onMouseMove={onMove} onMouseLeave={onLeave} onClick={() => router.push(`/juegos/${game.id}`)}>
      <div className="cover">
        <Image src={game.cover} alt={`Captura de ${game.title}`} fill sizes="(max-width: 700px) 100vw, 400px" style={{ objectFit: "cover", objectPosition: game.aspect === "1/2" ? "center 85%" : undefined }} />
        <div className="label">{game.cat}</div>
      </div>
      <div className="meta">
        <div className="title">{game.title}</div>
        <div className="desc">{game.short}</div>
        <div className="row">
          <div className="score-badge">
            <span>MEJOR PUNTUACIÓN</span>
            <b>{best === null ? "—" : best.toLocaleString("es-ES")}</b>
          </div>
          {/* El clic sube hasta la tarjeta, que es quien navega. */}
          <button type="button" className={"btn " + (BTN_COLOR[game.color] ?? "")}>JUGAR</button>
        </div>
      </div>
    </div>
  );
}
