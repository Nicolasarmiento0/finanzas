import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { Href, usePathname, useRouter } from 'expo-router';
import {
  Eye,
  EyeOff,
  Home,
  LogOut,
  LucideIcon,
  Moon,
  Sun,
} from 'lucide-react-native';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

export interface TopNavItem {
  key: string;
  label: string;
  href: Href;
  matchPath: string;
  icon?: LucideIcon;
  useBrandLogo?: boolean;
}

interface WebTopNavbarProps {
  items: TopNavItem[];
  onLogout: () => void;
}

function webOnly(style: Record<string, unknown>): ViewStyle | undefined {
  return Platform.OS === 'web' ? (style as unknown as ViewStyle) : undefined;
}

/**
 * Barra superior de navegación para Web escritorio (estilo NutriApp / Organiza):
 * - Izquierda: Logo + marca "FinanzApp"
 * - Centro: Navegación horizontal en píldoras (Dashboard · Consejos · Perfil)
 * - Derecha: Tema claro/oscuro, Modo privacidad y Cerrar sesión
 */
export function WebTopNavbar({ items, onLogout }: WebTopNavbarProps) {
  const { isDark, toggleTheme, theme } = useTheme();
  const { isPrivacyEnabled, togglePrivacy } = usePrivacy();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const router = useRouter();
  const isCompactDesktop = width < 960;

  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [hoveredUtil, setHoveredUtil] = useState<
    'theme' | 'privacy' | 'logout' | null
  >(null);

  const navBg = isDark
    ? 'rgba(13, 15, 20, 0.86)'
    : 'rgba(250, 251, 253, 0.88)';

  const webPointer = webOnly({
    cursor: 'pointer',
    userSelect: 'none',
    transition:
      'background-color 150ms ease, border-color 150ms ease, color 150ms ease, opacity 150ms ease',
  });

  return (
    <View
      style={[
        styles.barOuter,
        { backgroundColor: navBg },
        webOnly({
          backdropFilter: 'blur(20px) saturate(185%)',
          WebkitBackdropFilter: 'blur(20px) saturate(185%)',
        }),
      ]}
    >
      <View
        style={[
          styles.barInner,
          isCompactDesktop && styles.barInnerCompact,
        ]}
      >
        {/* Izquierda: Logo + Marca */}
        <Pressable
          onPress={() => router.push('/(main)/dashboard')}
          accessibilityRole="button"
          accessibilityLabel="FinanzApp · Ir a Dashboard"
          style={({ pressed }) => [
            styles.brandBtn,
            webPointer,
            pressed && styles.pressed,
          ]}
        >
          <BrandLogo size={28} />
          <Text numberOfLines={1} style={styles.brandName}>
            FinanzApp
          </Text>
        </Pressable>

        {/* Centro: Navegación principal */}
        <View
          accessibilityRole="tablist"
          style={[
            styles.navLinksRow,
            isCompactDesktop && styles.navLinksRowCompact,
          ]}
        >
          {items.map((item) => {
            const isActive =
              pathname === item.matchPath ||
              pathname.startsWith(`${item.matchPath}/`) ||
              pathname.startsWith(item.matchPath);
            const isHovered = hoveredNav === item.key;
            const IconComp = item.icon ?? Home;

            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  if (!isActive) {
                    router.push(item.href);
                  }
                }}
                onHoverIn={() => setHoveredNav(item.key)}
                onHoverOut={() =>
                  setHoveredNav((prev) => (prev === item.key ? null : prev))
                }
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: isActive }}
                {...(Platform.OS === 'web'
                  ? ({ 'aria-current': isActive ? 'page' : undefined } as Record<
                      string,
                      unknown
                    >)
                  : null)}
                style={({ pressed }) => [
                  styles.navItem,
                  isCompactDesktop && styles.navItemCompact,
                  isActive && styles.navItemActive,
                  !isActive && isHovered && styles.navItemHover,
                  webPointer,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.navIconWrap}>
                  <IconComp
                    size={16}
                    color={
                      isActive
                        ? theme.colors.accent
                        : isHovered
                          ? theme.colors.textPrimary
                          : theme.colors.textSecondary
                    }
                    strokeWidth={isActive ? 2.1 : theme.icons.strokeWidth}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={[
                    styles.navLabel,
                    (isActive || isHovered) && styles.navLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Derecha: Utilidades (Tema · Privacidad · Salir) */}
        <View style={styles.utilsRow}>
          <Pressable
            onPress={toggleTheme}
            onHoverIn={() => setHoveredUtil('theme')}
            onHoverOut={() =>
              setHoveredUtil((prev) => (prev === 'theme' ? null : prev))
            }
            accessibilityRole="button"
            accessibilityLabel={
              isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
            }
            style={({ pressed }) => [
              styles.utilCircle,
              hoveredUtil === 'theme' && styles.utilCircleHover,
              webPointer,
              pressed && styles.pressed,
            ]}
          >
            {isDark ? (
              <Sun
                size={17}
                color={
                  hoveredUtil === 'theme'
                    ? theme.colors.textPrimary
                    : theme.colors.textSecondary
                }
                strokeWidth={theme.icons.strokeWidth}
              />
            ) : (
              <Moon
                size={17}
                color={
                  hoveredUtil === 'theme'
                    ? theme.colors.textPrimary
                    : theme.colors.textSecondary
                }
                strokeWidth={theme.icons.strokeWidth}
              />
            )}
          </Pressable>

          <Pressable
            onPress={togglePrivacy}
            onHoverIn={() => setHoveredUtil('privacy')}
            onHoverOut={() =>
              setHoveredUtil((prev) => (prev === 'privacy' ? null : prev))
            }
            accessibilityRole="button"
            accessibilityState={{ selected: isPrivacyEnabled }}
            accessibilityLabel={
              isPrivacyEnabled
                ? 'Mostrar montos en pantalla'
                : 'Ocultar montos en pantalla'
            }
            style={({ pressed }) => [
              styles.utilCircle,
              isPrivacyEnabled && styles.utilCircleActive,
              !isPrivacyEnabled &&
                hoveredUtil === 'privacy' &&
                styles.utilCircleHover,
              webPointer,
              pressed && styles.pressed,
            ]}
          >
            {isPrivacyEnabled ? (
              <EyeOff
                size={17}
                color={theme.colors.accent}
                strokeWidth={2}
              />
            ) : (
              <Eye
                size={17}
                color={
                  hoveredUtil === 'privacy'
                    ? theme.colors.textPrimary
                    : theme.colors.textSecondary
                }
                strokeWidth={theme.icons.strokeWidth}
              />
            )}
            {isPrivacyEnabled ? <View style={styles.privacyActiveDot} /> : null}
          </Pressable>

          <Pressable
            onPress={onLogout}
            onHoverIn={() => setHoveredUtil('logout')}
            onHoverOut={() =>
              setHoveredUtil((prev) => (prev === 'logout' ? null : prev))
            }
            accessibilityRole="button"
            accessibilityLabel="Cerrar sesión"
            style={({ pressed }) => [
              styles.utilCircle,
              hoveredUtil === 'logout' && styles.utilCircleDangerHover,
              webPointer,
              pressed && styles.pressed,
            ]}
          >
            <LogOut
              size={16}
              color={
                hoveredUtil === 'logout'
                  ? theme.colors.danger
                  : theme.colors.textSecondary
              }
              strokeWidth={theme.icons.strokeWidth}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  barOuter: {
    width: '100%' as const,
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
    zIndex: 60,
  },
  barInner: {
    width: '100%' as const,
    maxWidth: 1200,
    height: '100%' as const,
    paddingHorizontal: 24,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 16,
  },
  barInnerCompact: {
    paddingHorizontal: 16,
    gap: 10,
  },
  brandBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 9,
    flexShrink: 0,
  },
  brandName: {
    color: theme.colors.textPrimary,
    fontSize: 16.5,
    ...theme.typography.docTitle,
    letterSpacing: -0.35,
  },
  navLinksRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  navLinksRowCompact: {
    gap: 4,
  },
  navItem: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 7,
    minWidth: 0,
    maxWidth: '100%' as const,
    flexShrink: 1,
    overflow: 'hidden' as const,
  },
  navItemCompact: {
    paddingHorizontal: 11,
    gap: 6,
  },
  navItemHover: {
    backgroundColor: theme.colors.pillBg,
    borderColor: theme.colors.glassBorder,
  },
  navItemActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentBorder,
  },
  navIconWrap: {
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  navLabel: {
    color: theme.colors.textSecondary,
    fontSize: 13.5,
    flexShrink: 1,
    minWidth: 0,
    ...theme.typography.bodyMedium,
  },
  navLabelActive: {
    color: theme.colors.textPrimary,
    ...theme.typography.bodySemiBold,
  },
  utilsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    flexShrink: 0,
  },
  utilCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
    position: 'relative' as const,
  },
  utilCircleHover: {
    backgroundColor: theme.colors.pillHover,
    borderColor: theme.colors.glassBorderStrong,
  },
  utilCircleActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentBorder,
  },
  utilCircleDangerHover: {
    backgroundColor: theme.colors.dangerSoft,
    borderColor: theme.colors.dangerBorder,
  },
  privacyActiveDot: {
    position: 'absolute' as const,
    top: 7,
    right: 7,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: theme.colors.accent,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
});
