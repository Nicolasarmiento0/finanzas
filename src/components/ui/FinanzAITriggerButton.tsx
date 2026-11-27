import React from 'react';
import { Pressable, Text, View, ViewStyle } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { useFinanzAI } from '@/context/FinanzAIContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

interface FinanzAITriggerButtonProps {
  variant?: 'fab' | 'inline' | 'sidebar';
  style?: ViewStyle;
  label?: string;
  initialQuery?: string;
}

export function FinanzAITriggerButton({
  variant = 'fab',
  style,
  label = 'Preguntar a FinanzAI',
  initialQuery,
}: FinanzAITriggerButtonProps) {
  const { openFinanzAI } = useFinanzAI();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const handlePress = () => {
    openFinanzAI(initialQuery);
  };

  if (variant === 'sidebar') {
    return (
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [
          styles.sidebarButton,
          pressed && styles.buttonPressed,
          style,
        ]}
      >
        <View style={styles.sidebarIconBox}>
          <Sparkles
            size={18}
            color={theme.colors.accentLink}
            strokeWidth={theme.icons.strokeWidth}
          />
        </View>
        <View style={styles.sidebarTextCol}>
          <Text style={styles.sidebarTitle}>FinanzAI</Text>
          <Text style={styles.sidebarSub}>Asistente Cuantitativo</Text>
        </View>
      </Pressable>
    );
  }

  if (variant === 'inline') {
    return (
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [
          styles.inlineButton,
          pressed && styles.buttonPressed,
          style,
        ]}
      >
        <Sparkles
          size={14}
          color={theme.colors.accentLink}
          strokeWidth={theme.icons.strokeWidth}
        />
        <Text style={styles.inlineText}>{label}</Text>
      </Pressable>
    );
  }

  // Variant 'fab' (Floating Action Button para móviles y pantallas táctiles)
  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.fabButton,
        pressed && styles.buttonPressed,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Abrir Asistente Rápido FinanzAI"
    >
      <View style={styles.fabInner}>
        <Sparkles
          size={18}
          color={theme.colors.accentText}
          strokeWidth={theme.icons.strokeWidth}
        />
        <Text style={styles.fabText}>FinanzAI</Text>
      </View>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
  // FAB
  fabButton: {
    position: 'absolute' as const,
    bottom: 84,
    right: 18,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 10,
    ...theme.shadows.floating,
    zIndex: 99,
  },
  fabInner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  fabText: {
    color: theme.colors.accentText,
    fontSize: 13,
    ...theme.typography.bodyBold,
  },
  // Inline
  inlineButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    flexShrink: 0,
  },
  inlineText: {
    color: theme.colors.accentLink,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  // Sidebar
  sidebarButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    marginVertical: theme.spacing.sm,
  },
  sidebarIconBox: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    borderRadius: theme.icons.badgeRadius,
    backgroundColor: theme.colors.accentSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  sidebarTextCol: {
    flex: 1,
  },
  sidebarTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodyBold,
  },
  sidebarSub: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.caption,
  },
});
