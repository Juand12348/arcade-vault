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
    cover: "/covers/tetris.png",
    color: "cyan",
    aspect: "1/2",
  },
  {
    id: "arkanoid",
    title: "ARKANOID",
    short: "Rompe el muro sin perder la pelota.",
    long: "Mueve la paleta, devuelve la pelota y destruye todos los bloques. Cinco niveles, cada uno más rápido que el anterior, y solo tres vidas para completarlos.",
    cat: "ARCADE",
    cover: "/covers/arkanoid.png",
    color: "magenta",
  },
  {
    id: "snake",
    title: "SNAKE",
    short: "Come fruta y crece sin chocar.",
    long: "Guía a la serpiente por el tablero y devora cada fruta para crecer. Cada cinco frutas sube el nivel y la velocidad. Una sola vida: ni las paredes ni tu propia cola perdonan.",
    cat: "ARCADE",
    cover: "/covers/snake.png",
    color: "green",
  },
  {
    id: "frogger",
    title: "FROGGER",
    short: "Cruza la carretera y el río sin convertirte en papilla.",
    long: "Guía a tu rana a través de una carretera repleta de coches y un río de troncos y tortugas flotantes. Llena las cinco bocas del otro lado para completar la ronda; cada nivel acelera el tráfico y acorta el tiempo. Tres vidas y mucho asfalto por delante.",
    cat: "ARCADE",
    cover: "/covers/frogger.png",
    color: "green",
  },
];
