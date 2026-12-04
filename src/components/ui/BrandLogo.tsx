import React from 'react';
import { Image, StyleProp, View, ViewStyle } from 'react-native';

const LOGO_SOURCE = require('../../../assets/logo-finanzas.png');

export interface BrandLogoProps {
  size?: number;
  /** @deprecated El logotipo siempre se renderiza en PNG puro sin recuadro */
  framed?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function BrandLogo({ size = 32, style }: BrandLogoProps) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Image
        source={LOGO_SOURCE}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityLabel="FinanzApp"
      />
    </View>
  );
}
