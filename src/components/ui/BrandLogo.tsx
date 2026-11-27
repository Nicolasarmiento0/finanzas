import React from 'react';
import { Image, StyleProp, View, ViewStyle } from 'react-native';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

const LOGO_SOURCE = require('../../../assets/logo-finanzas.png');

export interface BrandLogoProps {
  size?: number;
  framed?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function BrandLogo({ size = 32, framed = false, style }: BrandLogoProps) {
  useTheme();
  const styles = useThemedStyles(createStyles);

  if (framed) {
    const cornerRadius = Math.round(size * 0.28);
    const innerSize = Math.round(size * 0.74);

    return (
      <View
        style={[
          styles.framedWrap,
          {
            width: size,
            height: size,
            borderRadius: cornerRadius,
          },
          style,
        ]}
      >
        <Image
          source={LOGO_SOURCE}
          style={{ width: innerSize, height: innerSize }}
          resizeMode="contain"
          accessibilityLabel="FinanzApp"
        />
      </View>
    );
  }

  return (
    <View style={[styles.unframedWrap, { width: size, height: size }, style]}>
      <Image
        source={LOGO_SOURCE}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityLabel="FinanzApp"
      />
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  framedWrap: {
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...theme.shadows.card,
  },
  unframedWrap: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
