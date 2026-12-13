import { useEffect, useMemo, useState } from 'react';
import {
  Pause,
  Zap,
  Shield,
  Radar,
  EyeOff,
  Crosshair,
  Radio,
  Ban,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  cellKey,
  coordToLabel,
  findDroneAtCell,
  getRadarWindowBounds,
} from '../game/board';
import {
  COL_LABELS,
  DIFFICULTY_LABELS,
  DRONE_ORDER,
  DRONE_SPECS,
  GRID_SIZE,
  MAX_ENERGY,
  ROW_LABELS,
} from '../game/constants';
import { canUseAbility, countNeutralizedDrones, getValidShieldTargets } from '../game/engine';
import type {
  AbilityId,
  CellCoord,
  DroneId,
  MatchState,
} from '../game/types';
import { DroneSilhouette } from './DroneArtwork';

interface BattleScreenProps {
  match: MatchState;
  reduceMotion: boolean;
  onPause: () => void;
  onBasicAttack: (target: CellCoord) => void;
  onUseRadar: (center: CellCoord) => void;
  onUseCamouflage: (droneId: DroneId) => void;
  onUseShield: (target: CellCoord) => void;
  onUseDigitalPulse: () => void;
  onDoubleActionStep: (target: CellCoord) => void;
}

export function BattleScreen({
  match,
  reduceMotion,
  onPause,
  onBasicAttack,
  onUseRadar,
  onUseCamouflage,
  onUseShield,
  onUseDigitalPulse,
  onDoubleActionStep,
}: BattleScreenProps) {
  const [selectedAbility, setSelectedAbility] = useState<AbilityId | null>(null);
  const [hoverEnemy, setHoverEnemy] = useState<CellCoord | null>(null);
  const [cursorEnemy, setCursorEnemy] = useState<CellCoord>({ row: 0, col: 0 });
  const [mobileBoardTab, setMobileBoardTab] = useState<'enemy' | 'player'>('enemy');

  const isPlayerTurn = match.turn === 'player';
  const isDoubleActive = match.doubleAction.active;

  // Reset selected ability when turn changes or double action finishes
  useEffect(() => {
    if (!isPlayerTurn) {
      setSelectedAbility(null);
    }
  }, [isPlayerTurn]);

  // On mobile, automatically prioritize enemy board on player's turn, or player board briefly on AI turn?
  // Prompt: "En móviles, prioriza el tablero enemigo durante el turno del jugador y permite cambiar fácilmente entre ambos tableros."
  useEffect(() => {
    if (isPlayerTurn && selectedAbility !== 'escudo' && selectedAbility !== 'camuflaje') {
      setMobileBoardTab('enemy');
    }
  }, [isPlayerTurn, selectedAbility]);

  // When Escudo is selected on mobile, switch to player board so user can tap an intact cell
  useEffect(() => {
    if (selectedAbility === 'escudo' || selectedAbility === 'camuflaje') {
      setMobileBoardTab('player');
    } else if (selectedAbility === 'radar' || selectedAbility === 'doble_accion') {
      setMobileBoardTab('enemy');
    }
  }, [selectedAbility]);

  // Keyboard navigation on enemy grid + P/Esc pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        onPause();
        return;
      }

      if (!isPlayerTurn) return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setCursorEnemy((prev) => ({ ...prev, row: Math.max(0, prev.row - 1) }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setCursorEnemy((prev) => ({
          ...prev,
          row: Math.min(GRID_SIZE - 1, prev.row + 1),
        }));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCursorEnemy((prev) => ({ ...prev, col: Math.max(0, prev.col - 1) }));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCursorEnemy((prev) => ({
          ...prev,
          col: Math.min(GRID_SIZE - 1, prev.col + 1),
        }));
      } else if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        handleEnemyCellActivate(cursorEnemy.row, cursorEnemy.col);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const validShieldKeys = useMemo(
    () =>
      new Set(
        getValidShieldTargets(match.player).map((c) => cellKey(c.row, c.col))
      ),
    [match.player]
  );

  const playerShieldMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of match.player.shields) {
      map.set(s.key, s.turnsRemaining);
    }
    return map;
  }, [match.player.shields]);

  const radarPreviewCells = useMemo(() => {
    const set = new Set<string>();
    if (selectedAbility !== 'radar') return set;
    const target = hoverEnemy ?? cursorEnemy;
    const b = getRadarWindowBounds(target.row, target.col);
    for (let r = b.minRow; r <= b.maxRow; r += 1) {
      for (let c = b.minCol; c <= b.maxCol; c += 1) {
        set.add(cellKey(r, c));
      }
    }
    return set;
  }, [selectedAbility, hoverEnemy, cursorEnemy]);

  const handleEnemyCellActivate = (row: number, col: number) => {
    if (!isPlayerTurn) return;
    setCursorEnemy({ row, col });

    if (isDoubleActive || selectedAbility === 'doble_accion') {
      const k = cellKey(row, col);
      if (match.ai.resolvedCells[k] || match.doubleAction.firstShotKey === k) {
        return;
      }
      onDoubleActionStep({ row, col });
      if (isDoubleActive) {
        setSelectedAbility(null);
      }
      return;
    }

    if (selectedAbility === 'radar') {
      onUseRadar({ row, col });
      setSelectedAbility(null);
      return;
    }

    if (selectedAbility === 'escudo' || selectedAbility === 'camuflaje' || selectedAbility === 'pulso_digital') {
      return;
    }

    const k = cellKey(row, col);
    if (match.ai.resolvedCells[k]) return;
    onBasicAttack({ row, col });
  };

  const handlePlayerCellClick = (row: number, col: number) => {
    if (!isPlayerTurn || selectedAbility !== 'escudo') return;
    const k = cellKey(row, col);
    if (!validShieldKeys.has(k)) return;
    onUseShield({ row, col });
    setSelectedAbility(null);
  };

  const handleSelectAbility = (abilityId: AbilityId) => {
    if (!isPlayerTurn || isDoubleActive) return;
    const check = canUseAbility(match, 'player', abilityId);
    if (!check.available) return;

    if (selectedAbility === abilityId) {
      if (abilityId === 'pulso_digital') {
        onUseDigitalPulse();
        setSelectedAbility(null);
        return;
      }
      setSelectedAbility(null);
      return;
    }

    setSelectedAbility(abilityId);
  };

  const abilityIcons: Record<AbilityId, React.ReactNode> = {
    camuflaje: <EyeOff className="h-4 w-4" />,
    radar: <Radar className="h-4 w-4" />,
    doble_accion: <Crosshair className="h-4 w-4" />,
    escudo: <Shield className="h-4 w-4" />,
    pulso_digital: <Radio className="h-4 w-4" />,
  };

  const enemyNeutralizedCount = countNeutralizedDrones(match.ai);
  const playerNeutralizedCount = countNeutralizedDrones(match.player);

  const activeContextText = (() => {
    if (!isPlayerTurn) {
      return 'El adversario está calculando su maniobra táctica...';
    }
    if (isDoubleActive) {
      return 'DOBLE ACCIÓN (2/2): Selecciona una segunda casilla enemiga distinta.';
    }
    switch (selectedAbility) {
      case 'camuflaje':
        return 'CAMUFLAJE (3⚡): Selecciona uno de tus drones activos en el panel inferior para ocultarlo del radar por 2 turnos.';
      case 'radar':
        return 'RADAR (3⚡): Pulsa en la cuadrícula enemiga para escanear un área de 3×3 y detectar segmentos intactos.';
      case 'doble_accion':
        return 'DOBLE ACCIÓN (5⚡): Selecciona la primera de dos casillas enemigas distintas.';
      case 'escudo':
        return 'ESCUDO (4⚡): Pulsa una casilla intacta resaltada en tu cuadrícula propia para blindarla durante 2 turnos.';
      case 'pulso_digital':
        return 'PULSO DIGITAL (6⚡): Bloquea todas las habilidades especiales del adversario durante sus próximos 2 turnos.';
      default:
        return 'ATAQUE BÁSICO (0⚡): Pulsa cualquier casilla enemiga inexplorada o selecciona una habilidad especial.';
    }
  })();

  const playerBoardPanel = (
    <section
      className="border border-[#00E5FF]/25 bg-[#081322]/85 p-3 sm:p-3.5 rounded-md flex flex-col gap-2.5"
      aria-label="Tablero del jugador"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-[#00E5FF]">
            ESCUADRÓN PROPIO
          </h2>
          <p className="text-xs text-[#8FB3D4] tabular-nums">
            Operativos: {5 - playerNeutralizedCount} / 5
            {match.player.jammedTurns > 0 && (
              <span className="ml-2 text-[#FF405C] font-semibold">
                · Habilidades interferidas ({match.player.jammedTurns}t)
              </span>
            )}
          </p>
        </div>
        {selectedAbility === 'escudo' && (
          <span className="text-xs font-semibold text-[#00FFA3]">
            Elige casilla intacta
          </span>
        )}
      </div>

      {/* Player 10x10 Grid */}
      <div className="mx-auto w-full max-w-[380px] lg:max-w-[345px]">
        <div className="grid grid-cols-[22px_repeat(10,minmax(0,1fr))] gap-1 mb-1">
          <div />
          {COL_LABELS.map((col) => (
            <div
              key={col}
              className="text-center font-display text-[10px] font-semibold text-[#7EA4C7]"
            >
              {col}
            </div>
          ))}
        </div>

        <div className="flex gap-1">
          <div className="grid grid-rows-10 gap-1 w-[22px] shrink-0">
            {ROW_LABELS.map((r) => (
              <div
                key={r}
                className="flex items-center justify-end pr-1 font-display text-[10px] font-semibold text-[#7EA4C7] tabular-nums"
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
              const resolved = match.player.resolvedCells[k];
              const shieldTurns = playerShieldMap.get(k);
              const canShieldTarget =
                selectedAbility === 'escudo' && validShieldKeys.has(k);
              const isLastShot = match.player.lastShotMarker?.key === k;

              let cellStyle =
                'relative w-full h-full rounded-[2px] border flex items-center justify-center transition-colors ';
              if (canShieldTarget) {
                cellStyle +=
                  'border-[#00FFA3] bg-[#00FFA3]/25 hover:bg-[#00FFA3]/40 cursor-pointer ';
              } else if (shieldTurns) {
                cellStyle += 'border-[#00FFA3] bg-[#00FFA3]/18 ';
              } else if (resolved === 'HIT') {
                cellStyle += 'border-[#FF405C]/70 bg-[#FF405C]/25 ';
              } else if (resolved === 'MISS') {
                cellStyle += 'border-[#1E3550] bg-[#09182C] ';
              } else {
                cellStyle += 'border-[#00E5FF]/15 bg-[#050D1A]/85 ';
              }

              return (
                <button
                  key={k}
                  type="button"
                  disabled={!canShieldTarget}
                  onClick={() => handlePlayerCellClick(row, col)}
                  aria-label={`Sector propio ${coordToLabel(row, col)}${
                    shieldTurns ? ', con escudo activo' : ''
                  }${resolved === 'HIT' ? ', impactado' : ''}`}
                  className={cellStyle}
                >
                  {resolved === 'MISS' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#4F7091]" />
                  )}
                  {resolved === 'HIT' && (
                    <span className="relative z-20 h-2.5 w-2.5 rotate-45 bg-[#FF405C] shadow-[0_0_8px_#FF405C]" />
                  )}
                  {shieldTurns && (
                    <Shield className="relative z-20 h-3.5 w-3.5 text-[#00FFA3]" />
                  )}
                  {isLastShot &&
                    match.player.lastShotMarker?.outcome === 'BLOCKED' &&
                    !reduceMotion && (
                      <span className="animate-impact-burst pointer-events-none absolute inset-0 rounded-[2px] border-2 border-[#00FFA3]" />
                    )}
                </button>
              );
            })}

            {/* Player Drones Overlays */}
            {DRONE_ORDER.map((id) => {
              const placed = match.player.drones[id];
              if (!placed) return null;
              const cellPct = 10;
              const isH = placed.orientation === 'H';
              return (
                <div
                  key={id}
                  style={{
                    left: `${placed.col * cellPct}%`,
                    top: `${placed.row * cellPct}%`,
                    width: `${(isH ? placed.length : 1) * cellPct}%`,
                    height: `${(isH ? 1 : placed.length) * cellPct}%`,
                  }}
                  className="pointer-events-none absolute z-10 flex items-center justify-center p-[1px]"
                >
                  <DroneSilhouette
                    id={id}
                    orientation={placed.orientation}
                    faction="player"
                    neutralized={placed.neutralized}
                    camouflaged={placed.camouflageTurns > 0}
                    className="w-full h-full"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Integrity Status of Own Squadron */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 pt-1">
        {DRONE_ORDER.map((id) => {
          const spec = DRONE_SPECS[id];
          const drone = match.player.drones[id];
          const hits = drone?.hits.length ?? 0;
          const intact = (drone?.length ?? spec.length) - hits;
          const neutralized = drone?.neutralized ?? false;
          const camo = drone?.camouflageTurns ?? 0;

          return (
            <div
              key={id}
              className={`flex flex-col items-center justify-between gap-1 px-1.5 py-1.5 rounded border text-center ${
                neutralized
                  ? 'border-[#FF405C]/30 bg-[#1B0D16]/60 text-[#917380]'
                  : 'border-[#00E5FF]/15 bg-[#050B14]/70 text-[#D4E9FC]'
              }`}
            >
              <div className="w-full truncate font-display text-[10px] font-bold">
                {spec.name}
              </div>
              <div
                className="flex items-center justify-center gap-0.5"
                aria-label={`Integridad ${intact} de ${spec.length}`}
              >
                {Array.from({ length: spec.length }).map((_, segIdx) => {
                  const isDamaged = segIdx < hits;
                  return (
                    <span
                      key={segIdx}
                      className={`h-2 w-2 rounded-[1px] border ${
                        neutralized
                          ? 'border-[#FF405C]/40 bg-[#FF405C]/25'
                          : isDamaged
                            ? 'border-[#FF405C] bg-[#FF405C]'
                            : 'border-[#00E5FF]/60 bg-[#00E5FF]'
                      }`}
                    />
                  );
                })}
              </div>
              {camo > 0 && (
                <span className="text-[10px] font-semibold text-[#00FFA3]">
                  Oculto {camo}t
                </span>
              )}
              {neutralized && (
                <span className="text-[10px] font-semibold text-[#FF405C]">
                  Caído
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );

  const enemyBoardPanel = (
    <section
      className="relative border border-[#FF405C]/30 bg-[#081322]/85 p-3 sm:p-3.5 rounded-md flex flex-col gap-2.5"
      aria-label="Tablero enemigo"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-[#FF405C]">
            RADAR HOSTIL · NIEBLA DE GUERRA
          </h2>
          <p className="text-xs text-[#9AB8D4] tabular-nums">
            Drones enemigos neutralizados: {enemyNeutralizedCount} / 5
            {match.ai.jammedTurns > 0 && (
              <span className="ml-2 text-[#00FFA3] font-semibold">
                · Pulso activo ({match.ai.jammedTurns}t)
              </span>
            )}
          </p>
        </div>
        <div className="font-display text-xs text-[#7EA4C7] tabular-nums whitespace-nowrap shrink-0">
          Objetivo: {coordToLabel((hoverEnemy ?? cursorEnemy).row, (hoverEnemy ?? cursorEnemy).col)}
        </div>
      </div>

      {/* Enemy 10x10 Grid */}
      <div className="mx-auto w-full max-w-[380px] lg:max-w-[345px] relative">
        <div className="grid grid-cols-[22px_repeat(10,minmax(0,1fr))] gap-1 mb-1">
          <div />
          {COL_LABELS.map((col) => (
            <div
              key={col}
              className="text-center font-display text-[10px] font-semibold text-[#7EA4C7]"
            >
              {col}
            </div>
          ))}
        </div>

        <div className="flex gap-1">
          <div className="grid grid-rows-10 gap-1 w-[22px] shrink-0">
            {ROW_LABELS.map((r) => (
              <div
                key={r}
                className="flex items-center justify-end pr-1 font-display text-[10px] font-semibold text-[#7EA4C7] tabular-nums"
              >
                {r}
              </div>
            ))}
          </div>

          <div
            className={`relative grid grid-cols-10 grid-rows-10 gap-1 flex-1 aspect-square ${
              !isPlayerTurn ? 'opacity-80 pointer-events-none' : ''
            }`}
            onMouseLeave={() => setHoverEnemy(null)}
          >
            {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
              const row = Math.floor(idx / GRID_SIZE);
              const col = idx % GRID_SIZE;
              const k = cellKey(row, col);
              const resolved = match.ai.resolvedCells[k];
              const isCursor = cursorEnemy.row === row && cursorEnemy.col === col;
              const isRadarWindow = radarPreviewCells.has(k);
              const isDoubleFirst = match.doubleAction.firstShotKey === k;
              const isLastMarker = match.ai.lastShotMarker?.key === k;

              // Check if cell is part of a newly neutralized enemy drone
              const droneHere = findDroneAtCell(match.ai.drones, row, col);
              const isNeutralizedHere = Boolean(droneHere?.neutralized);

              const canClick =
                isPlayerTurn &&
                (selectedAbility === 'radar' ||
                  (!resolved && !isDoubleFirst));

              let cellStyle =
                'relative w-full h-full rounded-[2px] border flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-[#00E5FF] ';
              if (isRadarWindow) {
                cellStyle += 'border-[#FFB800] bg-[#FFB800]/25 ';
              } else if (isNeutralizedHere) {
                cellStyle += 'border-[#FF405C]/70 bg-[#FF405C]/25 ';
              } else if (resolved === 'HIT') {
                cellStyle += 'border-[#FF405C] bg-[#FF405C]/30 ';
              } else if (resolved === 'MISS') {
                cellStyle += 'border-[#1C324C] bg-[#071527] ';
              } else if (isCursor && isPlayerTurn) {
                cellStyle += 'border-[#00E5FF] bg-[#0D2542] ';
              } else {
                cellStyle +=
                  'border-[#00E5FF]/20 bg-[#061121]/90 hover:border-[#00E5FF] hover:bg-[#0D2440] ';
              }

              return (
                <button
                  key={k}
                  type="button"
                  disabled={!canClick}
                  onMouseEnter={() => {
                    setHoverEnemy({ row, col });
                    setCursorEnemy({ row, col });
                  }}
                  onClick={() => handleEnemyCellActivate(row, col)}
                  aria-label={`Atacar ${coordToLabel(row, col)}${
                    resolved === 'HIT'
                      ? ', impacto confirmado'
                      : resolved === 'MISS'
                        ? ', sin contacto'
                        : ', sin explorar'
                  }`}
                  className={cellStyle}
                >
                  {resolved === 'MISS' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#4A6D8C]" />
                  )}
                  {resolved === 'HIT' && !isNeutralizedHere && (
                    <span className="h-3 w-3 rotate-45 bg-[#FF405C] shadow-[0_0_10px_#FF405C]" />
                  )}
                  {isLastMarker &&
                    match.ai.lastShotMarker?.outcome === 'BLOCKED' && (
                      <span className="font-display text-[10px] font-bold text-[#FFB800]">
                        ESC
                      </span>
                    )}
                  {isLastMarker && !reduceMotion && (
                    <span
                      className={`animate-impact-burst pointer-events-none absolute inset-0 rounded-[2px] border-2 ${
                        match.ai.lastShotMarker?.outcome === 'MISS'
                          ? 'border-[#00E5FF]'
                          : match.ai.lastShotMarker?.outcome === 'BLOCKED'
                            ? 'border-[#FFB800]'
                            : 'border-[#FF405C]'
                      }`}
                    />
                  )}
                </button>
              );
            })}

            {/* Reveal Neutralized Enemy Drone Silhouettes */}
            {DRONE_ORDER.map((id) => {
              const placed = match.ai.drones[id];
              if (!placed || !placed.neutralized) return null;
              const cellPct = 10;
              const isH = placed.orientation === 'H';
              return (
                <div
                  key={id}
                  style={{
                    left: `${placed.col * cellPct}%`,
                    top: `${placed.row * cellPct}%`,
                    width: `${(isH ? placed.length : 1) * cellPct}%`,
                    height: `${(isH ? 1 : placed.length) * cellPct}%`,
                  }}
                  className="pointer-events-none absolute z-10 flex items-center justify-center p-[1px]"
                >
                  <DroneSilhouette
                    id={id}
                    orientation={placed.orientation}
                    faction="enemy"
                    neutralized={false}
                    className="w-full h-full opacity-90"
                  />
                </div>
              );
            })}

            {/* Radar Scan 3x3 Area Overlays */}
            {match.player.radarScans.slice(0, 4).map((scan) => {
              const b = getRadarWindowBounds(scan.centerRow, scan.centerCol);
              return (
                <div
                  key={scan.id}
                  style={{
                    left: `${b.minCol * 10}%`,
                    top: `${b.minRow * 10}%`,
                    width: '30%',
                    height: '30%',
                  }}
                  className="pointer-events-none absolute z-20 border border-[#FFB800]/65 bg-[#FFB800]/5 flex items-start justify-end p-1"
                >
                  <span className="bg-[#050B14]/90 border border-[#FFB800]/60 px-1 rounded text-[10px] font-display font-bold text-[#FFB800] tabular-nums">
                    {scan.detectedSegments}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Enemy Fleet Status Summary */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 pt-1">
        {DRONE_ORDER.map((id) => {
          const spec = DRONE_SPECS[id];
          const neutralized = match.ai.drones[id]?.neutralized ?? false;
          return (
            <div
              key={id}
              className={`border rounded px-2 py-1.5 text-center ${
                neutralized
                  ? 'border-[#00FFA3]/50 bg-[#00FFA3]/10 text-[#00FFA3]'
                  : 'border-[#FF405C]/20 bg-[#050B14]/70 text-[#9AB8D4]'
              }`}
            >
              <div className="font-display text-[10px] font-bold truncate">
                {spec.name}
              </div>
              <div className="text-[11px] tabular-nums">
                {neutralized ? 'Neutralizado' : `${spec.length} cas.`}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <main className="relative z-10 min-h-screen flex flex-col px-3 py-2.5 sm:px-6 sm:py-3 max-w-[1440px] mx-auto gap-2.5">
      {/* ZONA SUPERIOR */}
      <header className="border border-[#00E5FF]/25 bg-[#081322]/90 px-4 py-2 rounded-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="font-display text-base sm:text-lg font-extrabold tracking-wide text-white whitespace-nowrap">
            DRONE GRID
          </div>
          <span className="hidden sm:inline text-[#3F5D7A]">|</span>
          <div className="text-xs sm:text-sm font-semibold text-[#94B8D7] whitespace-nowrap">
            Dificultad {DIFFICULTY_LABELS[match.difficulty].title}
          </div>
        </div>

        {/* Turn & Round indicator */}
        <div className="flex items-center gap-4">
          <div className="text-center">
            <div className="text-[11px] text-[#7EA4C7] font-display">RONDA</div>
            <div className="font-display text-base font-bold text-white tabular-nums">
              {match.round}
            </div>
          </div>

          <div
            data-testid="turn-indicator"
            className={`px-3.5 py-1.5 rounded border font-display text-xs sm:text-sm font-bold whitespace-nowrap ${
              isPlayerTurn
                ? 'border-[#00E5FF]/60 bg-[#00E5FF]/15 text-[#00E5FF]'
                : 'border-[#FF405C]/60 bg-[#FF405C]/15 text-[#FF405C]'
            }`}
          >
            {isPlayerTurn ? 'Tu turno' : 'Turno del adversario'}
          </div>
        </div>

        {/* Energy meter & Pause */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 border border-[#00E5FF]/25 bg-[#050B14]/80 px-3 py-1.5 rounded">
            <Zap className="h-4 w-4 text-[#00FFA3]" />
            <div>
              <div className="flex items-baseline gap-1.5">
                <span
                  data-testid="player-energy"
                  className="font-display text-sm font-bold text-white tabular-nums"
                >
                  {match.player.energy} / {MAX_ENERGY}
                </span>
                <span className="text-[11px] text-[#7EA4C7]">+2/turno</span>
              </div>
              <div className="flex gap-0.5 mt-1" aria-hidden="true">
                {Array.from({ length: MAX_ENERGY }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 w-2 rounded-[1px] ${
                      idx < match.player.energy ? 'bg-[#00FFA3]' : 'bg-[#172A42]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pausar partida"
            className="inline-flex items-center gap-1.5 border border-[#00E5FF]/30 bg-[#050B14]/85 px-3 py-2 text-xs sm:text-sm font-display font-bold text-[#E6F4FF] rounded hover:border-[#00E5FF] transition-colors"
          >
            <Pause className="h-4 w-4 text-[#00E5FF]" />
            <span className="hidden sm:inline">Pausa</span>
          </button>
        </div>
      </header>

      {/* Dynamic Tactical Status Banner */}
      <div
        className={`border px-4 py-2 rounded flex items-center justify-between gap-3 text-sm font-semibold ${
          isPlayerTurn
            ? 'border-[#00E5FF]/25 bg-[#081A2E]/85 text-[#D8EEFF]'
            : 'border-[#FF405C]/35 bg-[#200D18]/85 text-[#FFD6DD]'
        }`}
      >
        <span data-testid="battle-banner" className="font-display text-xs sm:text-sm tracking-wide">
          {match.bannerMessage}
        </span>
        {!isPlayerTurn && (
          <span className="text-xs text-[#FF8CA0]">Procesando respuesta táctica...</span>
        )}
      </div>

      {/* Mobile Board Switcher */}
      <div className="grid grid-cols-2 gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileBoardTab('enemy')}
          className={`py-2.5 px-3 font-display text-xs font-bold rounded border transition-colors ${
            mobileBoardTab === 'enemy'
              ? 'border-[#FF405C] bg-[#FF405C]/20 text-white'
              : 'border-[#00E5FF]/20 bg-[#081322]/75 text-[#8FB3D4]'
          }`}
        >
          Radar enemigo ({enemyNeutralizedCount}/5)
        </button>
        <button
          type="button"
          onClick={() => setMobileBoardTab('player')}
          className={`py-2.5 px-3 font-display text-xs font-bold rounded border transition-colors ${
            mobileBoardTab === 'player'
              ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-white'
              : 'border-[#00E5FF]/20 bg-[#081322]/75 text-[#8FB3D4]'
          }`}
        >
          Escuadrón propio ({5 - playerNeutralizedCount}/5)
        </button>
      </div>

      {/* ZONA IZQUIERDA & ZONA DERECHA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div
          className={`lg:col-span-6 ${
            mobileBoardTab === 'player' ? 'block' : 'hidden lg:block'
          }`}
        >
          {playerBoardPanel}
        </div>
        <div
          className={`lg:col-span-6 ${
            mobileBoardTab === 'enemy' ? 'block' : 'hidden lg:block'
          }`}
        >
          {enemyBoardPanel}
        </div>
      </div>

      {/* ZONA INFERIOR: Habilidades especiales + Contexto + Registro de eventos */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Abilities & Contextual Bar */}
        <div className="lg:col-span-8 border border-[#00E5FF]/25 bg-[#081322]/85 p-3.5 rounded-md flex flex-col justify-between gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {DRONE_ORDER.map((id) => {
              const spec = DRONE_SPECS[id];
              const check = canUseAbility(match, 'player', spec.abilityId);
              const isSelected = selectedAbility === spec.abilityId;
              const isDoubleLock = isDoubleActive && spec.abilityId === 'doble_accion';

              let statusText = 'Disponible';
              if (check.reason === 'drone_neutralized') statusText = 'Dron caído';
              else if (check.reason === 'jammed') statusText = 'Interferida';
              else if (check.reason === 'no_energy') statusText = 'Sin energía';
              else if (check.reason === 'no_targets') statusText = 'Sin objetivo';
              else if (!isPlayerTurn) statusText = 'En espera';

              return (
                <button
                  key={spec.abilityId}
                  type="button"
                  disabled={!check.available || isDoubleActive}
                  onClick={() => handleSelectAbility(spec.abilityId)}
                  className={`flex flex-col items-start justify-between p-2.5 rounded border text-left transition-colors ${
                    isSelected || isDoubleLock
                      ? 'border-[#00FFA3] bg-[#00FFA3]/15 text-white'
                      : check.available && !isDoubleActive
                        ? 'border-[#00E5FF]/35 bg-[#050D1A]/85 text-[#E6F4FF] hover:border-[#00E5FF] hover:bg-[#0D223D]'
                        : 'border-[#1B2E45] bg-[#050B14]/65 text-[#5E7C99] cursor-not-allowed'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={
                        isSelected || isDoubleLock
                          ? 'text-[#00FFA3]'
                          : check.available
                            ? 'text-[#00E5FF]'
                            : 'text-[#4E6985]'
                      }
                    >
                      {check.reason === 'jammed' || check.reason === 'drone_neutralized' ? (
                        <Ban className="h-4 w-4" />
                      ) : (
                        abilityIcons[spec.abilityId]
                      )}
                    </span>
                    <span className="font-display text-xs font-bold tabular-nums text-[#FFB800]">
                      {spec.abilityCost}⚡
                    </span>
                  </div>
                  <div className="mt-1.5 font-display text-[11px] font-bold leading-tight">
                    {spec.abilityName}
                  </div>
                  <div className="mt-0.5 text-[11px] opacity-85">{statusText}</div>
                </button>
              );
            })}
          </div>

          {/* Contextual action panel */}
          <div className="border-t border-[#00E5FF]/15 pt-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <p className="text-xs sm:text-sm text-[#C4DCF0] flex-1 min-w-[220px]">
              {activeContextText}
            </p>

            {/* Sub-controls for Camuflaje drone picker or Pulso Digital confirm */}
            {isPlayerTurn && selectedAbility === 'camuflaje' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {DRONE_ORDER.map((id) => {
                  const d = match.player.drones[id];
                  if (!d || d.neutralized) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onUseCamouflage(id);
                        setSelectedAbility(null);
                      }}
                      className="px-2.5 py-1.5 bg-[#00FFA3] text-[#050B14] font-display text-xs font-bold rounded hover:bg-[#38FFB8]"
                    >
                      Ocultar {DRONE_SPECS[id].name}
                    </button>
                  );
                })}
              </div>
            )}

            {isPlayerTurn && selectedAbility === 'pulso_digital' && (
              <button
                type="button"
                onClick={() => {
                  onUseDigitalPulse();
                  setSelectedAbility(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#00FFA3] text-[#050B14] font-display text-xs font-bold rounded hover:bg-[#38FFB8]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirmar Pulso Digital
              </button>
            )}

            {isPlayerTurn && selectedAbility && !isDoubleActive && (
              <button
                type="button"
                onClick={() => setSelectedAbility(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#FF405C]/40 text-[#FF405C] text-xs font-semibold rounded hover:bg-[#FF405C]/10"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancelar
              </button>
            )}
          </div>
        </div>

        {/* Combat Log */}
        <div className="lg:col-span-4 border border-[#00E5FF]/25 bg-[#081322]/85 p-3 rounded-md flex flex-col">
          <h3 className="font-display text-xs font-bold text-[#00E5FF] mb-1.5">
            REGISTRO DE EVENTOS
          </h3>
          <div className="tactical-scroll max-h-24 overflow-y-auto space-y-1 pr-1">
            {match.events.map((ev) => {
              const color =
                ev.tone === 'positive'
                  ? 'text-[#00FFA3]'
                  : ev.tone === 'enemy'
                    ? 'text-[#FF405C]'
                    : ev.tone === 'warning'
                      ? 'text-[#FFB800]'
                      : 'text-[#B5D3ED]';
              return (
                <div key={ev.id} className="text-xs leading-snug flex gap-2">
                  <span className="font-display text-[10px] text-[#698CAE] tabular-nums shrink-0 mt-0.5">
                    R{ev.round}
                  </span>
                  <span className={color}>{ev.message}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
