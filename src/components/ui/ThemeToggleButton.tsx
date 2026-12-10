import React from 'react';
import { Pressable, Text, View, ViewStyle } from 'react-native';
import { Moon, Sun } from 'lucide-react-native';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

interface ThemeToggleButtonProps {
  variant?: 'pill' | 'icon' | 'segmented';
  style?: ViewStyle;
}

export function ThemeToggleButton({
  variant = 'pill',
  style,
}: ThemeToggleButtonProps) {
  const { mode, isDark, setMode, toggleTheme, theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (variant === 'segmented') {
    return (
      <View style={[styles.segmentedContainer, style]}>
        <Pressable
          onPress={() => setMode('dark')}
          style={({ pressed }) => [
            styles.segmentedOption,
            isDark && styles.segmentedOptionActive,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityState={{ selected: isDark }}
          accessibilityLabel="Activar modo oscuro"
        >
          <Moon
            size={15}
            color={isDark ? theme.colors.voltText : theme.colors.textSecondary}
            strokeWidth={theme.icons.strokeWidth}
          />
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[
              styles.segmentedText,
              isDark && styles.segmentedTextActive,
            ]}
          >
            Oscuro
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setMode('light')}
          style={({ pressed }) => [
            styles.segmentedOption,
            !isDark && styles.segmentedOptionActive,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityState={{ selected: !isDark }}
          accessibilityLabel="Activar modo claro"
        >
          <Sun
            size={15}
            color={!isDark ? theme.colors.voltText : theme.colors.textSecondary}
            strokeWidth={theme.icons.strokeWidth}
          />
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[
              styles.segmentedText,
              !isDark && styles.segmentedTextActive,
            ]}
          >
            Claro
          </Text>
        </Pressable>
      </View>
    );
  }

  if (variant === 'icon') {
    return (
      <Pressable
        onPress={toggleTheme}
        style={({ pressed }) => [
          styles.iconBtn,
          pressed && styles.pressed,
          style,
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
        }
      >
        {isDark ? (
          <Sun
            size={15}
            color={theme.colors.textSecondary}
            strokeWidth={theme.icons.strokeWidth}
          />
        ) : (
          <Moon
            size={15}
            color={theme.colors.textSecondary}
            strokeWidth={theme.icons.strokeWidth}
          />
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={toggleTheme}
      style={({ pressed }) => [
        styles.pillBtn,
        pressed && styles.pressed,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        mode === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
      }
    >
      {isDark ? (
        <Sun
          size={15}
          color={theme.colors.textSecondary}
          strokeWidth={theme.icons.strokeWidth}
        />
      ) : (
        <Moon
          size={15}
          color={theme.colors.textSecondary}
          strokeWidth={theme.icons.strokeWidth}
        />
      )}
      <Text numberOfLines={1} ellipsizeMode="tail" style={styles.pillText}>
        {isDark ? 'Modo Claro' : 'Modo Oscuro'}
      </Text>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  pillBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    minWidth: 0,
    maxWidth: '100%' as const,
    overflow: 'hidden' as const,
  },
  pillText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    flexShrink: 1,
    minWidth: 0,
    ...theme.typography.bodySemiBold,
  },
  iconBtn: {
    width: 34,
    height: 34,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  segmentedContainer: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    gap: theme.spacing.xs,
    width: '100%' as const,
    maxWidth: '100%' as const,
  },
  segmentedOption: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.sm,
    height: 38,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
  },
  segmentedOptionActive: {
    backgroundColor: theme.colors.voltBg,
  },
  segmentedText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    flexShrink: 1,
    minWidth: 0,
    ...theme.typography.bodySemiBold,
  },
  segmentedTextActive: {
    color: theme.colors.voltText,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }],
  },
});
