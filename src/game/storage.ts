import type { GameSettings, SaveData } from './types';

const STORAGE_KEY = 'sapwa_night_escape_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.85,
  sfxVolume: 0.85,
  voiceVolume: 0.95,
  muted: false,
  graphicsQuality: 'high',
  cameraDistance: 5.4,
  touchControlsMode: 'auto',
};

export const DEFAULT_SAVE_DATA: SaveData = {
  unlockedLevel: 1,
  completedLevels: [],
  bestTimes: {},
  settings: { ...DEFAULT_SETTINGS },
};

export function loadSaveData(): SaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return structuredClone(DEFAULT_SAVE_DATA);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE_DATA);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedLevel: Math.max(1, Math.min(3, Number(parsed.unlockedLevel ?? 1))),
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((n) => typeof n === 'number')
        : [],
      bestTimes:
        parsed.bestTimes && typeof parsed.bestTimes === 'object'
          ? { ...parsed.bestTimes }
          : {},
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE_DATA);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function recordLevelCompletion(
  save: SaveData,
  levelId: number,
  elapsedSeconds: number,
  totalLevels = 3,
): SaveData {
  const completed = save.completedLevels.includes(levelId)
    ? [...save.completedLevels]
    : [...save.completedLevels, levelId].sort((a, b) => a - b);

  const prevBest = save.bestTimes[levelId];
  const nextBest =
    prevBest === undefined ? elapsedSeconds : Math.min(prevBest, elapsedSeconds);

  const nextSave: SaveData = {
    ...save,
    unlockedLevel: Math.min(totalLevels, Math.max(save.unlockedLevel, levelId + 1)),
    completedLevels: completed,
    bestTimes: {
      ...save.bestTimes,
      [levelId]: Number(nextBest.toFixed(1)),
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}
