import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allDronesPlaced,
  cellKey,
  createEmptyFleet,
  generateRandomFleet,
  isValidPlacement,
  placeDroneInFleet,
} from './board';
import {
  buildAIObservation,
  canUseAbility,
  createInitialMatch,
  executeBasicAttack,
  executeCamouflage,
  executeDigitalPulse,
  executeDoubleAction,
  executeRadar,
  executeShield,
  resolvePlayerDoubleActionStep,
  startBattle,
} from './engine';
import { chooseAIMove } from './ai';
import { DRONE_ORDER, DRONE_SPECS, MAX_ENERGY } from './constants';
import type { MatchState } from './types';

function makeDeterministicBattle(): MatchState {
  let match = createInitialMatch('normal');
  let fleet = createEmptyFleet();
  fleet = placeDroneInFleet(fleet, 'phantom', 0, 0, 'H')!; // A1, B1
  fleet = placeDroneInFleet(fleet, 'falcon', 2, 0, 'H')!; // A3, B3, C3
  fleet = placeDroneInFleet(fleet, 'viper', 4, 0, 'H')!; // A5, B5, C5
  fleet = placeDroneInFleet(fleet, 'titan', 6, 0, 'H')!; // A7, B7, C7, D7
  fleet = placeDroneInFleet(fleet, 'leviathan', 8, 0, 'H')!; // A9..E9
  match = {
    ...match,
    player: { ...match.player, drones: fleet },
  };
  match = startBattle(match, () => 0.42);

  // Set deterministic AI fleet too
  let aiFleet = createEmptyFleet();
  aiFleet = placeDroneInFleet(aiFleet, 'phantom', 0, 0, 'H')!; // A1, B1
  aiFleet = placeDroneInFleet(aiFleet, 'falcon', 2, 0, 'H')!; // A3, B3, C3
  aiFleet = placeDroneInFleet(aiFleet, 'viper', 4, 0, 'H')!; // A5, B5, C5
  aiFleet = placeDroneInFleet(aiFleet, 'titan', 6, 0, 'H')!; // A7, B7, C7, D7
  aiFleet = placeDroneInFleet(aiFleet, 'leviathan', 8, 0, 'H')!; // A9..E9

  return {
    ...match,
    ai: {
      ...match.ai,
      drones: aiFleet,
    },
  };
}

test('placement prevents out of bounds and overlap', () => {
  let fleet = createEmptyFleet();
  // Leviathan (5) at col 7 horizontal -> out of bounds
  assert.equal(isValidPlacement(fleet, 'leviathan', 0, 7, 'H'), false);
  // Leviathan at col 5 horizontal -> valid (cols 5,6,7,8,9)
  assert.equal(isValidPlacement(fleet, 'leviathan', 0, 5, 'H'), true);
  fleet = placeDroneInFleet(fleet, 'leviathan', 0, 5, 'H')!;

  // Titan (4) overlapping at (0, 5) vertical -> invalid
  assert.equal(isValidPlacement(fleet, 'titan', 0, 5, 'V'), false);
  // Titan at (1, 5) vertical -> valid
  assert.equal(isValidPlacement(fleet, 'titan', 1, 5, 'V'), true);

  const randomFleet = generateRandomFleet(() => 0.5);
  assert.equal(allDronesPlaced(randomFleet), true);
  const occupied = new Set<string>();
  for (const id of DRONE_ORDER) {
    const d = randomFleet[id]!;
    for (let i = 0; i < d.length; i += 1) {
      const r = d.orientation === 'V' ? d.row + i : d.row;
      const c = d.orientation === 'H' ? d.col + i : d.col;
      const k = cellKey(r, c);
      assert.equal(occupied.has(k), false);
      occupied.add(k);
    }
  }
  assert.equal(occupied.size, 2 + 3 + 3 + 4 + 5);
});

test('energy starts at 3, recovers +2 per turn after first, caps at 10', () => {
  let m = makeDeterministicBattle();
  assert.equal(m.player.energy, 3);
  assert.equal(m.ai.energy, 3);

  // Player basic attack -> AI turn (Round 1 -> AI still 3 energy)
  m = executeBasicAttack(m, 'player', { row: 9, col: 9 });
  assert.equal(m.turn, 'ai');
  assert.equal(m.round, 1);
  assert.equal(m.ai.energy, 3);

  // AI basic attack -> Round 2 -> Player recovers +2 -> 5 energy
  m = executeBasicAttack(m, 'ai', { row: 9, col: 9 });
  assert.equal(m.turn, 'player');
  assert.equal(m.round, 2);
  assert.equal(m.player.energy, 5);

  // Simulate multiple rounds to test cap at 10
  for (let i = 0; i < 6; i += 1) {
    m = executeBasicAttack(m, 'player', { row: 9, col: i });
    m = executeBasicAttack(m, 'ai', { row: 9, col: i });
  }
  assert.equal(m.player.energy, MAX_ENERGY);
  assert.equal(m.ai.energy, MAX_ENERGY);
});

test('radar detects intact uncamouflaged segments and respects camouflage', () => {
  let m = makeDeterministicBattle();
  // AI has phantom at (0,0),(0,1) and falcon at (2,0),(2,1),(2,2)
  // Scan center (1,1) covers rows 0..2, cols 0..2 -> 5 intact segments!
  m = executeRadar(m, 'player', { row: 1, col: 1 });
  assert.equal(m.player.energy, 0);
  assert.equal(m.player.radarScans[0].detectedSegments, 5);

  // Now AI camouflages phantom (2 segments) on AI turn
  m = executeCamouflage(m, 'ai', 'phantom');
  assert.equal(m.ai.drones.phantom!.camouflageTurns, 2);
  assert.equal(m.round, 2);
  assert.equal(m.player.energy, 2);

  // Player hits one cell on falcon (2,0) then AI turns -> now round 3, player has 4 energy
  m = executeBasicAttack(m, 'player', { row: 2, col: 0 });
  m = executeBasicAttack(m, 'ai', { row: 9, col: 8 });
  // Note: AI camouflage lasted 2 player turns? Wait: "durante los siguientes dos turnos enemigos"
  // When AI activates camouflage, player is AI's enemy! After player finishes 1st turn -> 1 left, after 2nd -> 0.
  assert.equal(m.ai.drones.phantom!.camouflageTurns, 1);

  // Player scans (1,1) again: phantom is still camouflaged (2 hidden), falcon has 1 hit at (2,0) -> only 2 intact visible!
  m = executeRadar(m, 'player', { row: 1, col: 1 });
  assert.equal(m.player.radarScans[0].detectedSegments, 2);
});

test('shield blocks attack, breaks immediately, and allows re-targeting cell next turn', () => {
  let m = makeDeterministicBattle();
  // Give player enough energy
  m = { ...m, player: { ...m.player, energy: 4 } };

  // Player shields (0,0) (phantom)
  m = executeShield(m, 'player', { row: 0, col: 0 });
  assert.equal(m.player.shields.length, 1);
  assert.equal(m.turn, 'ai');

  // AI shoots (0,0) -> BLOCKED!
  m = executeBasicAttack(m, 'ai', { row: 0, col: 0 });
  assert.equal(m.player.lastShotMarker?.outcome, 'BLOCKED');
  assert.equal(m.player.shields.length, 0);
  assert.equal(m.player.resolvedCells[cellKey(0, 0)], undefined);
  assert.equal(m.player.drones.phantom!.hits.length, 0);

  // Player skips with miss; AI shoots (0,0) again -> now HIT!
  m = executeBasicAttack(m, 'player', { row: 9, col: 9 });
  m = executeBasicAttack(m, 'ai', { row: 0, col: 0 });
  assert.equal(m.player.lastShotMarker?.outcome, 'HIT');
  assert.equal(m.player.resolvedCells[cellKey(0, 0)], 'HIT');
});

test('digital pulse blocks opponent abilities for 2 turns and neutralized drone disables own ability', () => {
  let m = makeDeterministicBattle();
  m = { ...m, player: { ...m.player, energy: 6 } };

  // Player uses Pulso Digital
  m = executeDigitalPulse(m, 'player');
  assert.equal(m.ai.jammedTurns, 2);
  assert.equal(canUseAbility(m, 'ai', 'radar').reason, 'jammed');

  // AI takes turn 1 (basic attack) -> jammedTurns becomes 1
  m = executeBasicAttack(m, 'ai', { row: 9, col: 9 });
  assert.equal(m.ai.jammedTurns, 1);

  // Player takes turn -> AI still jammed (1)
  m = executeBasicAttack(m, 'player', { row: 9, col: 9 });
  assert.equal(canUseAbility(m, 'ai', 'radar').reason, 'jammed');

  // AI takes turn 2 -> jammedTurns becomes 0
  m = executeBasicAttack(m, 'ai', { row: 9, col: 8 });
  assert.equal(m.ai.jammedTurns, 0);

  // Neutralize player's phantom (0,0) and (0,1)
  m = executeBasicAttack(m, 'player', { row: 9, col: 8 });
  m = executeBasicAttack(m, 'ai', { row: 0, col: 0 });
  m = executeBasicAttack(m, 'player', { row: 9, col: 7 });
  m = executeBasicAttack(m, 'ai', { row: 0, col: 1 });
  assert.equal(m.player.drones.phantom!.neutralized, true);
  assert.equal(canUseAbility(m, 'player', 'camuflaje').reason, 'drone_neutralized');
});

test('double action fires two distinct cells and ends immediately on winning first shot', () => {
  let m = makeDeterministicBattle();
  m = { ...m, player: { ...m.player, energy: 5 } };

  // Two-step player double action
  m = resolvePlayerDoubleActionStep(m, { row: 0, col: 0 });
  assert.equal(m.doubleAction.active, true);
  assert.equal(m.turn, 'player');
  assert.equal(m.player.energy, 0);

  // Selecting same cell again is ignored
  const same = resolvePlayerDoubleActionStep(m, { row: 0, col: 0 });
  assert.equal(same.doubleAction.active, true);

  // Second distinct cell completes turn and neutralizes phantom!
  m = resolvePlayerDoubleActionStep(m, { row: 0, col: 1 });
  assert.equal(m.doubleAction.active, false);
  assert.equal(m.ai.drones.phantom!.neutralized, true);
  assert.equal(m.turn, 'ai');

  // Verify victory on 1st shot of Double Action
  let almostWon = makeDeterministicBattle();
  // Neutralize 4 AI drones and 4/5 cells of Leviathan
  for (const id of ['phantom', 'falcon', 'viper', 'titan'] as const) {
    const d = almostWon.ai.drones[id]!;
    const hits: string[] = [];
    for (let i = 0; i < d.length; i += 1) {
      const k = cellKey(d.row, d.col + i);
      hits.push(k);
      almostWon.ai.resolvedCells[k] = 'HIT';
    }
    almostWon.ai.drones[id] = { ...d, hits, neutralized: true };
  }
  const lev = almostWon.ai.drones.leviathan!;
  const levHits = [0, 1, 2, 3].map((i) => cellKey(lev.row, lev.col + i));
  for (const k of levHits) {
    almostWon.ai.resolvedCells[k] = 'HIT';
  }
  almostWon.ai.drones.leviathan = { ...lev, hits: levHits };
  almostWon.player.energy = DRONE_SPECS.viper.abilityCost;

  const won = executeDoubleAction(almostWon, 'player', [
    { row: lev.row, col: lev.col + 4 },
    { row: 9, col: 9 },
  ]);
  assert.equal(won.phase, 'RESULTS');
  assert.equal(won.winner, 'player');
});

test('AI decision engine never peeks at hidden player drone positions', () => {
  const m1 = makeDeterministicBattle();
  const m2 = makeDeterministicBattle();

  // Move player's unrevealed drones to completely different coordinates in m2
  let altFleet = createEmptyFleet();
  altFleet = placeDroneInFleet(altFleet, 'phantom', 1, 8, 'V')!;
  altFleet = placeDroneInFleet(altFleet, 'falcon', 3, 7, 'V')!;
  altFleet = placeDroneInFleet(altFleet, 'viper', 5, 6, 'V')!;
  altFleet = placeDroneInFleet(altFleet, 'titan', 0, 2, 'H')!;
  altFleet = placeDroneInFleet(altFleet, 'leviathan', 9, 4, 'H')!;
  const m2Alt = {
    ...m2,
    player: { ...m2.player, drones: altFleet },
  };

  for (const diff of ['facil', 'normal', 'dificil'] as const) {
    const obs1 = buildAIObservation({ ...m1, difficulty: diff });
    const obs2 = buildAIObservation({ ...m2Alt, difficulty: diff });
    const move1 = chooseAIMove(obs1, () => 0.25);
    const move2 = chooseAIMove(obs2, () => 0.25);
    assert.deepEqual(move1, move2);
  }
});
