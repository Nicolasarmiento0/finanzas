import React, { useId } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

export default function HomeScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <ScreenContainer maxWidth={440}>
      <View style={styles.heroOuter}>
        <View style={styles.heroShell}>
          <View pointerEvents="none" style={styles.topSpecular} />

          <View style={styles.backdropSvgWrap} pointerEvents="none">
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 320"
              preserveAspectRatio="none"
            >
              <Defs>
                <RadialGradient
                  id={`homeCoralGlow-${rawId}`}
                  cx="55%"
                  cy="28%"
                  rx="62%"
                  ry="58%"
                >
                  <Stop
                    offset="0%"
                    stopColor="#FA6B6B"
                    stopOpacity={theme.isDark ? '0.15' : '0.08'}
                  />
                  <Stop
                    offset="55%"
                    stopColor="#FA6B6B"
                    stopOpacity={theme.isDark ? '0.05' : '0.02'}
                  />
                  <Stop
                    offset="100%"
                    stopColor={theme.colors.card}
                    stopOpacity="0"
                  />
                </RadialGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="400"
                height="320"
                fill={`url(#homeCoralGlow-${rawId})`}
              />
            </Svg>
          </View>

          <View style={styles.topBar}>
            <View style={styles.badge}>
              <View style={styles.coralDot} />
              <Text style={styles.badgeText}>PERSONAL FINANCE</Text>
            </View>
            <ThemeToggleButton variant="icon" />
          </View>

          <View style={styles.logoWrap}>
            <BrandLogo size={68} framed />
          </View>

          <Text style={styles.title}>FinanzApp</Text>
          <Text style={styles.subtitle}>
            Claridad y control absoluto sobre tus finanzas personales.
          </Text>

          <View style={styles.divider} />

          <TeslaButton
            title="Comenzar"
            onPress={() => router.push('/(auth)/login')}
            style={styles.button}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: AppTheme) => ({
  heroOuter: {
    width: '100%' as const,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    ...theme.shadows.card,
  },
  heroShell: {
    width: '100%' as const,
    position: 'relative' as const,
    overflow: 'hidden' as const,
    borderRadius: theme.radius.xl - 1,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xl,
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
  backdropSvgWrap: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: theme.spacing.xl,
  },
  badge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  coralDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.accent,
  },
  badgeText: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  logoWrap: {
    alignItems: 'center' as const,
    marginBottom: theme.spacing.base,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 40,
    ...theme.typography.docTitle,
    textAlign: 'center' as const,
    marginBottom: theme.spacing.md,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    ...theme.typography.body,
    textAlign: 'center' as const,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: theme.spacing.xl,
  },
  button: {
    width: '100%' as const,
  },
});
