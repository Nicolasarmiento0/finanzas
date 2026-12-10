import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Href, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Eye,
  EyeOff,
  Lightbulb,
  LogOut,
  LucideIcon,
  Moon,
  Sun,
  User,
} from 'lucide-react-native';
import { useResponsive } from '@/hooks/useResponsive';
import { WebTopNavbar } from '@/components/layout/WebTopNavbar';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { logoutUser } from '@/lib/api';
import { AppTheme } from '@/theme/tokens';

export interface NavItem {
  key: string;
  label: string;
  href: Href;
  matchPath: string;
  icon?: LucideIcon;
  useBrandLogo?: boolean;
}

// Lista extensible de secciones principales
export const NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    href: '/(main)/dashboard',
    matchPath: '/dashboard',
    useBrandLogo: true,
  },
  {
    key: 'tips',
    label: 'Consejos',
    href: '/(main)/tips',
    matchPath: '/tips',
    icon: Lightbulb,
  },
  {
    key: 'profile',
    label: 'Perfil',
    href: '/(main)/profile',
    matchPath: '/profile',
    icon: User,
  },
];

interface AdaptiveNavigationProps {
  children: React.ReactNode;
}

export function AdaptiveNavigation({ children }: AdaptiveNavigationProps) {
  const { isDesktop } = useResponsive();
  const { isDark, toggleTheme, theme } = useTheme();
  const { isPrivacyEnabled, togglePrivacy } = usePrivacy();
  const styles = useThemedStyles(createStyles);
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const isWeb = Platform.OS === 'web';
  const inactiveIconColor = isDark
    ? 'rgba(245, 247, 250, 0.62)'
    : 'rgba(17, 19, 24, 0.54)';
  const hoverIconColor = isDark
    ? 'rgba(245, 247, 250, 0.92)'
    : 'rgba(17, 19, 24, 0.88)';

  const webInteractiveStyle: ViewStyle | undefined = isWeb
    ? ({
      cursor: 'pointer',
      transitionProperty:
        'background-color, border-color, box-shadow, transform, opacity',
      transitionDuration: '180ms',
      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    } as ViewStyle)
    : undefined;

  // Superficie Liquid Glass translúcida con refracción y reflejos especulares
  const liquidGlassShellWeb: ViewStyle | undefined = isWeb
    ? ({
      backgroundColor: isDark
        ? 'rgba(18, 20, 26, 0.10)' // Antes 0.56
        : 'rgba(255, 255, 255, 0.10)', // Antes 0.62
      backgroundImage: isDark
        ? 'linear-gradient(180deg, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0.02) 42%, rgba(255, 255, 255, 0.01) 72%, rgba(255, 255, 255, 0.04) 100%)'
        : 'linear-gradient(180deg, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0.15) 28%, rgba(236, 239, 246, 0.15) 100%)', // Antes 0.88 / 0.44 / 0.58
      backdropFilter: 'blur(28px) saturate(190%)',
      WebkitBackdropFilter: 'blur(28px) saturate(190%)',
      // ... bordes y sombras intactos para mantener el efecto vidrio
    } as ViewStyle)
    : undefined;

  // Burbuja / lente activa Liquid Glass (como la cápsula "Home" del referente)
  const liquidGlassActiveLensWeb: ViewStyle | undefined = isWeb
    ? ({
      backgroundColor: isDark
        ? 'rgba(255, 255, 255, 0.09)'
        : 'rgba(255, 255, 255, 0.86)',
      backgroundImage: isDark
        ? 'radial-gradient(circle at 50% 35%, rgba(250, 107, 107, 0.16) 0%, rgba(255, 255, 255, 0.04) 55%, rgba(255, 255, 255, 0.09) 100%), linear-gradient(180deg, rgba(255, 255, 255, 0.19) 0%, rgba(255, 255, 255, 0.06) 55%, rgba(255, 255, 255, 0.11) 100%)'
        : 'radial-gradient(circle at 50% 32%, rgba(250, 107, 107, 0.12) 0%, rgba(255, 255, 255, 0.65) 60%), linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(242, 245, 251, 0.82) 100%)',
      borderColor: isDark
        ? 'rgba(255, 255, 255, 0.20)'
        : 'rgba(255, 255, 255, 0.96)',
      boxShadow: isDark
        ? 'inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 -1px 0 rgba(255, 255, 255, 0.08), 0 6px 16px rgba(0, 0, 0, 0.30)'
        : 'inset 0 1px 0 rgba(255, 255, 255, 1), 0 5px 14px rgba(15, 17, 21, 0.09)',
    } as ViewStyle)
    : undefined;

  const liquidGlassTooltipWeb: ViewStyle | undefined = isWeb
    ? ({
      backgroundColor: isDark
        ? 'rgba(22, 25, 32, 0.72)'
        : 'rgba(255, 255, 255, 0.80)',
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      borderColor: isDark
        ? 'rgba(255, 255, 255, 0.18)'
        : 'rgba(255, 255, 255, 0.92)',
      boxShadow: isDark
        ? 'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 10px 26px rgba(0, 0, 0, 0.48)'
        : 'inset 0 1px 0 rgba(255, 255, 255, 1), 0 10px 24px rgba(15, 17, 21, 0.12)',
    } as ViewStyle)
    : undefined;

  const handleLogout = async () => {
    await logoutUser();
    router.replace('/');
  };

  const renderRailTooltip = (key: string, label: string) => {
    if (!isWeb || hoveredKey !== key) return null;
    return (
      <View
        pointerEvents="none"
        style={[styles.railTooltip, liquidGlassTooltipWeb]}
      >
        <Text numberOfLines={1} style={styles.railTooltipText}>
          {label}
        </Text>
      </View>
    );
  };

  if (isDesktop && isWeb) {
    return (
      <View style={styles.desktopColRoot}>
        <WebTopNavbar items={NAV_ITEMS} onLogout={handleLogout} />
        <View style={styles.desktopContent}>{children}</View>
      </View>
    );
  }

  if (isDesktop) {
    return (
      <View style={styles.desktopRoot}>
        {/* Rail lateral flotante Liquid Glass (cápsula vertical completa) */}
        <View style={styles.railColumn}>
          <View style={[styles.railDockOuter, liquidGlassShellWeb]}>
            {/* BlurView y destellos nativos en iOS/Android; en Web el borde especular curvo viene de inset box-shadow + backdrop-filter */}
            {!isWeb ? (
              <View pointerEvents="none" style={styles.railDockGlassBg}>
                <BlurView
                  intensity={isDark ? 65 : 75}
                  tint={theme.colors.blurTint}
                  style={styles.railBlurFill}
                />
                <View style={styles.railTopSpecular} />
                <View style={styles.railBottomSpecular} />
              </View>
            ) : null}

            <View style={styles.railDockContent}>
              {/* Navegación Principal: Dashboard (icono de la app), Consejos, Perfil */}
              <View style={styles.railGroup}>
                {NAV_ITEMS.map((item) => {
                  const isActive =
                    pathname === item.matchPath ||
                    pathname.startsWith(item.matchPath);
                  const isHovered = hoveredKey === item.key;
                  const IconComponent = item.icon;

                  return (
                    <View key={item.key} style={styles.railItemSlot}>
                      <Pressable
                        onPress={() => router.push(item.href)}
                        onHoverIn={
                          isWeb ? () => setHoveredKey(item.key) : undefined
                        }
                        onHoverOut={
                          isWeb
                            ? () =>
                              setHoveredKey((k) =>
                                k === item.key ? null : k
                              )
                            : undefined
                        }
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive }}
                        accessibilityLabel={item.label}
                        style={({ pressed }) => [
                          styles.railIconBtn,
                          isActive && styles.railIconBtnActive,
                          isActive && liquidGlassActiveLensWeb,
                          !isActive && isHovered && styles.railIconBtnHover,
                          webInteractiveStyle,
                          pressed && styles.itemPressed,
                        ]}
                      >
                        {isActive && !isWeb ? (
                          <View
                            pointerEvents="none"
                            style={styles.activeLensTopGlint}
                          />
                        ) : null}
                        {item.useBrandLogo ? (
                          <BrandLogo
                            size={24}
                            style={
                              !isActive && !isHovered
                                ? styles.railBrandIconInactive
                                : undefined
                            }
                          />
                        ) : IconComponent ? (
                          <IconComponent
                            size={19}
                            color={
                              isActive
                                ? theme.colors.accent
                                : isHovered
                                  ? hoverIconColor
                                  : inactiveIconColor
                            }
                            strokeWidth={isActive ? 2 : theme.icons.strokeWidth}
                          />
                        ) : null}
                      </Pressable>
                      {renderRailTooltip(item.key, item.label)}
                    </View>
                  );
                })}
              </View>

              <View style={styles.railDivider} />

              {/* Utilidades rápidas: Toggle Light/Dark + Ocultar */}
              <View style={styles.railGroup}>
                <View style={styles.railItemSlot}>
                  <Pressable
                    onPress={toggleTheme}
                    onHoverIn={isWeb ? () => setHoveredKey('theme') : undefined}
                    onHoverOut={
                      isWeb
                        ? () => setHoveredKey((k) => (k === 'theme' ? null : k))
                        : undefined
                    }
                    accessibilityRole="button"
                    accessibilityLabel={
                      isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
                    }
                    style={({ pressed }) => [
                      styles.railIconBtn,
                      hoveredKey === 'theme' && styles.railIconBtnHover,
                      webInteractiveStyle,
                      pressed && styles.itemPressed,
                    ]}
                  >
                    {isDark ? (
                      <Sun
                        size={18}
                        color={
                          hoveredKey === 'theme'
                            ? hoverIconColor
                            : inactiveIconColor
                        }
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    ) : (
                      <Moon
                        size={18}
                        color={
                          hoveredKey === 'theme'
                            ? hoverIconColor
                            : inactiveIconColor
                        }
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    )}
                  </Pressable>
                  {renderRailTooltip(
                    'theme',
                    isDark ? 'Modo Claro' : 'Modo Oscuro'
                  )}
                </View>

                <View style={styles.railItemSlot}>
                  <Pressable
                    onPress={togglePrivacy}
                    onHoverIn={
                      isWeb ? () => setHoveredKey('privacy') : undefined
                    }
                    onHoverOut={
                      isWeb
                        ? () =>
                          setHoveredKey((k) => (k === 'privacy' ? null : k))
                        : undefined
                    }
                    accessibilityRole="button"
                    accessibilityState={{ selected: isPrivacyEnabled }}
                    accessibilityLabel={
                      isPrivacyEnabled
                        ? 'Mostrar montos en pantalla'
                        : 'Ocultar montos en pantalla'
                    }
                    style={({ pressed }) => [
                      styles.railIconBtn,
                      isPrivacyEnabled && styles.railIconBtnActive,
                      isPrivacyEnabled && liquidGlassActiveLensWeb,
                      !isPrivacyEnabled &&
                      hoveredKey === 'privacy' &&
                      styles.railIconBtnHover,
                      webInteractiveStyle,
                      pressed && styles.itemPressed,
                    ]}
                  >
                    {isPrivacyEnabled ? (
                      <EyeOff
                        size={18}
                        color={theme.colors.accent}
                        strokeWidth={2}
                      />
                    ) : (
                      <Eye
                        size={18}
                        color={
                          hoveredKey === 'privacy'
                            ? hoverIconColor
                            : inactiveIconColor
                        }
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    )}
                    {isPrivacyEnabled ? (
                      <View style={styles.privacyActiveDot} />
                    ) : null}
                  </Pressable>
                  {renderRailTooltip(
                    'privacy',
                    isPrivacyEnabled ? 'Mostrar montos' : 'Ocultar montos'
                  )}
                </View>
              </View>

              <View style={styles.railDivider} />

              {/* Cerrar sesión */}
              <View style={styles.railItemSlot}>
                <Pressable
                  onPress={handleLogout}
                  onHoverIn={isWeb ? () => setHoveredKey('logout') : undefined}
                  onHoverOut={
                    isWeb
                      ? () => setHoveredKey((k) => (k === 'logout' ? null : k))
                      : undefined
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar sesión"
                  style={({ pressed }) => [
                    styles.railIconBtn,
                    hoveredKey === 'logout' && styles.railIconBtnDangerHover,
                    webInteractiveStyle,
                    pressed && styles.itemPressed,
                  ]}
                >
                  <LogOut
                    size={17}
                    color={
                      hoveredKey === 'logout'
                        ? theme.colors.danger
                        : inactiveIconColor
                    }
                    strokeWidth={theme.icons.strokeWidth}
                  />
                </Pressable>
                {renderRailTooltip('logout', 'Cerrar sesión')}
              </View>
            </View>
          </View>
        </View>

        {/* Área de Contenido Principal */}
        <View style={styles.desktopContent}>{children}</View>
      </View>
    );
  }

  // Vista Móvil: Cápsula flotante inferior Liquid Glass (icono + etiqueta apilados con lente activa)
  const mobileDockSafeStyle: ViewStyle = isWeb
    ? ({
        position: 'fixed',
        left: 14,
        right: 14,
        bottom: 0,
        paddingBottom: 'max(14px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      } as unknown as ViewStyle)
    : { paddingBottom: Math.max(insets.bottom, 14) };

  return (
    <View style={styles.mobileRoot}>
      <View style={styles.mobileContent}>{children}</View>

      <View
        pointerEvents="box-none"
        style={[styles.bottomBarContainer, mobileDockSafeStyle]}
      >
        <View style={[styles.bottomBarOuter, liquidGlassShellWeb]}>
          <View style={styles.bottomBarClip}>
            {!isWeb ? (
              <>
                <BlurView
                  intensity={isDark ? 70 : 80}
                  tint={theme.colors.blurTint}
                  style={styles.bottomBarNativeBlur}
                />
                <View pointerEvents="none" style={styles.bottomBarTopSpecular} />
                <View
                  pointerEvents="none"
                  style={styles.bottomBarBottomSpecular}
                />
              </>
            ) : null}

            <View style={styles.bottomBarInner}>
              {NAV_ITEMS.map((item) => {
                const isActive =
                  pathname === item.matchPath ||
                  pathname.startsWith(item.matchPath);
                const IconComponent = item.icon;

                return (
                  <Pressable
                    key={item.key}
                    onPress={() => router.push(item.href)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                    accessibilityLabel={item.label}
                    style={({ pressed }) => [
                      styles.bottomBarItem,
                      isActive && styles.bottomBarItemActive,
                      isActive && liquidGlassActiveLensWeb,
                      webInteractiveStyle,
                      pressed && styles.itemPressed,
                    ]}
                  >
                    {isActive && !isWeb ? (
                      <View
                        pointerEvents="none"
                        style={styles.bottomActiveTopGlint}
                      />
                    ) : null}

                    <View style={styles.bottomBarIconWrap}>
                      {item.useBrandLogo ? (
                        <BrandLogo
                          size={20}
                          style={
                            !isActive ? styles.bottomBrandIconInactive : undefined
                          }
                        />
                      ) : IconComponent ? (
                        <IconComponent
                          size={19}
                          color={isActive ? theme.colors.accent : inactiveIconColor}
                          strokeWidth={isActive ? 2 : theme.icons.strokeWidth}
                        />
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={[
                        styles.bottomBarText,
                        isActive && styles.bottomBarTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  // Desktop / Tablet (Compact Floating Liquid Glass Vertical Pill / Web Top Navbar)
  desktopRoot: {
    flex: 1,
    width: '100%' as const,
    maxWidth: '100%' as const,
    height: '100%' as const,
    flexDirection: 'row' as const,
    backgroundColor: theme.colors.canvas,
    overflow: 'hidden' as const,
  },
  desktopColRoot: {
    flex: 1,
    width: '100%' as const,
    maxWidth: '100%' as const,
    height: '100%' as const,
    flexDirection: 'column' as const,
    backgroundColor: theme.colors.canvas,
    overflow: 'hidden' as const,
  },
  railColumn: {
    width: 86,
    height: '100%' as const,
    alignSelf: 'stretch' as const,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 16,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    zIndex: 60,
  },
  railDockOuter: {
    width: 62,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.16)'
      : 'rgba(15, 17, 21, 0.12)',
    backgroundColor: theme.isDark
      ? 'rgba(20, 22, 28, 0.72)'
      : 'rgba(255, 255, 255, 0.76)',
    position: 'relative' as const,
    ...theme.shadows.floating,
  },
  railDockGlassBg: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: theme.radius.pill,
    overflow: 'hidden' as const,
  },
  railBlurFill: {
    flex: 1,
  },
  railTopSpecular: {
    position: 'absolute' as const,
    top: 0,
    left: 14,
    right: 14,
    height: 1,
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.30)'
      : 'rgba(255, 255, 255, 0.98)',
    borderRadius: 1,
  },
  railBottomSpecular: {
    position: 'absolute' as const,
    bottom: 0,
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.10)'
      : 'rgba(15, 17, 21, 0.06)',
    borderRadius: 1,
  },
  railDockContent: {
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center' as const,
    gap: 8,
  },
  railGroup: {
    alignItems: 'center' as const,
    gap: 6,
  },
  railItemSlot: {
    position: 'relative' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  railBrandIconInactive: {
    opacity: 0.78,
  },
  bottomBrandIconInactive: {
    opacity: 0.72,
  },
  railDivider: {
    width: 24,
    height: 1,
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.10)'
      : 'rgba(15, 17, 21, 0.08)',
    marginVertical: 1,
  },
  railIconBtn: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    position: 'relative' as const,
  },
  railIconBtnHover: {
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.07)'
      : 'rgba(15, 17, 21, 0.05)',
    borderColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.10)'
      : 'rgba(15, 17, 21, 0.06)',
  },
  railIconBtnDangerHover: {
    backgroundColor: theme.colors.dangerSoft,
    borderColor: theme.colors.dangerBorder,
  },
  railIconBtnActive: {
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.12)'
      : 'rgba(255, 255, 255, 0.88)',
    borderColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.22)'
      : 'rgba(255, 255, 255, 0.96)',
  },
  activeLensTopGlint: {
    position: 'absolute' as const,
    top: 1,
    left: 10,
    right: 10,
    height: 1,
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.34)'
      : 'rgba(255, 255, 255, 1)',
    borderRadius: 1,
  },
  privacyActiveDot: {
    position: 'absolute' as const,
    top: 8,
    right: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.accent,
  },
  railTooltip: {
    position: 'absolute' as const,
    left: 58,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.cardElevated,
    zIndex: 120,
    ...theme.shadows.floating,
  },
  railTooltipText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    ...(Platform.OS === 'web'
      ? ({ whiteSpace: 'nowrap' } as unknown as TextStyle)
      : {}),
  },
  desktopContent: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden' as const,
  },

  // Mobile (Floating Bottom Liquid Glass Pill)
  mobileRoot: {
    flex: 1,
    width: '100%' as const,
    maxWidth: '100%' as const,
    height: '100%' as const,
    backgroundColor: theme.colors.canvas,
    overflow: 'hidden' as const,
  },
  mobileContent: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden' as const,
  },
  bottomBarContainer: {
    position: 'absolute' as const,
    left: 14,
    right: 14,
    bottom: 0,
    alignItems: 'center' as const,
    zIndex: 100,
  },
  bottomBarOuter: {
    width: '100%' as const,
    maxWidth: 380,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.16)'
      : 'rgba(15, 17, 21, 0.12)',
    backgroundColor: theme.isDark
      ? 'rgba(20, 22, 28, 0.72)'
      : 'rgba(255, 255, 255, 0.76)',
    ...theme.shadows.floating,
  },
  bottomBarClip: {
    width: '100%' as const,
    borderRadius: theme.radius.pill,
    overflow: 'hidden' as const,
    position: 'relative' as const,
  },
  bottomBarNativeBlur: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottomBarTopSpecular: {
    position: 'absolute' as const,
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.28)'
      : 'rgba(255, 255, 255, 0.98)',
    zIndex: 2,
  },
  bottomBarBottomSpecular: {
    position: 'absolute' as const,
    bottom: 0,
    left: 28,
    right: 28,
    height: 1,
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.10)'
      : 'rgba(15, 17, 21, 0.06)',
    zIndex: 2,
  },
  bottomBarInner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    padding: 5,
    gap: 4,
  },
  bottomBarItem: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 3,
    height: 52,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 8,
    overflow: 'hidden' as const,
    position: 'relative' as const,
  },
  bottomBarIconWrap: {
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  bottomBarItemActive: {
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.11)'
      : 'rgba(255, 255, 255, 0.88)',
    borderColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.20)'
      : 'rgba(255, 255, 255, 0.96)',
  },
  bottomActiveTopGlint: {
    position: 'absolute' as const,
    top: 1,
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.34)'
      : 'rgba(255, 255, 255, 1)',
    borderRadius: 1,
  },
  bottomBarText: {
    color: theme.isDark
      ? 'rgba(245, 247, 250, 0.25)'
      : 'rgba(17, 19, 24, 0.25)',
    fontSize: 10.5,
    maxWidth: '100%' as const,
    ...theme.typography.bodyMedium,
  },
  bottomBarTextActive: {
    color: theme.colors.textPrimary,
    ...theme.typography.bodySemiBold,
  },
  itemPressed: {
    opacity: 0.52,
    transform: [{ scale: 0.96 }],
  },
});
