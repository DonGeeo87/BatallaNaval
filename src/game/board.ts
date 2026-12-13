import { COL_LABELS, DRONE_ORDER, DRONE_SPECS, GRID_SIZE, INITIAL_ENERGY } from './constants';
import type {
  CellCoord,
  DroneId,
  Orientation,
  PlacedDrone,
  PlayerSideState,
} from './types';

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function parseCellKey(key: string): CellCoord {
  const [r, c] = key.split(',').map(Number);
  return { row: r, col: c };
}

export function coordToLabel(row: number, col: number): string {
  const colLabel = COL_LABELS[col] ?? '?';
  return `${colLabel}${row + 1}`;
}

export function isInsideGrid(row: number, col: number): boolean {
  return row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE;
}

export function getDroneCells(
  row: number,
  col: number,
  length: number,
  orientation: Orientation
): CellCoord[] {
  const cells: CellCoord[] = [];
  for (let i = 0; i < length; i += 1) {
    cells.push({
      row: orientation === 'V' ? row + i : row,
      col: orientation === 'H' ? col + i : col,
    });
  }
  return cells;
}

export function getPlacedDroneCells(drone: PlacedDrone): CellCoord[] {
  return getDroneCells(drone.row, drone.col, drone.length, drone.orientation);
}

export function isValidPlacement(
  drones: Record<DroneId, PlacedDrone | null>,
  droneId: DroneId,
  row: number,
  col: number,
  orientation: Orientation
): boolean {
  const spec = DRONE_SPECS[droneId];
  const candidateCells = getDroneCells(row, col, spec.length, orientation);

  for (const cell of candidateCells) {
    if (!isInsideGrid(cell.row, cell.col)) {
      return false;
    }
  }

  const occupied = new Set<string>();
  for (const id of DRONE_ORDER) {
    if (id === droneId) continue;
    const placed = drones[id];
    if (!placed) continue;
    for (const c of getPlacedDroneCells(placed)) {
      occupied.add(cellKey(c.row, c.col));
    }
  }

  for (const cell of candidateCells) {
    if (occupied.has(cellKey(cell.row, cell.col))) {
      return false;
    }
  }

  return true;
}

export function placeDroneInFleet(
  drones: Record<DroneId, PlacedDrone | null>,
  droneId: DroneId,
  row: number,
  col: number,
  orientation: Orientation
): Record<DroneId, PlacedDrone | null> | null {
  if (!isValidPlacement(drones, droneId, row, col, orientation)) {
    return null;
  }

  return {
    ...drones,
    [droneId]: {
      id: droneId,
      row,
      col,
      orientation,
      length: DRONE_SPECS[droneId].length,
      hits: [],
      neutralized: false,
      camouflageTurns: 0,
    },
  };
}

export function removeDroneFromFleet(
  drones: Record<DroneId, PlacedDrone | null>,
  droneId: DroneId
): Record<DroneId, PlacedDrone | null> {
  return {
    ...drones,
    [droneId]: null,
  };
}

export function createEmptyFleet(): Record<DroneId, PlacedDrone | null> {
  return {
    phantom: null,
    falcon: null,
    viper: null,
    titan: null,
    leviathan: null,
  };
}

export function allDronesPlaced(drones: Record<DroneId, PlacedDrone | null>): boolean {
  return DRONE_ORDER.every((id) => drones[id] !== null);
}

export function generateRandomFleet(
  rng: () => number = Math.random
): Record<DroneId, PlacedDrone | null> {
  let fleet = createEmptyFleet();

  for (const id of DRONE_ORDER) {
    const candidates: Array<{ row: number; col: number; orientation: Orientation }> = [];
    for (const orientation of ['H', 'V'] as Orientation[]) {
      for (let row = 0; row < GRID_SIZE; row += 1) {
        for (let col = 0; col < GRID_SIZE; col += 1) {
          if (isValidPlacement(fleet, id, row, col, orientation)) {
            candidates.push({ row, col, orientation });
          }
        }
      }
    }

    if (candidates.length === 0) {
      return generateRandomFleet(rng);
    }

    const pick = candidates[Math.floor(rng() * candidates.length)];
    fleet = placeDroneInFleet(fleet, id, pick.row, pick.col, pick.orientation)!;
  }

  return fleet;
}

export function findDroneAtCell(
  drones: Record<DroneId, PlacedDrone | null>,
  row: number,
  col: number
): PlacedDrone | null {
  const target = cellKey(row, col);
  for (const id of DRONE_ORDER) {
    const drone = drones[id];
    if (!drone) continue;
    const cells = getPlacedDroneCells(drone);
    if (cells.some((c) => cellKey(c.row, c.col) === target)) {
      return drone;
    }
  }
  return null;
}

export function createSideState(
  drones: Record<DroneId, PlacedDrone | null>
): PlayerSideState {
  return {
    drones,
    energy: INITIAL_ENERGY,
    jammedTurns: 0,
    shields: [],
    resolvedCells: {},
    lastShotMarker: null,
    radarScans: [],
    telemetry: {
      shotsFired: 0,
      shotsHit: 0,
      abilitiesUsed: 0,
      energySpent: 0,
      actionsTaken: 0,
    },
  };
}

export function getRadarWindowBounds(centerRow: number, centerCol: number): {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
  clampedRow: number;
  clampedCol: number;
} {
  const clampedRow = Math.max(1, Math.min(GRID_SIZE - 2, centerRow));
  const clampedCol = Math.max(1, Math.min(GRID_SIZE - 2, centerCol));
  return {
    minRow: clampedRow - 1,
    maxRow: clampedRow + 1,
    minCol: clampedCol - 1,
    maxCol: clampedCol + 1,
    clampedRow,
    clampedCol,
  };
}
