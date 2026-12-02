import React, { useState } from 'react';
import { Platform, Pressable, Text, TextStyle, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { Href, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Eye,
  EyeOff,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  LucideIcon,
  Moon,
  Sun,
  User,
} from 'lucide-react-native';
import { useResponsive } from '@/hooks/useResponsive';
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
  icon: LucideIcon;
}

// Lista extensible de secciones principales
export const NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    href: '/(main)/dashboard',
    matchPath: '/dashboard',
    icon: LayoutDashboard,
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
  const webPointerStyle: ViewStyle | undefined = isWeb
    ? ({ cursor: 'pointer' } as ViewStyle)
    : undefined;

  const handleLogout = async () => {
    await logoutUser();
    router.replace('/');
  };

  const renderRailTooltip = (key: string, label: string) => {
    if (!isWeb || hoveredKey !== key) return null;
    return (
      <View pointerEvents="none" style={styles.railTooltip}>
        <Text numberOfLines={1} style={styles.railTooltipText}>
          {label}
        </Text>
      </View>
    );
  };

  if (isDesktop) {
    return (
      <View style={styles.desktopRoot}>
        {/* Rail lateral flotante compacto estilo cápsula Liquid Glass */}
        <View style={styles.railColumn}>
          <View style={styles.railDockOuter}>
            <View style={styles.railDockGlassBg}>
              <BlurView
                intensity={40}
                tint={theme.colors.blurTint}
                style={styles.railBlurFill}
              />
              <View pointerEvents="none" style={styles.railTopSpecular} />
            </View>

            <View style={styles.railDockContent}>
              {/* Marca compacta */}
              <View style={styles.railItemSlot}>
                <Pressable
                  onPress={() => router.push('/(main)/dashboard')}
                  onHoverIn={isWeb ? () => setHoveredKey('brand') : undefined}
                  onHoverOut={
                    isWeb
                      ? () => setHoveredKey((k) => (k === 'brand' ? null : k))
                      : undefined
                  }
                  accessibilityRole="button"
                  accessibilityLabel="FinanzApp Inicio"
                  style={({ pressed }) => [
                    styles.railBrandBtn,
                    webPointerStyle,
                    pressed && styles.itemPressed,
                  ]}
                >
                  <BrandLogo size={26} framed />
                </Pressable>
                {renderRailTooltip('brand', 'FinanzApp · CLP')}
              </View>

              <View style={styles.railDivider} />

              {/* Navegación Principal: Dashboard, Consejos, Perfil */}
              <View style={styles.railGroup}>
                {NAV_ITEMS.map((item) => {
                  const isActive =
                    pathname === item.matchPath ||
                    pathname.startsWith(item.matchPath);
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
                          !isActive &&
                            hoveredKey === item.key &&
                            styles.railIconBtnHover,
                          webPointerStyle,
                          pressed && styles.itemPressed,
                        ]}
                      >
                        <IconComponent
                          size={19}
                          color={
                            isActive
                              ? theme.colors.voltText
                              : theme.colors.textSecondary
                          }
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      </Pressable>
                      {renderRailTooltip(item.key, item.label)}
                    </View>
                  );
                })}
              </View>

              <View style={styles.railDivider} />

              {/* Utilidades rápidas del boceto: Toggle Light/Dark + Ocultar */}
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
                      webPointerStyle,
                      pressed && styles.itemPressed,
                    ]}
                  >
                    {isDark ? (
                      <Sun
                        size={18}
                        color={theme.colors.textSecondary}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    ) : (
                      <Moon
                        size={18}
                        color={theme.colors.textSecondary}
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
                      isPrivacyEnabled && styles.railIconBtnAccent,
                      !isPrivacyEnabled &&
                        hoveredKey === 'privacy' &&
                        styles.railIconBtnHover,
                      webPointerStyle,
                      pressed && styles.itemPressed,
                    ]}
                  >
                    {isPrivacyEnabled ? (
                      <EyeOff
                        size={18}
                        color={theme.colors.accentLink}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    ) : (
                      <Eye
                        size={18}
                        color={theme.colors.textSecondary}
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
                    webPointerStyle,
                    pressed && styles.itemPressed,
                  ]}
                >
                  <LogOut
                    size={17}
                    color={
                      hoveredKey === 'logout'
                        ? theme.colors.danger
                        : theme.colors.textSecondary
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

  // Vista Móvil: Barra inferior flotante estilo Glass Pill
  return (
    <View style={styles.mobileRoot}>
      <View style={styles.mobileContent}>{children}</View>

      <View
        style={[
          styles.bottomBarContainer,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <View style={styles.bottomBarOuter}>
          <View style={styles.bottomBarClip}>
            <BlurView
              intensity={45}
              tint={theme.colors.blurTint}
              style={styles.bottomBarBlur}
            >
              <View pointerEvents="none" style={styles.bottomBarSpecular} />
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
                      style={({ pressed }) => [
                        styles.bottomBarItem,
                        isActive && styles.bottomBarItemActive,
                        webPointerStyle,
                        pressed && styles.itemPressed,
                      ]}
                    >
                      <IconComponent
                        size={18}
                        color={
                          isActive
                            ? theme.colors.voltText
                            : theme.colors.textSecondary
                        }
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text
                        numberOfLines={1}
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
            </BlurView>
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  // Desktop / Tablet (Compact Floating Icon Rail)
  desktopRoot: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
    flexDirection: 'row' as const,
    backgroundColor: theme.colors.canvas,
  },
  railColumn: {
    width: 84,
    paddingLeft: 16,
    paddingRight: 8,
    paddingTop: 28,
    alignItems: 'center' as const,
    zIndex: 60,
  },
  railDockOuter: {
    width: 60,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.glassFill,
    position: 'relative' as const,
    ...theme.shadows.floating,
  },
  railDockGlassBg: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 23,
    overflow: 'hidden' as const,
  },
  railBlurFill: {
    flex: 1,
  },
  railTopSpecular: {
    position: 'absolute' as const,
    top: 0,
    left: 10,
    right: 10,
    height: 1,
    backgroundColor: theme.colors.topHighlight,
  },
  railDockContent: {
    paddingVertical: 10,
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
  railBrandBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  railDivider: {
    width: 26,
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: 2,
  },
  railIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    position: 'relative' as const,
  },
  railIconBtnHover: {
    backgroundColor: theme.colors.pillHover,
  },
  railIconBtnDangerHover: {
    backgroundColor: theme.colors.dangerSoft,
  },
  railIconBtnActive: {
    backgroundColor: theme.colors.voltBg,
  },
  railIconBtnAccent: {
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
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
    left: 56,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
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
  },

  // Mobile (Floating Bottom Pill)
  mobileRoot: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
    backgroundColor: theme.colors.canvas,
  },
  mobileContent: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
  },
  bottomBarContainer: {
    position: 'absolute' as const,
    left: theme.spacing.base,
    right: theme.spacing.base,
    bottom: 0,
    alignItems: 'center' as const,
    zIndex: 100,
  },
  bottomBarOuter: {
    width: '100%' as const,
    maxWidth: 400,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.glassFill,
    ...theme.shadows.floating,
  },
  bottomBarClip: {
    width: '100%' as const,
    borderRadius: theme.radius.pill,
    overflow: 'hidden' as const,
    position: 'relative' as const,
  },
  bottomBarSpecular: {
    position: 'absolute' as const,
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    backgroundColor: theme.colors.topHighlight,
    zIndex: 2,
  },
  bottomBarBlur: {
    width: '100%' as const,
  },
  bottomBarInner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    padding: 6,
  },
  bottomBarItem: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    height: 44,
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing.sm,
  },
  bottomBarItemActive: {
    backgroundColor: theme.colors.voltBg,
  },
  bottomBarText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  bottomBarTextActive: {
    color: theme.colors.voltText,
  },
  itemPressed: {
    opacity: 0.8,
  },
});
