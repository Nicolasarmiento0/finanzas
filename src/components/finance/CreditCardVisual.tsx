import React from 'react';
import { Image, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useThemedStyles } from '@/context/ThemeContext';
import { CardBrand } from '@/lib/api';
import { AppTheme } from '@/theme/tokens';

// Imágenes oficiales de tarjetas subidas por el usuario
const SANTANDER_CARD_IMAGE = require('../../../assets/cards/santander-worldmember.jpg');
const CMR_FALABELLA_IMAGE = require('../../../assets/cards/cmr-falabella.png');
const MERCADOPAGO_CARD_IMAGE = require('../../../assets/cards/mercadopago.png');

export interface CardDesignOption {
  id: CardBrand;
  label: string;
  subtitle: string;
  suggestedName: string;
  accentColor: string;
}

export const CARD_DESIGN_OPTIONS: CardDesignOption[] = [
  {
    id: 'santander',
    label: 'Santander',
    subtitle: 'WorldMember LATAM Pass',
    suggestedName: 'Tarjeta Santander',
    accentColor: '#FA6B6B',
  },
  {
    id: 'falabella',
    label: 'CMR Falabella',
    subtitle: 'Banco Falabella Mastercard',
    suggestedName: 'CMR Falabella',
    accentColor: '#3FB984',
  },
  {
    id: 'mercadopago',
    label: 'Mercado Pago',
    subtitle: 'Mastercard Mercado Pago',
    suggestedName: 'Tarjeta Mercado Pago',
    accentColor: '#009EE3',
  },
  {
    id: 'other',
    label: 'Otra Tarjeta',
    subtitle: 'Diseño Titanium Minimalista',
    suggestedName: 'Tarjeta de Crédito',
    accentColor: '#949AA6',
  },
];

/**
 * Detecta el diseño de la tarjeta:
 * 1. Si tiene `card_brand` guardado en la base de datos, usa ese valor.
 * 2. Si no lo tiene (tarjetas ya creadas antes), lo infiere por el nombre ("Santander", "CMR", "Falabella", "Mercado Pago").
 */
export function resolveCardBrand(card: {
  name?: string;
  card_brand?: CardBrand | null;
}): CardBrand {
  if (
    card.card_brand === 'santander' ||
    card.card_brand === 'falabella' ||
    card.card_brand === 'mercadopago' ||
    card.card_brand === 'other'
  ) {
    return card.card_brand;
  }

  const lower = (card.name || '').toLowerCase();
  if (
    lower.includes('santander') ||
    lower.includes('worldmember') ||
    lower.includes('latam')
  ) {
    return 'santander';
  }
  if (lower.includes('falabella') || lower.includes('cmr')) {
    return 'falabella';
  }
  if (
    lower.includes('mercado pago') ||
    lower.includes('mercadopago') ||
    /\bmp\b/.test(lower)
  ) {
    return 'mercadopago';
  }
  return 'other';
}

interface CreditCardVisualProps {
  brand: CardBrand;
  cardName?: string;
  compact?: boolean;
}

export function CreditCardVisual({
  brand,
  cardName,
  compact = false,
}: CreditCardVisualProps) {
  const styles = useThemedStyles(createStyles);
  const borderRadius = compact ? 10 : 18;

  if (brand === 'santander') {
    return (
      <View
        style={[
          styles.cardFrame,
          { borderRadius },
          compact && styles.cardFrameCompact,
        ]}
      >
        <Image
          source={SANTANDER_CARD_IMAGE}
          style={[styles.cardImage, { borderRadius }]}
          resizeMode="cover"
        />
        {!compact && cardName ? (
          <View style={styles.santanderBadgeWrap}>
            <Text numberOfLines={1} style={styles.santanderBadgeText}>
              {cardName}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  if (brand === 'falabella') {
    return (
      <View
        style={[
          styles.cardFrame,
          styles.cmrCardFrame,
          { borderRadius },
          compact && styles.cardFrameCompact,
        ]}
      >
        <Image
          source={CMR_FALABELLA_IMAGE}
          style={[styles.cardImage, { borderRadius }]}
          resizeMode="cover"
        />
        {!compact && cardName ? (
          <View style={styles.santanderBadgeWrap}>
            <Text numberOfLines={1} style={styles.santanderBadgeText}>
              {cardName}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  if (brand === 'mercadopago') {
    return (
      <View
        style={[
          styles.cardFrame,
          styles.mpCardFrame,
          { borderRadius },
          compact && styles.cardFrameCompact,
        ]}
      >
        <Image
          source={MERCADOPAGO_CARD_IMAGE}
          style={[styles.cardImage, { borderRadius }]}
          resizeMode="cover"
        />
        {!compact && cardName ? (
          <View style={styles.santanderBadgeWrap}>
            <Text numberOfLines={1} style={styles.santanderBadgeText}>
              {cardName}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  // Diseño por Default ("Otra"): Titanium Monochrome + Coral Red accent
  return (
    <View
      style={[
        styles.cardFrame,
        styles.cardFrameDefaultBorder,
        { borderRadius },
        compact && styles.cardFrameCompact,
      ]}
    >
      <Svg
        viewBox="0 0 380 240"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        style={styles.cardSvg}
      >
        <Defs>
          <LinearGradient id="defaultDarkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#262932" />
            <Stop offset="50%" stopColor="#14161A" />
            <Stop offset="100%" stopColor="#0A0B0D" />
          </LinearGradient>

          <LinearGradient id="defaultGlassGlow" x1="0%" y1="0%" x2="100%" y2="80%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.12" />
            <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.02" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>

          <LinearGradient id="defaultChipGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#E4E4E7" />
            <Stop offset="50%" stopColor="#949AA6" />
            <Stop offset="100%" stopColor="#D4D4D8" />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width="380" height="240" rx="18" fill="url(#defaultDarkGrad)" />
        <Path d="M0 0 L250 0 L140 240 L0 240 Z" fill="url(#defaultGlassGlow)" />

        <Circle
          cx="340"
          cy="30"
          r="110"
          stroke="#FFFFFF"
          strokeOpacity="0.06"
          strokeWidth="1"
          fill="none"
        />
        <Circle
          cx="340"
          cy="30"
          r="75"
          stroke="#FA6B6B"
          strokeOpacity="0.18"
          strokeWidth="1"
          fill="none"
        />

        <SvgText
          x="32"
          y="40"
          fill="#949AA6"
          fontSize="10"
          fontWeight="600"
          letterSpacing="2"
        >
          FINANZAPP · TITANIUM
        </SvgText>

        {/* Chip EMV */}
        <G transform="translate(32, 68)">
          <Rect
            x="0"
            y="0"
            width="48"
            height="36"
            rx="6"
            fill="url(#defaultChipGrad)"
            stroke="#606673"
            strokeWidth="1"
          />
          <Path
            d="M0 12 H16 M32 12 H48 M0 24 H16 M32 24 H48 M24 0 V36"
            stroke="#52525B"
            strokeWidth="1"
            fill="none"
          />
        </G>

        {/* Contactless */}
        <G
          transform="translate(94, 74)"
          stroke="#949AA6"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        >
          <Path d="M 0 6 A 8 8 0 0 1 0 16" />
          <Path d="M 5 3 A 13 13 0 0 1 5 19" />
          <Path d="M 10 0 A 18 18 0 0 1 10 22" />
        </G>

        {/* Nombre de la tarjeta */}
        <SvgText
          x="32"
          y="162"
          fill="#F5F7FA"
          fontSize="19"
          fontWeight="700"
          letterSpacing="-0.3"
        >
          {(cardName || 'Tarjeta de Crédito').slice(0, 24)}
        </SvgText>

        <SvgText
          x="32"
          y="184"
          fill="#949AA6"
          fontSize="11"
          fontWeight="600"
          letterSpacing="2.2"
        >
          ••••  ••••  ••••  CLP
        </SvgText>

        {/* Círculos entrelazados Titanium + Coral */}
        <G transform="translate(292, 166)">
          <Circle cx="18" cy="18" r="18" fill="#FA6B6B" fillOpacity="0.65" />
          <Circle cx="38" cy="18" r="18" fill="#F5F7FA" fillOpacity="0.55" />
        </G>
      </Svg>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  cardFrame: {
    width: '100%' as const,
    aspectRatio: 1.586,
    overflow: 'hidden' as const,
    position: 'relative' as const,
    backgroundColor: '#0A0B0D',
  },
  cardFrameCompact: {
    aspectRatio: 1.586,
  },
  cmrCardFrame: {
    backgroundColor: '#3DAE2B',
  },
  mpCardFrame: {
    backgroundColor: '#1B1E24',
  },
  cardFrameDefaultBorder: {
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
  },
  cardImage: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    width: '100%' as const,
    height: '100%' as const,
  },
  cardSvg: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    width: '100%' as const,
    height: '100%' as const,
  },
  santanderBadgeWrap: {
    position: 'absolute' as const,
    bottom: 12,
    left: 14,
    maxWidth: '62%' as const,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 11, 13, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  santanderBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    ...theme.typography.bodyBold,
  },
});
