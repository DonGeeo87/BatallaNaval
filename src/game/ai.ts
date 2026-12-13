import {
  cellKey,
  getPlacedDroneCells,
  getRadarWindowBounds,
  isInsideGrid,
  parseCellKey,
} from './board';
import { DRONE_ORDER, DRONE_SPECS, GRID_SIZE } from './constants';
import type {
  AIMove,
  AIObservation,
  CellCoord,
  DroneId,
  Orientation,
} from './types';

function getUnresolvedCells(obs: AIObservation): CellCoord[] {
  const cells: CellCoord[] = [];
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (!obs.playerResolvedCells[cellKey(r, c)]) {
        cells.push({ row: r, col: c });
      }
    }
  }
  return cells;
}

function getKnownActiveHitCells(obs: AIObservation): CellCoord[] {
  // All cells marked 'HIT' in playerResolvedCells that do NOT belong to already-neutralized drones.
  // Because AI doesn't know which drone each hit belongs to when un-neutralized, we compute
  // total active hits minus lengths of neutralized drones? Wait: even simpler!
  // Let's track neutralized drone cells ONLY if we know them? Wait: when a drone is neutralized,
  // its silhouette is revealed on the board! So we know which cells belong to neutralized drones?
  // Wait: in AIObservation we didn't expose neutralized drone coordinates yet — let's check:
  // If we expose ONLY neutralized drones' cells (which are publicly revealed to both players when neutralized!),
  // or keep hit clustering clean by checking unresolved neighbors around all HIT cells!
  // Actually, checking unresolved neighbors around HIT cells naturally skips neutralized drones whose
  // neighbors are already resolved or have fewer adjacent hits, AND we can expose revealed neutralized cells
  // or infer them cleanly. Even better: let's identify all HIT cells!
  const hits: CellCoord[] = [];
  for (const [k, status] of Object.entries(obs.playerResolvedCells)) {
    if (status === 'HIT') {
      hits.push(parseCellKey(k));
    }
  }
  return hits;
}

function getAdjacentUnresolved(
  obs: AIObservation,
  hits: CellCoord[]
): { aligned: CellCoord[]; orthogonal: CellCoord[] } {
  const hitSet = new Set(hits.map((h) => cellKey(h.row, h.col)));
  const aligned: CellCoord[] = [];
  const orthogonal: CellCoord[] = [];
  const seen = new Set<string>();

  const dirs: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const h of hits) {
    for (const [dr, dc] of dirs) {
      const nr = h.row + dr;
      const nc = h.col + dc;
      if (!isInsideGrid(nr, nc)) continue;
      const nk = cellKey(nr, nc);
      if (obs.playerResolvedCells[nk] || seen.has(nk)) continue;

      // Check if opposite neighbor is also a hit (indicating line orientation!)
      const oppositeKey = cellKey(h.row - dr, h.col - dc);
      seen.add(nk);
      if (hitSet.has(oppositeKey)) {
        aligned.push({ row: nr, col: nc });
      } else {
        orthogonal.push({ row: nr, col: nc });
      }
    }
  }

  return { aligned, orthogonal };
}

function canUseAIAbility(obs: AIObservation, droneId: DroneId): boolean {
  if (obs.aiJammedTurns > 0) return false;
  const drone = obs.aiDrones[droneId];
  if (!drone || drone.neutralized) return false;
  return obs.aiEnergy >= DRONE_SPECS[droneId].abilityCost;
}

function getAIShieldCandidates(obs: AIObservation): CellCoord[] {
  const shieldedKeys = new Set(obs.aiShields.map((s) => s.key));
  const candidates: CellCoord[] = [];
  for (const id of DRONE_ORDER) {
    const drone = obs.aiDrones[id];
    if (!drone || drone.neutralized) continue;
    for (const cell of getPlacedDroneCells(drone)) {
      const k = cellKey(cell.row, cell.col);
      if (!drone.hits.includes(k) && !shieldedKeys.has(k)) {
        candidates.push(cell);
      }
    }
  }
  return candidates;
}

function getAIAliveDrones(obs: AIObservation): DroneId[] {
  return DRONE_ORDER.filter((id) => {
    const d = obs.aiDrones[id];
    return d && !d.neutralized;
  });
}

function pickRandom<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

function chooseEasyMove(obs: AIObservation, rng: () => number): AIMove {
  const unresolved = getUnresolvedCells(obs);

  // Occasional ability use (~18%)
  if (rng() < 0.18 && obs.aiJammedTurns === 0) {
    const options: AIMove[] = [];
    if (canUseAIAbility(obs, 'falcon')) {
      options.push({
        type: 'ABILITY_RADAR',
        center: {
          row: 1 + Math.floor(rng() * (GRID_SIZE - 2)),
          col: 1 + Math.floor(rng() * (GRID_SIZE - 2)),
        },
      });
    }
    if (canUseAIAbility(obs, 'titan')) {
      const shieldTargets = getAIShieldCandidates(obs);
      if (shieldTargets.length > 0) {
        options.push({
          type: 'ABILITY_SHIELD',
          target: pickRandom(shieldTargets, rng),
        });
      }
    }
    if (canUseAIAbility(obs, 'phantom')) {
      const alive = getAIAliveDrones(obs);
      if (alive.length > 0) {
        options.push({
          type: 'ABILITY_CAMOUFLAGE',
          droneId: pickRandom(alive, rng),
        });
      }
    }
    if (canUseAIAbility(obs, 'viper') && unresolved.length >= 2) {
      const a = pickRandom(unresolved, rng);
      const rest = unresolved.filter((c) => c.row !== a.row || c.col !== a.col);
      const b = pickRandom(rest, rng);
      options.push({ type: 'ABILITY_DOUBLE', targets: [a, b] });
    }
    if (options.length > 0) {
      return pickRandom(options, rng);
    }
  }

  return {
    type: 'BASIC_ATTACK',
    target: pickRandom(unresolved, rng),
  };
}

function chooseNormalMove(obs: AIObservation, rng: () => number): AIMove {
  const unresolved = getUnresolvedCells(obs);
  const hits = getKnownActiveHitCells(obs);
  const { aligned, orthogonal } = getAdjacentUnresolved(obs, hits);

  // If AI just got blocked by a shield on last turn, try hitting that cell again or nearby
  const priorityPool = aligned.length > 0 ? aligned : orthogonal;

  // Situational ability decisions
  if (obs.aiJammedTurns === 0) {
    // Use Shield if one of AI's drones took damage and has unshielded intact cells
    if (canUseAIAbility(obs, 'titan') && rng() < 0.45) {
      const damagedAlive = DRONE_ORDER.filter((id) => {
        const d = obs.aiDrones[id];
        return d && !d.neutralized && d.hits.length > 0;
      });
      if (damagedAlive.length > 0) {
        const shieldCandidates = getAIShieldCandidates(obs).filter((c) => {
          return damagedAlive.some((id) =>
            getPlacedDroneCells(obs.aiDrones[id]!).some(
              (dc) => dc.row === c.row && dc.col === c.col
            )
          );
        });
        if (shieldCandidates.length > 0) {
          return {
            type: 'ABILITY_SHIELD',
            target: pickRandom(shieldCandidates, rng),
          };
        }
      }
    }

    // Use Double Action when we have active target candidates or abundant energy
    if (
      canUseAIAbility(obs, 'viper') &&
      unresolved.length >= 2 &&
      (priorityPool.length >= 2 || obs.aiEnergy >= 7)
    ) {
      if (priorityPool.length >= 2) {
        return {
          type: 'ABILITY_DOUBLE',
          targets: [priorityPool[0], priorityPool[1]],
        };
      }
      const first =
        priorityPool.length === 1
          ? priorityPool[0]
          : pickRandom(unresolved, rng);
      const rest = unresolved.filter(
        (c) => c.row !== first.row || c.col !== first.col
      );
      return {
        type: 'ABILITY_DOUBLE',
        targets: [first, pickRandom(rest, rng)],
      };
    }

    // Use Digital Pulse if player has Leviathan or Viper alive and AI has >= 6 energy
    if (canUseAIAbility(obs, 'leviathan') && obs.playerJammedTurns === 0 && rng() < 0.4) {
      return { type: 'ABILITY_DIGITAL_PULSE' };
    }

    // Use Radar when hunting (no active priority targets)
    if (canUseAIAbility(obs, 'falcon') && priorityPool.length === 0 && rng() < 0.55) {
      const bestCenter = pickBestRadarCenter(obs, rng);
      return { type: 'ABILITY_RADAR', center: bestCenter };
    }
  }

  if (priorityPool.length > 0) {
    return {
      type: 'BASIC_ATTACK',
      target: pickRandom(priorityPool, rng),
    };
  }

  // Checkerboard hunt pattern for efficiency
  const parityCells = unresolved.filter((c) => (c.row + c.col) % 2 === 0);
  const pool = parityCells.length > 0 ? parityCells : unresolved;
  return {
    type: 'BASIC_ATTACK',
    target: pickRandom(pool, rng),
  };
}

function pickBestRadarCenter(obs: AIObservation, rng: () => number): CellCoord {
  let bestScore = -1;
  let bestCenters: CellCoord[] = [];
  const scannedSet = new Set(
    obs.aiRadarScans.map((s) => cellKey(s.centerRow, s.centerCol))
  );

  for (let r = 1; r <= GRID_SIZE - 2; r += 1) {
    for (let c = 1; c <= GRID_SIZE - 2; c += 1) {
      if (scannedSet.has(cellKey(r, c))) continue;
      let unknownCount = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (!obs.playerResolvedCells[cellKey(r + dr, c + dc)]) {
            unknownCount += 1;
          }
        }
      }
      if (unknownCount > bestScore) {
        bestScore = unknownCount;
        bestCenters = [{ row: r, col: c }];
      } else if (unknownCount === bestScore) {
        bestCenters.push({ row: r, col: c });
      }
    }
  }

  if (bestCenters.length === 0) {
    return {
      row: 1 + Math.floor(rng() * (GRID_SIZE - 2)),
      col: 1 + Math.floor(rng() * (GRID_SIZE - 2)),
    };
  }
  return pickRandom(bestCenters, rng);
}

function computeHardProbabilityMap(obs: AIObservation): number[][] {
  const scores: number[][] = Array.from({ length: GRID_SIZE }, () =>
    Array(GRID_SIZE).fill(0)
  );

  const aliveLengths = obs.playerAliveDroneIds.map((id) => DRONE_SPECS[id].length);
  const totalHitCount = Object.values(obs.playerResolvedCells).filter(
    (s) => s === 'HIT'
  ).length;
  const neutralizedCellsCount = obs.playerNeutralizedDrones.reduce(
    (sum, id) => sum + DRONE_SPECS[id].length,
    0
  );
  const hasUnsunkHits = totalHitCount > neutralizedCellsCount;

  for (const len of aliveLengths) {
    for (const orientation of ['H', 'V'] as Orientation[]) {
      for (let r = 0; r < GRID_SIZE; r += 1) {
        for (let c = 0; c < GRID_SIZE; c += 1) {
          const cells: CellCoord[] = [];
          let valid = true;
          let overlapsHit = 0;

          for (let i = 0; i < len; i += 1) {
            const cr = orientation === 'V' ? r + i : r;
            const cc = orientation === 'H' ? c + i : c;
            if (!isInsideGrid(cr, cc)) {
              valid = false;
              break;
            }
            const state = obs.playerResolvedCells[cellKey(cr, cc)];
            if (state === 'MISS') {
              valid = false;
              break;
            }
            if (state === 'HIT') {
              overlapsHit += 1;
            }
            cells.push({ row: cr, col: cc });
          }

          if (!valid) continue;
          // If placement is completely already hit (belongs to a neutralized drone), skip
          if (overlapsHit === len) continue;

          // Huge weight boost if placement passes through un-neutralized hits
          const weight = overlapsHit > 0 ? 12 + overlapsHit * 24 : hasUnsunkHits ? 1 : 2;
          for (const cell of cells) {
            if (!obs.playerResolvedCells[cellKey(cell.row, cell.col)]) {
              scores[cell.row][cell.col] += weight;
            }
          }
        }
      }
    }
  }

  // Incorporate AI's own recent radar scan results!
  for (const scan of obs.aiRadarScans) {
    const bounds = getRadarWindowBounds(scan.centerRow, scan.centerCol);
    if (scan.detectedSegments === 0) {
      // If 0 intact segments detected (could be camouflaged, so gently penalize rather than zeroing out)
      for (let r = bounds.minRow; r <= bounds.maxRow; r += 1) {
        for (let c = bounds.minCol; c <= bounds.maxCol; c += 1) {
          scores[r][c] *= 0.25;
        }
      }
    } else {
      // Boost unresolved cells inside positive radar scans proportional to detected intact segments
      const boost = 1 + scan.detectedSegments * 0.85;
      for (let r = bounds.minRow; r <= bounds.maxRow; r += 1) {
        for (let c = bounds.minCol; c <= bounds.maxCol; c += 1) {
          if (!obs.playerResolvedCells[cellKey(r, c)]) {
            scores[r][c] *= boost;
          }
        }
      }
    }
  }

  return scores;
}

function chooseHardMove(obs: AIObservation, rng: () => number): AIMove {
  const unresolved = getUnresolvedCells(obs);
  const probMap = computeHardProbabilityMap(obs);

  const sortedCells = [...unresolved].sort(
    (a, b) => probMap[b.row][b.col] - probMap[a.row][a.col]
  );

  // If the AI's last shot was BLOCKED by a player shield, the shield is now broken -> immediately re-target it!
  if (
    obs.lastShotOnPlayer?.outcome === 'BLOCKED' &&
    !obs.playerResolvedCells[obs.lastShotOnPlayer.key]
  ) {
    const blockedTarget = {
      row: obs.lastShotOnPlayer.row,
      col: obs.lastShotOnPlayer.col,
    };
    if (canUseAIAbility(obs, 'viper') && sortedCells.length >= 2) {
      const second =
        sortedCells.find(
          (c) => c.row !== blockedTarget.row || c.col !== blockedTarget.col
        ) ?? sortedCells[0];
      return {
        type: 'ABILITY_DOUBLE',
        targets: [blockedTarget, second],
      };
    }
    return { type: 'BASIC_ATTACK', target: blockedTarget };
  }

  if (obs.aiJammedTurns === 0) {
    // 1. Strategic Pulso Digital when player has high energy or key drones alive
    if (
      canUseAIAbility(obs, 'leviathan') &&
      obs.playerJammedTurns === 0 &&
      obs.playerEnergyEstimate >= 4 &&
      obs.playerAliveDroneIds.length >= 2
    ) {
      return { type: 'ABILITY_DIGITAL_PULSE' };
    }

    // 2. Strategic Escudo on a damaged AI drone (if AI has an intact unshielded cell on it)
    if (canUseAIAbility(obs, 'titan')) {
      const damagedAlive = DRONE_ORDER.filter((id) => {
        const d = obs.aiDrones[id];
        return d && !d.neutralized && d.hits.length > 0;
      });
      if (damagedAlive.length > 0) {
        const candidates = getAIShieldCandidates(obs).filter((c) =>
          damagedAlive.some((id) =>
            getPlacedDroneCells(obs.aiDrones[id]!).some(
              (dc) => dc.row === c.row && dc.col === c.col
            )
          )
        );
        if (candidates.length > 0) {
          return {
            type: 'ABILITY_SHIELD',
            target: pickRandom(candidates, rng),
          };
        }
      }
    }

    // 3. Strategic Doble Acción with top 2 probability cells
    if (canUseAIAbility(obs, 'viper') && sortedCells.length >= 2) {
      const topScore = probMap[sortedCells[0].row][sortedCells[0].col];
      if (topScore >= 20 || obs.aiEnergy >= 7) {
        return {
          type: 'ABILITY_DOUBLE',
          targets: [sortedCells[0], sortedCells[1]],
        };
      }
    }

    // 4. Strategic Radar when probability is flat (hunting phase)
    if (canUseAIAbility(obs, 'falcon')) {
      const topScore =
        sortedCells.length > 0
          ? probMap[sortedCells[0].row][sortedCells[0].col]
          : 0;
      if (topScore < 16 && obs.round <= 8) {
        return {
          type: 'ABILITY_RADAR',
          center: pickBestRadarCenter(obs, rng),
        };
      }
    }

    // 5. Strategic Camouflage on largest surviving AI drone if player is hunting effectively
    if (canUseAIAbility(obs, 'phantom') && obs.aiEnergy >= 6) {
      const uncamo = [...DRONE_ORDER]
        .reverse()
        .find((id) => {
          const d = obs.aiDrones[id];
          return d && !d.neutralized && d.camouflageTurns === 0;
        });
      if (uncamo) {
        return { type: 'ABILITY_CAMOUFLAGE', droneId: uncamo };
      }
    }
  }

  // Pick from top tied probability cells
  const bestScore = probMap[sortedCells[0].row][sortedCells[0].col];
  const topTies = sortedCells.filter(
    (c) => probMap[c.row][c.col] >= bestScore - 0.01
  );

  return {
    type: 'BASIC_ATTACK',
    target: pickRandom(topTies, rng),
  };
}

export function chooseAIMove(
  obs: AIObservation,
  rng: () => number = Math.random
): AIMove {
  switch (obs.difficulty) {
    case 'facil':
      return chooseEasyMove(obs, rng);
    case 'normal':
      return chooseNormalMove(obs, rng);
    case 'dificil':
      return chooseHardMove(obs, rng);
  }
}
