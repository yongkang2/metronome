import { loadSettings, saveSettings } from './storage';
import type { Settings } from './types';

function clone(st: Settings): Settings {
  return {
    ...st,
    accents: st.accents.slice(),
    favorites: st.favorites.map((f) => ({ ...f, accents: f.accents.slice() })),
  };
}

/**
 * Settings live in one mutable object. The audio scheduler reads `raw` at
 * audio-clock speed (no React round trip), while the interface renders from
 * an immutable snapshot through `useSyncExternalStore`.
 */
export class SettingsStore {
  readonly raw: Settings;
  private snapshot: Settings;
  private listeners = new Set<() => void>();
  private saveTimer = 0;

  constructor() {
    this.raw = loadSettings();
    this.snapshot = clone(this.raw);
  }

  get = (): Settings => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Mutate, re-render, then write to localStorage on a trailing debounce. */
  update(mutate: (st: Settings) => void, persist = true): void {
    mutate(this.raw);
    this.commit();
    if (persist) this.persistSoon();
  }

  /** Re-render without a write — used while dragging a slider. */
  commit(): void {
    this.snapshot = clone(this.raw);
    this.listeners.forEach((l) => l());
  }

  persistSoon(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      saveSettings(this.raw);
    }, 160);
  }

  persistNow(): void {
    clearTimeout(this.saveTimer);
    saveSettings(this.raw);
  }
}

export const store = new SettingsStore();