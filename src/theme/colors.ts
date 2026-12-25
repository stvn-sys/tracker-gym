import { mixHex } from '../domain/volume';

/**
 * App palette. Neutral, near-black surfaces with one accent color the user picks
 * (Settings › Look). `colors` is mutated in place by applyTheme() at startup and
 * when the look changes; the app is then re-rendered so every screen picks it up.
 */
export const colors = {
  bg: '#0E0E11',
  surface: '#1B1B20',
  surfaceAlt: '#26262D',
  border: '#2E2E36',
  text: '#F5F5F7',
  textDim: '#8E8E98',
  accent: '#4FA8FF',
  accentDim: '#1D3048',
  danger: '#FF5A5F',
  success: '#34C77B',
  /** Text/icons drawn on top of the accent color (buttons, active chips). */
  onAccent: '#06121F',
  /** Retro look: outlined boxes, square corners, one ink color. */
  retro: false,
  /** MacroFactor-like look: black, white, pill shapes, round badges. */
  mf: false,
  radius: 14,
};

/** Font families; the retro look uses a monospace body and a pixel font for labels. */
export const fonts = {
  body: undefined as string | undefined,
  bold: undefined as string | undefined,
  pixel: undefined as string | undefined,
  medium: undefined as string | undefined,
  semibold: undefined as string | undefined,
};

export const ACCENTS = {
  blue: '#4FA8FF', green: '#34C77B', orange: '#FF9F43', purple: '#A78BFA', pink: '#FF6B9A', teal: '#2DD4BF',
} as const;
export type Accent = keyof typeof ACCENTS;
export type ThemeName = 'dark' | 'black' | 'retro' | 'mf';

const BASES: Record<Exclude<ThemeName, 'retro' | 'mf'>, Pick<typeof colors, 'bg' | 'surface' | 'surfaceAlt' | 'border'>> = {
  dark: { bg: '#0E0E11', surface: '#1B1B20', surfaceAlt: '#26262D', border: '#2E2E36' },
  black: { bg: '#000000', surface: '#131316', surfaceAlt: '#1E1E23', border: '#26262C' },
};

/** Ready-made background / ink pairs for the retro look. */
export const RETRO_PRESETS = [
  { name: 'Black & white', bg: '#000000', ink: '#FFFFFF' },
  { name: 'Terminal', bg: '#1C2119', ink: '#B5C4A1' },
  { name: 'Amber', bg: '#0D0A05', ink: '#FFB000' },
  { name: 'Green CRT', bg: '#020A03', ink: '#33FF66' },
  { name: 'Paper', bg: '#F2EFE6', ink: '#1A1A1A' },
] as const;

export const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

export function applyTheme(theme: ThemeName, accent: Accent, retro?: { bg: string; ink: string }) {
  fonts.medium = undefined;
  fonts.semibold = undefined;
  colors.mf = false;
  if (theme === 'mf') {
    // Flat dark grey: page, slightly lighter cards, darker input cells, one accent (Settings › Look), green for logged sets.
    Object.assign(colors, {
      bg: '#1C1C1F', surface: '#28282C', surfaceAlt: '#161618', border: '#38383D',
      text: '#F2F2F3', textDim: '#9B9BA1', accent: ACCENTS[accent] ?? ACCENTS.blue, accentDim: '',
      danger: '#FF5A52', success: '#2FBF71', onAccent: '#FFFFFF', retro: false, mf: true, radius: 6,
    });
    fonts.body = 'Inter_400Regular';
    fonts.medium = 'Inter_500Medium';
    fonts.semibold = 'Inter_600SemiBold';
    fonts.bold = 'Inter_700Bold';
    fonts.pixel = undefined;
    colors.accentDim = mixHex(colors.accent, colors.surface, 0.7);
    return;
  }
  if (theme === 'retro') {
    // Everything comes from two colors: background and ink.
    const bg = retro && isHex(retro.bg) ? retro.bg : '#000000';
    const ink = retro && isHex(retro.ink) ? retro.ink : '#FFFFFF';
    Object.assign(colors, {
      bg, surface: bg, surfaceAlt: mixHex(ink, bg, 0.86), border: mixHex(ink, bg, 0.55),
      text: ink, textDim: mixHex(ink, bg, 0.42), accent: ink, accentDim: mixHex(ink, bg, 0.82),
      danger: ink, success: ink, onAccent: bg, retro: true, radius: 0,
    });
    fonts.body = 'IBMPlexMono_400Regular';
    fonts.bold = 'IBMPlexMono_700Bold';
    fonts.pixel = 'Silkscreen_400Regular';
    return;
  }
  Object.assign(colors, BASES[theme] ?? BASES.dark);
  colors.text = '#F5F5F7';
  colors.textDim = '#8E8E98';
  colors.danger = '#FF5A5F';
  colors.accent = ACCENTS[accent] ?? ACCENTS.blue;
  colors.accentDim = mixHex(colors.accent, colors.bg, 0.72);
  // Positive states (calories left, resume, completed sets, goal reached) follow the accent too.
  colors.success = '#34C77B';
  colors.onAccent = '#06121F';
  colors.retro = false;
  colors.radius = 14;
  fonts.body = undefined;
  fonts.bold = undefined;
  fonts.pixel = undefined;
}

/** Settings-row tile color: the ink in the retro look. */
export const tileColor = (c: string) => (colors.retro ? colors.text : c);

/** Colors for settings-row icon tiles. */
export const TILE = {
  green: '#30C25B', red: '#FF453A', pink: '#FF375F', orange: '#FF9F0A', cyan: '#32ADE6',
  indigo: '#5E5CE6', purple: '#BF5AF2', blue: '#0A84FF', gray: '#8E8E93', teal: '#30B0C7',
};

export const spacing = (n: number) => n * 4;
