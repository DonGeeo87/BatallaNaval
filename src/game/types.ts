export type DroneId = 'phantom' | 'falcon' | 'viper' | 'titan' | 'leviathan';

export type AbilityId =
  | 'camuflaje'
  | 'radar'
  | 'doble_accion'
  | 'escudo'
  | 'pulso_digital';

export type Orientation = 'H' | 'V';

export type Difficulty = 'facil' | 'normal' | 'dificil';

export type GamePhase =
  | 'TITLE'
  | 'DEPLOYMENT'
  | 'BATTLE'
  | 'RESULTS';

export type TurnOwner = 'player' | 'ai';

export type ShotOutcome = 'MISS' | 'HIT' | 'NEUTRALIZED' | 'BLOCKED';

export type ResolvedCellState = 'MISS' | 'HIT';

export interface CellCoord {
  row: number;
  col: number;
}

export interface DroneSpec {
  id: DroneId;
  name: string;
  role: string;
  length: number;
  abilityId: AbilityId;
  abilityName: string;
  abilityCost: number;
  abilityShort: string;
  abilityDescription: string;
}

export interface PlacedDrone {
  id: DroneId;
  row: number;
  col: number;
  orientation: Orientation;
  length: number;
  hits: string[];
  neutralized: boolean;
  camouflageTurns: number;
}

export interface ShieldCell {
  key: string;
  row: number;
  col: number;
  turnsRemaining: number;
}

export interface RadarScanResult {
  id: string;
  round: number;
  centerRow: number;
  centerCol: number;
  detectedSegments: number;
  scanner: TurnOwner;
}

export interface ShotRecord {
  key: string;
  row: number;
  col: number;
  outcome: ShotOutcome;
  round: number;
  droneId?: DroneId;
}

export interface CombatEvent {
  id: string;
  round: number;
  actor: TurnOwner | 'system';
  message: string;
  tone: 'info' | 'player' | 'enemy' | 'positive' | 'warning';
}

export interface SideTelemetry {
  shotsFired: number;
  shotsHit: number;
  abilitiesUsed: number;
  energySpent: number;
  actionsTaken: number;
}

export interface PlayerSideState {
  drones: Record<DroneId, PlacedDrone | null>;
  energy: number;
  jammedTurns: number;
  shields: ShieldCell[];
  resolvedCells: Record<string, ResolvedCellState>;
  lastShotMarker: ShotRecord | null;
  radarScans: RadarScanResult[];
  telemetry: SideTelemetry;
}

export interface DoubleActionState {
  active: boolean;
  firstShotKey: string | null;
}

export interface MatchState {
  id: string;
  phase: GamePhase;
  difficulty: Difficulty;
  round: number;
  turn: TurnOwner;
  winner: TurnOwner | null;
  bannerMessage: string;
  player: PlayerSideState;
  ai: PlayerSideState;
  doubleAction: DoubleActionState;
  events: CombatEvent[];
  startedAt: number;
  endedAt: number | null;
  elapsedBeforePauseMs: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  reduceMotion: boolean;
}

export interface PlayerStats {
  gamesPlayed: number;
  victories: number;
  defeats: number;
  bestScore: number;
  totalShots: number;
  totalHits: number;
  dronesNeutralized: number;
  abilitiesUsed: number;
}

export interface AIObservation {
  round: number;
  difficulty: Difficulty;
  aiEnergy: number;
  aiJammedTurns: number;
  playerJammedTurns: number;
  playerEnergyEstimate: number;
  aiDrones: Record<DroneId, PlacedDrone | null>;
  aiShields: ShieldCell[];
  playerResolvedCells: Record<string, ResolvedCellState>;
  playerNeutralizedDrones: DroneId[];
  playerAliveDroneIds: DroneId[];
  aiRadarScans: RadarScanResult[];
  lastShotOnPlayer: ShotRecord | null;
}

export type AIMove =
  | { type: 'BASIC_ATTACK'; target: CellCoord }
  | { type: 'ABILITY_RADAR'; center: CellCoord }
  | { type: 'ABILITY_DOUBLE'; targets: [CellCoord, CellCoord] }
  | { type: 'ABILITY_SHIELD'; target: CellCoord }
  | { type: 'ABILITY_CAMOUFLAGE'; droneId: DroneId }
  | { type: 'ABILITY_DIGITAL_PULSE' };
