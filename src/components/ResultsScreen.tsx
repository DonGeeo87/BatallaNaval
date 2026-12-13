import { useState } from 'react';
import { RotateCcw, Eye, EyeOff, Home, Trophy, ShieldAlert } from 'lucide-react';
import { cellKey, coordToLabel } from '../game/board';
import {
  COL_LABELS,
  DRONE_ORDER,
  DRONE_SPECS,
  GRID_SIZE,
  ROW_LABELS,
} from '../game/constants';
import { calculateMatchScore, countNeutralizedDrones } from '../game/engine';
import type { MatchState, PlayerSideState } from '../game/types';
import { DroneSilhouette } from './DroneArtwork';

interface ResultsScreenProps {
  match: MatchState;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function RevealedBoard({
  title,
  side,
  faction,
}: {
  title: string;
  side: PlayerSideState;
  faction: 'player' | 'enemy';
}) {
  return (
    <div className="border border-[#00E5FF]/25 bg-[#081322]/85 p-4 rounded-md">
      <h3
        className={`font-display text-sm font-bold mb-3 ${
          faction === 'player' ? 'text-[#00E5FF]' : 'text-[#FF405C]'
        }`}
      >
        {title}
      </h3>
      <div className="mx-auto w-full max-w-[360px]">
        <div className="grid grid-cols-[20px_repeat(10,minmax(0,1fr))] gap-1 mb-1">
          <div />
          {COL_LABELS.map((c) => (
            <div
              key={c}
              className="text-center font-display text-[10px] text-[#7EA4C7]"
            >
              {c}
            </div>
          ))}
        </div>
        <div className="flex gap-1">
          <div className="grid grid-rows-10 gap-1 w-[20px] shrink-0">
            {ROW_LABELS.map((r) => (
              <div
                key={r}
                className="flex items-center justify-end pr-1 font-display text-[10px] text-[#7EA4C7] tabular-nums"
              >
                {r}
              </div>
            ))}
          </div>
          <div className="relative grid grid-cols-10 grid-rows-10 gap-1 flex-1 aspect-square">
            {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
              const row = Math.floor(idx / GRID_SIZE);
              const col = idx % GRID_SIZE;
              const k = cellKey(row, col);
              const resolved = side.resolvedCells[k];

              return (
                <div
                  key={k}
                  title={coordToLabel(row, col)}
                  className={`rounded-[2px] border flex items-center justify-center ${
                    resolved === 'HIT'
                      ? 'border-[#FF405C]/70 bg-[#FF405C]/25'
                      : resolved === 'MISS'
                        ? 'border-[#1B3049] bg-[#09182C]'
                        : 'border-[#00E5FF]/15 bg-[#050D1A]/85'
                  }`}
                >
                  {resolved === 'MISS' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#4A6D8C]" />
                  )}
                  {resolved === 'HIT' && (
                    <span className="relative z-20 h-2 w-2 rotate-45 bg-[#FF405C]" />
                  )}
                </div>
              );
            })}

            {DRONE_ORDER.map((id) => {
              const placed = side.drones[id];
              if (!placed) return null;
              const isH = placed.orientation === 'H';
              return (
                <div
                  key={id}
                  style={{
                    left: `${placed.col * 10}%`,
                    top: `${placed.row * 10}%`,
                    width: `${(isH ? placed.length : 1) * 10}%`,
                    height: `${(isH ? 1 : placed.length) * 10}%`,
                  }}
                  className="pointer-events-none absolute z-10 flex items-center justify-center p-[1px]"
                >
                  <DroneSilhouette
                    id={id}
                    orientation={placed.orientation}
                    faction={faction}
                    neutralized={placed.neutralized}
                    className="w-full h-full"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ResultsScreen({
  match,
  onPlayAgain,
  onBackToMenu,
}: ResultsScreenProps) {
  const [inspectingBoards, setInspectingBoards] = useState(false);

  const isVictory = match.winner === 'player';
  const durationMs =
    match.elapsedBeforePauseMs + ((match.endedAt ?? Date.now()) - match.startedAt);
  const accuracy =
    match.player.telemetry.shotsFired > 0
      ? Math.round(
          (match.player.telemetry.shotsHit / match.player.telemetry.shotsFired) *
            100
        )
      : 0;
  const dronesNeutralized = countNeutralizedDrones(match.ai);
  const dronesSurviving = DRONE_ORDER.length - countNeutralizedDrones(match.player);
  const score = calculateMatchScore(match);

  const telemetryRows = [
    { label: 'Duración', value: formatDuration(durationMs) },
    { label: 'Turnos (rondas)', value: String(match.round) },
    { label: 'Acciones realizadas', value: String(match.player.telemetry.actionsTaken) },
    { label: 'Precisión', value: `${accuracy}%` },
    { label: 'Drones neutralizados', value: `${dronesNeutralized} / 5` },
    { label: 'Drones supervivientes', value: `${dronesSurviving} / 5` },
    { label: 'Habilidades utilizadas', value: String(match.player.telemetry.abilitiesUsed) },
    { label: 'Energía consumida', value: `${match.player.telemetry.energySpent}⚡` },
  ];

  return (
    <main className="relative z-10 min-h-screen flex flex-col justify-center px-4 py-8 sm:px-8 max-w-5xl mx-auto gap-6">
      <section
        className={`border p-6 sm:p-8 rounded-md shadow-[0_0_50px_rgba(0,229,255,0.12)] ${
          isVictory
            ? 'border-[#00FFA3]/50 bg-[#081725]/92'
            : 'border-[#FF405C]/50 bg-[#170B15]/92'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <div
              className={`h-14 w-14 rounded flex items-center justify-center border ${
                isVictory
                  ? 'border-[#00FFA3]/50 bg-[#00FFA3]/15 text-[#00FFA3]'
                  : 'border-[#FF405C]/50 bg-[#FF405C]/15 text-[#FF405C]'
              }`}
            >
              {isVictory ? (
                <Trophy className="h-7 w-7" />
              ) : (
                <ShieldAlert className="h-7 w-7" />
              )}
            </div>
            <div>
              <h1
                className={`font-display text-3xl sm:text-4xl font-extrabold tracking-wide ${
                  isVictory ? 'text-[#00FFA3]' : 'text-[#FF405C]'
                }`}
              >
                {isVictory ? 'VICTORIA' : 'DERROTA'}
              </h1>
              <p className="text-sm sm:text-base text-[#C4DCF0]">
                {isVictory
                  ? 'Sector asegurado. Todos los drones hostiles neutralizados.'
                  : 'Tu escuadrón ha sido neutralizado por la flota adversaria.'}
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <div className="font-display text-xs text-[#8FB3D4]">PUNTUACIÓN FINAL</div>
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#FFB800] tabular-nums">
              {score}
            </div>
          </div>
        </div>

        {/* Telemetry Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-6">
          {telemetryRows.map((row) => (
            <div
              key={row.label}
              className="border border-white/10 bg-[#050B14]/75 p-3.5 rounded"
            >
              <div className="text-xs text-[#8FB3D4]">{row.label}</div>
              <div className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                {row.value}
              </div>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#00E5FF] text-[#050B14] font-display text-sm font-bold rounded hover:bg-[#3CEBFF] transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            Jugar nuevamente
          </button>

          <button
            type="button"
            onClick={() => setInspectingBoards((v) => !v)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 border border-[#00E5FF]/40 bg-[#050B14]/80 text-[#00E5FF] font-display text-sm font-bold rounded hover:bg-[#00E5FF]/15 transition-colors"
          >
            {inspectingBoards ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            {inspectingBoards ? 'Ocultar tablero final' : 'Revisar tablero final'}
          </button>

          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 border border-white/20 bg-[#050B14]/70 text-[#D8EEFF] font-display text-sm font-semibold rounded hover:border-white/45 transition-colors"
          >
            <Home className="h-4 w-4" />
            Menú principal
          </button>
        </div>
      </section>

      {inspectingBoards && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <RevealedBoard
            title="TU ESCUADRÓN (ESTADO FINAL)"
            side={match.player}
            faction="player"
          />
          <RevealedBoard
            title="ESCUADRÓN ENEMIGO (REVELADO)"
            side={match.ai}
            faction="enemy"
          />
        </section>
      )}
    </main>
  );
}
