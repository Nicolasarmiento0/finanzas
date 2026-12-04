import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  Text,
  ViewStyle,
} from 'react-native';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

interface TeslaButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function TeslaButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: TeslaButtonProps) {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const variantStyle =
    variant === 'accent'
      ? styles.accent
      : variant === 'secondary'
      ? styles.secondary
      : variant === 'ghost'
      ? styles.ghost
      : styles.primary;

  const textStyle =
    variant === 'accent'
      ? styles.accentText
      : variant === 'secondary'
      ? styles.secondaryText
      : variant === 'ghost'
      ? styles.ghostText
      : styles.primaryText;

  const spinnerColor =
    variant === 'accent'
      ? theme.colors.accentText
      : variant === 'secondary'
      ? theme.colors.textPrimary
      : variant === 'ghost'
      ? theme.colors.accentLink
      : theme.colors.voltText;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        variantStyle,
        (disabled || loading) && styles.disabled,
        pressed && !disabled && !loading && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor} />
      ) : (
        <Text style={[styles.text, textStyle]}>{title}</Text>
      )}
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  base: {
    height: 54,
    borderRadius: theme.radius.pill,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.xl,
  },
  primary: {
    backgroundColor: theme.colors.voltBg,
  },
  accent: {
    backgroundColor: theme.colors.accent,
  },
  secondary: {
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    fontSize: 15,
    ...theme.typography.bodySemiBold,
  },
  primaryText: {
    color: theme.colors.voltText,
  },
  accentText: {
    color: theme.colors.accentText,
  },
  secondaryText: {
    color: theme.colors.textPrimary,
  },
  ghostText: {
    color: theme.colors.accentLink,
  },
});
