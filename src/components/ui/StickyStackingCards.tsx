import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { ChevronUp, Layers, LucideIcon } from 'lucide-react-native';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { AppTheme } from '@/theme/tokens';

export type StackCardTone =
  | 'neutral'
  | 'positive'
  | 'warning'
  | 'danger'
  | 'accent';

export interface StickyStackSectionItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  subtitle?: string;
  icon: LucideIcon;
  accentColor: string;
  accentSoft: string;
  accentBorder: string;
  kpiValue?: string;
  kpiMeta?: string;
  kpiTone?: StackCardTone;
  renderContent: () => React.ReactNode;
}

export interface StickyStackingCardsProps<T extends string = string> {
  sections: StickyStackSectionItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  /** True cuando el scroll pasó las tarjetas traseras y el encabezado activo quedó fijado arriba */
  isDocked?: boolean;
  /** Regresa suavemente al inicio del mazo para ver todas las tarjetas apiladas */
  onScrollToDeck?: () => void;
  /** Reporta el offset Y (relativo al inicio del mazo) donde empieza la tarjeta activa */
  onActiveCardOffsetChange?: (offsetY: number) => void;
  /** Reporta el offset Y (relativo al inicio del mazo) donde empieza el cuerpo interactivo activo */
  onActiveBodyOffsetChange?: (offsetY: number) => void;
}

const DARK_STACK_SURFACES = [
  '#101218',
  '#12151C',
  '#141820',
  '#161A23',
  '#181D27',
  '#1B202C',
] as const;

const LIGHT_STACK_SURFACES = [
  '#E9ECF1',
  '#EDEFF4',
  '#F1F3F7',
  '#F5F6FA',
  '#F9FAFC',
  '#FCFDFE',
] as const;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (
      Platform.OS !== 'web' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  return reduced;
}

function getStackedSurface(
  isDark: boolean,
  stackIndex: number,
  totalBackCards: number
): string {
  const palette = isDark ? DARK_STACK_SURFACES : LIGHT_STACK_SURFACES;
  if (totalBackCards <= 1) return palette[palette.length - 1];
  const ratio = stackIndex / (totalBackCards - 1);
  const idx = Math.min(
    palette.length - 1,
    Math.max(0, Math.round(ratio * (palette.length - 1)))
  );
  return palette[idx];
}

function resolveToneColors(theme: AppTheme, tone: StackCardTone = 'neutral') {
  switch (tone) {
    case 'positive':
      return {
        text: theme.colors.success,
        bg: theme.colors.successSoft,
        border: theme.colors.successBorder,
      };
    case 'warning':
      return {
        text: theme.colors.warning,
        bg: theme.colors.warningSoft,
        border: theme.colors.warningBorder,
      };
    case 'danger':
      return {
        text: theme.colors.danger,
        bg: theme.colors.dangerSoft,
        border: theme.colors.dangerBorder,
      };
    case 'accent':
      return {
        text: theme.colors.accentLink,
        bg: theme.colors.accentSoft,
        border: theme.colors.accentBorder,
      };
    case 'neutral':
    default:
      return {
        text: theme.colors.textSecondary,
        bg: theme.colors.pillBg,
        border: theme.colors.glassBorder,
      };
  }
}

export function StickyStackingCards<T extends string = string>({
  sections,
  activeId,
  onSelect,
  isDocked = false,
  onScrollToDeck,
  onActiveCardOffsetChange,
  onActiveBodyOffsetChange,
}: StickyStackingCardsProps<T>) {
  const { isDesktop } = useResponsive();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const prefersReducedMotion = usePrefersReducedMotion();

  const [hoveredCardId, setHoveredCardId] = useState<T | null>(null);

  // Animación sutil de entrada al cambiar la tarjeta activa (nunca sobre un padre de position:sticky)
  const bodyAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (prefersReducedMotion) {
      bodyAnim.setValue(1);
      return;
    }
    bodyAnim.setValue(0);
    Animated.timing(bodyAnim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeId, bodyAnim, prefersReducedMotion]);

  const activeSection = useMemo(
    () => sections.find((s) => s.id === activeId) ?? sections[0],
    [sections, activeId]
  );

  const inactiveSections = useMemo(
    () => sections.filter((s) => s.id !== activeSection?.id),
    [sections, activeSection]
  );

  if (!activeSection) return null;

  const isWeb = Platform.OS === 'web';
  const backCount = inactiveSections.length;
  // Paso compacto de apilado sticky en viewport para no saturar pantallas móviles
  const stickyBaseTop = isDesktop ? 8 : 6;
  const stickyStep = isDesktop ? 5 : 4;
  const activeStickyTop = stickyBaseTop + backCount * stickyStep;
  const maskHeight = activeStickyTop + 26;

  const ActiveIcon = activeSection.icon;
  const activeTone = resolveToneColors(theme, activeSection.kpiTone);

  const bodyTranslateY = bodyAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [prefersReducedMotion ? 0 : 10, 0],
  });

  const backCardShadowStyle: ViewStyle = isWeb
    ? ({
        boxShadow: theme.isDark
          ? '0 -6px 18px rgba(0, 0, 0, 0.42), 0 2px 6px rgba(0, 0, 0, 0.24)'
          : '0 -4px 14px rgba(15, 17, 21, 0.06), 0 2px 6px rgba(15, 17, 21, 0.04)',
      } as ViewStyle)
    : {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: theme.isDark ? 0.34 : 0.07,
        shadowRadius: 10,
        elevation: 4,
      };

  const activeHeaderShadowStyle: ViewStyle = isWeb
    ? ({
        boxShadow: isDocked
          ? theme.isDark
            ? '0 -8px 22px rgba(0, 0, 0, 0.55), 0 10px 24px rgba(0, 0, 0, 0.38)'
            : '0 -6px 18px rgba(15, 17, 21, 0.09), 0 10px 22px rgba(15, 17, 21, 0.08)'
          : theme.isDark
          ? '0 -8px 22px rgba(0, 0, 0, 0.50)'
          : '0 -5px 16px rgba(15, 17, 21, 0.07)',
      } as ViewStyle)
    : {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: -5 },
        shadowOpacity: theme.isDark ? 0.4 : 0.08,
        shadowRadius: 12,
        elevation: 6,
      };

  const canvasFadeTransparent = theme.isDark
    ? 'rgba(10, 11, 13, 0)'
    : 'rgba(245, 245, 247, 0)';

  const stickyMaskStyle: ViewStyle = isWeb
    ? ({
        position: 'sticky',
        top: 0,
        zIndex: 8,
        height: maskHeight,
        marginBottom: -maskHeight,
        marginHorizontal: isDesktop ? -6 : 0,
        backgroundImage: `linear-gradient(to bottom, ${theme.colors.canvas} 74%, ${canvasFadeTransparent} 100%)`,
      } as ViewStyle)
    : {};

  return (
    <View style={styles.deckRoot}>
      {/* Cabecera discreta del mazo de secciones */}
      <View style={styles.deckEyebrowRow}>
        <View style={styles.deckEyebrowLeft}>
          <Layers
            size={12}
            color={theme.colors.textMuted}
            strokeWidth={theme.icons.strokeWidth}
          />
          <Text style={styles.deckEyebrowText}>
            SECCIONES ({sections.length})
          </Text>
        </View>
        <Text style={styles.deckEyebrowHint}>
          Toca cualquier tarjeta para enfocarla
        </Text>
      </View>

      {/* Contenedor del mazo sin overflow:hidden para permitir position:sticky real en Web */}
      <View style={styles.deckStack}>
        {/* Máscara superior sticky (Web): oculta el contenido scrolleado detrás de las solapas curvas */}
        {isWeb ? <View pointerEvents="none" style={stickyMaskStyle} /> : null}

        {/* Tarjetas traseras apiladas en perspectiva */}
        {inactiveSections.map((section, stackIdx) => {
          const depthFromFront = backCount - stackIdx;
          const horizontalInset = isDesktop
            ? depthFromFront * 6
            : Math.round(depthFromFront * 3.5);
          const surfaceBg = getStackedSurface(theme.isDark, stackIdx, backCount);
          const tone = resolveToneColors(theme, section.kpiTone);
          const SectionIcon = section.icon;
          const isHovered = isWeb && hoveredCardId === section.id;

          const stickyWrapperStyle: ViewStyle = isWeb
            ? ({
                position: 'sticky',
                top: stickyBaseTop + stackIdx * stickyStep,
                zIndex: 10 + stackIdx,
              } as ViewStyle)
            : {
                zIndex: 10 + stackIdx,
              };

          const webInteractiveStyle: ViewStyle = isWeb
            ? ({
                cursor: 'pointer',
                transitionProperty: prefersReducedMotion
                  ? 'none'
                  : 'transform, border-color, background-color, box-shadow',
                transitionDuration: '180ms',
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              } as ViewStyle)
            : {};

          const hoverTransformStyle: ViewStyle | undefined =
            isHovered && !isDocked && !prefersReducedMotion
              ? { transform: [{ translateY: -4 }] }
              : undefined;

          return (
            <View
              key={section.id}
              style={[
                styles.backCardStickyWrap,
                stickyWrapperStyle,
                { paddingHorizontal: horizontalInset },
              ]}
            >
              <Pressable
                onPress={() => onSelect(section.id)}
                onHoverIn={isWeb ? () => setHoveredCardId(section.id) : undefined}
                onHoverOut={
                  isWeb
                    ? () =>
                        setHoveredCardId((curr) =>
                          curr === section.id ? null : curr
                        )
                    : undefined
                }
                accessibilityRole="tab"
                accessibilityState={{ selected: false }}
                accessibilityLabel={`Abrir sección ${section.label}${
                  section.kpiValue ? `, ${section.kpiValue}` : ''
                }`}
                style={({ pressed }) => [
                  styles.backCardPlate,
                  !isDesktop && styles.backCardPlateMobile,
                  {
                    backgroundColor: surfaceBg,
                    borderColor: isHovered
                      ? section.accentBorder
                      : theme.colors.glassBorderStrong,
                  },
                  backCardShadowStyle,
                  webInteractiveStyle,
                  hoverTransformStyle,
                  pressed && styles.backCardPressed,
                ]}
              >
                {/* Brillo especular superior Liquid Glass */}
                <View pointerEvents="none" style={styles.cardTopSpecular} />

                {/* Acento de color muy sutil en el borde superior izquierdo */}
                <View
                  pointerEvents="none"
                  style={[
                    styles.backCardAccentPill,
                    { backgroundColor: section.accentColor },
                  ]}
                />

                <View style={styles.backCardRow}>
                  <View style={styles.backCardLeft}>
                    <View
                      style={[
                        styles.sectionIconBadge,
                        !isDesktop && styles.sectionIconBadgeMobile,
                        {
                          backgroundColor: section.accentSoft,
                          borderColor: section.accentBorder,
                        },
                      ]}
                    >
                      <SectionIcon
                        size={isDesktop ? 15 : 14}
                        color={section.accentColor}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    </View>
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={[
                        styles.backCardTitle,
                        !isDesktop && styles.backCardTitleMobile,
                      ]}
                    >
                      {section.label}
                    </Text>
                  </View>

                  <View style={styles.backCardRight}>
                    {isDesktop && section.kpiMeta ? (
                      <Text numberOfLines={1} style={styles.backCardMetaText}>
                        {section.kpiMeta}
                      </Text>
                    ) : null}

                    {section.kpiValue ? (
                      <View
                        style={[
                          styles.kpiBadge,
                          {
                            backgroundColor: tone.bg,
                            borderColor: tone.border,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={[styles.kpiBadgeText, { color: tone.text }]}
                        >
                          {section.kpiValue}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            </View>
          );
        })}

        {/* Cabecera Sticky de la Tarjeta Activa: hermano directo en deckStack (zIndex 30 > 10..15) */}
        <View
          onLayout={(e) => {
            onActiveCardOffsetChange?.(e.nativeEvent.layout.y);
          }}
          style={[
            styles.activeCardHeader,
            !isDesktop && styles.activeCardHeaderMobile,
            isWeb
              ? ({
                  position: 'sticky',
                  top: activeStickyTop,
                  zIndex: 30,
                } as ViewStyle)
              : { zIndex: 30 },
            activeHeaderShadowStyle,
            {
              borderColor: isDocked
                ? activeSection.accentBorder
                : theme.colors.glassBorderStrong,
            },
          ]}
        >
          <View pointerEvents="none" style={styles.activeTopSpecular} />

          {/* Filete de acento de la sección activa */}
          <View
            pointerEvents="none"
            style={[
              styles.activeAccentStrip,
              { backgroundColor: activeSection.accentColor },
            ]}
          />

          <View style={styles.activeHeaderRow}>
            <View style={styles.activeHeaderLeft}>
              <View
                style={[
                  styles.activeIconBadge,
                  !isDesktop && styles.activeIconBadgeMobile,
                  {
                    backgroundColor: activeSection.accentSoft,
                    borderColor: activeSection.accentBorder,
                  },
                ]}
              >
                <ActiveIcon
                  size={isDesktop ? 17 : 15}
                  color={activeSection.accentColor}
                  strokeWidth={theme.icons.strokeWidth}
                />
              </View>

              <View style={styles.activeTitleCol}>
                <View style={styles.activeTitleTopRow}>
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[
                      styles.activeCardTitle,
                      !isDesktop && styles.activeCardTitleMobile,
                    ]}
                  >
                    {activeSection.label}
                  </Text>
                  <View
                    style={[
                      styles.activeLiveDot,
                      { backgroundColor: activeSection.accentColor },
                    ]}
                  />
                </View>
                {activeSection.subtitle ? (
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={styles.activeCardSubtitle}
                  >
                    {activeSection.subtitle}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.activeHeaderRight}>
              {activeSection.kpiValue ? (
                <View
                  style={[
                    styles.kpiBadge,
                    styles.kpiBadgeActive,
                    {
                      backgroundColor: activeTone.bg,
                      borderColor: activeTone.border,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[
                      styles.kpiBadgeText,
                      styles.kpiBadgeTextActive,
                      { color: activeTone.text },
                    ]}
                  >
                    {activeSection.kpiValue}
                  </Text>
                </View>
              ) : null}

              {isDocked && onScrollToDeck ? (
                <Pressable
                  onPress={onScrollToDeck}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Volver al mazo de secciones"
                  style={({ pressed }) => [
                    styles.backToDeckBtn,
                    isWeb && ({ cursor: 'pointer' } as ViewStyle),
                    pressed && styles.backToDeckBtnPressed,
                  ]}
                >
                  <ChevronUp
                    size={14}
                    color={theme.colors.textPrimary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  {isDesktop ? (
                    <Text style={styles.backToDeckBtnText}>Secciones</Text>
                  ) : null}
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        {/* Cuerpo de la Tarjeta Activa: hermano directo con zIndex 1 para pasar detrás de la cabecera sticky */}
        <View
          onLayout={(e) => {
            onActiveBodyOffsetChange?.(e.nativeEvent.layout.y);
          }}
          style={[styles.activeCardBody, !isDesktop && styles.activeCardBodyMobile]}
        >
          <Animated.View
            style={{
              opacity: bodyAnim,
              transform: [{ translateY: bodyTranslateY }],
            }}
          >
            {activeSection.renderContent()}
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  deckRoot: {
    width: '100%' as const,
    alignSelf: 'stretch' as const,
    gap: 8,
  },
  deckEyebrowRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    paddingHorizontal: 6,
    gap: 8,
    minWidth: 0,
  },
  deckEyebrowLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    flexShrink: 0,
  },
  deckEyebrowText: {
    color: theme.colors.textMuted,
    ...theme.typography.eyebrow,
  },
  deckEyebrowHint: {
    color: theme.colors.textMuted,
    fontSize: 11,
    flexShrink: 1,
    minWidth: 0,
    ...theme.typography.caption,
  },
  deckStack: {
    width: '100%' as const,
    position: 'relative' as const,
  },
  backCardStickyWrap: {
    width: '100%' as const,
    marginBottom: -14,
  },
  backCardPlate: {
    width: '100%' as const,
    height: 60,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    borderBottomLeftRadius: theme.radius.md,
    borderBottomRightRadius: theme.radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 20,
    position: 'relative' as const,
    justifyContent: 'center' as const,
  },
  backCardPlateMobile: {
    height: 56,
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: 19,
  },
  backCardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  cardTopSpecular: {
    position: 'absolute' as const,
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    backgroundColor: theme.colors.topHighlight,
    borderRadius: 1,
  },
  backCardAccentPill: {
    position: 'absolute' as const,
    left: 0,
    top: 15,
    width: 3,
    height: 18,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    opacity: 0.85,
  },
  backCardRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
  },
  backCardLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  sectionIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  sectionIconBadgeMobile: {
    width: 28,
    height: 28,
    borderRadius: 9,
  },
  backCardTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    ...theme.typography.cardTitle,
    flexShrink: 1,
    minWidth: 0,
  },
  backCardTitleMobile: {
    fontSize: 13,
  },
  backCardRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    flexShrink: 0,
  },
  backCardMetaText: {
    color: theme.colors.textMuted,
    fontSize: 11,
    ...theme.typography.bodyMedium,
    ...theme.typography.tabular,
  },
  kpiBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    maxWidth: 140,
    minWidth: 0,
    overflow: 'hidden' as const,
  },
  kpiBadgeActive: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  kpiBadgeText: {
    fontSize: 11,
    minWidth: 0,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  kpiBadgeTextActive: {
    fontSize: 11.5,
    ...theme.typography.bodyBold,
  },

  // Tarjeta Activa en Primer Plano
  activeCardHeader: {
    width: '100%' as const,
    minHeight: 68,
    justifyContent: 'center' as const,
    borderTopLeftRadius: theme.radius.lg + 2,
    borderTopRightRadius: theme.radius.lg + 2,
    borderWidth: 1,
    borderBottomWidth: 1,
    backgroundColor: theme.isDark ? theme.colors.cardElevated : theme.colors.card,
    paddingHorizontal: 16,
    paddingVertical: 13,
    position: 'relative' as const,
  },
  activeCardHeaderMobile: {
    minHeight: 62,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  activeTopSpecular: {
    position: 'absolute' as const,
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: theme.colors.topHighlight,
  },
  activeAccentStrip: {
    position: 'absolute' as const,
    left: 0,
    top: 14,
    bottom: 14,
    width: 3.5,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  activeHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
  },
  activeHeaderLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  activeIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  activeIconBadgeMobile: {
    width: 30,
    height: 30,
    borderRadius: 10,
  },
  activeTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  activeTitleTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 7,
  },
  activeCardTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15.5,
    ...theme.typography.cardTitle,
    flexShrink: 1,
    minWidth: 0,
  },
  activeCardTitleMobile: {
    fontSize: 14.5,
  },
  activeLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
  },
  activeCardSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.caption,
  },
  activeHeaderRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    flexShrink: 0,
  },
  backToDeckBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 4,
    minWidth: 32,
    height: 32,
    paddingHorizontal: 9,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  backToDeckBtnPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
  backToDeckBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
  },
  activeCardBody: {
    width: '100%' as const,
    zIndex: 1,
    backgroundColor: theme.isDark ? theme.colors.shell : theme.colors.inputBg,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderBottomLeftRadius: theme.radius.lg + 2,
    borderBottomRightRadius: theme.radius.lg + 2,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 18,
    ...theme.shadows.card,
  },
  activeCardBodyMobile: {
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 14,
  },
});
