import React, { useState } from 'react';
import {
  Platform,
  StyleProp,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

interface GlassInputProps extends TextInputProps {
  label?: string;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

export function GlassInput({
  label,
  error,
  containerStyle,
  style,
  ...props
}: GlassInputProps) {
  const [focused, setFocused] = useState(false);
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={theme.colors.textMuted}
        selectionColor={theme.colors.accent}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          styles.input,
          focused && styles.inputFocused,
          error ? styles.inputError : null,
          Platform.OS === 'web' && ({ outlineStyle: 'none', outlineWidth: 0 } as any),
          style,
        ]}
        {...props}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    width: '100%' as const,
    minWidth: 0,
    marginBottom: 18,
  },
  label: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginBottom: theme.spacing.sm,
  },
  input: {
    width: '100%' as const,
    minWidth: 0,
    height: 52,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.inputBg,
    paddingHorizontal: theme.spacing.base,
    color: theme.colors.textPrimary,
    fontSize: Platform.OS === 'web' ? 16 : 15,
    ...theme.typography.body,
  },
  inputFocused: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.cardElevated,
  },
  inputError: {
    borderColor: theme.colors.dangerBorder,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 12,
    marginTop: 6,
    ...theme.typography.caption,
  },
});
