import { useState } from 'react';
import type { Award, RoomPlayer, RoscoCell, RoscoSubMode } from '../../types/socket';
import { Icon } from './Icon';
import { cn } from '../../utils/cn';

interface RoscoControlsProps {
  subMode: RoscoSubMode;
  cell: RoscoCell;
  players: RoomPlayer[];
  onAward: (playerId: string, award: Award) => void;
  onSkip: () => void;
  onCorrect: (award: Award) => void;
  onWrong: () => void;
  onPass: () => void;
}

const TRIO = 'btn btn-success px-1 gap-1.5 text-[17px]';

function AwardButtons({ cell, disabled, onPick }: { cell: RoscoCell; disabled?: boolean; onPick: (award: Award) => void }) {
  if (cell.acceptTitle && cell.acceptArtist) {
    return (
      <div className="grid grid-cols-3 gap-2">
        <button className={TRIO} disabled={disabled} onClick={() => onPick({ title: true, artist: false })}><Icon name="nota" className="size-4" /> título</button>
        <button className={TRIO} disabled={disabled} onClick={() => onPick({ title: false, artist: true })}><Icon name="persona" className="size-4" /> artista</button>
        <button className={TRIO} disabled={disabled} onClick={() => onPick({ title: true, artist: true })}><Icon name="nota" className="size-4 max-[379px]:hidden" /><Icon name="persona" className="size-4 max-[379px]:hidden" /> los dos</button>
      </div>
    );
  }
  return (
    <button className="btn btn-success" disabled={disabled} onClick={() => onPick({ title: cell.acceptTitle, artist: cell.acceptArtist })}>
      <Icon name="si" /> acierto
    </button>
  );
}

export function RoscoControls({ subMode, cell, players, onAward, onSkip, onCorrect, onWrong, onPass }: RoscoControlsProps) {
  const isSolo = players.length === 1;
  const [pickedPlayerId, setPickedPlayerId] = useState<string | null>(null);
  const selectedPlayerId = isSolo ? players[0].id : pickedPlayerId;
  const [answerShown, setAnswerShown] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <button onClick={() => setAnswerShown((shown) => !shown)} className="btn btn-tone btn-small" aria-pressed={answerShown}>
        {answerShown && cell.song ? `${cell.song.title} · ${cell.song.artist}` : <><Icon name="ver" /> ver respuesta</>}
      </button>

      {subMode === 'turnos' ? (
        <>
          <AwardButtons cell={cell} onPick={onCorrect} />
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onWrong} className="btn btn-signal"><Icon name="no" /> fallo.</button>
            <button onClick={onPass} className="btn btn-tone"><Icon name="saltar" /> paso.</button>
          </div>
        </>
      ) : (
        <>
          {!isSolo && (
            <>
              <p className="font-label" id="rosco-quien">1. ¿quién acertó?</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="rosco-quien">
                {players.map((p) => (
                  <button
                    key={p.id}
                    role="radio"
                    aria-checked={selectedPlayerId === p.id}
                    onClick={() => setPickedPlayerId(p.id)}
                    className={cn('btn btn-small w-auto grow px-4', selectedPlayerId === p.id ? 'btn-cream' : 'btn-tone')}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <p className={cn('font-label', !selectedPlayerId && 'opacity-55')}>2. ¿qué acertó?</p>
            </>
          )}
          <AwardButtons
            cell={cell}
            disabled={!selectedPlayerId}
            onPick={(award) => {
              if (!selectedPlayerId) return;
              onAward(selectedPlayerId, award);
              setPickedPlayerId(null);
            }}
          />
          <button
            onClick={() => {
              onSkip();
              setPickedPlayerId(null);
            }}
            className="btn btn-tone btn-small"
          >
            <Icon name="saltar" /> {isSolo ? 'no la sé' : 'nadie acertó'}
          </button>
        </>
      )}
    </div>
  );
}
