import type { Song } from '../types.js';
import type { RoscoCell } from './types.js';
import { allSongs } from '../songs.js';

export interface RoscoEntry {
  letter: string;
  song: Song;
  acceptTitle: boolean;
  acceptArtist: boolean;
}

export interface RoscoPack {
  id: string;
  name: string;
  description: string;
  songs: Song[];
}

// Con menos letras la partida queda muy corta: ahí se aceptan canciones ya jugadas.
const MIN_LETTERS = 10;

// Sin el "a" inglés: en español es preposición ("A Dios le pido" va en la A).
const LEADING_ARTICLES = ['el ', 'la ', 'los ', 'las ', 'the ', 'an ', 'un ', 'una '];

export function deriveLetter(title: string): string {
  let rest = title.trim().toLowerCase();
  for (const article of LEADING_ARTICLES) {
    if (rest.startsWith(article)) {
      rest = rest.slice(article.length);
      break;
    }
  }
  const alphabetic = rest.replace(/^[^a-záéíóúüñ]+/i, '');
  const first = (alphabetic[0] ?? title.trim()[0] ?? '?').toUpperCase();
  if (first === 'Ñ') return 'Ñ';
  return first.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const sameSong = (a: Song, b: Song) => a.title === b.title && a.artist === b.artist;

/**
 * Sortea un rosco por tablero, todos con las mismas letras y ninguna canción repetida entre
 * ellos: una letra sin canciones para todos queda fuera. `played` son ids ya jugados por la
 * mesa, que solo vuelven si sin ellos quedan menos de MIN_LETTERS letras.
 */
export function dealBoards(songs: Song[], boardCount: number, played: string[] = []): RoscoEntry[][] {
  const seen = new Set(played);
  const wasPlayed = (song: Song) => songs.some((other) => seen.has(other.id) && sameSong(other, song));
  const unique = songs.filter((song, i) => songs.findIndex((other) => sameSong(other, song)) === i);

  const byLetter = new Map<string, Song[]>();
  for (const song of unique) {
    const letter = deriveLetter(song.title);
    byLetter.set(letter, [...(byLetter.get(letter) ?? []), song]);
  }

  const letters = shuffle([...byLetter.entries()])
    .filter(([, options]) => options.length >= boardCount)
    .map(([letter, options]) => {
      const fresh = options.filter((song) => !wasPlayed(song));
      const repeated = options.filter(wasPlayed);
      return { letter, freshCount: fresh.length, options: [...shuffle(fresh), ...shuffle(repeated)] };
    })
    .sort((a, b) => b.freshCount - a.freshCount);

  const freshLetters = letters.filter((l) => l.freshCount >= boardCount).length;
  const chosen = letters
    .slice(0, Math.max(freshLetters, MIN_LETTERS))
    .sort((a, b) => a.letter.localeCompare(b.letter, 'es'));

  return Array.from({ length: boardCount }, (_, board) =>
    chosen.map(({ letter, options }) => ({ letter, song: options[board], acceptTitle: true, acceptArtist: true })));
}

export const SAMPLE_PACK_ID = 'rosco-muestra';

export const roscoPacks: RoscoPack[] = [
  {
    id: SAMPLE_PACK_ID,
    name: 'Rosco de muestra',
    description: 'Una canción del catálogo por letra inicial de título',
    songs: allSongs,
  },
];

export function getRoscoPack(packId: string): RoscoPack | null {
  return roscoPacks.find((p) => p.id === packId) ?? null;
}

export function buildCells(entries: RoscoEntry[]): RoscoCell[] {
  return entries.map((e) => ({
    letter: e.letter,
    song: e.song,
    acceptTitle: e.acceptTitle,
    acceptArtist: e.acceptArtist,
    status: 'pending',
    guessedTitle: false,
    guessedArtist: false,
    wonBy: null,
  }));
}
