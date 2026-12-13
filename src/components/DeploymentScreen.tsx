import { useCallback, useEffect, useState } from 'react';
import { RotateCw, Shuffle, Trash2, ArrowLeft, Play, Check } from 'lucide-react';
import {
  allDronesPlaced,
  cellKey,
  coordToLabel,
  createEmptyFleet,
  generateRandomFleet,
  getDroneCells,
  getPlacedDroneCells,
  isValidPlacement,
  placeDroneInFleet,
  removeDroneFromFleet,
  findDroneAtCell,
} from '../game/board';
import {
  COL_LABELS,
  DIFFICULTY_LABELS,
  DRONE_ORDER,
  DRONE_SPECS,
  GRID_SIZE,
  ROW_LABELS,
} from '../game/constants';
import type {
  CellCoord,
  Difficulty,
  DroneId,
  Orientation,
  PlacedDrone,
} from '../game/types';
import { DroneSilhouette } from './DroneArtwork';
import { soundEngine } from '../audio/soundEngine';

interface DeploymentScreenProps {
  difficulty: Difficulty;
  initialFleet: Record<DroneId, PlacedDrone | null>;
  onUpdateFleet: (fleet: Record<DroneId, PlacedDrone | null>) => void;
  onStartBattle: (fleet: Record<DroneId, PlacedDrone | null>) => void;
  onBackToMenu: () => void;
}

export function DeploymentScreen({
  difficulty,
  initialFleet,
  onUpdateFleet,
  onStartBattle,
  onBackToMenu,
}: DeploymentScreenProps) {
  const [fleet, setFleet] = useState<Record<DroneId, PlacedDrone | null>>(initialFleet);
  const [selectedDrone, setSelectedDrone] = useState<DroneId>('phantom');
  const [orientation, setOrientation] = useState<Orientation>('H');
  const [hoverCell, setHoverCell] = useState<CellCoord | null>(null);
  const [draggingDrone, setDraggingDrone] = useState<DroneId | null>(null);
  const [statusNote, setStatusNote] = useState<string>(
    'Selecciona un dron y pulsa o arrastra sobre la cuadrícula para desplegarlo.'
  );

  const commitFleet = useCallback(
    (next: Record<DroneId, PlacedDrone | null>) => {
      setFleet(next);
      onUpdateFleet(next);
    },
    [onUpdateFleet]
  );

  const activeDrone = draggingDrone ?? selectedDrone;
  const activePlaced = fleet[activeDrone];
  const activeOrientation =
    draggingDrone && activePlaced && draggingDrone === activeDrone
      ? orientation
      : orientation;

  const handleToggleOrientation = useCallback(() => {
    const nextOri: Orientation = orientation === 'H' ? 'V' : 'H';
    setOrientation(nextOri);
    soundEngine.play('rotate');

    // If selected drone is already placed, attempt to rotate it in-place when valid
    const placed = fleet[selectedDrone];
    if (placed) {
      if (isValidPlacement(fleet, selectedDrone, placed.row, placed.col, nextOri)) {
        const nextFleet = placeDroneInFleet(
          fleet,
          selectedDrone,
          placed.row,
          placed.col,
          nextOri
        );
        if (nextFleet) {
          commitFleet(nextFleet);
          setStatusNote(
            `${DRONE_SPECS[selectedDrone].name} rotado a orientación ${
              nextOri === 'H' ? 'horizontal' : 'vertical'
            }.`
          );
        }
      } else {
        setStatusNote(
          `Orientación ${
            nextOri === 'H' ? 'horizontal' : 'vertical'
          } lista. Elige una casilla válida para reubicar ${DRONE_SPECS[selectedDrone].name}.`
        );
      }
    }
  }, [orientation, fleet, selectedDrone, commitFleet]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleToggleOrientation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleOrientation]);

  const tryPlaceAt = (droneId: DroneId, row: number, col: number, ori: Orientation) => {
    const nextFleet = placeDroneInFleet(fleet, droneId, row, col, ori);
    if (!nextFleet) {
      setStatusNote(
        `Posición inválida en ${coordToLabel(row, col)}: el dron se superpone o sale del tablero.`
      );
      return false;
    }

    soundEngine.play('deploy');
    commitFleet(nextFleet);
    setStatusNote(
      `${DRONE_SPECS[droneId].name} desplegado en ${coordToLabel(row, col)}.`
    );

    const nextUnplaced = DRONE_ORDER.find((id) => !nextFleet[id]);
    if (nextUnplaced) {
      setSelectedDrone(nextUnplaced);
    }
    return true;
  };

  const handleCellClick = (row: number, col: number) => {
    // Attempt placement of currently selected drone first
    const valid = isValidPlacement(fleet, selectedDrone, row, col, orientation);
    if (valid) {
      tryPlaceAt(selectedDrone, row, col, orientation);
      return;
    }

    // If invalid because user clicked an already-placed drone cell, select that drone for adjustment
    const existing = findDroneAtCell(fleet, row, col);
    if (existing && existing.id !== selectedDrone) {
      setSelectedDrone(existing.id);
      setOrientation(existing.orientation);
      soundEngine.play('click');
      setStatusNote(
        `${DRONE_SPECS[existing.id].name} seleccionado. Pulsa otra casilla para moverlo o R para rotarlo.`
      );
      return;
    }

    setStatusNote(
      `Posición inválida en ${coordToLabel(row, col)}: fuera de límites o superposición.`
    );
  };

  const handleRandomize = () => {
    const randomFleet = generateRandomFleet();
    soundEngine.play('deploy');
    commitFleet(randomFleet);
    setStatusNote('Distribución táctica aleatoria completada. Listo para el combate.');
  };

  const handleReset = () => {
    soundEngine.play('click');
    commitFleet(createEmptyFleet());
    setSelectedDrone('phantom');
    setOrientation('H');
    setStatusNote('Cuadrícula despejada. Posiciona tus cinco drones.');
  };

  const handleRemoveDrone = (id: DroneId) => {
    soundEngine.play('click');
    const next = removeDroneFromFleet(fleet, id);
    commitFleet(next);
    setSelectedDrone(id);
    setStatusNote(`${DRONE_SPECS[id].name} retirado del tablero.`);
  };

  const readyToBattle = allDronesPlaced(fleet);

  // Preview footprint calculation
  const previewMap = new Map<string, boolean>();
  if (hoverCell) {
    const valid = isValidPlacement(
      fleet,
      activeDrone,
      hoverCell.row,
      hoverCell.col,
      activeOrientation
    );
    const cells = getDroneCells(
      hoverCell.row,
      hoverCell.col,
      DRONE_SPECS[activeDrone].length,
      activeOrientation
    );
    for (const c of cells) {
      if (c.row >= 0 && c.row < GRID_SIZE && c.col >= 0 && c.col < GRID_SIZE) {
        previewMap.set(cellKey(c.row, c.col), valid);
      }
    }
  }

  return (
    <main className="relative z-10 min-h-screen flex flex-col px-4 py-4 sm:px-8 sm:py-6 max-w-7xl mx-auto gap-5">
      {/* Top command header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#00E5FF]/20 pb-3.5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex items-center gap-2 border border-[#00E5FF]/25 bg-[#081322]/85 px-3.5 py-2 text-sm font-semibold text-[#B4D4EE] rounded hover:border-[#00E5FF] hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Menú
          </button>
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white">
              FASE DE DESPLIEGUE
            </h1>
            <div className="text-xs text-[#8FB3D4]">
              DRONE GRID · Dificultad {DIFFICULTY_LABELS[difficulty].title}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleOrientation}
            className="inline-flex items-center gap-2 border border-[#00E5FF]/35 bg-[#081322]/85 px-3.5 py-2 text-sm font-semibold text-[#00E5FF] rounded hover:bg-[#00E5FF]/15 transition-colors"
          >
            <RotateCw className="h-4 w-4" />
            Rotar ({orientation === 'H' ? 'Horizontal' : 'Vertical'}) · R
          </button>
          <button
            type="button"
            onClick={handleRandomize}
            className="inline-flex items-center gap-2 border border-[#00E5FF]/35 bg-[#081322]/85 px-3.5 py-2 text-sm font-semibold text-[#E6F4FF] rounded hover:border-[#00E5FF] transition-colors"
          >
            <Shuffle className="h-4 w-4 text-[#00FFA3]" />
            Aleatorio
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 border border-[#FF405C]/35 bg-[#081322]/85 px-3.5 py-2 text-sm font-semibold text-[#FF405C] rounded hover:bg-[#FF405C]/10 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Reiniciar
          </button>
        </div>
      </header>

      {/* Main deployment workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start flex-1">
        {/* Left: 10x10 Tactical Grid */}
        <section
          className="lg:col-span-7 border border-[#00E5FF]/25 bg-[#081322]/80 p-4 sm:p-5 rounded-md shadow-[0_0_32px_rgba(0,229,255,0.08)]"
          aria-label="Cuadrícula de despliegue"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="font-display text-sm font-bold text-[#00E5FF]">
              SECTOR PROPIO · 10×10
            </span>
            <span className="text-xs sm:text-sm text-[#A5C4DE]">{statusNote}</span>
          </div>

          <div className="mx-auto w-full max-w-[520px]">
            {/* Column headers A-J */}
            <div className="grid grid-cols-[26px_repeat(10,minmax(0,1fr))] gap-1 mb-1">
              <div />
              {COL_LABELS.map((col) => (
                <div
                  key={col}
                  className="text-center font-display text-[11px] sm:text-xs font-semibold text-[#7EA4C7]"
                >
                  {col}
                </div>
              ))}
            </div>

            {/* Rows 1-10 + Board Overlay */}
            <div className="flex gap-1">
              {/* Row headers */}
              <div className="grid grid-rows-10 gap-1 w-[26px] shrink-0">
                {ROW_LABELS.map((row) => (
                  <div
                    key={row}
                    className="flex items-center justify-end pr-1 font-display text-[11px] sm:text-xs font-semibold text-[#7EA4C7] tabular-nums"
                  >
                    {row}
                  </div>
                ))}
              </div>

              {/* Relative 10x10 cells container */}
              <div
                className="relative grid grid-cols-10 grid-rows-10 gap-1 flex-1 aspect-square"
                onMouseLeave={() => setHoverCell(null)}
              >
                {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
                  const row = Math.floor(idx / GRID_SIZE);
                  const col = idx % GRID_SIZE;
                  const k = cellKey(row, col);
                  const occupying = findDroneAtCell(fleet, row, col);
                  const hasPreview = previewMap.has(k);
                  const previewValid = previewMap.get(k);

                  let cellClasses =
                    'relative w-full h-full rounded-[3px] border transition-colors focus-visible:outline-2 focus-visible:outline-[#00E5FF] ';
                  if (hasPreview) {
                    cellClasses += previewValid
                      ? 'border-[#00FFA3] bg-[#00FFA3]/25'
                      : 'border-[#FF405C] bg-[#FF405C]/25';
                  } else if (occupying) {
                    cellClasses +=
                      occupying.id === selectedDrone
                        ? 'border-[#00E5FF] bg-[#00E5FF]/15'
                        : 'border-[#00E5FF]/45 bg-[#0B1E36]/90';
                  } else {
                    cellClasses +=
                      'border-[#00E5FF]/18 bg-[#050D1A]/85 hover:border-[#00E5FF]/55 hover:bg-[#0B1B30]';
                  }

                  return (
                    <button
                      key={k}
                      type="button"
                      aria-label={`Casilla ${coordToLabel(row, col)}${
                        occupying ? `, ocupada por ${DRONE_SPECS[occupying.id].name}` : ''
                      }`}
                      onMouseEnter={() => setHoverCell({ row, col })}
                      onClick={() => handleCellClick(row, col)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setHoverCell({ row, col });
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const dragged = (e.dataTransfer.getData('text/plain') ||
                          draggingDrone) as DroneId;
                        if (dragged && DRONE_SPECS[dragged]) {
                          tryPlaceAt(dragged, row, col, orientation);
                        }
                        setDraggingDrone(null);
                        setHoverCell(null);
                      }}
                      className={cellClasses}
                    />
                  );
                })}

                {/* Placed Drone SVG Silhouette Overlays */}
                {DRONE_ORDER.map((id) => {
                  const placed = fleet[id];
                  if (!placed) return null;
                  const cellPct = 10;
                  const isH = placed.orientation === 'H';
                  const leftPct = placed.col * cellPct;
                  const topPct = placed.row * cellPct;
                  const widthPct = (isH ? placed.length : 1) * cellPct;
                  const heightPct = (isH ? 1 : placed.length) * cellPct;

                  // For vertical SVG rotation inside non-square box, size SVG as H then rotate 90deg cleanly
                  return (
                    <div
                      key={id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', id);
                        setDraggingDrone(id);
                        setSelectedDrone(id);
                        setOrientation(placed.orientation);
                      }}
                      onDragEnd={() => {
                        setDraggingDrone(null);
                        setHoverCell(null);
                      }}
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`,
                        width: `${widthPct}%`,
                        height: `${heightPct}%`,
                      }}
                      className="pointer-events-none absolute z-10 flex items-center justify-center p-[2px]"
                    >
                      <DroneSilhouette
                        id={id}
                        orientation={placed.orientation}
                        faction="player"
                        className="w-full h-full"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Fleet Selector & Launch CTA */}
        <aside className="lg:col-span-5 flex flex-col gap-3">
          <div className="border border-[#00E5FF]/25 bg-[#081322]/80 p-4 rounded-md space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#00E5FF]">
                ESCUADRÓN (5 DRONES)
              </h2>
              <span className="text-xs font-semibold text-[#94B8D7] tabular-nums">
                {DRONE_ORDER.filter((id) => fleet[id] !== null).length} / 5 desplegados
              </span>
            </div>

            <div className="space-y-2">
              {DRONE_ORDER.map((id) => {
                const spec = DRONE_SPECS[id];
                const placed = fleet[id];
                const isSelected = selectedDrone === id;

                return (
                  <div
                    key={id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', id);
                      setDraggingDrone(id);
                      setSelectedDrone(id);
                    }}
                    onDragEnd={() => {
                      setDraggingDrone(null);
                      setHoverCell(null);
                    }}
                    className={`border rounded p-2.5 transition-colors ${
                      isSelected
                        ? 'border-[#00E5FF] bg-[#0C213D]/90'
                        : 'border-[#00E5FF]/20 bg-[#050B14]/75 hover:border-[#00E5FF]/45'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDrone(id);
                          if (placed) setOrientation(placed.orientation);
                          soundEngine.play('click');
                        }}
                        className="flex flex-1 items-center gap-3 text-left min-w-0"
                      >
                        <div className="w-20 h-9 shrink-0 flex items-center justify-center bg-[#081322] border border-[#00E5FF]/15 rounded px-1.5">
                          <DroneSilhouette id={id} className="h-6 w-auto" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-white">
                              {spec.name}
                            </span>
                            <span className="text-xs text-[#8FB3D4] tabular-nums">
                              · {spec.length} casillas
                            </span>
                          </div>
                          <div className="text-xs text-[#94B8D7] truncate">
                            {spec.abilityName} ({spec.abilityCost}⚡) — {spec.role}
                          </div>
                        </div>
                      </button>

                      {placed ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00FFA3] tabular-nums">
                            <Check className="h-3.5 w-3.5" />
                            {coordToLabel(placed.row, placed.col)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDrone(id)}
                            aria-label={`Retirar ${spec.name}`}
                            className="p-1.5 text-[#7EA4C7] hover:text-[#FF405C] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-[#FFB800] shrink-0">
                          Pendiente
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={!readyToBattle}
            onClick={() => onStartBattle(fleet)}
            className={`w-full py-3.5 px-6 font-display text-sm sm:text-base font-bold rounded inline-flex items-center justify-center gap-2.5 transition-colors ${
              readyToBattle
                ? 'bg-[#00FFA3] text-[#050B14] hover:bg-[#38FFB8] shadow-[0_0_26px_rgba(0,255,163,0.28)]'
                : 'bg-[#0D1A2D] text-[#526D8A] border border-[#1E324B] cursor-not-allowed'
            }`}
          >
            <Play className="h-4 w-4 fill-current" />
            {readyToBattle
              ? 'Iniciar batalla'
              : 'Coloca los 5 drones para iniciar'}
          </button>
        </aside>
      </div>
    </main>
  );
}
