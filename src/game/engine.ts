import {
  allDronesPlaced,
  cellKey,
  coordToLabel,
  createEmptyFleet,
  createSideState,
  findDroneAtCell,
  generateRandomFleet,
  getPlacedDroneCells,
  getRadarWindowBounds,
  isInsideGrid,
} from './board';
import {
  CAMOUFLAGE_DURATION,
  DRONE_ORDER,
  DRONE_SPECS,
  ENERGY_PER_TURN,
  GRID_SIZE,
  MAX_ENERGY,
  PULSE_DURATION,
  SHIELD_DURATION,
  TACTICAL_MESSAGES,
} from './constants';
import type {
  AbilityId,
  AIObservation,
  CellCoord,
  CombatEvent,
  Difficulty,
  DroneId,
  MatchState,
  PlacedDrone,
  PlayerSideState,
  RadarScanResult,
  ShotOutcome,
  TurnOwner,
} from './types';

function makeEvent(
  round: number,
  actor: TurnOwner | 'system',
  message: string,
  tone: CombatEvent['tone']
): CombatEvent {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    round,
    actor,
    message,
    tone,
  };
}

export function createInitialMatch(difficulty: Difficulty): MatchState {
  const emptyFleet = createEmptyFleet();
  return {
    id: `match-${Date.now()}`,
    phase: 'DEPLOYMENT',
    difficulty,
    round: 1,
    turn: 'player',
    winner: null,
    bannerMessage: 'Posiciona tu escuadrón en la cuadrícula táctica',
    player: createSideState(emptyFleet),
    ai: createSideState(createEmptyFleet()),
    doubleAction: { active: false, firstShotKey: null },
    events: [],
    startedAt: Date.now(),
    endedAt: null,
    elapsedBeforePauseMs: 0,
  };
}

export function startBattle(
  match: MatchState,
  rng: () => number = Math.random
): MatchState {
  if (!allDronesPlaced(match.player.drones)) {
    return match;
  }

  const aiFleet = generateRandomFleet(rng);

  return {
    ...match,
    phase: 'BATTLE',
    round: 1,
    turn: 'player',
    winner: null,
    bannerMessage: TACTICAL_MESSAGES.deployed,
    player: createSideState(match.player.drones),
    ai: createSideState(aiFleet),
    doubleAction: { active: false, firstShotKey: null },
    events: [
      makeEvent(1, 'system', TACTICAL_MESSAGES.deployed, 'positive'),
      makeEvent(1, 'system', 'Fase de combate iniciada. Tu turno.', 'info'),
    ],
    startedAt: Date.now(),
    endedAt: null,
    elapsedBeforePauseMs: 0,
  };
}

export function countNeutralizedDrones(side: PlayerSideState): number {
  return DRONE_ORDER.filter((id) => side.drones[id]?.neutralized).length;
}

export function isFleetDefeated(side: PlayerSideState): boolean {
  return countNeutralizedDrones(side) === DRONE_ORDER.length;
}

export function canUseAbility(
  match: MatchState,
  actor: TurnOwner,
  abilityId: AbilityId
): { available: boolean; reason: 'ok' | 'not_your_turn' | 'jammed' | 'drone_neutralized' | 'no_energy' | 'no_targets' } {
  if (match.phase !== 'BATTLE' || match.turn !== actor) {
    return { available: false, reason: 'not_your_turn' };
  }

  const side = actor === 'player' ? match.player : match.ai;
  const opponent = actor === 'player' ? match.ai : match.player;

  if (side.jammedTurns > 0) {
    return { available: false, reason: 'jammed' };
  }

  const ownerDroneId = DRONE_ORDER.find(
    (id) => DRONE_SPECS[id].abilityId === abilityId
  )!;
  const drone = side.drones[ownerDroneId];

  if (!drone || drone.neutralized) {
    return { available: false, reason: 'drone_neutralized' };
  }

  const cost = DRONE_SPECS[ownerDroneId].abilityCost;
  if (side.energy < cost) {
    return { available: false, reason: 'no_energy' };
  }

  if (abilityId === 'escudo') {
    const validTargets = getValidShieldTargets(side);
    if (validTargets.length === 0) {
      return { available: false, reason: 'no_targets' };
    }
  }

  if (abilityId === 'camuflaje') {
    const alive = DRONE_ORDER.filter((id) => {
      const d = side.drones[id];
      return d && !d.neutralized;
    });
    if (alive.length === 0) {
      return { available: false, reason: 'no_targets' };
    }
  }

  if (abilityId === 'doble_accion') {
    const unresolvedCount = countUnresolvedCells(opponent);
    if (unresolvedCount < 1) {
      return { available: false, reason: 'no_targets' };
    }
  }

  return { available: true, reason: 'ok' };
}

export function countUnresolvedCells(defender: PlayerSideState): number {
  let count = 0;
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (!defender.resolvedCells[cellKey(r, c)]) {
        count += 1;
      }
    }
  }
  return count;
}

export function getValidShieldTargets(side: PlayerSideState): CellCoord[] {
  const shieldedKeys = new Set(side.shields.map((s) => s.key));
  const targets: CellCoord[] = [];
  for (const id of DRONE_ORDER) {
    const drone = side.drones[id];
    if (!drone || drone.neutralized) continue;
    for (const cell of getPlacedDroneCells(drone)) {
      const key = cellKey(cell.row, cell.col);
      if (!drone.hits.includes(key) && !shieldedKeys.has(key)) {
        targets.push(cell);
      }
    }
  }
  return targets;
}

function resolveSingleShotOnDefender(
  defender: PlayerSideState,
  target: CellCoord,
  round: number
): {
  nextDefender: PlayerSideState;
  outcome: ShotOutcome;
  neutralizedDroneId?: DroneId;
} {
  const key = cellKey(target.row, target.col);

  // Check active shield first
  const shieldIdx = defender.shields.findIndex((s) => s.key === key);
  if (shieldIdx !== -1) {
    const nextShields = defender.shields.filter((_, idx) => idx !== shieldIdx);
    return {
      nextDefender: {
        ...defender,
        shields: nextShields,
        lastShotMarker: {
          key,
          row: target.row,
          col: target.col,
          outcome: 'BLOCKED',
          round,
        },
      },
      outcome: 'BLOCKED',
    };
  }

  const hitDrone = findDroneAtCell(defender.drones, target.row, target.col);
  if (!hitDrone) {
    return {
      nextDefender: {
        ...defender,
        resolvedCells: {
          ...defender.resolvedCells,
          [key]: 'MISS',
        },
        lastShotMarker: {
          key,
          row: target.row,
          col: target.col,
          outcome: 'MISS',
          round,
        },
      },
      outcome: 'MISS',
    };
  }

  const nextHits = hitDrone.hits.includes(key) ? hitDrone.hits : [...hitDrone.hits, key];
  const isNeutralized = nextHits.length >= hitDrone.length;
  const updatedDrone: PlacedDrone = {
    ...hitDrone,
    hits: nextHits,
    neutralized: isNeutralized,
    camouflageTurns: isNeutralized ? 0 : hitDrone.camouflageTurns,
  };

  // Remove any remaining shields on a newly neutralized drone's cells
  let nextShields = defender.shields;
  if (isNeutralized) {
    const droneCellKeys = new Set(
      getPlacedDroneCells(updatedDrone).map((c) => cellKey(c.row, c.col))
    );
    nextShields = defender.shields.filter((s) => !droneCellKeys.has(s.key));
  }

  const outcome: ShotOutcome = isNeutralized ? 'NEUTRALIZED' : 'HIT';

  return {
    nextDefender: {
      ...defender,
      drones: {
        ...defender.drones,
        [hitDrone.id]: updatedDrone,
      },
      shields: nextShields,
      resolvedCells: {
        ...defender.resolvedCells,
        [key]: 'HIT',
      },
      lastShotMarker: {
        key,
        row: target.row,
        col: target.col,
        outcome,
        round,
        droneId: hitDrone.id,
      },
    },
    outcome,
    neutralizedDroneId: isNeutralized ? hitDrone.id : undefined,
  };
}

function tickDefenderTimersAtAttackerTurnEnd(side: PlayerSideState): PlayerSideState {
  // When an attacker finishes their turn, durations that count "enemy turns" tick down on the defender
  // Wait: let's track which timers belong to whom:
  // If Player activated Camuflaje/Escudo on Player's side ("durante los siguientes dos turnos enemigos"),
  // those tick down at the end of AI's turn.
  // If Player activated Pulso Digital ("durante sus siguientes dos turnos"),
  // AI's jammedTurns ticks down at the end of AI's turn.
  return side;
}

function decrementTurnEndEffects(
  endingActor: TurnOwner,
  actorSide: PlayerSideState,
  opponentSide: PlayerSideState
): {
  nextActorSide: PlayerSideState;
  nextOpponentSide: PlayerSideState;
  expiredMessages: string[];
} {
  const expiredMessages: string[] = [];

  // Actor's own jam expires after actor finishes a jammed turn
  const nextActorJammed = Math.max(0, actorSide.jammedTurns - 1);
  if (actorSide.jammedTurns > 0 && nextActorJammed === 0) {
    expiredMessages.push(
      endingActor === 'player'
        ? 'Pulso digital enemigo disipado. Habilidades operativas.'
        : 'Pulso digital aliado sobre el enemigo ha expirado.'
    );
  }

  // Opponent's camouflage & shields count "enemy turns" (i.e. actor's turns!)
  const nextOpponentDrones = { ...opponentSide.drones };
  for (const id of DRONE_ORDER) {
    const d = nextOpponentDrones[id];
    if (d && d.camouflageTurns > 0) {
      const nextCamo = d.camouflageTurns - 1;
      nextOpponentDrones[id] = { ...d, camouflageTurns: nextCamo };
      if (nextCamo === 0 && endingActor === 'ai') {
        expiredMessages.push(`Camuflaje de ${DRONE_SPECS[id].name} finalizado.`);
      }
    }
  }

  const nextOpponentShields = opponentSide.shields
    .map((s) => ({ ...s, turnsRemaining: s.turnsRemaining - 1 }))
    .filter((s) => {
      if (s.turnsRemaining <= 0) {
        if (endingActor === 'ai') {
          expiredMessages.push(`Escudo en ${coordToLabel(s.row, s.col)} expirado.`);
        }
        return false;
      }
      return true;
    });

  return {
    nextActorSide: {
      ...actorSide,
      jammedTurns: nextActorJammed,
    },
    nextOpponentSide: {
      ...opponentSide,
      drones: nextOpponentDrones,
      shields: nextOpponentShields,
    },
    expiredMessages,
  };
}

export function advanceTurnAfterAction(
  match: MatchState,
  endingActor: TurnOwner,
  updatedActorSide: PlayerSideState,
  updatedOpponentSide: PlayerSideState,
  newEvents: CombatEvent[],
  bannerMessage: string
): MatchState {
  // Check victory condition first
  if (isFleetDefeated(updatedOpponentSide)) {
    const playerSide = endingActor === 'player' ? updatedActorSide : updatedOpponentSide;
    const aiSide = endingActor === 'ai' ? updatedActorSide : updatedOpponentSide;
    return {
      ...match,
      phase: 'RESULTS',
      winner: endingActor,
      bannerMessage:
        endingActor === 'player' ? TACTICAL_MESSAGES.sectorSecured : 'Escuadrón propio destruido',
      player: playerSide,
      ai: aiSide,
      doubleAction: { active: false, firstShotKey: null },
      events: [
        ...newEvents,
        makeEvent(
          match.round,
          'system',
          endingActor === 'player'
            ? 'Todos los drones hostiles han sido neutralizados.'
            : 'El adversario ha neutralizado todo tu escuadrón.',
          endingActor === 'player' ? 'positive' : 'enemy'
        ),
        ...match.events,
      ].slice(0, 60),
      endedAt: Date.now(),
    };
  }

  const { nextActorSide, nextOpponentSide, expiredMessages } = decrementTurnEndEffects(
    endingActor,
    updatedActorSide,
    updatedOpponentSide
  );

  const nextTurn: TurnOwner = endingActor === 'player' ? 'ai' : 'player';
  const nextRound = endingActor === 'ai' ? match.round + 1 : match.round;

  // Energy recovery at start of next turn (every turn after Turn 1 for that side!)
  // Player's turn 1 is Round 1; AI's turn 1 is Round 1. So energy recovers whenever nextRound > 1!
  const recoveredOpponentSide: PlayerSideState =
    nextRound > 1
      ? {
          ...nextOpponentSide,
          energy: Math.min(MAX_ENERGY, nextOpponentSide.energy + ENERGY_PER_TURN),
        }
      : nextOpponentSide;

  const extraEvents = expiredMessages.map((msg) =>
    makeEvent(match.round, 'system', msg, 'info')
  );

  const playerSide = endingActor === 'player' ? nextActorSide : recoveredOpponentSide;
  const aiSide = endingActor === 'ai' ? nextActorSide : recoveredOpponentSide;

  return {
    ...match,
    round: nextRound,
    turn: nextTurn,
    bannerMessage: nextTurn === 'ai' ? TACTICAL_MESSAGES.enemyTurn : bannerMessage,
    player: playerSide,
    ai: aiSide,
    doubleAction: { active: false, firstShotKey: null },
    events: [...extraEvents, ...newEvents, ...match.events].slice(0, 60),
  };
}

export function executeBasicAttack(
  match: MatchState,
  actor: TurnOwner,
  target: CellCoord
): MatchState {
  if (match.phase !== 'BATTLE' || match.turn !== actor) return match;
  if (!isInsideGrid(target.row, target.col)) return match;

  const key = cellKey(target.row, target.col);
  const actorSide = actor === 'player' ? match.player : match.ai;
  const defenderSide = actor === 'player' ? match.ai : match.player;

  if (defenderSide.resolvedCells[key]) return match;

  const { nextDefender, outcome, neutralizedDroneId } = resolveSingleShotOnDefender(
    defenderSide,
    target,
    match.round
  );

  const updatedActor: PlayerSideState = {
    ...actorSide,
    telemetry: {
      ...actorSide.telemetry,
      shotsFired: actorSide.telemetry.shotsFired + 1,
      shotsHit:
        actorSide.telemetry.shotsHit +
        (outcome === 'HIT' || outcome === 'NEUTRALIZED' ? 1 : 0),
      actionsTaken: actorSide.telemetry.actionsTaken + 1,
    },
  };

  const coordLabel = coordToLabel(target.row, target.col);
  const { message, tone, banner } = formatShotFeedback(
    actor,
    coordLabel,
    outcome,
    neutralizedDroneId
  );

  return advanceTurnAfterAction(
    match,
    actor,
    updatedActor,
    nextDefender,
    [makeEvent(match.round, actor, message, tone)],
    banner
  );
}

function formatShotFeedback(
  actor: TurnOwner,
  coordLabel: string,
  outcome: ShotOutcome,
  neutralizedDroneId?: DroneId
): { message: string; tone: CombatEvent['tone']; banner: string } {
  const actorPrefix = actor === 'player' ? 'Ataque aliado' : 'Ataque hostil';
  switch (outcome) {
    case 'MISS':
      return {
        message: `${actorPrefix} en ${coordLabel}: SIN CONTACTO.`,
        tone: 'info',
        banner: `${coordLabel}: Sin contacto`,
      };
    case 'BLOCKED':
      return {
        message: `${actorPrefix} en ${coordLabel}: BLOQUEADO por escudo energético.`,
        tone: 'warning',
        banner: TACTICAL_MESSAGES.shieldActive,
      };
    case 'HIT':
      return {
        message: `${actorPrefix} en ${coordLabel}: IMPACTO confirmado.`,
        tone: actor === 'player' ? 'positive' : 'enemy',
        banner:
          actor === 'player'
            ? TACTICAL_MESSAGES.signalDetected
            : 'Impacto recibido en escuadrón propio',
      };
    case 'NEUTRALIZED': {
      const name = neutralizedDroneId
        ? DRONE_SPECS[neutralizedDroneId].name
        : 'DRON';
      return {
        message: `${actorPrefix} en ${coordLabel}: ${name} NEUTRALIZADO.`,
        tone: actor === 'player' ? 'positive' : 'enemy',
        banner:
          actor === 'player'
            ? `${TACTICAL_MESSAGES.enemyNeutralized}: ${name}`
            : `Dron propio neutralizado: ${name}`,
      };
    }
  }
}

export function executeRadar(
  match: MatchState,
  actor: TurnOwner,
  center: CellCoord
): MatchState {
  const check = canUseAbility(match, actor, 'radar');
  if (!check.available || !isInsideGrid(center.row, center.col)) return match;

  const cost = DRONE_SPECS.falcon.abilityCost;
  const actorSide = actor === 'player' ? match.player : match.ai;
  const defenderSide = actor === 'player' ? match.ai : match.player;
  const bounds = getRadarWindowBounds(center.row, center.col);

  let detectedSegments = 0;
  for (let r = bounds.minRow; r <= bounds.maxRow; r += 1) {
    for (let c = bounds.minCol; c <= bounds.maxCol; c += 1) {
      const k = cellKey(r, c);
      const drone = findDroneAtCell(defenderSide.drones, r, c);
      if (
        drone &&
        !drone.neutralized &&
        !drone.hits.includes(k) &&
        drone.camouflageTurns === 0
      ) {
        detectedSegments += 1;
      }
    }
  }

  const scan: RadarScanResult = {
    id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    round: match.round,
    centerRow: bounds.clampedRow,
    centerCol: bounds.clampedCol,
    detectedSegments,
    scanner: actor,
  };

  const updatedActor: PlayerSideState = {
    ...actorSide,
    energy: actorSide.energy - cost,
    radarScans: [scan, ...actorSide.radarScans],
    telemetry: {
      ...actorSide.telemetry,
      abilitiesUsed: actorSide.telemetry.abilitiesUsed + 1,
      energySpent: actorSide.telemetry.energySpent + cost,
      actionsTaken: actorSide.telemetry.actionsTaken + 1,
    },
  };

  const areaLabel = `${coordToLabel(bounds.minRow, bounds.minCol)}–${coordToLabel(
    bounds.maxRow,
    bounds.maxCol
  )}`;
  const msg =
    actor === 'player'
      ? `FALCON RADAR (${areaLabel}): ${detectedSegments} segmento(s) intacto(s) detectado(s).`
      : `Radar enemigo escaneó cuadrante ${areaLabel}.`;

  return advanceTurnAfterAction(
    match,
    actor,
    updatedActor,
    defenderSide,
    [
      makeEvent(
        match.round,
        actor,
        msg,
        detectedSegments > 0 ? 'warning' : 'info'
      ),
    ],
    TACTICAL_MESSAGES.scanComplete
  );
}

export function executeCamouflage(
  match: MatchState,
  actor: TurnOwner,
  droneId: DroneId
): MatchState {
  const check = canUseAbility(match, actor, 'camuflaje');
  if (!check.available) return match;

  const cost = DRONE_SPECS.phantom.abilityCost;
  const actorSide = actor === 'player' ? match.player : match.ai;
  const defenderSide = actor === 'player' ? match.ai : match.player;
  const targetDrone = actorSide.drones[droneId];
  if (!targetDrone || targetDrone.neutralized) return match;

  const updatedActor: PlayerSideState = {
    ...actorSide,
    energy: actorSide.energy - cost,
    drones: {
      ...actorSide.drones,
      [droneId]: {
        ...targetDrone,
        camouflageTurns: CAMOUFLAGE_DURATION,
      },
    },
    telemetry: {
      ...actorSide.telemetry,
      abilitiesUsed: actorSide.telemetry.abilitiesUsed + 1,
      energySpent: actorSide.telemetry.energySpent + cost,
      actionsTaken: actorSide.telemetry.actionsTaken + 1,
    },
  };

  const msg =
    actor === 'player'
      ? `PHANTOM CAMUFLAJE activado sobre ${DRONE_SPECS[droneId].name} (2 turnos).`
      : `El adversario activó contramedidas de camuflaje.`;

  return advanceTurnAfterAction(
    match,
    actor,
    updatedActor,
    defenderSide,
    [makeEvent(match.round, actor, msg, actor === 'player' ? 'positive' : 'warning')],
    actor === 'player' ? 'Camuflaje activo' : TACTICAL_MESSAGES.enemyTurn
  );
}

export function executeShield(
  match: MatchState,
  actor: TurnOwner,
  target: CellCoord
): MatchState {
  const check = canUseAbility(match, actor, 'escudo');
  if (!check.available || !isInsideGrid(target.row, target.col)) return match;

  const cost = DRONE_SPECS.titan.abilityCost;
  const actorSide = actor === 'player' ? match.player : match.ai;
  const defenderSide = actor === 'player' ? match.ai : match.player;

  const validTargets = getValidShieldTargets(actorSide);
  const key = cellKey(target.row, target.col);
  if (!validTargets.some((c) => cellKey(c.row, c.col) === key)) {
    return match;
  }

  const updatedActor: PlayerSideState = {
    ...actorSide,
    energy: actorSide.energy - cost,
    shields: [
      ...actorSide.shields,
      {
        key,
        row: target.row,
        col: target.col,
        turnsRemaining: SHIELD_DURATION,
      },
    ],
    telemetry: {
      ...actorSide.telemetry,
      abilitiesUsed: actorSide.telemetry.abilitiesUsed + 1,
      energySpent: actorSide.telemetry.energySpent + cost,
      actionsTaken: actorSide.telemetry.actionsTaken + 1,
    },
  };

  const msg =
    actor === 'player'
      ? `TITAN ESCUDO desplegado en ${coordToLabel(target.row, target.col)} (2 turnos).`
      : `El adversario activó un escudo defensivo en su sector.`;

  return advanceTurnAfterAction(
    match,
    actor,
    updatedActor,
    defenderSide,
    [makeEvent(match.round, actor, msg, actor === 'player' ? 'positive' : 'warning')],
    TACTICAL_MESSAGES.shieldActive
  );
}

export function executeDigitalPulse(
  match: MatchState,
  actor: TurnOwner
): MatchState {
  const check = canUseAbility(match, actor, 'pulso_digital');
  if (!check.available) return match;

  const cost = DRONE_SPECS.leviathan.abilityCost;
  const actorSide = actor === 'player' ? match.player : match.ai;
  const defenderSide = actor === 'player' ? match.ai : match.player;

  const updatedActor: PlayerSideState = {
    ...actorSide,
    energy: actorSide.energy - cost,
    telemetry: {
      ...actorSide.telemetry,
      abilitiesUsed: actorSide.telemetry.abilitiesUsed + 1,
      energySpent: actorSide.telemetry.energySpent + cost,
      actionsTaken: actorSide.telemetry.actionsTaken + 1,
    },
  };

  const updatedDefender: PlayerSideState = {
    ...defenderSide,
    jammedTurns: PULSE_DURATION,
  };

  const msg =
    actor === 'player'
      ? `LEVIATHAN PULSO DIGITAL: Habilidades enemigas bloqueadas por 2 turnos.`
      : `PULSO DIGITAL hostil: Tus habilidades están bloqueadas durante 2 turnos.`;

  return advanceTurnAfterAction(
    match,
    actor,
    updatedActor,
    updatedDefender,
    [makeEvent(match.round, actor, msg, actor === 'player' ? 'positive' : 'enemy')],
    TACTICAL_MESSAGES.interference
  );
}

export function executeDoubleAction(
  match: MatchState,
  actor: TurnOwner,
  targets: [CellCoord, CellCoord]
): MatchState {
  const check = canUseAbility(match, actor, 'doble_accion');
  if (!check.available) return match;

  const [t1, t2] = targets;
  if (!isInsideGrid(t1.row, t1.col) || !isInsideGrid(t2.row, t2.col)) return match;
  const k1 = cellKey(t1.row, t1.col);
  const k2 = cellKey(t2.row, t2.col);
  if (k1 === k2) return match;

  const cost = DRONE_SPECS.viper.abilityCost;
  const actorSide = actor === 'player' ? match.player : match.ai;
  const defenderSide = actor === 'player' ? match.ai : match.player;

  if (defenderSide.resolvedCells[k1] || defenderSide.resolvedCells[k2]) {
    return match;
  }

  const res1 = resolveSingleShotOnDefender(defenderSide, t1, match.round);
  const events: CombatEvent[] = [];
  const fb1 = formatShotFeedback(
    actor,
    coordToLabel(t1.row, t1.col),
    res1.outcome,
    res1.neutralizedDroneId
  );
  events.push(makeEvent(match.round, actor, `VIPER (1/2) — ${fb1.message}`, fb1.tone));

  // If 1st shot wins the match, end immediately without needing 2nd shot
  if (isFleetDefeated(res1.nextDefender)) {
    const updatedActor: PlayerSideState = {
      ...actorSide,
      energy: actorSide.energy - cost,
      telemetry: {
        ...actorSide.telemetry,
        shotsFired: actorSide.telemetry.shotsFired + 1,
        shotsHit:
          actorSide.telemetry.shotsHit +
          (res1.outcome === 'HIT' || res1.outcome === 'NEUTRALIZED' ? 1 : 0),
        abilitiesUsed: actorSide.telemetry.abilitiesUsed + 1,
        energySpent: actorSide.telemetry.energySpent + cost,
        actionsTaken: actorSide.telemetry.actionsTaken + 1,
      },
    };

    return advanceTurnAfterAction(
      match,
      actor,
      updatedActor,
      res1.nextDefender,
      events,
      fb1.banner
    );
  }

  const res2 = resolveSingleShotOnDefender(res1.nextDefender, t2, match.round);
  const fb2 = formatShotFeedback(
    actor,
    coordToLabel(t2.row, t2.col),
    res2.outcome,
    res2.neutralizedDroneId
  );
  events.unshift(
    makeEvent(match.round, actor, `VIPER (2/2) — ${fb2.message}`, fb2.tone)
  );

  const hitsCount =
    (res1.outcome === 'HIT' || res1.outcome === 'NEUTRALIZED' ? 1 : 0) +
    (res2.outcome === 'HIT' || res2.outcome === 'NEUTRALIZED' ? 1 : 0);

  const updatedActor: PlayerSideState = {
    ...actorSide,
    energy: actorSide.energy - cost,
    telemetry: {
      ...actorSide.telemetry,
      shotsFired: actorSide.telemetry.shotsFired + 2,
      shotsHit: actorSide.telemetry.shotsHit + hitsCount,
      abilitiesUsed: actorSide.telemetry.abilitiesUsed + 1,
      energySpent: actorSide.telemetry.energySpent + cost,
      actionsTaken: actorSide.telemetry.actionsTaken + 1,
    },
  };

  return advanceTurnAfterAction(
    match,
    actor,
    updatedActor,
    res2.nextDefender,
    events,
    fb2.banner
  );
}

export function resolvePlayerDoubleActionStep(
  match: MatchState,
  target: CellCoord
): MatchState {
  if (match.phase !== 'BATTLE' || match.turn !== 'player') return match;
  if (!isInsideGrid(target.row, target.col)) return match;

  const key = cellKey(target.row, target.col);
  if (match.ai.resolvedCells[key]) return match;

  // Step 1 of Double Action
  if (!match.doubleAction.firstShotKey) {
    const check = canUseAbility(match, 'player', 'doble_accion');
    if (!check.available) return match;

    const cost = DRONE_SPECS.viper.abilityCost;
    const res1 = resolveSingleShotOnDefender(match.ai, target, match.round);
    const fb1 = formatShotFeedback(
      'player',
      coordToLabel(target.row, target.col),
      res1.outcome,
      res1.neutralizedDroneId
    );
    const ev1 = makeEvent(
      match.round,
      'player',
      `VIPER (1/2) — ${fb1.message}`,
      fb1.tone
    );

    const updatedPlayer: PlayerSideState = {
      ...match.player,
      energy: match.player.energy - cost,
      telemetry: {
        ...match.player.telemetry,
        shotsFired: match.player.telemetry.shotsFired + 1,
        shotsHit:
          match.player.telemetry.shotsHit +
          (res1.outcome === 'HIT' || res1.outcome === 'NEUTRALIZED' ? 1 : 0),
        abilitiesUsed: match.player.telemetry.abilitiesUsed + 1,
        energySpent: match.player.telemetry.energySpent + cost,
      },
    };

    // If victory on first shot or no more unresolved cells left, end immediately
    if (isFleetDefeated(res1.nextDefender) || countUnresolvedCells(res1.nextDefender) === 0) {
      return advanceTurnAfterAction(
        match,
        'player',
        {
          ...updatedPlayer,
          telemetry: {
            ...updatedPlayer.telemetry,
            actionsTaken: updatedPlayer.telemetry.actionsTaken + 1,
          },
        },
        res1.nextDefender,
        [ev1],
        fb1.banner
      );
    }

    return {
      ...match,
      bannerMessage: 'VIPER Doble Acción: Selecciona el segundo objetivo',
      player: updatedPlayer,
      ai: res1.nextDefender,
      doubleAction: {
        active: true,
        firstShotKey: key,
      },
      events: [ev1, ...match.events].slice(0, 60),
    };
  }

  // Step 2 of Double Action (cannot click the exact same cell if blocked/unresolved)
  if (key === match.doubleAction.firstShotKey) {
    return match;
  }

  const res2 = resolveSingleShotOnDefender(match.ai, target, match.round);
  const fb2 = formatShotFeedback(
    'player',
    coordToLabel(target.row, target.col),
    res2.outcome,
    res2.neutralizedDroneId
  );
  const ev2 = makeEvent(
    match.round,
    'player',
    `VIPER (2/2) — ${fb2.message}`,
    fb2.tone
  );

  const updatedPlayer: PlayerSideState = {
    ...match.player,
    telemetry: {
      ...match.player.telemetry,
      shotsFired: match.player.telemetry.shotsFired + 1,
      shotsHit:
        match.player.telemetry.shotsHit +
        (res2.outcome === 'HIT' || res2.outcome === 'NEUTRALIZED' ? 1 : 0),
      actionsTaken: match.player.telemetry.actionsTaken + 1,
    },
  };

  return advanceTurnAfterAction(
    match,
    'player',
    updatedPlayer,
    res2.nextDefender,
    [ev2],
    fb2.banner
  );
}

export function buildAIObservation(match: MatchState): AIObservation {
  const neutralized: DroneId[] = [];
  const alive: DroneId[] = [];

  for (const id of DRONE_ORDER) {
    const drone = match.player.drones[id];
    if (drone?.neutralized) {
      neutralized.push(id);
    } else {
      alive.push(id);
    }
  }

  // Notice: we NEVER include match.player.drones coordinates or unhit positions!
  return {
    round: match.round,
    difficulty: match.difficulty,
    aiEnergy: match.ai.energy,
    aiJammedTurns: match.ai.jammedTurns,
    playerJammedTurns: match.player.jammedTurns,
    playerEnergyEstimate: match.player.energy,
    aiDrones: match.ai.drones,
    aiShields: match.ai.shields,
    playerResolvedCells: match.player.resolvedCells,
    playerNeutralizedDrones: neutralized,
    playerAliveDroneIds: alive,
    aiRadarScans: match.ai.radarScans,
    lastShotOnPlayer: match.player.lastShotMarker,
  };
}

export function calculateMatchScore(match: MatchState): number {
  const isVictory = match.winner === 'player';
  const neutralizedByPlayer = countNeutralizedDrones(match.ai);
  const survivingPlayer = DRONE_ORDER.length - countNeutralizedDrones(match.player);
  const accuracy =
    match.player.telemetry.shotsFired > 0
      ? match.player.telemetry.shotsHit / match.player.telemetry.shotsFired
      : 0;

  const difficultyMultiplier =
    match.difficulty === 'dificil' ? 1.5 : match.difficulty === 'normal' ? 1.2 : 1.0;

  const base =
    (isVictory ? 1000 : 200) +
    neutralizedByPlayer * 180 +
    survivingPlayer * 140 +
    Math.round(accuracy * 450) +
    Math.max(0, 30 - match.round) * 20;

  return Math.round(base * difficultyMultiplier);
}
