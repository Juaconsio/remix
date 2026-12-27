import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { QRCodeSVG } from 'qrcode.react';
import { useSocket } from '../hooks/useSocket';
import type { MusicProvider } from '../types/game';
import type { AudioOutput, GameMode, RoomConfig, RoomPlayer, RoscoSubMode } from '../types/socket';
import { Icon } from '../game/components/Icon';
import { SettingsTrigger } from '../game/components/SettingsTrigger';
import { SUMMARY } from '../utils/rules';
import { cn } from '../utils/cn';

const PACKS = [
  { id: 'base',        name: 'pack base',   description: '20 hits de todos los tiempos (1967–2023)' },
  { id: 'indie-vibes', name: 'indie vibes', description: '15 canciones indie y alternativas' },
  { id: 'pop-latino',  name: 'pop latino',  description: 'Morat, Camilo, Greeicy, Yatra y más' },
  { id: 'chile',       name: 'chile',       description: 'de Violeta Parra a Cris MJ (1966–2022)' },
  { id: 'reggaeton',   name: 'reggaetón',   description: 'de Gasolina a DtMF (2002–2025)' },
];

const MODES: { id: GameMode; name: string; description: string }[] = [
  { id: 'classic',  name: 'clásico',       description: 'ordena los discos de tu caja por año' },
  { id: 'rosco',    name: 'rosco musical', description: 'una canción por letra · el host adjudica' },
];

const SUB_MODES: { id: RoscoSubMode; name: string; description: string }[] = [
  { id: 'paralelo', name: 'paralelo',   description: 'rosco compartido · el host marca quién la acertó' },
  { id: 'turnos',   name: 'por turnos', description: 'un rosco por jugador · con pasapalabra' },
];

const PROVIDERS: { id: MusicProvider; name: string; description: string }[] = [
  { id: 'youtube', name: 'youtube', description: 'audio · sin cuenta' },
  { id: 'deezer',  name: 'deezer',  description: 'preview de 30 s · sin cuenta' },
  { id: 'spotify', name: 'spotify', description: 'preview de 30 s · requiere API key' },
];

const AUDIO_OUTPUTS: { id: AudioOutput; name: string; description: string }[] = [
  { id: 'everyone', name: 'en todos',      description: 'todos escuchan cuando el jugador activo da play' },
  { id: 'host',     name: 'solo el host',  description: 'el teléfono del host hace de parlante' },
  { id: 'turn',     name: 'solo el turno', description: 'solo escucha el jugador activo' },
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-display mb-2" style={{ fontSize: 22 }}>
      {children}
    </p>
  );
}

function OptionButton({
  name,
  description,
  isSelected,
  onClick,
}: {
  name: string;
  description: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={isSelected}
      className={cn(
        'w-full text-left px-4 py-3 min-h-15 cursor-pointer transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100',
        isSelected ? 'bg-ink text-bg' : 'bg-tint text-ink',
      )}
    >
      <p className="font-display" style={{ fontSize: 19 }}>{name}.</p>
      <p className={cn('font-label mt-0.5', isSelected ? 'opacity-70' : 'text-muted')}>{description}</p>
    </button>
  );
}

function OptionGroup<T extends string>({
  label,
  options,
  selectedId,
  onSelect,
}: {
  label: string;
  options: { id: T; name: string; description: string }[];
  selectedId: T;
  onSelect: (id: T) => void;
}) {
  return (
    <section className="mb-8">
      <SectionLabel>{label}</SectionLabel>
      <div className="flex flex-col gap-1">
        {options.map((option) => (
          <OptionButton
            key={option.id}
            name={option.name}
            description={option.description}
            isSelected={selectedId === option.id}
            onClick={() => onSelect(option.id)}
          />
        ))}
      </div>
    </section>
  );
}

function HostSettings({
  config,
  updateConfig,
}: {
  config: RoomConfig;
  updateConfig: (config: Partial<RoomConfig>) => void;
}) {
  return (
    <>
      <OptionGroup
        label="modo de juego"
        options={MODES}
        selectedId={config.mode}
        onSelect={(mode) => updateConfig({ mode })}
      />

      {config.mode === 'rosco' ? (
        <OptionGroup
          label="reparto del rosco"
          options={SUB_MODES}
          selectedId={config.roscoSubMode}
          onSelect={(roscoSubMode) => updateConfig({ roscoSubMode })}
        />
      ) : (
        <OptionGroup
          label="pack de canciones"
          options={PACKS}
          selectedId={config.packId}
          onSelect={(packId) => updateConfig({ packId })}
        />
      )}

      <OptionGroup
        label="proveedor de música"
        options={PROVIDERS}
        selectedId={config.provider}
        onSelect={(provider) => updateConfig({ provider })}
      />

      {/* En el rosco solo suena el host: reenviar el track les daría la respuesta a los demás. */}
      {config.mode === 'classic' && (
        <OptionGroup
          label="dónde suena la música"
          options={AUDIO_OUTPUTS}
          selectedId={config.audioOutput}
          onSelect={(audioOutput) => updateConfig({ audioOutput })}
        />
      )}
    </>
  );
}

function GuestBriefing({ config }: { config: RoomConfig }) {
  const mode = MODES.find((m) => m.id === config.mode);
  const detail = config.mode === 'rosco'
    ? SUB_MODES.find((s) => s.id === config.roscoSubMode)
    : PACKS.find((p) => p.id === config.packId);

  return (
    <section className="pb-safe">
      <SectionLabel>van a jugar {mode?.name}.</SectionLabel>
      {detail && <p className="font-label text-muted">{detail.name} · {detail.description}</p>}
      <ol className="flex flex-col gap-1 mt-3">
        {SUMMARY[config.mode].map((rule, i) => (
          <li key={rule} className="flex gap-3 bg-tint px-4 py-3 font-label">
            <span className="font-display text-signal" style={{ fontSize: 17, lineHeight: 1 }}>{i + 1}</span>
            {rule}
          </li>
        ))}
      </ol>
      <p className="font-display mt-6" style={{ fontSize: 20 }} aria-live="polite">esperando al host…</p>
    </section>
  );
}

const MAX_PLAYERS = 8;

function AddLocalPlayer({ players, onAdd }: { players: RoomPlayer[]; onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  const trimmed = name.trim();
  const isTaken = players.some((p) => p.name.trim().toLowerCase() === trimmed.toLowerCase());

  if (players.length >= MAX_PLAYERS) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed || isTaken) return;
    onAdd(trimmed);
    setName('');
  };

  return (
    <form onSubmit={submit} className="mt-1">
      <div className="flex gap-1">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="alguien sin celular"
          aria-label="nombre de quien juega sin celular"
          maxLength={20}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          className="input-cut min-w-0 flex-1"
        />
        <button type="submit" disabled={!trimmed || isTaken} aria-label="agregar jugador" className="btn btn-ink w-15 shrink-0 px-0">
          <Icon name="mas" />
        </button>
      </div>
      {isTaken && trimmed && <p className="font-label text-error mt-2">ese nombre ya está en la mesa.</p>}
    </form>
  );
}

export default function Lobby() {
  const navigate   = useNavigate();
  const { room, myPlayerId, updateConfig, addLocalPlayer, removeLocalPlayer, startGame } = useSocket();

  const isHost = room?.hostId === myPlayerId;

  const [playerListRef] = useAutoAnimate<HTMLUListElement>();

  useEffect(() => {
    if (!room) { navigate('/'); return; }
    if (room.status === 'round_active' || room.status === 'setup') {
      navigate(room.config.mode === 'rosco' ? `/rosco/${room.code}` : `/game/${room.code}`);
    }
    if (room.status === 'finished') navigate(`/results/${room.code}`);
  }, [room, navigate]);

  if (!room) return null;

  // El rosco se puede jugar a solas; el clásico necesita a alguien que robe.
  const isRosco = room.config.mode === 'rosco';
  const hasLocals = room.players.some((p) => p.isLocal);
  const canStart = isRosco || (room.players.length >= 2 && !hasLocals);

  return (
    <main className="flex flex-col px-5 pt-4 max-w-107.5 mx-auto bg-bg text-ink min-h-dvh">
      <div className="flex items-center justify-between">
        <p className="font-display" style={{ fontSize: 28 }}>remix.</p>
        <SettingsTrigger />
      </div>

      <div className="mt-8 mb-10">
        <p className="font-label text-muted">código de sala</p>
        <p className="font-year" style={{ fontSize: 'clamp(64px, 24vw, 96px)', lineHeight: 0.95, letterSpacing: '0.06em' }}>{room.code}</p>
        <p className="font-display mt-1" style={{ fontSize: 19, fontWeight: 700 }}>compártelo con la mesa.</p>
        <div className="mt-5 flex items-center gap-4">
          <QRCodeSVG
            value={`${window.location.origin}/?sala=${room.code}`}
            size={128}
            marginSize={2}
            fgColor="#0e0e0e"
            bgColor="#fff4ed"
            title={`entrar a la sala ${room.code}`}
            className="shrink-0"
          />
          <p className="font-display" style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>
            o que lo escaneen y entren directo.
          </p>
        </div>
      </div>

      <section className="mb-8">
        <SectionLabel>jugadores ({room.players.length}).</SectionLabel>
        <ul ref={playerListRef} className="flex flex-col gap-1">
          {room.players.map((p) => {
            const isMe = p.id === myPlayerId;
            return (
              <li
                key={p.id}
                className={cn(
                  'flex items-center gap-3 px-4 min-h-14 transition-opacity',
                  isMe ? 'bg-ink text-bg' : 'bg-tint text-ink',
                  !p.connected && 'opacity-40',
                )}
              >
                <span className="flex-1 font-display truncate" style={{ fontSize: 20 }}>{p.name}</span>
                {!p.connected && <span className="font-label">sin conexión</span>}
                {p.id === room.hostId && <span className="font-label px-2 py-1 bg-signal text-ground">host</span>}
                {p.isLocal && isHost && (
                  <button onClick={() => removeLocalPlayer(p.id)} aria-label={`quitar a ${p.name}`} className="grid place-items-center size-11 -mr-3 cursor-pointer">
                    <Icon name="no" className="size-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {isHost && isRosco && <AddLocalPlayer players={room.players} onAdd={addLocalPlayer} />}
        {isHost && !isRosco && (
          <p className={cn('font-label mt-3', hasLocals ? 'text-error' : 'text-muted')}>
            {hasLocals ? 'el clásico pide un celular por persona.' : '¿un solo celular? elijan rosco musical.'}
          </p>
        )}
      </section>

      {isHost ? (
        <>
          <HostSettings config={room.config} updateConfig={updateConfig} />
          <div className="sticky bottom-0 mt-auto -mx-5 px-5 pt-3 pb-safe bg-bg">
            <button onClick={startGame} disabled={!canStart} className="btn btn-signal">
              {canStart ? 'empezar partida.' : hasLocals ? 'faltan celulares.' : 'espera más jugadores.'}
            </button>
          </div>
        </>
      ) : (
        <GuestBriefing config={room.config} />
      )}
    </main>
  );
}
