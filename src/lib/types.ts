export type SoundId = 'mech' | 'wood' | 'beep' | 'drum';
export type Theme = 'light' | 'dark';

export interface Favorite {
  id: number;
  bpm: number;
  beats: number;
  accents: number[];
  sub: number;
  sound: SoundId;
  meter: string;
  beatUnit: string;
  rhythm: string | null;
  rhythmSound: boolean;
}

export interface Settings {
  bpm: number;
  beats: number;
  accents: number[];
  sub: number;
  meter: string;
  beatUnit: string;
  sound: SoundId;
  volume: number;
  muted: boolean;
  trainer: boolean;
  every: number;
  step: number;
  countIn: boolean;
  rhythm: string | null;
  rhythmSound: boolean;
  favorites: Favorite[];
}

export interface AccentPattern {
  label: string;
  beats: number;
  accents: number[];
  meter: string;
  unit: string;
}

export interface Rhythm {
  id: string;
  name: string;
  group: string;
  beats: number;
  sub: number;
  meter: string;
  unit: string;
  accents: number[];
  slots: string[];
}

export const STORAGE_KEY = 'tempo.metronome.v1';
export const THEME_KEY = 'tempo.theme';
export const COACH_KEY = 'tempo.coach';

export const MAX_FAVORITES = 8;
export const SOUNDS: SoundId[] = ['mech', 'wood', 'beep', 'drum'];
export const SUBS = [1, 2, 3, 4];
export const EVERS = [2, 4, 8, 16];
export const STEPS = [1, 2, 3, 5];
export const PRESETS = [60, 72, 88, 100, 120, 140, 160, 180];

export const DEFAULTS: Settings = {
  bpm: 96,
  beats: 4,
  accents: [2, 1, 1, 1],
  sub: 1,
  meter: '4/4',
  beatUnit: '四分音符',
  sound: 'mech',
  volume: 0.78,
  muted: false,
  trainer: false,
  every: 4,
  step: 2,
  countIn: false,
  rhythm: null,
  rhythmSound: true,
  favorites: [],
};

export const PATTERNS: AccentPattern[] = [
  { label: '4/4', beats: 4, accents: [2, 1, 1, 1], meter: '4/4', unit: '四分音符' },
  { label: '4/4 次强', beats: 4, accents: [2, 1, 3, 1], meter: '4/4', unit: '四分音符' },
  { label: '3/4', beats: 3, accents: [2, 1, 1], meter: '3/4', unit: '四分音符' },
  { label: '6/8', beats: 6, accents: [2, 1, 1, 2, 1, 1], meter: '6/8', unit: '八分音符' },
];

export const RHYTHMS: Rhythm[] = [
  { id: 'basic', name: '四分基础', group: '基础', beats: 4, sub: 2, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: ['D', '', 'D', '', 'D', '', 'D', ''] },
  { id: 'folk', name: '民谣', group: '基础', beats: 4, sub: 2, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: ['D', '', 'D', 'U', '', 'U', 'D', 'U'] },
  { id: 'offbeat', name: '反拍上挑', group: '基础', beats: 4, sub: 2, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: [' ', 'U', ' ', 'U', ' ', 'U', ' ', 'U'] },
  { id: 'sync', name: '切分', group: '基础', beats: 4, sub: 2, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: ['D', ' ', ' ', 'U', 'D', ' ', 'U', ' '] },
  { id: 'bluesShuffle', name: 'Blues Shuffle', group: 'BLUES & GROOVE', beats: 4, sub: 3, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: ['D', ' ', 'U', 'D', ' ', 'U', 'D', ' ', 'U', 'D', ' ', 'U'] },
  { id: 'slowBlues', name: '慢布鲁斯', group: 'BLUES & GROOVE', beats: 4, sub: 3, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: ['D', ' ', ' ', 'D', ' ', 'U', 'D', ' ', ' ', 'D', ' ', 'U'] },
  { id: 'funk16', name: 'Funk 16', group: 'BLUES & GROOVE', beats: 4, sub: 4, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: ['D', ' ', ' ', 'X', ' ', 'D', ' ', 'U', ' ', ' ', 'X', ' ', 'U', ' ', 'X', ' '] },
  { id: 'boDiddley', name: 'Bo Diddley', group: 'BLUES & GROOVE', beats: 4, sub: 4, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: ['D', ' ', ' ', 'D', ' ', ' ', 'D', ' ', ' ', ' ', 'D', ' ', 'D', ' ', ' ', ' '] },
  { id: 'reggae', name: '雷鬼 One Drop', group: 'BLUES & GROOVE', beats: 4, sub: 2, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: [' ', ' ', 'X', ' ', ' ', ' ', 'X', ' '] },
  { id: 'motown', name: 'Soul / Motown', group: 'BLUES & GROOVE', beats: 4, sub: 2, meter: '4/4', unit: '四分音符', accents: [2, 1, 1, 1], slots: ['D', ' ', 'D', 'X', ' ', 'U', 'D', 'U'] },
  { id: 'waltz', name: '3/4 华尔兹', group: '其他', beats: 3, sub: 2, meter: '3/4', unit: '四分音符', accents: [2, 1, 1], slots: ['D', ' ', 'D', 'U', ' ', 'U'] },
  { id: 'sixeight', name: '6/8 民谣', group: '其他', beats: 6, sub: 1, meter: '6/8', unit: '八分音符', accents: [2, 1, 1, 2, 1, 1], slots: ['D', ' ', 'D', 'U', ' ', 'U'] },
];

export const SUB_NAMES: Record<number, string> = { 1: '四分音符', 2: '八分音符', 3: '三连音', 4: '十六分音符' };
export const SUB_SHORT: Record<number, string> = { 1: '四分', 2: '八分', 3: '三连', 4: '十六' };
export const SOUND_NAMES: Record<SoundId, string> = { mech: '机械', wood: '木鱼', beep: '电子', drum: '低鼓' };
export const ACCENT_LABELS: Record<number, string> = { 2: '重音', 3: '次强', 1: '常规', 0: '静音' };

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function tempoTerm(v: number): [string, string] {
  if (v < 40) return ['Grave', '庄板'];
  if (v < 60) return ['Largo', '广板'];
  if (v < 66) return ['Larghetto', '小广板'];
  if (v < 76) return ['Adagio', '柔板'];
  if (v < 108) return ['Andante', '行板'];
  if (v < 120) return ['Moderato', '中板'];
  if (v < 168) return ['Allegro', '快板'];
  if (v < 200) return ['Presto', '急板'];
  return ['Prestissimo', '最急板'];
}

export function getRhythm(id: string | null): Rhythm | null {
  return RHYTHMS.find((r) => r.id === id) || null;
}