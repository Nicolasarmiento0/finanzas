import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  RefreshCw,
} from 'lucide-react-native';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { API_BASE_URL, loginUser } from '@/lib/api';
import { AppTheme } from '@/theme/tokens';

type ApiHealthState = 'checking' | 'online' | 'offline';
type FocusedField = 'email' | 'password' | null;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  code: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(code) as Error & { code?: string };
      err.code = code;
      reject(err);
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  });
}

function isNetworkOrTimeoutError(err: {
  message?: string;
  code?: string;
}): boolean {
  const msg = (err.message || '').toLowerCase();
  const code = (err.code || '').toLowerCase();
  return (
    code === 'auth_timeout' ||
    msg.includes('abort') ||
    msg.includes('timeout') ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('load failed')
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const { isMobile } = useResponsive();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isMountedRef = useRef(true);
  const isWeb = Platform.OS === 'web';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusedField>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [apiHealth, setApiHealth] = useState<ApiHealthState>('checking');

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const checkApiHealth = useCallback(async () => {
    setApiHealth('checking');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`${API_BASE_URL}/`, {
        signal: controller.signal,
      });
      if (isMountedRef.current) {
        setApiHealth(res.ok ? 'online' : 'offline');
      }
    } catch {
      if (isMountedRef.current) {
        setApiHealth('offline');
      }
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    void checkApiHealth();
  }, [checkApiHealth]);

  const handleLogin = async () => {
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('Ingresa un correo electrónico válido.');
      return;
    }

    if (!password) {
      setErrorMessage('Ingresa tu contraseña.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      await withTimeout(loginUser(cleanEmail, password), 10000, 'AUTH_TIMEOUT');
      if (isMountedRef.current) {
        setApiHealth('online');
      }
      router.replace('/(main)/dashboard');
    } catch (err) {
      const errObj =
        err && typeof err === 'object'
          ? (err as { message?: string; code?: string })
          : { message: typeof err === 'string' ? err : undefined };

      if (isMountedRef.current) {
        if (isNetworkOrTimeoutError(errObj)) {
          setApiHealth('offline');
          setErrorMessage(
            `No se pudo conectar al servidor (${API_BASE_URL}). Verifica tu conexión e intenta de nuevo.`
          );
        } else {
          setErrorMessage(errObj.message || 'No se pudo iniciar sesión.');
        }
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  const webSafeAreaStyle = isWeb
    ? ({
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      } as unknown as ViewStyle)
    : undefined;

  return (
    <SafeAreaView
      style={[styles.safeArea, webSafeAreaStyle]}
      edges={isWeb ? [] : ['top', 'bottom', 'left', 'right']}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            isMobile && styles.scrollContentMobile,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Barra superior discreta */}
          <View style={styles.topBar}>
            <View style={styles.brandLockup}>
              <BrandLogo size={42} />
              <Text style={styles.brandTitle}>FinanzApp</Text>
            </View>

            <View style={styles.topRightRow}>
              <Pressable
                onPress={() => void checkApiHealth()}
                style={({ pressed }) => [
                  styles.healthPill,
                  pressed && styles.buttonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Verificar conexión con la API"
              >
                <View
                  style={[
                    styles.healthDot,
                    {
                      backgroundColor:
                        apiHealth === 'online'
                          ? theme.colors.success
                          : apiHealth === 'offline'
                            ? theme.colors.danger
                            : theme.colors.warning,
                    },
                  ]}
                />
                <Text numberOfLines={1} ellipsizeMode="tail" style={styles.healthText}>
                  {apiHealth === 'online'
                    ? 'API Conectada'
                    : apiHealth === 'offline'
                      ? 'API Offline · Reintentar'
                      : 'Verificando API...'}
                </Text>
                {apiHealth === 'offline' ? (
                  <RefreshCw
                    size={12}
                    color={theme.colors.textSecondary}
                    strokeWidth={2}
                  />
                ) : null}
              </Pressable>

              <ThemeToggleButton variant="icon" style={styles.themeBtn} />
            </View>
          </View>

          {/* Cabecera Titanium Monochrome */}
          <View style={styles.heroSection}>
            <Text style={styles.brandTag}>FINANZAPP OS · TITANIUM</Text>
            <Text style={styles.heroTitle}>
              Inicia sesión en tu Panel Financiero
            </Text>
            <Text style={styles.heroSubtitle}>
              Patrimonio en CLP, presupuesto diario, tarjetas, metas de ahorro y
              diagnóstico financiero sincronizados con Cloudflare D1.
            </Text>
          </View>

          {/* Tarjeta Principal */}
          <GlassCard style={styles.authCard}>
            <View style={styles.authCardContent}>
              <View style={styles.modeToggleContainer}>
                <Pressable
                  onPress={() => setErrorMessage(null)}
                  style={[styles.modeToggleBtn, styles.modeToggleBtnActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: true }}
                >
                  <Text
                    style={[
                      styles.modeToggleText,
                      styles.modeToggleTextActive,
                    ]}
                  >
                    Iniciar Sesión
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => router.push('/(auth)/register')}
                  style={({ pressed }) => [
                    styles.modeToggleBtn,
                    pressed && styles.buttonPressed,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: false }}
                >
                  <Text style={styles.modeToggleText}>Crear Cuenta</Text>
                </Pressable>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Correo Electrónico</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    focusedField === 'email' && styles.inputWrapperFocused,
                  ]}
                >
                  <Mail
                    size={17}
                    color={theme.colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="tu@correo.cl"
                    placeholderTextColor={theme.colors.textMuted}
                    selectionColor={theme.colors.accent}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() =>
                      setFocusedField((prev) =>
                        prev === 'email' ? null : prev
                      )
                    }
                    style={[
                      styles.textInput,
                      Platform.OS === 'web' &&
                        ({ outlineStyle: 'none', outlineWidth: 0 } as any),
                    ]}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Contraseña</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    focusedField === 'password' && styles.inputWrapperFocused,
                  ]}
                >
                  <Lock
                    size={17}
                    color={theme.colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    placeholderTextColor={theme.colors.textMuted}
                    selectionColor={theme.colors.accent}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() =>
                      setFocusedField((prev) =>
                        prev === 'password' ? null : prev
                      )
                    }
                    style={[
                      styles.textInput,
                      Platform.OS === 'web' &&
                        ({ outlineStyle: 'none', outlineWidth: 0 } as any),
                    ]}
                    secureTextEntry={!showPassword}
                    returnKeyType="done"
                    onSubmitEditing={() => void handleLogin()}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword
                        ? 'Ocultar contraseña'
                        : 'Mostrar contraseña'
                    }
                  >
                    {showPassword ? (
                      <EyeOff
                        size={17}
                        color={theme.colors.textMuted}
                        strokeWidth={1.8}
                      />
                    ) : (
                      <Eye
                        size={17}
                        color={theme.colors.textMuted}
                        strokeWidth={1.8}
                      />
                    )}
                  </Pressable>
                </View>
              </View>

              {errorMessage ? (
                <View style={styles.feedbackBanner}>
                  <Text style={styles.feedbackText}>{errorMessage}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={() => void handleLogin()}
                disabled={loading}
                style={({ pressed }) => [
                  styles.primaryButton,
                  loading && styles.primaryButtonDisabled,
                  pressed && !loading && styles.buttonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Entrar a FinanzApp"
              >
                <Text style={styles.primaryButtonText}>
                  {loading ? 'Conectando...' : 'Entrar a FinanzApp'}
                </Text>
                <ArrowRight
                  size={16}
                  color={theme.colors.accentText}
                  strokeWidth={2.1}
                />
              </Pressable>
            </View>
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: AppTheme) => ({
  safeArea: {
    flex: 1,
    width: '100%' as const,
    maxWidth: '100%' as const,
    overflow: 'hidden' as const,
    backgroundColor: theme.colors.canvas,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  scrollView: {
    flex: 1,
    width: '100%' as const,
    ...(Platform.OS === 'web'
      ? ({ overflowX: 'hidden', WebkitOverflowScrolling: 'touch' } as unknown as ViewStyle)
      : {}),
  },
  scrollContent: {
    width: '100%' as const,
    maxWidth: 460,
    alignSelf: 'center' as const,
    flexGrow: 1,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.xxl,
    gap: theme.spacing.xl,
  },
  scrollContentMobile: {
    paddingHorizontal: theme.spacing.base,
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
    minWidth: 0,
  },
  topRightRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    flexShrink: 1,
    minWidth: 0,
  },
  brandLockup: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    flexShrink: 0,
  },
  brandTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    ...theme.typography.docTitle,
    letterSpacing: -0.4,
  },
  healthPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    paddingHorizontal: 11,
    height: 36,
    maxWidth: '100%' as const,
    minWidth: 0,
    flexShrink: 1,
    overflow: 'hidden' as const,
  },
  healthDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    flexShrink: 0,
  },
  healthText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    flexShrink: 1,
    minWidth: 0,
    ...theme.typography.bodySemiBold,
  },
  themeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    flexShrink: 0,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.glassBorder,
  },
  heroSection: {
    gap: theme.spacing.xs,
  },
  brandTag: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: theme.colors.textPrimary,
    fontSize: 26,
    lineHeight: 32,
    ...theme.typography.docTitle,
  },
  heroSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2,
    ...theme.typography.body,
  },
  authCard: {
    borderRadius: theme.radius.xl,
  },
  authCardContent: {
    gap: theme.spacing.md,
    padding: 4,
  },
  modeToggleContainer: {
    flexDirection: 'row' as const,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.pillBg,
    padding: 4,
  },
  modeToggleBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: theme.radius.squircle,
    alignItems: 'center' as const,
  },
  modeToggleBtnActive: {
    backgroundColor: theme.colors.voltBg,
  },
  modeToggleText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.bodyBold,
  },
  modeToggleTextActive: {
    color: theme.colors.voltText,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  inputWrapper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    height: 48,
    minWidth: 0,
  },
  inputWrapperFocused: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.cardElevated,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    color: theme.colors.textPrimary,
    fontSize: Platform.OS === 'web' ? 16 : 15,
    ...theme.typography.body,
  },
  feedbackBanner: {
    borderRadius: theme.radius.squircle,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
    padding: theme.spacing.md,
  },
  feedbackText: {
    color: theme.colors.danger,
    fontSize: 13,
    ...theme.typography.bodyMedium,
  },
  primaryButton: {
    marginTop: theme.spacing.xs,
    borderRadius: theme.radius.md,
    height: 50,
    backgroundColor: theme.colors.accent,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.sm,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: theme.colors.accentText,
    fontSize: 15,
    ...theme.typography.bodyBold,
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
