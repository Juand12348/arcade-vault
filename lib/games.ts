export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string; // ruta en /public
  color: "cyan" | "magenta" | "yellow" | "green";
};

export const GAMES: Game[] = [
  {
    id: "asteroids",
    title: "ASTEROIDS",
    short: "Pulveriza asteroides en gravedad cero.",
    long: "Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir asteroides en fragmentos cada vez más pequeños. Sobrevive a cada oleada y sube en el ranking.",
    cat: "SHOOTER",
    cover: "/covers/asteroids.png",
    color: "yellow",
  },
];

// shortcut: se elimina junto con components/library.tsx en el paso 6.
export const CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"] as const;
