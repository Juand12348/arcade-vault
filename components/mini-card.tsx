import Image from "next/image";
import Link from "next/link";
import type { Game } from "@/lib/games";

export function MiniCard({ game }: { game: Game }) {
  return (
    <Link href={`/juegos/${game.id}`} className="mini-card">
      <div className="mini-cover">
        <Image src={game.cover} alt={`Captura de ${game.title}`} fill sizes="200px" style={{ objectFit: "cover", objectPosition: game.aspect === "1/2" ? "center 85%" : undefined }} />
      </div>
      <div className="mini-meta">
        <div className="mini-title">{game.title}</div>
        <div className="mini-cat">{game.cat}</div>
      </div>
    </Link>
  );
}
