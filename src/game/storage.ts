import type { GameSettings, MatchState, PlayerStats } from './types';

const MATCH_STORAGE_KEY = 'drone_grid_active_match_v1';
const SETTINGS_STORAGE_KEY = 'drone_grid_settings_v1';
const STATS_STORAGE_KEY = 'drone_grid_stats_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  musicEnabled: false,
  reduceMotion: false,
};

export const DEFAULT_STATS: PlayerStats = {
  gamesPlayed: 0,
  victories: 0,
  defeats: 0,
  bestScore: 0,
  totalShots: 0,
  totalHits: 0,
  dronesNeutralized: 0,
  abilitiesUsed: 0,
};

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveActiveMatch(match: MatchState): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    if (match.phase === 'BATTLE' || match.phase === 'DEPLOYMENT') {
      storage.setItem(MATCH_STORAGE_KEY, JSON.stringify(match));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveMatch(): MatchState | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(MATCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MatchState;
    if (!parsed || (parsed.phase !== 'BATTLE' && parsed.phase !== 'DEPLOYMENT')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveMatch(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(MATCH_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadSettings(): GameSettings {
  const storage = getSafeStorage();
  if (!storage) return DEFAULT_SETTINGS;
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadStats(): PlayerStats {
  const storage = getSafeStorage();
  if (!storage) return DEFAULT_STATS;
  try {
    const raw = storage.getItem(STATS_STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    return { ...DEFAULT_STATS, ...(JSON.parse(raw) as Partial<PlayerStats>) };
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveStats(stats: PlayerStats): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore
  }
}

export function resetStats(): PlayerStats {
  saveStats(DEFAULT_STATS);
  return DEFAULT_STATS;
}
