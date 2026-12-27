import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import { useGameAudio } from '../hooks/useGameAudio';
import { useTapGuard } from '../hooks/useTapGuard';
import { GameHeader } from '../game/components/GameHeader';
import { RoscoBoard } from '../game/components/RoscoBoard';
import { RoscoControls } from '../game/components/RoscoControls';
import { PauseOverlay } from '../game/components/PauseOverlay';
import { HelpSheet } from '../game/components/HelpSheet';
import { LastPlay } from '../game/components/LastPlay';
import { ScoreRow } from '../game/components/ScoreRow';
import { Vinyl } from '../game/components/Vinyl';
import { PlayIcon } from '../game/components/VinylCrate';
import { boardFor, firstActiveIndex, nextLetter, type RoscoOutcome } from '../utils/rosco';
import { SIGNAL_ACCENT } from '../utils/songColor';
import { HELP, MAX_STREAK } from '../utils/rules';
import { cn } from '../utils/cn';
import { useHelpStore } from '../store/helpStore';

export default function Rosco() {
  const navigate = useNavigate();
  const {
    room,
    myPlayerId,
    roscoAward,
    roscoSkip,
    roscoCorrect,
    roscoWrong,
    roscoPass,
    resumeGame,
  } = useSocket();

  const openHelp = useHelpStore((s) => s.open);
  const isHost = !!room && room.hostId === myPlayerId;
  const board = room ? boardFor(room) : null;
  const activeIndex = board ? firstActiveIndex(board) : -1;
  const activeCell = board && activeIndex >= 0 ? board[activeIndex] : null;
  const letterKey = `${room?.currentPlayerIndex}-${activeCell?.letter}`;

  const { activePlayer, displayError, ytContainerRef, playSong } = useGameAudio(room, {
    card: activeCell?.song ?? null,
    canPlay: isHost,
  });
  const guard = useTapGuard(letterKey);
  const autoplayedLetter = useRef<string | null>(null);

  useEffect(() => {
    if (!room) { navigate('/'); return; }
    if (room.status === 'lobby') navigate(`/lobby/${room.code}`);
    if (room.status === 'finished') navigate(`/results/${room.code}`);
  }, [room, navigate]);

  const { stop } = activePlayer;
  const isPaused = !!room?.paused;
  // El rosco no pasa por 'validating', así que nada corta el audio entre letras.
  useEffect(() => {
    if (!isPaused && autoplayedLetter.current === letterKey) return;
    stop();
  }, [letterKey, isPaused, stop]);

  if (!room?.rosco || !board) return null;

  const { subMode, streak } = room.rosco;
  const turnPlayer = room.players[room.currentPlayerIndex];
  const correct = board.filter((c) => c.status === 'correct').length;

  const judgeAndPlayNext = (outcome: RoscoOutcome, judge: () => void) => guard(() => {
    const next = nextLetter(room, outcome);
    judge();
    stop();
    autoplayedLetter.current = next ? `${next.playerIndex}-${next.cell.letter}` : null;
    if (next?.cell.song) playSong(next.cell.song);
  });

  const canPlayDisc = isHost && !!activeCell && !isPaused;
  const togglePlay = activePlayer.isPlaying ? activePlayer.stop : activePlayer.play;

  const isSolo = room.players.length === 1;
  const streakDots = isSolo ? '' : '●'.repeat(streak) + '○'.repeat(MAX_STREAK - streak);
  const subtitle = !activeCell
    ? 'se acabaron las letras.'
    : subMode === 'turnos'
    ? turnPlayer?.id === myPlayerId ? `tu turno, en voz alta. ${streakDots}` : `turno de ${turnPlayer?.name}. ${streakDots}`
    : 'responde en voz alta.';

  return (
    <main className="relative h-dvh overflow-y-auto overscroll-contain max-w-107.5 mx-auto grid grid-cols-1 grid-rows-[auto_auto_minmax(12rem,1fr)_auto] bg-ground text-cream">
      <GameHeader
        title={activeCell ? `${/\d/.test(activeCell.letter) ? 'número' : 'letra'} ${activeCell.letter}.` : 'fin.'}
        subtitle={subtitle}
        stats={[`${correct}/${board.length}`]}
        onHelp={openHelp}
      />

      <div className="min-w-0">
        <ScoreRow players={room.players} turnPlayerId={subMode === 'turnos' ? turnPlayer?.id ?? null : null} />
        {room.rosco.last && (
          // En un celular bajo los botones del host van primero: él ya sabe la respuesta.
          <div className={cn(isHost && '[@media(max-height:700px)]:hidden')}>
            <LastPlay play={room.rosco.last} players={room.players} />
          </div>
        )}
      </div>

      <div className="grid min-h-48 place-items-center px-5 py-3 [container-type:size]">
        <RoscoBoard board={board} activeIndex={activeIndex}>
          <button
            type="button"
            className="rosco-disco"
            onClick={togglePlay}
            disabled={!canPlayDisc}
            aria-label={activePlayer.isPlaying ? 'parar la canción' : 'escuchar la canción'}
          >
            <Vinyl accent={activeCell ? SIGNAL_ACCENT : null} spinning={isHost && activePlayer.isPlaying}>
              <span className="rosco-letra">{activeCell?.letter ?? 'fin.'}</span>
              {canPlayDisc && <PlayIcon playing={activePlayer.isPlaying} />}
            </Vinyl>
          </button>
        </RoscoBoard>
      </div>

      <footer className="flex flex-col gap-2 px-5 pt-3 pb-safe">
        {isHost && displayError && <p className="font-label text-signal">{displayError}</p>}
        {isHost && activeCell ? (
          <RoscoControls
            key={letterKey}
            subMode={subMode}
            cell={activeCell}
            players={room.players}
            onAward={(playerId, award) => judgeAndPlayNext('hit', () => roscoAward(playerId, award))}
            onSkip={() => judgeAndPlayNext('miss', roscoSkip)}
            onCorrect={(award) => judgeAndPlayNext('hit', () => roscoCorrect(award))}
            onWrong={() => judgeAndPlayNext('miss', roscoWrong)}
            onPass={() => judgeAndPlayNext('pass', roscoPass)}
          />
        ) : (
          <p className="font-display" style={{ fontSize: 20, lineHeight: 1.1 }}>
            {activeCell ? 'la música suena en el celular del host.' : 'contando los puntos…'}
          </p>
        )}
      </footer>

      <HelpSheet items={HELP[subMode]} />

      <PauseOverlay
        isPaused={room.paused}
        hostName={room.players.find((p) => p.id === room.hostId)?.name ?? 'el host'}
        isHost={isHost}
        onResume={resumeGame}
      />

      {/* YouTube iframe — always off-screen, never display:none */}
      <div
        ref={ytContainerRef}
        className="fixed pointer-events-none opacity-0"
        style={{
          width: '200px',
          height: '200px',
          transform: 'translate(-9999px, -9999px)',
        }}
      />
    </main>
  );
}
