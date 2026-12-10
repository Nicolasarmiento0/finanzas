import React, { useId } from 'react';
import {
  Pressable,
  StyleProp,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react-native';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { AppTheme } from '@/theme/tokens';

// ============================================================================
// ICONOS VECTORIALES FINTECH A MEDIDA (ESTILO DUOTONO / SQUIRCLE FINO)
// ============================================================================

interface FintechIconProps {
  active?: boolean;
  size?: number;
  color?: string;
}

function useIconPalette(active = false, explicitColor?: string) {
  const { theme } = useTheme();
  const stroke =
    explicitColor ??
    (active ? theme.colors.voltText : theme.colors.textPrimary);
  const fill = active
    ? theme.isDark
      ? 'rgba(10, 11, 13, 0.14)'
      : 'rgba(255, 255, 255, 0.22)'
    : theme.colors.pillHover;
  return { stroke, fill };
}

/** Icono "+" de trazo geométrico fino */
export function FintechAddIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Circle cx="10" cy="10" r="7.5" fill={fill} />
      <Line
        x1="10"
        y1="5.2"
        x2="10"
        y2="14.8"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <Line
        x1="5.2"
        y1="10"
        x2="14.8"
        y2="10"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Icono de Banderín / Meta */
export function FintechGoalsIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M5.5 4.2H14.8L12.7 7.6L14.8 11H5.5V4.2Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line
        x1="5.5"
        y1="3.6"
        x2="5.5"
        y2="16.4"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Icono Squircle con Barras de Analítica */
export function FintechAnalyticsIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect
        x="3.2"
        y="3.2"
        width="13.6"
        height="13.6"
        rx="4.2"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
      />
      <Line
        x1="7.2"
        y1="12.8"
        x2="7.2"
        y2="9.6"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <Line
        x1="10"
        y1="12.8"
        x2="10"
        y2="7.2"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <Line
        x1="12.8"
        y1="12.8"
        x2="12.8"
        y2="10.6"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Icono Destello IA / Consejos / Optimización */
export function FintechSparklesIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M9.5 3.2L11.1 7.6L15.5 9.2L11.1 10.8L9.5 15.2L7.9 10.8L3.5 9.2L7.9 7.6L9.5 3.2Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <Path
        d="M15.4 13.2L16.1 15L17.9 15.7L16.1 16.4L15.4 18.2L14.7 16.4L12.9 15.7L14.7 15L15.4 13.2Z"
        fill={stroke}
      />
    </Svg>
  );
}

/** Icono Reporte / Exportar Hoja Financiera */
export function FintechExportIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect
        x="3.2"
        y="3.2"
        width="13.6"
        height="13.6"
        rx="4.2"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
      />
      <Path
        d="M10 6.5V11.8M10 11.8L7.6 9.5M10 11.8L12.4 9.5"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line
        x1="6.8"
        y1="13.8"
        x2="13.2"
        y2="13.8"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Icono Perfil / Cuenta en Squircle Duotono */
export function FintechProfileIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect
        x="3.2"
        y="3.2"
        width="13.6"
        height="13.6"
        rx="4.5"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
      />
      <Circle
        cx="10"
        cy="8.2"
        r="2.2"
        stroke={stroke}
        strokeWidth="1.75"
      />
      <Path
        d="M6.3 14.3C6.9 12.6 8.3 11.8 10 11.8C11.7 11.8 13.1 12.6 13.7 14.3"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Icono Billetera / Cuentas en Duotono */
export function FintechWalletIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect
        x="3"
        y="4.8"
        width="14"
        height="11"
        rx="3.2"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
      />
      <Path
        d="M12.5 8.8H17V11.8H12.5C11.67 11.8 11 11.13 11 10.3C11 9.47 11.67 8.8 12.5 8.8Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
      />
      <Circle cx="13.2" cy="10.3" r="0.85" fill={stroke} />
    </Svg>
  );
}

/** Icono Check / Completado / Guardar en Squircle */
export function FintechCheckIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect
        x="3.2"
        y="3.2"
        width="13.6"
        height="13.6"
        rx="4.2"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
      />
      <Path
        d="M7.2 10.2L9.2 12.2L13.1 8"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Icono Copiar ID / Vincular en Squircle */
export function FintechCopyIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect
        x="6.8"
        y="6.8"
        width="9.4"
        height="9.4"
        rx="2.8"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
      />
      <Path
        d="M13.2 6.8V5.6C13.2 4.38 12.22 3.4 11 3.4H5.6C4.38 3.4 3.4 4.38 3.4 5.6V11C3.4 12.22 4.38 13.2 5.6 13.2H6.8"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Icono Salir / Cerrar Sesión en Squircle */
export function FintechLogoutIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M11 4H6.5C5.12 4 4 5.12 4 6.5V13.5C4 14.88 5.12 16 6.5 16H11"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <Circle cx="11.5" cy="10" r="4.5" fill={fill} />
      <Path
        d="M8.5 10H15.8M15.8 10L13.3 7.6M15.8 10L13.3 12.4"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Icono Bolsa / Carrito de Compras Futuras */
export function FintechCartIcon({
  active = false,
  size = 20,
  color,
}: FintechIconProps) {
  const { stroke, fill } = useIconPalette(active, color);
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M4.6 7.2H15.4L14.5 15.2C14.38 16.22 13.52 17 12.5 17H7.5C6.48 17 5.62 16.22 5.5 15.2L4.6 7.2Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <Path
        d="M7.6 7.2V5.8C7.6 4.47 8.67 3.4 10 3.4C11.33 3.4 12.4 4.47 12.4 5.8V7.2"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </Svg>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL AMBIENT HERO CARD
// ============================================================================

export interface AmbientHeroAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
}

export interface AmbientHeroCardProps {
  capsuleLabel: string;
  capsuleIcon: React.ReactNode;
  bareCapsuleIcon?: boolean;
  onPressCapsule?: () => void;
  onPrevPeriod?: () => void;
  onNextPeriod?: () => void;
  flameCount?: number | string;
  flameAlert?: boolean;
  onPressFlame?: () => void;
  ringPercent: number;
  ringAlert?: boolean;
  eyebrowLabel: string;
  badgeText?: string;
  badgeArrow?: string;
  badgeNegative?: boolean;
  heroValue: string;
  subtitle: string;
  actions: AmbientHeroAction[];
  onPressOrb?: () => void;
  footerContent?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function AmbientHeroCard({
  capsuleLabel,
  capsuleIcon,
  bareCapsuleIcon = false,
  onPressCapsule,
  onPrevPeriod,
  onNextPeriod,
  flameCount = 0,
  flameAlert = false,
  onPressFlame,
  ringPercent,
  ringAlert = false,
  eyebrowLabel,
  badgeText,
  badgeArrow = '↑',
  badgeNegative = false,
  heroValue,
  subtitle,
  actions,
  footerContent,
  style,
}: AmbientHeroCardProps) {
  const { isDesktop } = useResponsive();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clampedPercent = Math.max(0, Math.min(100, Math.round(ringPercent || 0)));

  return (
    <View style={[styles.heroAmbientOuter, style]}>
      <View style={styles.heroAmbientShell}>
        <View pointerEvents="none" style={styles.topSpecular} />

        {/* Halo Ambiental Titanium + Coral Red sutil */}
        <View style={styles.heroBackdropSvgWrap} pointerEvents="none">
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 400 320"
            preserveAspectRatio="none"
          >
            <Defs>
              <RadialGradient
                id={`heroCoralGlow-${rawId}`}
                cx="55%"
                cy="34%"
                rx="60%"
                ry="54%"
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
              <RadialGradient
                id={`heroTitaniumGlow-${rawId}`}
                cx="18%"
                cy="18%"
                rx="48%"
                ry="45%"
              >
                <Stop
                  offset="0%"
                  stopColor={theme.isDark ? '#FFFFFF' : '#111318'}
                  stopOpacity={theme.isDark ? '0.06' : '0.03'}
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
              fill={`url(#heroCoralGlow-${rawId})`}
            />
            <Rect
              x="0"
              y="0"
              width="400"
              height="320"
              fill={`url(#heroTitaniumGlow-${rawId})`}
            />
          </Svg>
        </View>

        {/* Barra Superior: Píldora de Identidad (con selector < Mes > integrado) + Burbuja + Anillo */}
        <View style={styles.heroTopPillRow}>
          <View style={styles.personalCapsulePill}>
            {onPrevPeriod ? (
              <Pressable
                onPress={onPrevPeriod}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.capsuleNavMiniBtn,
                  pressed && styles.pressed,
                ]}
              >
                <ChevronLeft
                  size={14}
                  color={theme.colors.textSecondary}
                  strokeWidth={theme.icons.strokeWidth}
                />
              </Pressable>
            ) : bareCapsuleIcon ? (
              <View style={styles.bareCapsuleIconWrap}>{capsuleIcon}</View>
            ) : (
              <View style={styles.personalAvatarCircle}>{capsuleIcon}</View>
            )}

            <Pressable
              onPress={onPressCapsule}
              disabled={!onPressCapsule}
              style={({ pressed }) => [
                styles.capsuleCenterPress,
                pressed && onPressCapsule ? styles.pressed : null,
              ]}
            >
              {onPrevPeriod ? (
                bareCapsuleIcon ? (
                  <View style={styles.bareCapsuleIconWrap}>{capsuleIcon}</View>
                ) : (
                  <View style={styles.personalAvatarCircleSmall}>
                    {capsuleIcon}
                  </View>
                )
              ) : null}
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={styles.personalCapsuleText}
              >
                {capsuleLabel}
              </Text>
            </Pressable>

            {onNextPeriod ? (
              <Pressable
                onPress={onNextPeriod}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.capsuleNavMiniBtn,
                  pressed && styles.pressed,
                ]}
              >
                <ChevronRight
                  size={14}
                  color={theme.colors.textSecondary}
                  strokeWidth={theme.icons.strokeWidth}
                />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.heroRightBadgesRow}>
            <Pressable
              onPress={onPressFlame}
              disabled={!onPressFlame}
              style={({ pressed }) => [
                styles.heroStatBubble,
                flameAlert && styles.heroStatBubbleAlert,
                pressed && onPressFlame ? styles.pressed : null,
              ]}
            >
              <Flame
                size={14}
                color={
                  flameAlert ? theme.colors.accent : theme.colors.warning
                }
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.heroStatBubbleText}>{flameCount}</Text>
            </Pressable>

            <View style={styles.heroRingBadge}>
              <Svg width={36} height={36} viewBox="0 0 36 36">
                <Circle
                  cx="18"
                  cy="18"
                  r="14"
                  stroke={theme.colors.divider}
                  strokeWidth="2.5"
                  fill="none"
                />
                <Circle
                  cx="18"
                  cy="18"
                  r="14"
                  stroke={
                    ringAlert ? theme.colors.danger : theme.colors.accent
                  }
                  strokeWidth="2.5"
                  strokeDasharray={`${Math.round((clampedPercent / 100) * 88)} 88`}
                  strokeLinecap="round"
                  fill="none"
                  rotation="-90"
                  origin="18, 18"
                />
              </Svg>
              <Text style={styles.heroRingBadgeText}>{clampedPercent}%</Text>
            </View>
          </View>
        </View>

        {/* Bloque Central: Eyebrow + Badge + Monto Gigante + Subtítulo */}
        <View style={styles.heroBalanceCenterBox}>
          <View style={styles.heroEyebrowRow}>
            <Text style={styles.heroEyebrowLabel}>{eyebrowLabel}</Text>
            {badgeText ? (
              <View
                style={[
                  styles.heroPositiveBadge,
                  badgeNegative && styles.heroNegativeBadge,
                ]}
              >
                <Text
                  style={[
                    styles.heroPositiveArrow,
                    badgeNegative && styles.heroNegativeText,
                  ]}
                >
                  {badgeArrow}
                </Text>
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={[
                    styles.heroPositiveText,
                    badgeNegative && styles.heroNegativeText,
                  ]}
                >
                  {badgeText}
                </Text>
              </View>
            ) : null}
          </View>

          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              styles.heroGiantBalance,
              !isDesktop && styles.heroGiantBalanceMobile,
            ]}
          >
            {heroValue}
          </Text>

          <Text style={styles.heroSubHint}>{subtitle}</Text>
        </View>

        {/* Fila Inferior: Circunferencias 52x52 de Acción Rápida */}
        <View style={styles.heroActionRow}>
          <View style={styles.heroCircleActionsGroup}>
            {actions.map((action) => (
              <Pressable
                key={action.id}
                onPress={action.onPress}
                disabled={action.disabled}
                style={({ pressed }) => [
                  styles.heroCircleActionBtn,
                  action.active && styles.heroCircleActionBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                {action.icon}
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={[
                    styles.heroCircleActionLabel,
                    action.active && styles.heroCircleActionLabelActive,
                  ]}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {footerContent ? (
          <View style={styles.footerSlotWrap}>{footerContent}</View>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  heroAmbientOuter: {
    width: '100%' as const,
    maxWidth: '100%' as const,
    minWidth: 0,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    ...theme.shadows.card,
  },
  heroAmbientShell: {
    width: '100%' as const,
    maxWidth: '100%' as const,
    minWidth: 0,
    position: 'relative' as const,
    overflow: 'hidden' as const,
    borderRadius: theme.radius.xl - 1,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
    justifyContent: 'space-between' as const,
    gap: 18,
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
  heroBackdropSvgWrap: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroTopPillRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
    minWidth: 0,
  },
  personalCapsulePill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingLeft: 6,
    paddingRight: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    maxWidth: '68%' as const,
    minWidth: 0,
    flexShrink: 1,
    overflow: 'hidden' as const,
  },
  capsuleCenterPress: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  capsuleNavMiniBtn: {
    width: 24,
    height: 24,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  personalAvatarCircle: {
    width: 26,
    height: 26,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  personalAvatarCircleSmall: {
    width: 22,
    height: 22,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  bareCapsuleIconWrap: {
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  personalCapsuleText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
    flexShrink: 1,
    minWidth: 0,
  },
  heroRightBadgesRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    flexShrink: 0,
  },
  heroStatBubble: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: theme.spacing.md,
    height: 36,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
  },
  heroStatBubbleAlert: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentBorder,
  },
  heroStatBubbleText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  heroRingBadge: {
    width: 38,
    height: 38,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    position: 'relative' as const,
  },
  heroRingBadgeText: {
    position: 'absolute' as const,
    color: theme.colors.textPrimary,
    fontSize: 9,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  heroBalanceCenterBox: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing.sm,
    gap: 6,
  },
  heroEyebrowRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  heroEyebrowLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  heroPositiveBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 3,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.successSoft,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    maxWidth: '100%' as const,
    minWidth: 0,
    flexShrink: 1,
    overflow: 'hidden' as const,
  },
  heroNegativeBadge: {
    backgroundColor: theme.colors.dangerSoft,
    borderColor: theme.colors.dangerBorder,
  },
  heroPositiveArrow: {
    color: theme.colors.success,
    fontSize: 12,
    flexShrink: 0,
    ...theme.typography.bodyBold,
  },
  heroPositiveText: {
    color: theme.colors.success,
    fontSize: 12.5,
    flexShrink: 1,
    minWidth: 0,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  heroNegativeText: {
    color: theme.colors.danger,
  },
  heroGiantBalance: {
    color: theme.colors.textPrimary,
    fontSize: 48,
    ...theme.typography.kpi,
    letterSpacing: -0.55,
    textAlign: 'center' as const,
    lineHeight: 56,
  },
  heroGiantBalanceMobile: {
    fontSize: 40,
    lineHeight: 46,
  },
  heroSubHint: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.caption,
    textAlign: 'center' as const,
  },
  heroActionRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-start' as const,
    paddingTop: 2,
  },
  heroCircleActionsGroup: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  heroCircleActionBtn: {
    width: 54,
    height: 54,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 3,
  },
  heroCircleActionBtnActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  heroCircleActionLabel: {
    color: theme.colors.textSecondary,
    fontSize: 9.5,
    maxWidth: '100%' as const,
    ...theme.typography.bodySemiBold,
  },
  heroCircleActionLabelActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  footerSlotWrap: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  pressed: {
    opacity: 0.82,
  },
});
