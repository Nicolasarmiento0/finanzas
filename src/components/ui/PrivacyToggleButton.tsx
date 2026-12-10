import React from 'react';
import { Pressable, Text, View, ViewStyle } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

interface PrivacyToggleButtonProps {
  /**
   * 'pill': Botón con icono + texto ("Ocultar" / "Privado") + indicador luminoso.
   * 'icon': Botón compacto solo con el icono (para cabeceras estrechas o móviles).
   */
  variant?: 'pill' | 'icon';
  style?: ViewStyle;
}

export function PrivacyToggleButton({
  variant = 'pill',
  style,
}: PrivacyToggleButtonProps) {
  const { isPrivacyEnabled, togglePrivacy } = usePrivacy();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (variant === 'icon') {
    return (
      <Pressable
        onPress={togglePrivacy}
        style={({ pressed }) => [
          styles.iconBtn,
          isPrivacyEnabled && styles.iconBtnActive,
          pressed && styles.btnPressed,
          style,
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          isPrivacyEnabled
            ? 'Modo Privado activado. Presiona para mostrar montos en pantalla'
            : 'Modo Privado desactivado. Presiona para ocultar montos y activar Camouflage'
        }
      >
        {isPrivacyEnabled ? (
          <EyeOff
            size={15}
            color={theme.colors.accentLink}
            strokeWidth={theme.icons.strokeWidth}
          />
        ) : (
          <Eye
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
      onPress={togglePrivacy}
      style={({ pressed }) => [
        styles.pillBtn,
        isPrivacyEnabled && styles.pillBtnActive,
        pressed && styles.btnPressed,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        isPrivacyEnabled
          ? 'Modo Privado activado. Presiona para mostrar montos'
          : 'Modo Privado desactivado. Presiona para ocultar montos'
      }
    >
      <View style={styles.iconWrap}>
        {isPrivacyEnabled ? (
          <EyeOff
            size={14}
            color={theme.colors.accentLink}
            strokeWidth={theme.icons.strokeWidth}
          />
        ) : (
          <Eye
            size={14}
            color={theme.colors.textSecondary}
            strokeWidth={theme.icons.strokeWidth}
          />
        )}
      </View>
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        style={[styles.pillText, isPrivacyEnabled && styles.pillTextActive]}
      >
        {isPrivacyEnabled ? 'Privado' : 'Ocultar'}
      </Text>
      {isPrivacyEnabled ? <View style={styles.activeDot} /> : null}
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  pillBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    minWidth: 0,
    maxWidth: '100%' as const,
    overflow: 'hidden' as const,
    flexShrink: 0,
  },
  pillBtnActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentBorder,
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
  iconBtnActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentBorder,
  },
  btnPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  iconWrap: {
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  pillText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    flexShrink: 1,
    minWidth: 0,
    ...theme.typography.bodySemiBold,
  },
  pillTextActive: {
    color: theme.colors.accentLink,
    ...theme.typography.bodyBold,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.accent,
  },
});
