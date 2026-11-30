import { Suspense } from "react";
import { GameCard } from "@/components/game-card";
import { GAMES } from "@/lib/games";
import { getGameStats } from "@/lib/supabase/scores";

async function Cards() {
  return Promise.all(
    GAMES.map(async (g) => {
      // Si Supabase falla la tarjeta se muestra igual, con "—".
      const best = await getGameStats(g.id).then((s) => s.best, () => null);
      return <GameCard key={g.id} game={g} best={best} />;
    }),
  );
}

export default function JuegosPage() {
  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ARCADE VAULT</h1>
        <div className="sub">INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span></div>
      </section>
      <div className="av-grid">
        <Suspense fallback={GAMES.map((g) => <GameCard key={g.id} game={g} best={null} />)}>
          <Cards />
        </Suspense>
      </div>
    </div>
  );
}
