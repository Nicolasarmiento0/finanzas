import React, { useId, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { GlassInput } from '@/components/ui/GlassInput';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { registerUser } from '@/lib/api';
import { AppTheme } from '@/theme/tokens';

export default function RegisterScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleRegister = async () => {
    setErrorMessage(null);

    if (!name.trim() || !email.trim() || !password) {
      setErrorMessage('Completa todos los campos para crear tu cuenta.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      await registerUser(name, email, password);
      router.replace('/(main)/dashboard');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo crear la cuenta.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer maxWidth={440}>
      <View style={styles.heroOuter}>
        <View style={styles.heroShell}>
          <View pointerEvents="none" style={styles.topSpecular} />

          <View style={styles.backdropSvgWrap} pointerEvents="none">
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 320"
              preserveAspectRatio="none"
            >
              <Defs>
                <RadialGradient
                  id={`registerCoralGlow-${rawId}`}
                  cx="55%"
                  cy="24%"
                  rx="62%"
                  ry="55%"
                >
                  <Stop
                    offset="0%"
                    stopColor="#FA6B6B"
                    stopOpacity={theme.isDark ? '0.14' : '0.07'}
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
                fill={`url(#registerCoralGlow-${rawId})`}
              />
            </Svg>
          </View>

          <View style={styles.topBar}>
            <View style={styles.brandPill}>
              <View style={styles.coralDot} />
              <Text style={styles.brand}>FinanzApp</Text>
            </View>
            <ThemeToggleButton variant="icon" />
          </View>

          <Text style={styles.title}>Crear cuenta</Text>
          <Text style={styles.subtitle}>
            Regístrate para sincronizar tus finanzas en CLP en todos tus dispositivos.
          </Text>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <GlassInput
            label="Nombre"
            placeholder="Tu nombre"
            autoCapitalize="words"
            value={name}
            onChangeText={setName}
          />

          <GlassInput
            label="Correo electrónico"
            placeholder="tu@correo.cl"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
          />

          <GlassInput
            label="Contraseña"
            placeholder="Mínimo 6 caracteres"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={handleRegister}
          />

          <TeslaButton
            title="Registrarme"
            variant="accent"
            onPress={handleRegister}
            loading={loading}
            style={styles.registerButton}
          />

          <View style={styles.divider} />

          <TeslaButton
            title="Volver a Iniciar sesión"
            variant="secondary"
            onPress={() => router.back()}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: AppTheme) => ({
  heroOuter: {
    width: '100%' as const,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    ...theme.shadows.card,
  },
  heroShell: {
    width: '100%' as const,
    position: 'relative' as const,
    overflow: 'hidden' as const,
    borderRadius: theme.radius.xl - 1,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 24,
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
  backdropSvgWrap: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 14,
  },
  brandPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
  },
  coralDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.accent,
  },
  brand: {
    color: theme.colors.textPrimary,
    ...theme.typography.eyebrow,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    ...theme.typography.docTitle,
    marginBottom: theme.spacing.sm,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    ...theme.typography.body,
    marginBottom: 24,
  },
  errorBox: {
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 14,
    paddingVertical: theme.spacing.md,
    marginBottom: 18,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 13,
    ...theme.typography.bodyMedium,
  },
  registerButton: {
    marginTop: 6,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: 24,
  },
});
