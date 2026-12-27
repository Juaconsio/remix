import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useSocket } from '../hooks/useSocket';
import { useGameAudio } from '../hooks/useGameAudio';
import { useTapGuard } from '../hooks/useTapGuard';
import { GameHeader } from '../game/components/GameHeader';
import { CrateDisc, PlayIcon, VinylCrate, type CrateMarker } from '../game/components/VinylCrate';
import { PregameOverlay } from '../game/components/PregameOverlay';
import { PauseOverlay } from '../game/components/PauseOverlay';
import { StepTrack } from '../game/components/StepTrack';
import { HelpSheet } from '../game/components/HelpSheet';
import { ScoreRow } from '../game/components/ScoreRow';
import { TimelineStrip, type StripMark } from '../game/components/TimelineStrip';
import { Icon } from '../game/components/Icon';
import { TokenChange, TokenMoves, TokenPips, type TokenMove } from '../game/components/Tokens';
import { Tip } from '../game/components/Tip';
import { useHelpStore, type TipId } from '../store/helpStore';
import { RevealCloseUp, type RevealVerdict } from '../game/components/RevealCloseUp';
import { decadeAccent } from '../utils/songColor';
import { correctPlace, describePlace, nearestFreePlace } from '../utils/timeline';
import { dropPlace, type DragPoint } from '../utils/dropPlace';
import { HELP, MAX_TOKENS, STEAL_WINDOW_S, WIN_SCORE } from '../utils/rules';

// El plazo solo sirve para notar que el reloj partió de nuevo: la hora del servidor puede no calzar con la del celular.
function useStealCountdown(deadline: number | null, windowS: number): number {
  const [secondsLeft, setSecondsLeft] = useState(windowS);
  useEffect(() => {
    if (deadline === null) return;
    setSecondsLeft(windowS);
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [deadline, windowS]);
  return secondsLeft;
}

const BROWSE_ROW = 'grid grid-cols-[4rem_1fr_4rem] gap-2';
const ARROW = 'btn btn-tone text-[28px]';

const TIPS: Record<TipId, string> = {
  objetivo: `saca un disco, escúchalo y ubícalo por año. gana quien llega a ${WIN_SCORE}.`,
  ubicar: 'toca el hueco donde crees que va: lo antiguo a la izquierda, lo nuevo a la derecha.',
  fichas: 'di título y artista en voz alta antes de dejarlo: si aciertas, el host te da 1 ficha.',
  esperar: 'piensa dónde lo pondrías tú: si se equivoca, le puedes robar el disco.',
  robar: 'si se equivocó y tú aciertas el lugar, el disco es tuyo. la ficha se gasta igual.',
};

interface Browse {
  cardId: string;
  place: number;
}

export default function Game() {
  const navigate = useNavigate();
  const {
    room, myPlayerId, flipCard, selectPosition, placeCard, skipCard, nextTurn, confirmPregame, skipPregame,
    stealCard, passSteal, doubtSteal, awardToken, resumeGame,
  } = useSocket();
  const isActivePlayer = room?.players[room.currentPlayerIndex]?.id === myPlayerId;
  const {
    activePlayer,
    hasListened,
    displayError,
    missingYouTubeVideo,
    ytContainerRef,
    needsAudioUnlock,
    unlockAudio,
    playSong,
    syncFailed,
    retrySync,
  } = useGameAudio(room, { card: room?.currentCard ?? null, canPlay: isActivePlayer });

  const isStealing = room?.status === 'stealing';
  const stealWindowS = room ? room.stealWindowMs / 1000 : STEAL_WINDOW_S;
  const secondsLeft = useStealCountdown(room?.stealDeadline ?? null, stealWindowS);
  const [browse, setBrowse] = useState<Browse | null>(null);
  const [stealBrowse, setStealBrowse] = useState<Browse | null>(null);
  const [closedRevealId, setClosedRevealId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isOverStrip, setIsOverStrip] = useState(false);
  const [doubtedCardId, setDoubtedCardId] = useState<string | null>(null);
  const seenTips = useHelpStore((s) => s.seenTips);
  const openHelp = useHelpStore((s) => s.open);

  const guard = useTapGuard([
    room?.status, room?.currentCard?.id, room?.tokenAwarded, hasListened, doubtedCardId,
    !!displayError, missingYouTubeVideo,
  ].join());

  useEffect(() => {
    if (!room) { navigate('/'); return; }
    if (room.status === 'lobby') navigate(`/lobby/${room.code}`);
    if (room.status === 'finished') navigate(`/results/${room.code}`);
  }, [room, navigate]);

  if (!room) return null;

  const currentPlayer = room.players[room.currentPlayerIndex] ?? null;
  const myPlayer      = room.players.find((p) => p.id === myPlayerId) ?? null;

  if (!currentPlayer) return null;

  const card = room.currentCard;
  const cardId = card?.id ?? '';
  const timeline = currentPlayer.timeline;
  const restingPlace = room.selectedPosition ?? Math.floor(timeline.length / 2);
  const lastPlace = timeline.length;
  const clampPlace = (place: number) => Math.min(lastPlace, Math.max(0, place));

  const isChoosing = room.status === 'round_active' && isActivePlayer;
  const isRevealed = room.status === 'validating';
  const canListen  = hasListened || !!displayError || missingYouTubeVideo;

  const myDecision = room.steals.find((s) => s.playerId === myPlayerId);
  const canSteal   = isStealing && !isActivePlayer && !!myPlayer && myPlayer.tokens > 0 && !myDecision;
  const isPicking  = canSteal && doubtedCardId === card?.id;
  const canPaySkip = isActivePlayer && !!myPlayer && myPlayer.tokens > 0;

  const myPlace    = browse?.cardId === cardId ? browse.place : restingPlace;

  const nameOf = (playerId: string | null) => room.players.find((p) => p.id === playerId)?.name ?? null;
  const initialOf = (playerId: string) => (nameOf(playerId) ?? '?').slice(0, 1).toUpperCase();

  const markers: CrateMarker[] = [];
  if (isStealing && room.selectedPosition !== null) {
    markers.push({ position: room.selectedPosition, label: initialOf(currentPlayer.id) });
    room.steals.forEach((s) => { if (s.position !== null) markers.push({ position: s.position, label: initialOf(s.playerId) }); });
  }
  const takenPlaces = markers.map((m) => m.position);
  const stealPlace = stealBrowse?.cardId === cardId
    ? stealBrowse.place
    : nearestFreePlace(restingPlace, lastPlace, takenPlaces);
  const stealSpotTaken = takenPlaces.includes(stealPlace);

  const revealedPlace = !card
    ? restingPlace
    : room.validationResult
    ? room.selectedPosition ?? restingPlace
    : correctPlace(timeline, card.year);

  const discInCrate = room.selectedPosition !== null && (room.status === 'round_active' || (isStealing && !isPicking));
  const isBrowsingMine = isChoosing && room.selectedPosition === null;

  const cratePosition = isRevealed ? revealedPlace : isPicking ? stealPlace : isBrowsingMine ? myPlace : restingPlace;

  const browseMine = (place: number) => setBrowse({ cardId, place: clampPlace(place) });
  const browseSteal = (place: number) => setStealBrowse({ cardId, place: clampPlace(place) });
  const dragDisc = (point: DragPoint) => {
    const { place, onStrip } = dropPlace(point, lastPlace);
    setIsOverStrip(onStrip);
    if (place !== myPlace) browseMine(place);
  };
  const browseTo = isPicking ? browseSteal : isBrowsingMine ? browseMine : undefined;

  const isHost     = room.hostId === myPlayerId;
  const isLastTurn = room.deck.length === 0 || room.players.some((p) => p.score >= WIN_SCORE);

  const canDraw = room.status === 'setup' && isActivePlayer && !room.paused && !room.pregameReadyIds;
  const drawAndPlay = () => {
    const nextCard = room.deck[0];
    flipCard();
    if (nextCard) playSong(nextCard);
  };

  const canControlDisc = isBrowsingMine && !missingYouTubeVideo && !displayError;
  const dropHere = () => {
    activePlayer.stop();
    selectPosition(myPlace);
    placeCard();
  };
  const handleCrateEnter = isBrowsingMine && canListen ? dropHere : undefined;

  const togglePlay = canControlDisc ? (activePlayer.isPlaying ? activePlayer.stop : activePlayer.play) : undefined;
  const playLabel = activePlayer.isPlaying ? 'parar la canción' : 'escuchar la canción';
  const discLabel = isBrowsingMine ? <PlayIcon playing={activePlayer.isPlaying} /> : '¿?';

  const stealWinnerName = nameOf(room.stealWinnerId);
  const stripMarks: StripMark[] = [];
  if (isRevealed && card && !room.validationResult) {
    stripMarks.push({ position: revealedPlace, label: `${card.year}`, tone: 'success' });
    if (room.selectedPosition !== null) stripMarks.push({ position: room.selectedPosition, label: `${initialOf(currentPlayer.id)} ✕`, tone: 'signal' });
  } else if (isBrowsingMine) {
    stripMarks.push({ position: myPlace, label: 'aquí', tone: 'signal' });
  } else if (isStealing) {
    markers.forEach((m, i) => stripMarks.push({ ...m, tone: i === 0 && !isPicking ? 'signal' : 'cream' }));
    if (isPicking && !stealSpotTaken) stripMarks.push({ position: stealPlace, label: 'aquí', tone: 'signal' });
  }

  const title = isRevealed && card
    ? card.title
    : isActivePlayer ? 'tu turno.' : `turno de ${currentPlayer.name}.`;

  const subtitle = isRevealed && card
    ? card.artist
    : isStealing
    ? `${isActivePlayer ? '¿te la roban?' : canSteal ? '¿le crees?' : 'robando…'} ${secondsLeft}s`
    : room.status === 'round_active'
    ? isActivePlayer ? '¿de qué año es?' : 'escucha y piensa.'
    : isActivePlayer ? 'ubícalo por año.' : 'se viene un disco.';

  const verdict: RevealVerdict | null = !isRevealed || !card
    ? null
    : room.validationResult
    ? { title: isActivePlayer ? 'correcto.' : `${currentPlayer.name} acertó.`, scored: true }
    : stealWinnerName
    ? { title: room.stealWinnerId === myPlayerId ? 'la robaste.' : `${stealWinnerName} la robó.`, scored: true }
    : { title: 'no era ahí.', scored: false };

  const placeText = verdict
    ? verdict.title
    : isStealing
    ? canSteal && !isPicking
      ? `${currentPlayer.name} dice: ${describePlace(timeline, room.selectedPosition ?? restingPlace)}. ¿le crees?`
      : isPicking
      ? stealSpotTaken
        ? 'ese lugar ya está tomado.'
        : '¿dónde va entonces?'
      : isActivePlayer
      ? 'los demás deciden si roban…'
      : myDecision?.position != null
      ? 'robaste. a ver quién tenía razón…'
      : myPlayer && myPlayer.tokens === 0 && !myDecision
      ? 'sin fichas para robar.'
      : 'esperando al resto…'
    : isChoosing
    ? displayError ?? '¿dónde va?'
    : room.status === 'round_active'
    ? room.selectedPosition === null
      ? 'hojeando…'
      : `${currentPlayer.name} lo puso ${describePlace(timeline, room.selectedPosition)}.`
    : canDraw
    ? 'toca el disco o el botón para sacarlo.'
    : isActivePlayer
    ? room.paused ? 'en pausa.' : 'esperando al resto…'
    : `esperando a ${currentPlayer.name}…`;

  const tokenMoves: TokenMove[] = !isRevealed ? [] : [
    ...room.steals
      .filter((s) => s.position !== null)
      .map((s) => ({ playerId: s.playerId, name: s.playerId === myPlayerId ? 'tú' : nameOf(s.playerId) ?? '?', amount: -1 as const })),
    ...(room.tokenAwarded ? [{ playerId: currentPlayer.id, name: isActivePlayer ? 'tú' : currentPlayer.name, amount: 1 as const }] : []),
  ];

  const asksForToken = isHost && !room.tokenAwarded && currentPlayer.tokens < MAX_TOKENS;

  const revealActions = isRevealed && (
    <>
      <TokenMoves moves={tokenMoves} />
      {asksForToken && (
        <>
          <p className="font-display" style={{ fontSize: 18, lineHeight: 1.15 }}>
            {isActivePlayer ? '¿dijiste título y artista?' : `¿${currentPlayer.name} dijo título y artista?`}
          </p>
          <button onClick={() => guard(awardToken)} className="btn btn-cream btn-small">
            <Icon name="si" /> sí <TokenChange amount={1} />
          </button>
        </>
      )}
      {isHost ? (
        <button onClick={() => guard(nextTurn)} className="btn btn-signal">
          {asksForToken && 'no, '}{isLastTurn ? 'ver resultados.' : 'siguiente.'}
        </button>
      ) : (
        <p className="font-label opacity-60">esperando a {nameOf(room.hostId) ?? 'el host'}…</p>
      )}
    </>
  );

  const turnSteps = ['sacar', 'escuchar', 'ubicar'];
  const turnStep = canDraw
    ? 0
    : isChoosing && !canControlDisc
    ? null
    : isChoosing && !canListen
    ? 1
    : isChoosing
    ? 2
    : null;
  const showsStrip = room.status !== 'setup' && !displayError && !missingYouTubeVideo;
  const strip = showsStrip && (
    <TimelineStrip
      songs={timeline}
      marks={stripMarks}
      focus={cratePosition}
      highlightId={isRevealed && room.validationResult ? card?.id : undefined}
      onPick={browseTo}
      still={isDragging && isOverStrip}
    />
  );
  const nextTip = (...ids: TipId[]) => ids.find((id) => !seenTips.includes(id)) ?? null;
  const tip = canDraw
    ? nextTip('objetivo')
    : canControlDisc && canListen
    ? nextTip('ubicar', 'fichas')
    : room.status === 'round_active' && !isActivePlayer
    ? nextTip('esperar')
    : canSteal && !isPicking
    ? nextTip('robar')
    : null;

  const hint = window.matchMedia('(pointer: coarse)').matches ? 'desliza para hojear' : 'arrastra o usa las flechas';

  return (
    <main className="relative min-h-dvh max-w-107.5 mx-auto grid grid-cols-1 grid-rows-[auto_auto_minmax(15rem,1fr)_auto] bg-ground text-cream">
      <GameHeader
        title={title}
        subtitle={subtitle}
        onHelp={openHelp}
      />

      <ScoreRow players={room.players} turnPlayerId={currentPlayer.id} goal={WIN_SCORE} />

      <VinylCrate
        songs={timeline}
        position={cratePosition}
        onPositionChange={browseTo}
        onConfirm={handleCrateEnter}
        browsable={!!browseTo}
        opened={discInCrate || (isDragging && isBrowsingMine)}
        callout={isDragging && isBrowsingMine ? describePlace(timeline, myPlace) : null}
        title={isActivePlayer ? 'tu caja' : `caja de ${currentPlayer.name}`}
        note={
          <span className="flex items-center gap-4">
            <TokenPips count={currentPlayer.tokens} />
            <span className="flex items-center gap-1.5" role="img" aria-label={`quedan ${room.deck.length} discos en el mazo`}>
              <Icon name="mazo" className="size-4" />{room.deck.length}
            </span>
          </span>
        }
        hint={hint}
        markers={markers}
        accessibleName={isActivePlayer ? 'lugar en tu caja' : `lugar en la caja de ${currentPlayer.name}`}
        describePosition={(place) => `${describePlace(timeline, place)}.`}
      >
        {isRevealed && card ? (
          <CrateDisc state="fuera" accent={decadeAccent(card.year)}>
            <span className="etiqueta-anio">{card.year}</span>
          </CrateDisc>
        ) : discInCrate ? (
          <CrateDisc state="puesto" spinning={activePlayer.isPlaying}>¿?</CrateDisc>
        ) : room.status === 'setup' ? (
          <CrateDisc
            state={canDraw ? 'asomado' : 'esperando'}
            onTap={canDraw ? () => guard(drawAndPlay) : undefined}
            tapLabel="sacar disco"
          >
            ¿?
          </CrateDisc>
        ) : (
          <CrateDisc
            state="mano"
            spinning={activePlayer.isPlaying}
            onTap={togglePlay}
            tapLabel={playLabel}
            onDrag={canControlDisc ? dragDisc : undefined}
            onArmedChange={setIsDragging}
          >
            {discLabel}
          </CrateDisc>
        )}
      </VinylCrate>

      <footer className="flex flex-col gap-2 px-5 pt-3 pb-safe">
        {isStealing && (
          <div className="h-1 bg-tono-2" role="presentation">
            <div
              className="h-full bg-signal transition-[width] duration-1000 ease-linear"
              style={{ width: `${(secondsLeft / stealWindowS) * 100}%` }}
            />
          </div>
        )}
        <p className="font-display min-h-6" style={{ fontSize: 20, lineHeight: 1.1 }} aria-live="polite">
          {placeText}
        </p>
        {strip}
        {tip && <Tip id={tip}>{TIPS[tip]}</Tip>}
        {turnStep !== null && !(canControlDisc && canListen) && <StepTrack steps={turnSteps} current={turnStep} />}

        {canDraw && (
          <button onClick={() => guard(drawAndPlay)} className="btn btn-signal">sacar disco.</button>
        )}

        {isChoosing && (missingYouTubeVideo || !!displayError) && (
          <button onClick={() => guard(() => skipCard(false))} className="btn btn-cream">saltar canción.</button>
        )}

        {canControlDisc && (
          <>
            <div className={BROWSE_ROW}>
              <button onClick={() => browseMine(myPlace - 1)} disabled={myPlace === 0} aria-label="antes" className={ARROW}>‹</button>
              {canListen ? (
                <button onClick={() => guard(dropHere)} aria-label={`dejar ${describePlace(timeline, myPlace)}`} className="btn btn-signal"><Icon name="dejar" /> dejar.</button>
              ) : (
                <button onClick={activePlayer.play} className="btn btn-signal">escuchar.</button>
              )}
              <button onClick={() => browseMine(myPlace + 1)} disabled={myPlace === lastPlace} aria-label="después" className={ARROW}>›</button>
            </div>
            {canPaySkip && (
              <button onClick={() => guard(() => { activePlayer.stop(); skipCard(true); })} className="btn btn-tone btn-small">
                <Icon name="saltar" /> saltar <TokenChange amount={-1} />
              </button>
            )}
          </>
        )}

        {room.status === 'round_active' && !isActivePlayer && syncFailed && (
          <button onClick={retrySync} className="btn btn-cream btn-small">¿no la escuchas? toca aquí</button>
        )}

        {canSteal && !isPicking && (
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => guard(passSteal)} className="btn btn-cream"><Icon name="si" /> le creo.</button>
            <button onClick={() => guard(() => { setDoubtedCardId(cardId); doubtSteal(); })} className="btn btn-signal"><Icon name="no" /> no le creo.</button>
          </div>
        )}

        {isPicking && (
          <>
            <div className={BROWSE_ROW}>
              <button onClick={() => browseSteal(stealPlace - 1)} disabled={stealPlace === 0} aria-label="antes" className={ARROW}>‹</button>
              <button
                onClick={() => guard(() => stealCard(stealPlace))}
                disabled={stealSpotTaken}
                aria-label={stealSpotTaken ? undefined : `robar ${describePlace(timeline, stealPlace)}, cuesta 1 ficha`}
                className="btn btn-signal"
              >
                {stealSpotTaken ? 'lugar tomado.' : <>robar. <TokenChange amount={-1} /></>}
              </button>
              <button onClick={() => browseSteal(stealPlace + 1)} disabled={stealPlace === lastPlace} aria-label="después" className={ARROW}>›</button>
            </div>
            <p className="font-label flex items-center gap-2">tus fichas <TokenPips count={myPlayer?.tokens ?? 0} spending /></p>
            <button onClick={() => guard(passSteal)} className="btn btn-tone btn-small">mejor no robar</button>
          </>
        )}

        {revealActions}
      </footer>

      <AnimatePresence>
        {card && verdict && closedRevealId !== card.id && (
          <RevealCloseUp key={card.id} song={card} verdict={verdict} place={strip} onClose={() => setClosedRevealId(card.id)}>
            {revealActions}
          </RevealCloseUp>
        )}
      </AnimatePresence>

      <PregameOverlay
        players={room.players}
        readyIds={room.pregameReadyIds ?? null}
        myPlayerId={myPlayerId}
        isHost={isHost}
        needsUnlock={needsAudioUnlock}
        onReady={(songId) => { unlockAudio(); confirmPregame(songId); }}
        onSkip={skipPregame}
      />

      <HelpSheet items={HELP.classic} />

      <PauseOverlay
        isPaused={room.paused}
        hostName={nameOf(room.hostId) ?? 'el host'}
        isHost={isHost}
        onResume={resumeGame}
      />

      {/* El IFrame API de YouTube deja de responder con display:none: el contenedor queda montado fuera de la pantalla. */}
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
