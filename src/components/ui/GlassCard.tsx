import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { AppTheme } from '@/theme/tokens';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
}

export function GlassCard({ children, style, intensity = 28 }: GlassCardProps) {
  const { isDesktop } = useResponsive();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.outer, style]}>
      <View style={styles.clip}>
        <BlurView
          intensity={intensity}
          tint={theme.colors.blurTint}
          style={styles.blur}
        >
          <View pointerEvents="none" style={styles.topSpecular} />
          <View style={[styles.inner, !isDesktop && styles.innerMobile]}>
            {children}
          </View>
        </BlurView>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  outer: {
    width: '100%' as const,
    maxWidth: '100%' as const,
    minWidth: 0,
    alignSelf: 'stretch' as const,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.glassFill,
    ...theme.shadows.card,
  },
  clip: {
    width: '100%' as const,
    maxWidth: '100%' as const,
    minWidth: 0,
    alignSelf: 'stretch' as const,
    borderRadius: theme.radius.lg - 1,
    overflow: 'hidden' as const,
    position: 'relative' as const,
  },
  topSpecular: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: theme.colors.topHighlight,
    zIndex: 2,
  },
  blur: {
    width: '100%' as const,
    minWidth: 0,
    alignSelf: 'stretch' as const,
  },
  inner: {
    width: '100%' as const,
    minWidth: 0,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: theme.spacing.base,
  },
  innerMobile: {
    width: '100%' as const,
    minWidth: 0,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
  },
});
