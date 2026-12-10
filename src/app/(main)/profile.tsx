import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextStyle,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Palette,
  Share2,
  User as UserIcon,
} from 'lucide-react-native';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { IphoneWidgetsSection } from '@/components/profile/IphoneWidgetsSection';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  AmbientHeroCard,
  FintechCheckIcon,
  FintechCopyIcon,
  FintechLogoutIcon,
} from '@/components/ui/AmbientHeroCard';
import { GlassInput } from '@/components/ui/GlassInput';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import {
  getCurrentUser,
  logoutUser,
  updateUserProfile,
  User,
} from '@/lib/api';
import { AppTheme } from '@/theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const { isMobile } = useResponsive();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  // Estado formulario Datos Personales (Nombre y Correo)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoSuccess, setInfoSuccess] = useState<string | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);

  // Estado formulario Contraseña
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [loggingOut, setLoggingOut] = useState(false);
  const [idCopied, setIdCopied] = useState(false);

  const handleCopyId = async () => {
    if (!user?.id) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(user.id);
      }
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 2500);
    } catch {
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 2500);
    }
  };

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (!active) return;
        if (!currentUser) {
          router.replace('/(auth)/login');
          return;
        }
        setUser(currentUser);
        setName(currentUser.name);
        setEmail(currentUser.email);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  const handleSavePersonalInfo = async () => {
    setInfoError(null);
    setInfoSuccess(null);

    if (!name.trim()) {
      setInfoError('El nombre no puede estar vacío.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setInfoError('Ingresa un correo electrónico válido.');
      return;
    }

    setSavingInfo(true);
    try {
      const updated = await updateUserProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
      });
      setUser(updated);
      setName(updated.name);
      setEmail(updated.email);
      setInfoSuccess('Nombre y correo electrónico actualizados correctamente.');
    } catch (err) {
      setInfoError(
        err instanceof Error ? err.message : 'Error al actualizar los datos.'
      );
    } finally {
      setSavingInfo(false);
    }
  };

  const handleSavePassword = async () => {
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Ingresa tu contraseña actual.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('La confirmación de contraseña no coincide.');
      return;
    }

    setSavingPassword(true);
    try {
      await updateUserProfile({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Contraseña actualizada con éxito.');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Error al cambiar la contraseña.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutUser();
      router.replace('/');
    } finally {
      setLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer centered={false} maxWidth={740}>
        <View style={styles.loader}>
          <ActivityIndicator color={theme.colors.accent} size="large" />
        </View>
      </ScreenContainer>
    );
  }

  const initials = (user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <ScreenContainer centered={false} maxWidth={740}>
      <View style={styles.pageStack}>
        {/* Hero Ambiental del Perfil */}
        <AmbientHeroCard
          capsuleLabel={`Configuración de Cuenta · ${user?.currency || 'CLP'}`}
          capsuleIcon={
            initials ? (
              <Text style={styles.capsuleInitials}>{initials}</Text>
            ) : (
              <UserIcon
                size={12}
                color={theme.colors.textPrimary}
                strokeWidth={theme.icons.strokeWidth}
              />
            )
          }
          flameCount={1}
          ringPercent={100}
          eyebrowLabel="Perfil sincronizado y activo"
          badgeText={`${user?.currency || 'CLP'} · Activo`}
          badgeArrow="↑"
          heroValue={user?.name || 'Usuario'}
          subtitle={`${user?.email || ''} · ID: ${(user?.id || '').slice(0, 12)}...`}
          actions={[
            {
              id: 'copy-id',
              label: idCopied ? 'Copiado' : 'Copiar ID',
              icon: <FintechCopyIcon active={idCopied} />,
              onPress: handleCopyId,
              active: idCopied,
            },
            {
              id: 'save-info',
              label: savingInfo ? 'Guardando' : 'Guardar',
              icon: <FintechCheckIcon />,
              onPress: handleSavePersonalInfo,
              disabled: savingInfo,
            },
            {
              id: 'logout',
              label: 'Salir',
              icon: <FintechLogoutIcon />,
              onPress: handleLogout,
            },
          ]}
        />

        {/* Tarjeta de Apariencia / Tema Oscuro y Claro */}
        <GlassCard>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, styles.sectionIconAccent]}>
              <Palette
                size={theme.icons.size}
                color={theme.colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <View style={styles.sectionTitleCol}>
              <Text style={styles.sectionTitle}>Apariencia</Text>
              <Text style={styles.sectionSubtitle}>
                Elige entre modo Oscuro (por defecto) o Claro. Tu preferencia se guarda automáticamente en este dispositivo.
              </Text>
            </View>
          </View>
          <ThemeToggleButton variant="segmented" />
        </GlassCard>

        {/* Tarjeta de Widgets para iPhone, Atajos de Apple y Automatización Apple Pay */}
        <IphoneWidgetsSection />

        {/* Tarjeta de ID de Usuario para Compartir */}
        <GlassCard>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, styles.sectionIconAccent]}>
              <Share2
                size={theme.icons.size}
                color={theme.colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <View style={styles.sectionTitleCol}>
              <Text style={styles.sectionTitle}>
                Tu ID de Usuario (Ahorro Compartido)
              </Text>
              <Text style={styles.sectionSubtitle}>
                Comparte este código con tu pareja para que pueda vincularte a sus cuentas de ahorro y verlas juntos en tiempo real.
              </Text>
            </View>
          </View>

          <View style={styles.userIdContainer}>
            <View style={styles.userIdBox}>
              <Text style={styles.userIdLabel}>CÓDIGO ÚNICO DE TU CUENTA</Text>
              <Text selectable style={styles.userIdValue}>
                {user?.id}
              </Text>
            </View>
            <Pressable
              onPress={handleCopyId}
              style={({ pressed }) => [
                styles.copyIdBtn,
                idCopied && styles.copyIdBtnActive,
                pressed && styles.pressed,
              ]}
            >
              {idCopied ? (
                <>
                  <Check
                    size={14}
                    color={theme.colors.success}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.copyIdBtnTextActive}>¡Copiado!</Text>
                </>
              ) : (
                <>
                  <Copy
                    size={14}
                    color={theme.colors.textPrimary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.copyIdBtnText}>Copiar ID</Text>
                </>
              )}
            </Pressable>
          </View>
        </GlassCard>

        {/* Sección 1: Modificar Nombre y Correo Electrónico */}
        <GlassCard>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconBox}>
              <UserIcon
                size={theme.icons.size}
                color={theme.colors.textPrimary}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <View style={styles.sectionTitleCol}>
              <Text style={styles.sectionTitle}>Datos Personales</Text>
              <Text style={styles.sectionSubtitle}>
                Modifica tu nombre visible y tu correo electrónico de acceso.
              </Text>
            </View>
          </View>

          <View style={[styles.formGrid, isMobile && styles.formGridMobile]}>
            <View style={styles.formCol}>
              <GlassInput
                label="Nombre Completo"
                placeholder="Tu nombre"
                value={name}
                onChangeText={setName}
              />
            </View>
            <View style={styles.formCol}>
              <GlassInput
                label="Correo Electrónico"
                placeholder="tu@correo.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>
          </View>

          {infoError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{infoError}</Text>
            </View>
          ) : null}

          {infoSuccess ? (
            <View style={styles.successBanner}>
              <CheckCircle2
                size={15}
                color={theme.colors.success}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.successBannerText}>{infoSuccess}</Text>
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            <TeslaButton
              title="Guardar Nombre y Correo"
              onPress={handleSavePersonalInfo}
              loading={savingInfo}
            />
          </View>
        </GlassCard>

        {/* Sección 2: Modificar Contraseña */}
        <GlassCard>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconBox}>
              <KeyRound
                size={theme.icons.size}
                color={theme.colors.textPrimary}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <View style={styles.sectionTitleCol}>
              <Text style={styles.sectionTitle}>Seguridad y Contraseña</Text>
              <Text style={styles.sectionSubtitle}>
                Actualiza tu contraseña de acceso (mínimo 6 caracteres).
              </Text>
            </View>

            <Pressable
              onPress={() => setShowPasswords((prev) => !prev)}
              style={styles.toggleVisibilityBtn}
            >
              {showPasswords ? (
                <EyeOff
                  size={14}
                  color={theme.colors.textSecondary}
                  strokeWidth={theme.icons.strokeWidth}
                />
              ) : (
                <Eye
                  size={14}
                  color={theme.colors.textSecondary}
                  strokeWidth={theme.icons.strokeWidth}
                />
              )}
              <Text style={styles.toggleVisibilityText}>
                {showPasswords ? 'Ocultar' : 'Mostrar'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.passwordFieldsStack}>
            <GlassInput
              label="Contraseña Actual"
              placeholder="Ingresa tu contraseña actual"
              secureTextEntry={!showPasswords}
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />

            <View style={[styles.formGrid, isMobile && styles.formGridMobile]}>
              <View style={styles.formCol}>
                <GlassInput
                  label="Nueva Contraseña"
                  placeholder="Mínimo 6 caracteres"
                  secureTextEntry={!showPasswords}
                  value={newPassword}
                  onChangeText={setNewPassword}
                />
              </View>
              <View style={styles.formCol}>
                <GlassInput
                  label="Confirmar Nueva Contraseña"
                  placeholder="Repite la nueva contraseña"
                  secureTextEntry={!showPasswords}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
              </View>
            </View>
          </View>

          {passwordError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{passwordError}</Text>
            </View>
          ) : null}

          {passwordSuccess ? (
            <View style={styles.successBanner}>
              <CheckCircle2
                size={15}
                color={theme.colors.success}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.successBannerText}>{passwordSuccess}</Text>
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            <TeslaButton
              title="Actualizar Contraseña"
              onPress={handleSavePassword}
              loading={savingPassword}
            />
          </View>
        </GlassCard>

        {/* Sección 3: Cerrar Sesión */}
        <GlassCard>
          <View style={styles.logoutRow}>
            <View style={styles.logoutTextCol}>
              <View style={styles.logoutTitleRow}>
                <LogOut
                  size={18}
                  color={theme.colors.danger}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text style={styles.sectionTitle}>
                  Cerrar Sesión en este Dispositivo
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Tus cuentas, gastos fijos y pronósticos quedan respaldados de forma segura en la nube.
              </Text>
            </View>

            <TeslaButton
              title="Cerrar Sesión"
              variant="secondary"
              onPress={handleLogout}
              loading={loggingOut}
            />
          </View>
        </GlassCard>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: AppTheme) => ({
  loader: {
    paddingVertical: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    width: '100%' as const,
  },
  pageStack: {
    width: '100%' as const,
    alignSelf: 'stretch' as const,
    flexGrow: 1,
    gap: 14,
    paddingBottom: theme.spacing.xxl,
  },
  capsuleInitials: {
    color: theme.colors.textPrimary,
    fontSize: 10,
    ...theme.typography.bodyBold,
  },
  sectionHeader: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing.md,
    marginBottom: 18,
  },
  sectionIconBox: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    flexShrink: 0,
    borderRadius: theme.icons.badgeRadius,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  sectionIconAccent: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  sectionTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    ...theme.typography.cardTitle,
  },
  sectionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    ...theme.typography.body,
  },
  toggleVisibilityBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  toggleVisibilityText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  formGrid: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    gap: theme.spacing.md,
  },
  formGridMobile: {
    flexDirection: 'column' as const,
  },
  formCol: {
    flex: 1,
    width: '100%' as const,
    minWidth: 0,
  },
  passwordFieldsStack: {
    width: '100%' as const,
    gap: theme.spacing.md,
  },
  errorBanner: {
    width: '100%' as const,
    marginTop: 14,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
  },
  errorBannerText: {
    color: theme.colors.danger,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  successBanner: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    marginTop: 14,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  successBannerText: {
    color: theme.colors.success,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    flex: 1,
  },
  actionsRow: {
    width: '100%' as const,
    marginTop: theme.spacing.base,
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'flex-end' as const,
  },
  logoutRow: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.base,
  },
  logoutTextCol: {
    flex: 1,
    minWidth: 160,
    maxWidth: '100%' as const,
    gap: 6,
  },
  logoutTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  userIdContainer: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.surfaceTonal,
    marginTop: theme.spacing.sm,
  },
  userIdBox: {
    flex: 1,
    minWidth: 160,
    maxWidth: '100%' as const,
    gap: 4,
  },
  userIdLabel: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  userIdValue: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    flexShrink: 1,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
    ...(Platform.OS === 'web'
      ? ({ overflowWrap: 'anywhere' } as unknown as TextStyle)
      : {}),
  },
  copyIdBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    flexShrink: 0,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  copyIdBtnActive: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  copyIdBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  copyIdBtnTextActive: {
    color: theme.colors.success,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  pressed: {
    opacity: 0.75,
  },
});
