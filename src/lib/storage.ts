import {
  COACH_KEY,
  DEFAULTS,
  EVERS,
  MAX_FAVORITES,
  RHYTHMS,
  SOUNDS,
  STORAGE_KEY,
  STEPS,
  SUBS,
  THEME_KEY,
  clamp,
  type Favorite,
  type Settings,
  type SoundId,
  type Theme,
} from './types';

const METER_RE = /^\d{1,2}\/(4|8)$/;

/**
 * Reads the saved settings and repairs every field the same way the desktop
 * build did, so a hand-edited or half-written localStorage entry can never
 * put the metronome in an impossible state.
 */
export function loadSettings(): Settings {
  let saved: unknown = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    saved = null;
  }
  const base = saved && typeof saved === 'object' ? (saved as Partial<Settings>) : {};
  const st: Settings = { ...DEFAULTS, ...base } as Settings;

  st.bpm = clamp(Math.round(Number(st.bpm) || DEFAULTS.bpm), 20, 300);
  st.beats = clamp(Math.round(Number(st.beats) || DEFAULTS.beats), 1, 12);
  st.sub = SUBS.includes(Number(st.sub)) ? Number(st.sub) : 1;
  st.volume = Number.isFinite(Number(st.volume)) ? clamp(Number(st.volume), 0, 1) : DEFAULTS.volume;
  st.step = STEPS.includes(Number(st.step)) ? Number(st.step) : DEFAULTS.step;
  st.every = EVERS.includes(Number(st.every)) ? Number(st.every) : DEFAULTS.every;
  st.sound = SOUNDS.includes(st.sound) ? st.sound : 'mech';
  st.muted = !!st.muted;
  st.trainer = !!st.trainer;
  st.countIn = !!st.countIn;
  st.rhythm = RHYTHMS.some((r) => r.id === st.rhythm) ? st.rhythm : null;
  st.rhythmSound = st.rhythmSound !== false;

  const savedRhythm = RHYTHMS.find((r) => r.id === st.rhythm);
  if (savedRhythm) {
    st.meter = savedRhythm.meter;
    st.beatUnit = savedRhythm.unit;
  } else {
    st.meter = typeof st.meter === 'string' && METER_RE.test(st.meter) ? st.meter : `${st.beats}/4`;
    st.beatUnit = st.beatUnit === '八分音符' ? '八分音符' : '四分音符';
  }

  if (!Array.isArray(st.accents)) st.accents = [];
  st.accents = st.accents
    .slice(0, st.beats)
    .map((v) => ([0, 1, 2, 3].includes(Number(v)) ? Number(v) : 1));
  while (st.accents.length < st.beats) st.accents.push(st.accents.length === 0 ? 2 : 1);
  const savedAccents = (base as Partial<Settings>).accents;
  if (!Array.isArray(savedAccents) || savedAccents.length === 0) st.accents[0] = 2;

  st.favorites = Array.isArray(st.favorites)
    ? st.favorites
        .slice(0, MAX_FAVORITES)
        .map((item: Partial<Favorite> | null, index: number): Favorite | null => {
          if (!item || typeof item !== 'object') return null;
          const beats = clamp(Math.round(Number(item.beats) || 4), 1, 12);
          const accents = Array.isArray(item.accents)
            ? item.accents.slice(0, beats).map((v) => ([0, 1, 2, 3].includes(Number(v)) ? Number(v) : 1))
            : [];
          while (accents.length < beats) accents.push(1);
          return {
            id: Number(item.id) || Date.now() + index,
            bpm: clamp(Math.round(Number(item.bpm) || 96), 20, 300),
            beats,
            accents,
            sub: SUBS.includes(Number(item.sub)) ? Number(item.sub) : 1,
            sound: (SOUNDS.includes(item.sound as SoundId) ? item.sound : 'mech') as SoundId,
            meter: typeof item.meter === 'string' && METER_RE.test(item.meter) ? item.meter : `${beats}/4`,
            beatUnit: item.beatUnit === '八分音符' ? '八分音符' : '四分音符',
            rhythm: RHYTHMS.some((r) => r.id === item.rhythm) ? (item.rhythm as string) : null,
            rhythmSound: item.rhythmSound !== false,
          };
        })
        .filter((f): f is Favorite => f !== null)
    : [];

  return st;
}

export function saveSettings(st: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    /* storage may be blocked */
  }
}

export function readStoredTheme(): Theme | null {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'dark' || t === 'light' ? t : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage may be blocked */
  }
}

export function coachSeen(): boolean {
  try {
    return localStorage.getItem(COACH_KEY) === '1';
  } catch {
    return true;
  }
}

export function markCoachSeen(): void {
  try {
    localStorage.setItem(COACH_KEY, '1');
  } catch {
    /* storage may be blocked */
  }
}