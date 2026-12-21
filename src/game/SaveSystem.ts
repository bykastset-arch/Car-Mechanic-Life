import { GameSaveData } from './types';

const SAVE_KEY = 'car_mechanic_life_save_v1';

export class SaveSystem {
  public static save(data: GameSaveData): boolean {
    try {
      const payload = JSON.stringify(data);
      localStorage.setItem(SAVE_KEY, payload);
      return true;
    } catch {
      return false;
    }
  }

  public static load(): GameSaveData | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as GameSaveData;
      if (!parsed || typeof parsed !== 'object' || !parsed.progress || !Array.isArray(parsed.orders)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  public static hasSave(): boolean {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  public static clear(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
  }
}
