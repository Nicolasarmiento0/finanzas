import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  CheckSquare,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import { GlassInput } from '@/components/ui/GlassInput';
import { TeslaButton } from '@/components/ui/TeslaButton';
import {
  AccordionToggle,
  triggerAccordionAnimation,
} from '@/components/ui/AccordionToggle';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import {
  Account,
  API_BASE_URL,
  createWidgetToken,
  getAccounts,
  getWidgetSummary,
  getWidgetTokens,
  revokeWidgetToken,
  updateWidgetToken,
  WidgetSummaryResponse,
  WidgetTokenInfo,
} from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import {
  buildFixedWidgetScript,
  buildVariablesWidgetScript,
} from '@/lib/scriptableTemplates';
import { AppTheme } from '@/theme/tokens';

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback abajo para navegadores iOS Safari sin permiso asíncrono
  }

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

function getPwaBaseUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://finanzapp.nsarmiento.workers.dev';
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return 'Sin uso aún';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  const d = String(parsed.getDate()).padStart(2, '0');
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const y = parsed.getFullYear();
  return `${d}/${m}/${y}`;
}

export function IphoneWidgetsSection() {
  const router = useRouter();
  const { isMobile } = useResponsive();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [tokens, setTokens] = useState<WidgetTokenInfo[]>([]);
  const [summary, setSummary] = useState<WidgetSummaryResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Formulario de generación de token
  const [label, setLabel] = useState('iPhone Widgets');
  const [defaultCheckingId, setDefaultCheckingId] = useState<string>('');
  const [defaultFixedId, setDefaultFixedId] = useState<string>('');
  const [privacyMask, setPrivacyMask] = useState(false);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Token recién creado (visible 1 sola vez)
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<{
    raw: string;
    info: WidgetTokenInfo;
  } | null>(null);

  // Estados de copia, edición y revocación
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [updatingTokenId, setUpdatingTokenId] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [showEndpointsDrawer, setShowEndpointsDrawer] = useState(false);

  const pwaBaseUrl = useMemo(() => getPwaBaseUrl(), []);
  const checkingAccounts = useMemo(
    () => accounts.filter((a) => a.type === 'checking'),
    [accounts]
  );

  const loadWidgetData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError(null);

    try {
      const [accList, tokenList, summaryRes] = await Promise.all([
        getAccounts().catch(() => [] as Account[]),
        getWidgetTokens().catch(() => [] as WidgetTokenInfo[]),
        getWidgetSummary({ tz: 'America/Santiago' }).catch(() => null),
      ]);
      setAccounts(accList);
      setTokens(tokenList);
      setSummary(summaryRes);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la configuración de widgets.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWidgetData(false);
  }, [loadWidgetData]);

  const handleCopy = async (key: string, value: string) => {
    await copyTextToClipboard(value);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2400);
  };

  const handleCreateToken = async () => {
    setActionError(null);
    setCreating(true);
    try {
      const result = await createWidgetToken({
        label: label.trim() || 'iPhone Widgets',
        default_checking_account_id: defaultCheckingId || null,
        default_fixed_account_id: defaultFixedId || null,
        privacy_mask: privacyMask,
        expires_in_days: 365,
      });
      setNewlyCreatedToken({ raw: result.token, info: result.widget_token });
      setTokens((prev) => [result.widget_token, ...prev]);
      setLabel('iPhone Widgets');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Error al generar el Widget Token.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleToggleTokenPrivacy = async (token: WidgetTokenInfo) => {
    setActionError(null);
    setUpdatingTokenId(token.id);
    try {
      const updated = await updateWidgetToken(token.id, {
        privacy_mask: !token.privacy_mask,
      });
      setTokens((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Error al actualizar Modo Privacidad.'
      );
    } finally {
      setUpdatingTokenId(null);
    }
  };

  const handleRevokeToken = async (id: string) => {
    setActionError(null);
    setRevokingId(id);
    try {
      await revokeWidgetToken(id);
      setTokens((prev) => prev.filter((t) => t.id !== id));
      if (newlyCreatedToken?.info.id === id) {
        setNewlyCreatedToken(null);
      }
      setConfirmRevokeId(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Error al revocar el token.'
      );
    } finally {
      setRevokingId(null);
    }
  };

  const previewMasked = useMemo(() => {
    if (tokens.length > 0) return tokens[0].privacy_mask;
    return privacyMask;
  }, [tokens, privacyMask]);

  const walletProgressColor = useMemo(() => {
    if (!summary) return theme.colors.success;
    if (summary.wallet.status === 'depleted' || summary.wallet.status === 'danger') {
      return theme.colors.danger;
    }
    if (summary.wallet.status === 'warning') {
      return theme.colors.warning;
    }
    return theme.colors.success;
  }, [summary, theme.colors]);

  const fixedProgressColor = useMemo(() => {
    if (!summary) return theme.colors.warning;
    if (summary.fixed.is_all_paid) return theme.colors.success;
    if (summary.fixed.has_urgent_card) return theme.colors.danger;
    return theme.colors.warning;
  }, [summary, theme.colors]);

  const quickEndpoints = useMemo(
    () => [
      {
        key: 'summary',
        label: 'Resumen Widgets (GET)',
        value: `${API_BASE_URL}/widgets/summary?tz=America/Santiago`,
      },
      {
        key: 'variable',
        label: 'Agregar Gasto Variable (POST)',
        value: `${API_BASE_URL}/widgets/variable-expenses`,
      },
      {
        key: 'apple-pay',
        label: 'Automatización Apple Pay (POST)',
        value: `${API_BASE_URL}/widgets/apple-pay`,
      },
      {
        key: 'fixed',
        label: 'Agregar Gasto Fijo (POST)',
        value: `${API_BASE_URL}/widgets/fixed-expenses`,
      },
      {
        key: 'toggle',
        label: 'Marcar Checklist Pagado (POST)',
        value: `${API_BASE_URL}/widgets/toggle-payment`,
      },
      {
        key: 'deeplink-var',
        label: 'Deep Link PWA · Nuevo Gasto Variable',
        value: `${pwaBaseUrl}/dashboard?tab=wallet&action=new-variable`,
      },
      {
        key: 'deeplink-fix',
        label: 'Deep Link PWA · Nuevo Gasto Fijo',
        value: `${pwaBaseUrl}/dashboard?tab=fixed&action=new-fixed`,
      },
    ],
    [pwaBaseUrl]
  );

  return (
    <GlassCard>
      {/* Cabecera */}
      <View style={styles.sectionHeader}>
        <View style={[styles.sectionIconBox, styles.sectionIconAccent]}>
          <Smartphone
            size={theme.icons.size}
            color={theme.colors.accentLink}
            strokeWidth={theme.icons.strokeWidth}
          />
        </View>
        <View style={styles.sectionTitleCol}>
          <View style={styles.eyebrowRow}>
            <Text style={styles.eyebrowText}>VÍA A · $0 · PWA + SCRIPTABLE + ATAJOS</Text>
          </View>
          <Text style={styles.sectionTitle}>Widgets para iPhone & Apple Pay</Text>
          <Text style={styles.sectionSubtitle}>
            Conecta tus 2 widgets en la pantalla de inicio de iPhone (Saldo Variable y Checklist Fijos) y la automatización gratuita de Apple Pay usando un token dedicado y revocable.
          </Text>
        </View>

        <Pressable
          onPress={() => loadWidgetData(true)}
          disabled={refreshing}
          style={({ pressed }) => [styles.refreshBtn, pressed && styles.pressed]}
          accessibilityLabel="Actualizar vista previa de widgets"
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={theme.colors.accentLink} />
          ) : (
            <RefreshCw
              size={14}
              color={theme.colors.textSecondary}
              strokeWidth={theme.icons.strokeWidth}
            />
          )}
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="small" color={theme.colors.accent} />
          <Text style={styles.loaderText}>Cargando vista previa en vivo...</Text>
        </View>
      ) : (
        <View style={styles.bodyStack}>
          {loadError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{loadError}</Text>
            </View>
          ) : null}

          {/* Vista previa en vivo de ambos widgets (tamaño Mediano 4x2) */}
          {summary ? (
            <View style={styles.previewBlock}>
              <View style={styles.previewHeaderRow}>
                <View style={styles.previewTitleWrap}>
                  <Sparkles
                    size={13}
                    color={theme.colors.accentLink}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.blockLabel}>
                    VISTA PREVIA EN VIVO ({summary.period_label.toUpperCase()})
                  </Text>
                </View>
                <Text style={styles.previewHint}>
                  {previewMasked ? 'Modo Privacidad activo' : 'Toca + para probar el acceso rápido'}
                </Text>
              </View>

              <View style={[styles.previewGrid, isMobile && styles.previewGridMobile]}>
                {/* Preview Widget 1: Cuentas Variables */}
                <View style={styles.widgetCard}>
                  <View style={styles.widgetTopRow}>
                    <View style={styles.widgetTitleRow}>
                      <Wallet
                        size={13}
                        color={walletProgressColor}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.widgetEyebrow} numberOfLines={1}>
                        VARIABLES · {summary.period_short.toUpperCase()}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/(main)/dashboard',
                          params: { tab: 'wallet', action: 'new-variable' },
                        })
                      }
                      style={({ pressed }) => [
                        styles.widgetAddBtn,
                        styles.widgetAddBtnAccent,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Plus size={12} color={theme.colors.accentText} strokeWidth={2.5} />
                      <Text style={styles.widgetAddBtnAccentText}>Gasto</Text>
                    </Pressable>
                  </View>

                  <Text style={styles.widgetSubEyebrow}>Saldo disponible actual</Text>
                  <Text
                    style={[
                      styles.widgetKpi,
                      summary.wallet.available_balance < 0 && { color: theme.colors.danger },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {previewMasked
                      ? '$•••••'
                      : formatCLP(summary.wallet.available_balance)}
                  </Text>

                  <View style={styles.widgetProgressTrack}>
                    <View
                      style={[
                        styles.widgetProgressFill,
                        {
                          width: `${Math.min(100, summary.wallet.spent_ratio)}%`,
                          backgroundColor: walletProgressColor,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.widgetMetaRow}>
                    <Text style={styles.widgetMetaText} numberOfLines={1}>
                      {previewMasked
                        ? `${summary.wallet.spent_ratio}% consumido · ${summary.wallet.remaining_days}d`
                        : `${formatCLP(summary.wallet.daily_safe_to_spend)}/día · ${summary.wallet.spent_ratio}% usado`}
                    </Text>
                  </View>

                  <Text style={styles.widgetFooterLine} numberOfLines={1}>
                    {summary.wallet.last_expense
                      ? previewMasked
                        ? `Último: ${summary.wallet.last_expense.title}`
                        : `Último: ${summary.wallet.last_expense.title} (-${formatCLP(
                            summary.wallet.last_expense.amount
                          )})`
                      : 'Sin gastos variables registrados aún'}
                  </Text>
                </View>

                {/* Preview Widget 2: Gastos Fijos y Checklist [mes-año] */}
                <View style={styles.widgetCard}>
                  <View style={styles.widgetTopRow}>
                    <View style={styles.widgetTitleRow}>
                      <CheckSquare
                        size={13}
                        color={fixedProgressColor}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.widgetEyebrow} numberOfLines={1}>
                        FIJOS · {summary.fixed.period_short.toUpperCase()}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/(main)/dashboard',
                          params: { tab: 'fixed', action: 'new-fixed' },
                        })
                      }
                      style={({ pressed }) => [
                        styles.widgetAddBtn,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Plus size={12} color={theme.colors.textPrimary} strokeWidth={2.5} />
                      <Text style={styles.widgetAddBtnText}>Fijo</Text>
                    </Pressable>
                  </View>

                  <View style={styles.widgetFixedKpiRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.widgetSubEyebrow}>Pendiente checklist</Text>
                      <Text
                        style={styles.widgetKpi}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {previewMasked
                          ? '$•••••'
                          : formatCLP(summary.fixed.pending_amount)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.widgetBadgePill,
                        {
                          borderColor: `${fixedProgressColor}55`,
                          backgroundColor: `${fixedProgressColor}1C`,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.widgetBadgeText,
                          { color: fixedProgressColor },
                        ]}
                      >
                        {summary.fixed.paid_count}/{summary.fixed.total_count} ·{' '}
                        {summary.fixed.paid_percent}%
                      </Text>
                    </View>
                  </View>

                  <View style={styles.widgetProgressTrack}>
                    <View
                      style={[
                        styles.widgetProgressFill,
                        {
                          width: `${Math.min(100, summary.fixed.paid_percent)}%`,
                          backgroundColor: fixedProgressColor,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.widgetMiniGrid}>
                    <View style={styles.widgetMiniCol}>
                      <Text style={styles.widgetMiniLabel}>Ingresos</Text>
                      <Text style={styles.widgetMiniValue} numberOfLines={1}>
                        {previewMasked ? '$•••' : formatCLP(summary.fixed.total_income)}
                      </Text>
                    </View>
                    <View style={styles.widgetMiniCol}>
                      <Text style={styles.widgetMiniLabel}>Fijos</Text>
                      <Text style={styles.widgetMiniValue} numberOfLines={1}>
                        {previewMasked
                          ? '$•••'
                          : formatCLP(summary.fixed.total_commitments)}
                      </Text>
                    </View>
                    <View style={styles.widgetMiniCol}>
                      <Text style={styles.widgetMiniLabel}>Libre</Text>
                      <Text
                        style={[
                          styles.widgetMiniValue,
                          {
                            color:
                              summary.fixed.monthly_surplus >= 0
                                ? theme.colors.success
                                : theme.colors.danger,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {previewMasked
                          ? '$•••'
                          : formatCLP(summary.fixed.monthly_surplus)}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {/* Token recién creado (visible 1 sola vez) */}
          {newlyCreatedToken ? (
            <View style={styles.newTokenBanner}>
              <View style={styles.newTokenHeader}>
                <CheckCircle2
                  size={16}
                  color={theme.colors.success}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text style={styles.newTokenTitle}>
                  Widget Token generado ({newlyCreatedToken.info.label})
                </Text>
              </View>
              <Text style={styles.newTokenWarning}>
                Cópialo ahora para pegarlo en Scriptable y Atajos de Apple. Por seguridad, no volverá a mostrarse completo.
              </Text>
              <View style={styles.tokenValueBox}>
                <Text selectable style={styles.tokenValueText}>
                  {newlyCreatedToken.raw}
                </Text>
              </View>
              <View style={styles.newTokenActions}>
                <Pressable
                  onPress={() => handleCopy('new-token', newlyCreatedToken.raw)}
                  style={({ pressed }) => [
                    styles.actionChipBtn,
                    copiedKey === 'new-token' && styles.actionChipBtnActive,
                    pressed && styles.pressed,
                  ]}
                >
                  {copiedKey === 'new-token' ? (
                    <Check size={13} color={theme.colors.success} strokeWidth={2.5} />
                  ) : (
                    <Copy size={13} color={theme.colors.textPrimary} strokeWidth={1.75} />
                  )}
                  <Text
                    style={[
                      styles.actionChipText,
                      copiedKey === 'new-token' && styles.actionChipTextActive,
                    ]}
                  >
                    {copiedKey === 'new-token' ? '¡Token copiado!' : 'Copiar Token'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    handleCopy(
                      'new-config',
                      JSON.stringify(
                        {
                          apiBaseUrl: API_BASE_URL,
                          pwaBaseUrl,
                          widgetToken: newlyCreatedToken.raw,
                        },
                        null,
                        2
                      )
                    )
                  }
                  style={({ pressed }) => [
                    styles.actionChipBtn,
                    copiedKey === 'new-config' && styles.actionChipBtnActive,
                    pressed && styles.pressed,
                  ]}
                >
                  {copiedKey === 'new-config' ? (
                    <Check size={13} color={theme.colors.success} strokeWidth={2.5} />
                  ) : (
                    <Copy size={13} color={theme.colors.textPrimary} strokeWidth={1.75} />
                  )}
                  <Text
                    style={[
                      styles.actionChipText,
                      copiedKey === 'new-config' && styles.actionChipTextActive,
                    ]}
                  >
                    {copiedKey === 'new-config' ? '¡Config copiada!' : 'Copiar Config JSON'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    handleCopy(
                      'new-script-variables',
                      buildVariablesWidgetScript({
                        apiBaseUrl: API_BASE_URL,
                        pwaBaseUrl,
                        widgetToken: newlyCreatedToken.raw,
                      })
                    )
                  }
                  style={({ pressed }) => [
                    styles.actionChipBtn,
                    copiedKey === 'new-script-variables' && styles.actionChipBtnActive,
                    pressed && styles.pressed,
                  ]}
                >
                  {copiedKey === 'new-script-variables' ? (
                    <Check size={13} color={theme.colors.success} strokeWidth={2.5} />
                  ) : (
                    <Code2 size={13} color={theme.colors.accentLink} strokeWidth={1.75} />
                  )}
                  <Text
                    style={[
                      styles.actionChipText,
                      copiedKey === 'new-script-variables' && styles.actionChipTextActive,
                    ]}
                  >
                    {copiedKey === 'new-script-variables'
                      ? '¡Widget 1 copiado!'
                      : 'Script Widget 1 (Variables)'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    handleCopy(
                      'new-script-fixed',
                      buildFixedWidgetScript({
                        apiBaseUrl: API_BASE_URL,
                        pwaBaseUrl,
                        widgetToken: newlyCreatedToken.raw,
                      })
                    )
                  }
                  style={({ pressed }) => [
                    styles.actionChipBtn,
                    copiedKey === 'new-script-fixed' && styles.actionChipBtnActive,
                    pressed && styles.pressed,
                  ]}
                >
                  {copiedKey === 'new-script-fixed' ? (
                    <Check size={13} color={theme.colors.success} strokeWidth={2.5} />
                  ) : (
                    <Code2 size={13} color={theme.colors.warning} strokeWidth={1.75} />
                  )}
                  <Text
                    style={[
                      styles.actionChipText,
                      copiedKey === 'new-script-fixed' && styles.actionChipTextActive,
                    ]}
                  >
                    {copiedKey === 'new-script-fixed'
                      ? '¡Widget 2 copiado!'
                      : 'Script Widget 2 (Fijos)'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setNewlyCreatedToken(null)}
                  style={styles.dismissLinkBtn}
                >
                  <Text style={styles.dismissLinkText}>Ya lo guardé</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Formulario de creación de nuevo Widget Token */}
          <View style={styles.creatorBox}>
            <View style={styles.creatorHeader}>
              <KeyRound
                size={14}
                color={theme.colors.textSecondary}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.blockLabel}>GENERAR NUEVO WIDGET TOKEN (365 DÍAS)</Text>
            </View>

            <GlassInput
              label="Nombre del dispositivo"
              placeholder="Ej. iPhone de Nicolás"
              value={label}
              onChangeText={setLabel}
            />

            {checkingAccounts.length > 0 ? (
              <View style={styles.selectorGroup}>
                <Text style={styles.selectorLabel}>
                  CUENTA CORRIENTE POR DEFECTO (WIDGET 1 & APPLE PAY)
                </Text>
                <View style={styles.chipsWrap}>
                  <Pressable
                    onPress={() => setDefaultCheckingId('')}
                    style={[styles.chip, !defaultCheckingId && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        !defaultCheckingId && styles.chipTextActive,
                      ]}
                    >
                      Automática
                    </Text>
                  </Pressable>
                  {checkingAccounts.map((acc) => {
                    const selected = defaultCheckingId === acc.id;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() => setDefaultCheckingId(acc.id)}
                        style={[styles.chip, selected && styles.chipActive]}
                      >
                        <Text
                          style={[styles.chipText, selected && styles.chipTextActive]}
                        >
                          {acc.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {accounts.length > 0 ? (
              <View style={styles.selectorGroup}>
                <Text style={styles.selectorLabel}>
                  CUENTA / TARJETA POR DEFECTO (WIDGET 2 · GASTOS FIJOS)
                </Text>
                <View style={styles.chipsWrap}>
                  <Pressable
                    onPress={() => setDefaultFixedId('')}
                    style={[styles.chip, !defaultFixedId && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        !defaultFixedId && styles.chipTextActive,
                      ]}
                    >
                      Automática
                    </Text>
                  </Pressable>
                  {accounts.map((acc) => {
                    const selected = defaultFixedId === acc.id;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() => setDefaultFixedId(acc.id)}
                        style={[styles.chip, selected && styles.chipActive]}
                      >
                        <Text
                          style={[styles.chipText, selected && styles.chipTextActive]}
                        >
                          {acc.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <Pressable
              onPress={() => setPrivacyMask((prev) => !prev)}
              style={styles.privacyToggleRow}
            >
              <View style={[styles.checkboxBox, privacyMask && styles.checkboxBoxChecked]}>
                {privacyMask ? (
                  <Check size={11} color={theme.colors.accentText} strokeWidth={3} />
                ) : null}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.privacyToggleTitle}>
                  Activar Modo Privacidad en Widgets y notificaciones
                </Text>
                <Text style={styles.privacyToggleSub}>
                  Oculta montos exactos ($•••••) y deja visibles porcentajes y botones de ingreso rápido.
                </Text>
              </View>
            </Pressable>

            {actionError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{actionError}</Text>
              </View>
            ) : null}

            <View style={styles.createActionRow}>
              <TeslaButton
                title="Generar Widget Token"
                variant="accent"
                onPress={handleCreateToken}
                loading={creating}
              />
            </View>
          </View>

          {/* Lista de tokens activos */}
          <View style={styles.tokensListBlock}>
            <Text style={styles.blockLabel}>
              DISPOSITIVOS VINCULADOS ({tokens.length})
            </Text>

            {tokens.length === 0 ? (
              <View style={styles.emptyTokensBox}>
                <Text style={styles.emptyTokensText}>
                  Aún no has generado ningún Widget Token. Crea uno arriba para conectar tus widgets de iPhone y la automatización de Apple Pay.
                </Text>
              </View>
            ) : (
              <View style={styles.tokensStack}>
                {tokens.map((tok) => {
                  const isConfirming = confirmRevokeId === tok.id;
                  const isBusy =
                    updatingTokenId === tok.id || revokingId === tok.id;
                  return (
                    <View key={tok.id} style={styles.tokenItemCard}>
                      <View style={styles.tokenItemTop}>
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text style={styles.tokenItemLabel}>{tok.label}</Text>
                          <Text style={styles.tokenItemHint}>
                            {tok.token_hint} · Expira {formatShortDate(tok.expires_at)}
                          </Text>
                          <Text style={styles.tokenItemMeta}>
                            Último uso: {formatShortDate(tok.last_used_at)}
                            {tok.default_checking_account_name
                              ? ` · Variables: ${tok.default_checking_account_name}`
                              : ''}
                            {tok.default_fixed_account_name
                              ? ` · Fijos: ${tok.default_fixed_account_name}`
                              : ''}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.tokenItemActions}>
                        <Pressable
                          disabled={isBusy}
                          onPress={() => handleToggleTokenPrivacy(tok)}
                          style={({ pressed }) => [
                            styles.tokenMiniBtn,
                            tok.privacy_mask && styles.tokenMiniBtnActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          {tok.privacy_mask ? (
                            <EyeOff
                              size={12}
                              color={theme.colors.accentLink}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                          ) : (
                            <Eye
                              size={12}
                              color={theme.colors.textSecondary}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                          )}
                          <Text
                            style={[
                              styles.tokenMiniBtnText,
                              tok.privacy_mask && { color: theme.colors.accentLink },
                            ]}
                          >
                            Privacidad: {tok.privacy_mask ? 'ON' : 'OFF'}
                          </Text>
                        </Pressable>

                        {isConfirming ? (
                          <View style={styles.confirmRevokeRow}>
                            <Pressable
                              disabled={isBusy}
                              onPress={() => handleRevokeToken(tok.id)}
                              style={[styles.tokenMiniBtn, styles.tokenMiniBtnDanger]}
                            >
                              <ShieldAlert
                                size={12}
                                color={theme.colors.danger}
                                strokeWidth={theme.icons.strokeWidth}
                              />
                              <Text
                                style={[
                                  styles.tokenMiniBtnText,
                                  { color: theme.colors.danger },
                                ]}
                              >
                                {revokingId === tok.id
                                  ? 'Revocando...'
                                  : 'Confirmar revocar'}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setConfirmRevokeId(null)}
                              style={styles.tokenMiniBtn}
                            >
                              <Text style={styles.tokenMiniBtnText}>Cancelar</Text>
                            </Pressable>
                          </View>
                        ) : (
                          <Pressable
                            disabled={isBusy}
                            onPress={() => setConfirmRevokeId(tok.id)}
                            style={({ pressed }) => [
                              styles.tokenMiniBtn,
                              pressed && styles.pressed,
                            ]}
                          >
                            <Trash2
                              size={12}
                              color={theme.colors.textSecondary}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                            <Text style={styles.tokenMiniBtnText}>Revocar</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Drawer colapsable con Endpoints & Deep Links copiables */}
          <View style={styles.endpointsDrawerBox}>
            <Pressable
              onPress={() => {
                triggerAccordionAnimation();
                setShowEndpointsDrawer((prev) => !prev);
              }}
              style={styles.endpointsDrawerHeader}
            >
              <View style={styles.endpointsHeaderLeft}>
                <Link2
                  size={14}
                  color={theme.colors.textSecondary}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.endpointsTitle}>
                    Scripts Scriptable, Endpoints API y Apple Pay
                  </Text>
                  <Text style={styles.endpointsSub}>
                    Copia los scripts listos para Scriptable y las URLs exactas para Atajos y Apple Pay
                  </Text>
                </View>
              </View>
              <AccordionToggle
                expanded={showEndpointsDrawer}
                count={quickEndpoints.length}
                onPress={() => {
                  triggerAccordionAnimation();
                  setShowEndpointsDrawer((prev) => !prev);
                }}
                accessibilityLabel="Mostrar u ocultar URLs de integración iOS"
              />
            </Pressable>

            {showEndpointsDrawer ? (
              <View style={styles.endpointsList}>
                {/* Bloque de copia rápida de Scripts Scriptable (usan Keychain en iOS) */}
                <View style={styles.scriptsQuickBlock}>
                  <Text style={styles.endpointLabel}>
                    SCRIPTS PARA SCRIPTABLE (RENOMBRAR EXACTO AL PEGAR)
                  </Text>
                  <View style={styles.scriptsQuickRow}>
                    <Pressable
                      onPress={() =>
                        handleCopy(
                          'generic-script-variables',
                          buildVariablesWidgetScript({
                            apiBaseUrl: API_BASE_URL,
                            pwaBaseUrl,
                          })
                        )
                      }
                      style={({ pressed }) => [
                        styles.actionChipBtn,
                        copiedKey === 'generic-script-variables' &&
                          styles.actionChipBtnActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      {copiedKey === 'generic-script-variables' ? (
                        <Check size={13} color={theme.colors.success} strokeWidth={2.5} />
                      ) : (
                        <Code2 size={13} color={theme.colors.success} strokeWidth={1.75} />
                      )}
                      <Text
                        style={[
                          styles.actionChipText,
                          copiedKey === 'generic-script-variables' &&
                            styles.actionChipTextActive,
                        ]}
                      >
                        {copiedKey === 'generic-script-variables'
                          ? '¡Copiado!'
                          : 'Copiar FinanzApp-Variables.js'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        handleCopy(
                          'generic-script-fixed',
                          buildFixedWidgetScript({
                            apiBaseUrl: API_BASE_URL,
                            pwaBaseUrl,
                          })
                        )
                      }
                      style={({ pressed }) => [
                        styles.actionChipBtn,
                        copiedKey === 'generic-script-fixed' &&
                          styles.actionChipBtnActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      {copiedKey === 'generic-script-fixed' ? (
                        <Check size={13} color={theme.colors.success} strokeWidth={2.5} />
                      ) : (
                        <Code2 size={13} color={theme.colors.warning} strokeWidth={1.75} />
                      )}
                      <Text
                        style={[
                          styles.actionChipText,
                          copiedKey === 'generic-script-fixed' &&
                            styles.actionChipTextActive,
                        ]}
                      >
                        {copiedKey === 'generic-script-fixed'
                          ? '¡Copiado!'
                          : 'Copiar FinanzApp-Fijos.js'}
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={styles.endpointsSub}>
                    Apple Pay gratis: Atajos → Automatización → Transacción (solo tarjetas débito) → Ejecutar inmediatamente → POST /widgets/apple-pay con JSON {'{"amount","merchant","card_name"}'}.
                  </Text>
                </View>

                {quickEndpoints.map((ep) => {
                  const isCopied = copiedKey === ep.key;
                  return (
                    <View key={ep.key} style={styles.endpointRow}>
                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <Text style={styles.endpointLabel}>{ep.label}</Text>
                        <Text
                          selectable
                          style={styles.endpointUrl}
                          numberOfLines={1}
                          ellipsizeMode="middle"
                        >
                          {ep.value}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleCopy(ep.key, ep.value)}
                        style={({ pressed }) => [
                          styles.copyTinyBtn,
                          isCopied && styles.copyTinyBtnActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        {isCopied ? (
                          <Check size={12} color={theme.colors.success} strokeWidth={2.5} />
                        ) : (
                          <Copy
                            size={12}
                            color={theme.colors.textSecondary}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        )}
                        <Text
                          style={[
                            styles.copyTinyText,
                            isCopied && { color: theme.colors.success },
                          ]}
                        >
                          {isCopied ? 'OK' : 'Copiar'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        </View>
      )}
    </GlassCard>
  );
}

const createStyles = (theme: AppTheme) => ({
  sectionHeader: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing.md,
    marginBottom: 16,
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
  eyebrowRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  eyebrowText: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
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
  refreshBtn: {
    width: 34,
    height: 34,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  loaderBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 10,
    paddingVertical: 24,
  },
  loaderText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.body,
  },
  bodyStack: {
    width: '100%' as const,
    gap: 16,
  },
  previewBlock: {
    gap: 10,
  },
  previewHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  previewTitleWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  blockLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  previewHint: {
    color: theme.colors.textMuted,
    fontSize: 11,
    ...theme.typography.caption,
  },
  previewGrid: {
    flexDirection: 'row' as const,
    gap: 12,
  },
  previewGridMobile: {
    flexDirection: 'column' as const,
  },
  widgetCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.surfaceTonal,
    padding: 14,
    gap: 8,
  },
  widgetTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  widgetTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  widgetEyebrow: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    flex: 1,
    minWidth: 0,
  },
  widgetAddBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  widgetAddBtnAccent: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accent,
  },
  widgetAddBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    ...theme.typography.bodyBold,
  },
  widgetAddBtnAccentText: {
    color: theme.colors.accentText,
    fontSize: 11,
    ...theme.typography.bodyBold,
  },
  widgetSubEyebrow: {
    color: theme.colors.textMuted,
    fontSize: 11,
    ...theme.typography.caption,
  },
  widgetKpi: {
    color: theme.colors.textPrimary,
    fontSize: 22,
    ...theme.typography.kpi,
  },
  widgetFixedKpiRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  widgetBadgePill: {
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  widgetBadgeText: {
    fontSize: 10.5,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  widgetProgressTrack: {
    width: '100%' as const,
    height: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    overflow: 'hidden' as const,
  },
  widgetProgressFill: {
    height: '100%' as const,
    borderRadius: theme.radius.pill,
  },
  widgetMetaRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  widgetMetaText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.bodyMedium,
    ...theme.typography.tabular,
  },
  widgetFooterLine: {
    color: theme.colors.textMuted,
    fontSize: 11,
    ...theme.typography.caption,
  },
  widgetMiniGrid: {
    flexDirection: 'row' as const,
    gap: 6,
    paddingTop: 2,
  },
  widgetMiniCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  widgetMiniLabel: {
    color: theme.colors.textMuted,
    fontSize: 10,
    ...theme.typography.caption,
  },
  widgetMiniValue: {
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  newTokenBanner: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
    padding: 14,
    gap: 10,
  },
  newTokenHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  newTokenTitle: {
    color: theme.colors.success,
    fontSize: 13.5,
    ...theme.typography.bodyBold,
    flex: 1,
  },
  newTokenWarning: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    ...theme.typography.body,
  },
  tokenValueBox: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
  },
  tokenValueText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
    ...(Platform.OS === 'web'
      ? ({ overflowWrap: 'anywhere' } as unknown as TextStyle)
      : {}),
  },
  newTokenActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  actionChipBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.card,
  },
  actionChipBtnActive: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  actionChipText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  actionChipTextActive: {
    color: theme.colors.success,
    ...theme.typography.bodyBold,
  },
  dismissLinkBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  dismissLinkText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  creatorBox: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    padding: 14,
    gap: 12,
  },
  creatorHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  selectorGroup: {
    gap: 8,
  },
  selectorLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  chipsWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  chipActive: {
    borderColor: theme.colors.voltBg,
    backgroundColor: theme.colors.voltBg,
  },
  chipText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  chipTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  privacyToggleRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 10,
    paddingTop: 2,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    flexShrink: 0,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginTop: 2,
  },
  checkboxBoxChecked: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accent,
  },
  privacyToggleTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
  },
  privacyToggleSub: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 2,
    ...theme.typography.caption,
  },
  createActionRow: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    paddingTop: 2,
  },
  tokensListBlock: {
    gap: 10,
  },
  emptyTokensBox: {
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.cardMuted,
  },
  emptyTokensText: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    ...theme.typography.body,
  },
  tokensStack: {
    gap: 10,
  },
  tokenItemCard: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.cardElevated,
    padding: 12,
    gap: 10,
  },
  tokenItemTop: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  tokenItemLabel: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.bodySemiBold,
  },
  tokenItemHint: {
    color: theme.colors.accentLink,
    fontSize: 11.5,
    ...theme.typography.bodyMedium,
    ...theme.typography.tabular,
  },
  tokenItemMeta: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
    ...theme.typography.caption,
  },
  tokenItemActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  confirmRevokeRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  tokenMiniBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  tokenMiniBtnActive: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  tokenMiniBtnDanger: {
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
  },
  tokenMiniBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
  },
  endpointsDrawerBox: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.cardMuted,
    padding: 12,
    gap: 10,
  },
  endpointsDrawerHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
  },
  endpointsHeaderLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  endpointsTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
  },
  endpointsSub: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.caption,
  },
  endpointsList: {
    gap: 8,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  scriptsQuickBlock: {
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  scriptsQuickRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  endpointRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
    paddingVertical: 6,
  },
  endpointLabel: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  endpointUrl: {
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    ...theme.typography.caption,
  },
  copyTinyBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    flexShrink: 0,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  copyTinyBtnActive: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  copyTinyText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  errorBanner: {
    width: '100%' as const,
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
  pressed: {
    opacity: 0.75,
  },
});
