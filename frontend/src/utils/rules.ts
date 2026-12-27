import type { GameMode } from '../types/socket';

// Espejo de las constantes de backend/src/rooms/roomManager.ts.
export const WIN_SCORE = 7;
export const STARTING_TOKENS = 2;
export const MAX_TOKENS = 5;
export const STEAL_WINDOW_S = 10;
export const FIRST_STEAL_WINDOW_S = 20;

export interface HelpItem {
  title: string;
  text: string;
}

export const HELP: Record<GameMode, HelpItem[]> = {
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
  rosco: [
    { title: 'objetivo.', text: 'hay una canción por letra. gana quien suma más puntos cuando se acaban las letras.' },
    { title: 'responder.', text: 'escucha y di en voz alta el título, el artista o los dos. la letra es la del título; el artista suma siempre. cada acierto vale 1.' },
    { title: 'el host.', text: 'la música suena en su celular. él ve la respuesta y marca los aciertos.' },
    { title: 'por turnos.', text: 'cada jugador tiene su rosco, con otras canciones. si aciertas, sigues; si fallas o dices pasapalabra, le toca a otro. lo que pasaste vuelve en la siguiente vuelta.' },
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
