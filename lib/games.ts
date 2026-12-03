export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string; // ruta en /public
  color: "cyan" | "magenta" | "yellow" | "green";
  aspect?: "4/3" | "1/2"; // pantalla del CRT; por defecto "4/3"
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
  {
    id: "tetris",
    title: "TETRIS",
    short: "Encaja las piezas y limpia líneas.",
    long: "Las piezas caen cada vez más rápido en un tablero de 10×20. Gíralas, encájalas y completa varias líneas a la vez para multiplicar tu puntuación. Y cuidado con la tuerca.",
    cat: "PUZZLE",
    cover: "/covers/asteroids.png", // provisional hasta capturar /covers/tetris.png
    color: "cyan",
    aspect: "1/2",
  },
];
