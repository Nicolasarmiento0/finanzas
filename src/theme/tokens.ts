import { Platform, ViewStyle } from 'react-native';

export type ThemeMode = 'dark' | 'light';

export const darkColors = {
  // Fondos y superficies
  canvas: '#0A0B0D',
  shell: '#101216',
  cardMuted: '#101216',
  card: '#14161A',
  cardElevated: '#1C1F25',
  surfaceTonal: '#181B21',
  inputBg: '#0E1014',
  glassFill: 'rgba(20, 22, 26, 0.84)',
  glassBorder: 'rgba(255, 255, 255, 0.08)',
  glassBorderStrong: 'rgba(255, 255, 255, 0.15)',
  topHighlight: 'rgba(255, 255, 255, 0.11)',
  divider: 'rgba(255, 255, 255, 0.07)',
  pillBg: 'rgba(255, 255, 255, 0.06)',
  pillHover: 'rgba(255, 255, 255, 0.10)',

  // Texto
  textPrimary: '#F5F7FA',
  textSecondary: '#949AA6',
  textMuted: '#606673',
  textInverse: '#0A0B0D',

  // Acentos y estados
  accent: '#FA6B6B',
  accentText: '#FFFFFF',
  accentLink: '#FA6B6B',
  accentSoft: 'rgba(250, 107, 107, 0.14)',
  accentBorder: 'rgba(250, 107, 107, 0.30)',

  voltBg: '#F5F7FA',
  voltText: '#0A0B0D',

  success: '#3FB984',
  successSoft: 'rgba(63, 185, 132, 0.14)',
  successBorder: 'rgba(63, 185, 132, 0.30)',

  warning: '#D4A054',
  warningSoft: 'rgba(212, 160, 84, 0.14)',
  warningBorder: 'rgba(212, 160, 84, 0.30)',

  danger: '#FA6B6B',
  dangerSoft: 'rgba(250, 107, 107, 0.14)',
  dangerBorder: 'rgba(250, 107, 107, 0.30)',

  // Utilidades de plataforma / overlays
  overlayBackdrop: 'rgba(0, 0, 0, 0.72)',
  blurTint: 'dark' as const,
} as const;

export const lightColors: {
  [K in keyof typeof darkColors]: K extends 'blurTint' ? 'light' : string;
} = {
  // Fondos y superficies
  canvas: '#F5F5F7',
  shell: '#FFFFFF',
  cardMuted: '#EFEFF3',
  card: '#FFFFFF',
  cardElevated: '#FAFAFC',
  surfaceTonal: '#EFEFF4',
  inputBg: '#F7F8FA',
  glassFill: 'rgba(255, 255, 255, 0.85)',
  glassBorder: 'rgba(15, 17, 21, 0.08)',
  glassBorderStrong: 'rgba(15, 17, 21, 0.15)',
  topHighlight: 'rgba(255, 255, 255, 0.98)',
  divider: 'rgba(15, 17, 21, 0.07)',
  pillBg: 'rgba(15, 17, 21, 0.05)',
  pillHover: 'rgba(15, 17, 21, 0.08)',

  // Texto
  textPrimary: '#111318',
  textSecondary: '#616773',
  textMuted: '#989EA9',
  textInverse: '#FFFFFF',

  // Acentos y estados
  accent: '#FA6B6B',
  accentText: '#FFFFFF',
  accentLink: '#DF4F4F',
  accentSoft: 'rgba(250, 107, 107, 0.12)',
  accentBorder: 'rgba(250, 107, 107, 0.28)',

  voltBg: '#111318',
  voltText: '#FFFFFF',

  success: '#15803D',
  successSoft: '#F0FDF4',
  successBorder: 'rgba(21, 128, 61, 0.28)',

  warning: '#B45309',
  warningSoft: '#FFFBEB',
  warningBorder: 'rgba(180, 83, 9, 0.28)',

  danger: '#DF4F4F',
  dangerSoft: 'rgba(250, 107, 107, 0.12)',
  dangerBorder: 'rgba(223, 79, 79, 0.28)',

  // Utilidades de plataforma / overlays
  overlayBackdrop: 'rgba(15, 17, 21, 0.45)',
  blurTint: 'light' as const,
};

export type ThemeColors = {
  [K in keyof typeof lightColors]: K extends 'blurTint'
    ? 'dark' | 'light'
    : string;
};

export const radius = {
  xs: 8,
  squircle: 12,
  sm: 12,
  md: 16,
  lg: 22,
  bento: 22,
  xl: 28,
  pill: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 28,
  xxl: 40,
} as const;

export const iconTokens = {
  size: 20,
  strokeWidth: 1.75,
  badgeSize: 38,
  badgeRadius: 12,
} as const;

const createShadow = (
  webShadow: string,
  offsetY: number,
  opacity: number,
  shadowRadius: number,
  elevation: number
): ViewStyle =>
  Platform.select<ViewStyle>({
    web: { boxShadow: webShadow } as ViewStyle,
    default: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: offsetY },
      shadowOpacity: opacity,
      shadowRadius,
      elevation,
    },
  }) ?? {};

export const shadows = {
  card: createShadow('0 6px 14px rgba(0,0,0,0.08)', 6, 0.08, 14, 3),
  floating: createShadow('0 12px 24px rgba(0,0,0,0.16)', 12, 0.16, 24, 8),
  modal: createShadow('0 -8px 28px rgba(0,0,0,0.22)', -8, 0.22, 28, 14),
} as const;

export const fonts = {
  displayMedium: 'PlusJakartaSans_500Medium',
  displaySemiBold: 'PlusJakartaSans_600SemiBold',
  displayBold: 'PlusJakartaSans_700Bold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const typography = {
  screenTitle: {
    fontFamily: fonts.displaySemiBold,
    letterSpacing: -0.45,
  },
  docTitle: {
    fontFamily: fonts.displayBold,
    letterSpacing: -0.5,
  },
  kpi: {
    fontFamily: fonts.displayBold,
    letterSpacing: -0.55,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
  cardTitle: {
    fontFamily: fonts.displaySemiBold,
    letterSpacing: -0.28,
  },
  sectionTitle: {
    fontFamily: fonts.displaySemiBold,
    letterSpacing: -0.25,
  },
  eyebrow: {
    fontFamily: fonts.displayMedium,
    fontSize: 10,
    letterSpacing: 1.15,
    textTransform: 'uppercase' as const,
  },
  body: {
    fontFamily: fonts.bodyRegular,
    letterSpacing: -0.15,
  },
  bodyMedium: {
    fontFamily: fonts.bodyMedium,
    letterSpacing: -0.16,
  },
  bodySemiBold: {
    fontFamily: fonts.bodySemiBold,
    letterSpacing: -0.18,
  },
  bodyBold: {
    fontFamily: fonts.bodyBold,
    letterSpacing: -0.18,
  },
  caption: {
    fontFamily: fonts.bodyRegular,
    letterSpacing: -0.05,
  },
  tabular: {
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
} as const;

export interface AppTheme {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  radius: typeof radius;
  spacing: typeof spacing;
  shadows: typeof shadows;
  fonts: typeof fonts;
  typography: typeof typography;
  icons: typeof iconTokens;
}

export function getTheme(mode: ThemeMode = 'dark'): AppTheme {
  const isDark = mode === 'dark';
  return {
    mode,
    isDark,
    colors: isDark ? darkColors : lightColors,
    radius,
    spacing,
    shadows,
    fonts,
    typography,
    icons: iconTokens,
  };
}

export const themes: Record<ThemeMode, AppTheme> = {
  dark: getTheme('dark'),
  light: getTheme('light'),
};

// Alias de compatibilidad para módulos en transición (siempre preferir useTheme())
export const colors = darkColors;
