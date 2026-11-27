import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Href, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LayoutDashboard,
  Lightbulb,
  LogOut,
  LucideIcon,
  User,
} from 'lucide-react-native';
import { useResponsive } from '@/hooks/useResponsive';
import { FinanzAIAssistantModal } from '@/components/finance/FinanzAIAssistantModal';
import { FinanzAITriggerButton } from '@/components/ui/FinanzAITriggerButton';
import { PrivacyToggleButton } from '@/components/ui/PrivacyToggleButton';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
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
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleLogout = async () => {
    await logoutUser();
    router.replace('/');
  };

  if (isDesktop) {
    return (
      <View style={styles.desktopRoot}>
        {/* Sidebar izquierdo estilo Titanium Monochrome */}
        <View style={styles.sidebarWrapper}>
          <BlurView
            intensity={35}
            tint={theme.colors.blurTint}
            style={styles.sidebarBlur}
          >
            <View style={styles.sidebarInner}>
              {/* Cabecera de Marca */}
              <View style={styles.brandSection}>
                <View style={styles.brandTitleRow}>
                  <View style={styles.brandCoralDot} />
                  <Text style={styles.brandTitle}>FinanzApp</Text>
                </View>
                <View style={styles.brandBadge}>
                  <Text style={styles.brandBadgeText}>CLP</Text>
                </View>
              </View>

              <View style={styles.sidebarDivider} />

              {/* Secciones de Navegación */}
              <View style={styles.navList}>
                <Text style={styles.navSectionLabel}>MENÚ</Text>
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
                        styles.sidebarItem,
                        isActive && styles.sidebarItemActive,
                        pressed && styles.itemPressed,
                      ]}
                    >
                      <IconComponent
                        size={theme.icons.size}
                        color={
                          isActive
                            ? theme.colors.voltText
                            : theme.colors.textSecondary
                        }
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text
                        style={[
                          styles.sidebarItemText,
                          isActive && styles.sidebarItemTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}

                {/* Acceso Directo al Asistente Cuantitativo */}
                <FinanzAITriggerButton variant="sidebar" />
              </View>

              {/* Pie del Sidebar: Tema, Modo Privado y Cerrar sesión */}
              <View style={styles.sidebarFooter}>
                <View style={styles.sidebarDivider} />
                <ThemeToggleButton
                  variant="pill"
                  style={styles.sidebarFooterBtn}
                />
                <PrivacyToggleButton style={styles.sidebarFooterBtn} />
                <Pressable
                  onPress={handleLogout}
                  style={({ pressed }) => [
                    styles.sidebarLogoutButton,
                    pressed && styles.itemPressed,
                  ]}
                >
                  <LogOut
                    size={18}
                    color={theme.colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.sidebarLogoutText}>Cerrar sesión</Text>
                </Pressable>
              </View>
            </View>
          </BlurView>
        </View>

        {/* Área de Contenido Principal */}
        <View style={styles.desktopContent}>{children}</View>

        {/* Modal Universal Asistente Rápido FinanzAI */}
        <FinanzAIAssistantModal />
      </View>
    );
  }

  // Vista Móvil: Barra inferior flotante estilo Glass Pill
  return (
    <View style={styles.mobileRoot}>
      <View style={styles.mobileContent}>{children}</View>

      {/* Botón Flotante Global Asistente FinanzAI */}
      <FinanzAITriggerButton variant="fab" />

      {/* Modal Universal Asistente Rápido FinanzAI */}
      <FinanzAIAssistantModal />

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
  // Desktop / Tablet
  desktopRoot: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
    flexDirection: 'row' as const,
    backgroundColor: theme.colors.canvas,
  },
  sidebarWrapper: {
    width: 260,
    borderRightWidth: 1,
    borderRightColor: theme.colors.divider,
    backgroundColor: theme.colors.shell,
  },
  sidebarBlur: {
    flex: 1,
  },
  sidebarInner: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xl,
    justifyContent: 'space-between' as const,
  },
  brandSection: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing.sm,
  },
  brandTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  brandCoralDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.accent,
  },
  brandTitle: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    ...theme.typography.docTitle,
  },
  brandBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  brandBadgeText: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  sidebarDivider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: theme.spacing.lg,
  },
  navList: {
    flex: 1,
    gap: 6,
  },
  navSectionLabel: {
    color: theme.colors.textMuted,
    ...theme.typography.eyebrow,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  sidebarItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
  },
  sidebarItemActive: {
    backgroundColor: theme.colors.voltBg,
  },
  sidebarItemText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    ...theme.typography.bodySemiBold,
  },
  sidebarItemTextActive: {
    color: theme.colors.voltText,
  },
  sidebarFooter: {
    width: '100%' as const,
  },
  sidebarFooterBtn: {
    marginBottom: 10,
    width: '100%' as const,
    justifyContent: 'center' as const,
  },
  sidebarLogoutButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  sidebarLogoutText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    ...theme.typography.bodyMedium,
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
