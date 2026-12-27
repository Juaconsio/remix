import type { GameMode, RoscoSubMode } from '../types/socket';

// Espejo de las constantes de backend/src/rooms/roomManager.ts.
export const WIN_SCORE = 7;
export const STARTING_TOKENS = 2;
export const MAX_TOKENS = 5;
export const STEAL_WINDOW_S = 10;
export const FIRST_STEAL_WINDOW_S = 20;
// Espejo de backend/src/rooms/rosco.ts.
export const MAX_STREAK = 3;

export interface HelpItem {
  title: string;
  text: string;
}

const LETTER_HELP: HelpItem = {
  title: 'la letra.',
  text: 'es la del título, sin contar el artículo: "El baile de los que sobran" va en la B. si parte con un número, va en ese número.',
};

const ROSCO_HOST_HELP: HelpItem = {
  title: 'el host.',
  text: 'la música suena en su celular. él ve la respuesta y marca los aciertos.',
};

export const HELP: Record<'classic' | RoscoSubMode, HelpItem[]> = {
  classic: [
    {
      title: 'objetivo.',
      text: `arma tu caja con discos ordenados por año. gana quien llega a ${WIN_SCORE}; si se acaba el mazo antes, la partida termina ahí.`,
    },
    {
      title: 'tu turno.',
      text: 'saca un disco, escúchalo y déjalo donde crees que va por año: uno de 1982 va entre uno de 1975 y uno de 1990. si aciertas, se queda en tu caja y sumas 1. si fallas y nadie roba, se descarta.',
    },
    {
      title: 'robar.',
      text: `cuando otro deja un disco, tienes ${STEAL_WINDOW_S} s para decir si le crees (${FIRST_STEAL_WINDOW_S} s la primera vez). si no, paga 1 ficha y elige otro lugar: si falló, el primero que acierta se queda el disco. la ficha se gasta igual.`,
    },
    {
      title: 'fichas.',
      text: `empiezas con ${STARTING_TOKENS} (máximo ${MAX_TOKENS}). ganas 1 cuando dices título y artista en tu turno y el host te la da. sirven para robar o para saltar una canción.`,
    },
  ],
  paralelo: [
    { title: 'objetivo.', text: 'suena una canción por letra y todos compiten por ella. gana quien suma más puntos.' },
    { title: 'responder.', text: 'el primero que la diga en voz alta se queda con la letra: 1 punto por el título y 1 por el artista.' },
    LETTER_HELP,
    ROSCO_HOST_HELP,
  ],
  turnos: [
    { title: 'objetivo.', text: 'cada jugador tiene su rosco, con otras canciones. gana quien suma más puntos.' },
    { title: 'tu turno.', text: `di en voz alta el título (1 punto), el artista (1 punto) o los dos. si aciertas, sigues hasta ${MAX_STREAK} seguidas; si fallas, le toca a otro.` },
    { title: 'paso.', text: 'si no la sabes, di "paso": le toca a otro y la letra vuelve en la siguiente vuelta.' },
    LETTER_HELP,
    ROSCO_HOST_HELP,
  ],
};

export const SUMMARY: Record<GameMode, string[]> = {
  classic: [
    'suena una canción y la ubicas por año en tu caja.',
    'si crees que otro se equivocó, le puedes robar el disco.',
    `gana quien llega a ${WIN_SCORE}.`,
  ],
  rosco: [
    'suena una canción por letra.',
    'di en voz alta el título, el artista o los dos.',
    'gana quien suma más puntos.',
  ],
};
