import { GameSettings, SaveData } from './types';

const STORAGE_KEY = 'trap_devil_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  volume: 0.45,
  touchMode: 'auto',
  ghostMarkers: true,
  screenShake: true,
  unlockAll: false,
};

export const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  completedLevels: {},
  totalDeaths: 0,
  currentLevel: 1,
  settings: DEFAULT_SETTINGS,
};

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedLevel: typeof parsed.unlockedLevel === 'number' ? Math.max(1, parsed.unlockedLevel) : 1,
      completedLevels:
        parsed.completedLevels && typeof parsed.completedLevels === 'object'
          ? parsed.completedLevels
          : {},
      totalDeaths: typeof parsed.totalDeaths === 'number' ? Math.max(0, parsed.totalDeaths) : 0,
      currentLevel: typeof parsed.currentLevel === 'number' ? Math.max(1, parsed.currentLevel) : 1,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in restricted/incognito contexts
  }
}

export function clearSave(): SaveData {
  const fresh = structuredClone(DEFAULT_SAVE);
  writeSave(fresh);
  return fresh;
}

export function formatTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
