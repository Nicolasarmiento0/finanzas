import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

interface TeslaButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost';
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function TeslaButton({
  title,
  onPress,
  variant = 'primary',
  leftIcon,
  rightIcon,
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
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.base,
        variantStyle,
        Platform.OS === 'web'
          ? ({ cursor: disabled || loading ? 'not-allowed' : 'pointer' } as ViewStyle)
          : null,
        (disabled || loading) && styles.disabled,
        pressed && !disabled && !loading && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor} />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon ? <View style={styles.iconWrap}>{leftIcon}</View> : null}
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[styles.text, textStyle]}
          >
            {title}
          </Text>
          {rightIcon ? <View style={styles.iconWrap}>{rightIcon}</View> : null}
        </View>
      )}
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  base: {
    height: 54,
    minWidth: 0,
    maxWidth: '100%' as const,
    overflow: 'hidden' as const,
    borderRadius: theme.radius.pill,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: Platform.OS === 'web' ? theme.spacing.lg : theme.spacing.xl,
  },
  contentRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    maxWidth: '100%' as const,
    minWidth: 0,
    gap: 8,
  },
  iconWrap: {
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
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
    flexShrink: 1,
    minWidth: 0,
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
