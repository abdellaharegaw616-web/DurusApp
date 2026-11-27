/**
 * Durus Design Palette & Theme Definition
 * Forest green: #14532D
 * Warm cream:   #F8F5EC
 * Gold:         #C8A951
 * Dark text:    #1F2937
 * White:        #FFFFFF
 */

export const Palette = {
  forestGreen: '#14532D',
  deepGreen: '#0B381E',
  lightGreen: '#E8F5E9',
  warmCream: '#F8F5EC',
  creamMuted: '#EFECE3',
  gold: '#C8A951',
  goldLight: '#E6D394',
  goldMuted: '#F5EED8',
  darkText: '#1F2937',
  mutedText: '#6B7280',
  white: '#FFFFFF',
  border: '#E5E7EB',
  cardBgLight: '#FFFFFF',
  cardBgDark: '#1E293B',
  badgeSample: '#D97706',
};

const tintColorLight = Palette.forestGreen;
const tintColorDark = Palette.gold;

export default {
  light: {
    text: Palette.darkText,
    textMuted: Palette.mutedText,
    background: Palette.warmCream,
    surface: Palette.white,
    surfaceMuted: Palette.creamMuted,
    tint: tintColorLight,
    tabIconDefault: '#9CA3AF',
    tabIconSelected: tintColorLight,
    border: '#E5E0D0',
    primary: Palette.forestGreen,
    accent: Palette.gold,
    card: Palette.white,
  },
  dark: {
    text: '#F3F4F6',
    textMuted: '#9CA3AF',
    background: '#0F172A',
    surface: '#1E293B',
    surfaceMuted: '#243248',
    tint: tintColorDark,
    tabIconDefault: '#64748B',
    tabIconSelected: tintColorDark,
    border: '#334155',
    primary: Palette.forestGreen,
    accent: Palette.gold,
    card: '#1E293B',
  },
};
