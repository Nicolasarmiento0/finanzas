import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import {
  Calendar,
  CheckCircle2,
  Download,
  Minus,
  Pencil,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  AmbientHeroCard,
  FintechAddIcon,
  FintechExportIcon,
  FintechSparklesIcon,
} from '@/components/ui/AmbientHeroCard';
import { GlassInput } from '@/components/ui/GlassInput';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import {
  Account,
  CreateAccountInput,
  lookupUser,
  RecurringItem,
  UpdateAccountInput,
} from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import { exportForecastReportToCsv } from '@/lib/exportCsv';
import {
  accountToSavingsAccount,
  buildMonthlySurplusList,
  calculateConsolidatedForecast,
  calculateForecast,
  DepositStrategy,
  diffPeriodsInMonths,
  formatPeriodFull,
  getExpiringExpensesInHorizon,
  SavingsAccount,
  savingsAccountToAccountInput,
  shiftPeriod,
} from '@/lib/finance';
import { AppTheme } from '@/theme/tokens';

interface SavingsForecastSectionProps {
  period: string;
  accounts: Account[];
  recurringItems: RecurringItem[];
  currentUserId?: string;
  onCreateAccount: (input: CreateAccountInput) => Promise<void>;
  onUpdateAccount: (id: string, input: UpdateAccountInput) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
}

export function SavingsForecastSection({
  period,
  accounts,
  recurringItems,
  currentUserId,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
}: SavingsForecastSectionProps) {
  const { isDesktop } = useResponsive();
  usePrivacy();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const savingsAccounts: SavingsAccount[] = useMemo(() => {
    return accounts
      .filter((a) => a.type === 'savings')
      .map((acc) => accountToSavingsAccount(acc, currentUserId));
  }, [accounts, currentUserId]);

  const [selectedTabId, setSelectedTabId] = useState<string>('CONSOLIDATED');

  useEffect(() => {
    if (savingsAccounts.length > 0) {
      const exists =
        selectedTabId === 'CONSOLIDATED' ||
        savingsAccounts.some((a) => a.id === selectedTabId);
      if (!exists) {
        setSelectedTabId(savingsAccounts[0].id);
      }
    }
  }, [savingsAccounts, selectedTabId]);

  const [didAutoSelect, setDidAutoSelect] = useState(false);
  useEffect(() => {
    if (!didAutoSelect && savingsAccounts.length > 0) {
      setSelectedTabId(savingsAccounts[0].id);
      setDidAutoSelect(true);
    }
  }, [didAutoSelect, savingsAccounts]);

  const [monthsAhead, setMonthsAhead] = useState<number>(12);
  const [selectedPointIndex, setSelectedPointIndex] = useState<number | null>(null);

  const [showEditor, setShowEditor] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formBalance, setFormBalance] = useState('');
  const [formIsShared, setFormIsShared] = useState<boolean>(false);
  const [formPartnerName, setFormPartnerName] = useState('Pareja');
  const [formMyInitialBalance, setFormMyInitialBalance] = useState('');
  const [formPartnerInitialBalance, setFormPartnerInitialBalance] = useState('');
  const [formPartnerMonthlyDeposit, setFormPartnerMonthlyDeposit] = useState('');
  const [formTargetAmount, setFormTargetAmount] = useState('');
  const [formPartnerUserId, setFormPartnerUserId] = useState('');
  const [partnerLookupResult, setPartnerLookupResult] = useState<{
    id: string;
    name: string;
    email: string;
  } | null>(null);
  const [partnerLookupLoading, setPartnerLookupLoading] = useState(false);
  const [partnerLookupError, setPartnerLookupError] = useState<string | null>(null);
  const [formHasInterest, setFormHasInterest] = useState<boolean>(false);
  const [formRatePercent, setFormRatePercent] = useState('0');
  const [formStrategy, setFormStrategy] = useState<DepositStrategy>('FIXED');
  const [formFixedDeposit, setFormFixedDeposit] = useState('');
  const [formSurplusPercent, setFormSurplusPercent] = useState('50');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [prevCount, setPrevCount] = useState<number>(savingsAccounts.length);

  const handleLookupPartner = async (text: string) => {
    setFormPartnerUserId(text);
    const trimmed = text.trim();
    if (!trimmed) {
      setPartnerLookupResult(null);
      setPartnerLookupError(null);
      return;
    }
    if (currentUserId && trimmed === currentUserId) {
      setPartnerLookupResult(null);
      setPartnerLookupError('No puedes compartir la cuenta con tu propio ID.');
      return;
    }
    setPartnerLookupLoading(true);
    setPartnerLookupError(null);
    try {
      const found = await lookupUser(trimmed);
      if (found) {
        setPartnerLookupResult(found);
        setPartnerLookupError(null);
        if (!formPartnerName || formPartnerName === 'Pareja') {
          setFormPartnerName(found.name);
        }
      } else {
        setPartnerLookupResult(null);
        setPartnerLookupError('No se encontró ningún usuario con ese ID o correo.');
      }
    } catch {
      setPartnerLookupResult(null);
      setPartnerLookupError('Error al verificar el usuario.');
    } finally {
      setPartnerLookupLoading(false);
    }
  };

  useEffect(() => {
    if (savingsAccounts.length > prevCount && savingsAccounts.length > 0) {
      const newest = savingsAccounts[savingsAccounts.length - 1];
      setSelectedTabId(newest.id);
    }
    setPrevCount(savingsAccounts.length);
  }, [savingsAccounts, prevCount]);

  const selectedAccount = useMemo(
    () => savingsAccounts.find((a) => a.id === selectedTabId) || null,
    [savingsAccounts, selectedTabId]
  );

  const monthlySurplusList = useMemo(
    () => buildMonthlySurplusList(recurringItems, period, monthsAhead),
    [recurringItems, period, monthsAhead]
  );

  const expiringCommitments = useMemo(
    () => getExpiringExpensesInHorizon(recurringItems, period, monthsAhead),
    [recurringItems, period, monthsAhead]
  );

  const expiringByMonth = useMemo(() => {
    const groupsMap = new Map<
      string,
      {
        endPeriod: string;
        endLabel: string;
        fullMonthLabel: string;
        items: typeof expiringCommitments;
        monthTotal: number;
      }
    >();

    for (const item of expiringCommitments) {
      const existing = groupsMap.get(item.endPeriod);
      if (existing) {
        existing.items.push(item);
        existing.monthTotal += item.amount || 0;
      } else {
        groupsMap.set(item.endPeriod, {
          endPeriod: item.endPeriod,
          endLabel: item.endLabel,
          fullMonthLabel: formatPeriodFull(item.endPeriod),
          items: [item],
          monthTotal: item.amount || 0,
        });
      }
    }

    return Array.from(groupsMap.values()).sort((a, b) =>
      a.endPeriod.localeCompare(b.endPeriod)
    );
  }, [expiringCommitments]);

  const baseDate = useMemo(() => {
    const [y, m] = period.split('-').map(Number);
    return new Date(y || 2026, (m || 1) - 1, 15);
  }, [period]);

  const [applyTenPercentSurplus, setApplyTenPercentSurplus] =
    useState<boolean>(false);

  const activeForecast = useMemo(() => {
    const opts = { applyTenPercentSurplusRule: applyTenPercentSurplus };
    if (selectedAccount) {
      return calculateForecast(
        selectedAccount,
        monthsAhead,
        monthlySurplusList,
        baseDate,
        opts
      );
    }
    return calculateConsolidatedForecast(
      savingsAccounts,
      monthsAhead,
      monthlySurplusList,
      baseDate,
      opts
    );
  }, [
    selectedAccount,
    savingsAccounts,
    monthsAhead,
    monthlySurplusList,
    baseDate,
    applyTenPercentSurplus,
  ]);

  const baselineForecast = useMemo(() => {
    if (!applyTenPercentSurplus) return activeForecast;
    const opts = { applyTenPercentSurplusRule: false };
    if (selectedAccount) {
      return calculateForecast(
        selectedAccount,
        monthsAhead,
        monthlySurplusList,
        baseDate,
        opts
      );
    }
    return calculateConsolidatedForecast(
      savingsAccounts,
      monthsAhead,
      monthlySurplusList,
      baseDate,
      opts
    );
  }, [
    selectedAccount,
    savingsAccounts,
    monthsAhead,
    monthlySurplusList,
    baseDate,
    applyTenPercentSurplus,
    activeForecast,
  ]);

  const extraFinalCapital = Math.max(
    0,
    activeForecast.finalBalance - baselineForecast.finalBalance
  );
  const currentMonthExtra = Math.max(
    0,
    Math.round((monthlySurplusList[0] || 0) * 0.1)
  );
  const monthsFaster =
    baselineForecast.monthsToReachTarget && activeForecast.monthsToReachTarget
      ? Math.max(
          0,
          baselineForecast.monthsToReachTarget - activeForecast.monthsToReachTarget
        )
      : null;

  const hasPositiveInterest = selectedAccount
    ? selectedAccount.annualRate > 0
    : activeForecast.totalInterest > 0;

  const activeRateLabel = selectedAccount
    ? `+${(selectedAccount.annualRate * 100).toFixed(2).replace(/\.00$/, '')}% anual`
    : 'Interés Compuesto';

  const openCreateForm = () => {
    setEditingAccountId(null);
    setFormName('');
    setFormBalance('');
    setFormIsShared(false);
    setFormPartnerName('Pareja');
    setFormMyInitialBalance('');
    setFormPartnerInitialBalance('');
    setFormPartnerMonthlyDeposit('');
    setFormTargetAmount('');
    setFormPartnerUserId('');
    setPartnerLookupResult(null);
    setPartnerLookupError(null);
    setFormHasInterest(false);
    setFormRatePercent('0');
    setFormStrategy('FIXED');
    setFormFixedDeposit('');
    setFormSurplusPercent('50');
    setFormError(null);
    setShowEditor(true);
  };

  const openEditForm = (acc: SavingsAccount) => {
    const ratePct = Math.round(acc.annualRate * 10000) / 100;
    const isShared = Boolean(acc.isShared);
    setEditingAccountId(acc.id);
    setFormName(acc.name);
    setFormBalance(String(acc.balance));
    setFormIsShared(isShared);
    setFormPartnerName(acc.partnerName || 'Pareja');
    setFormMyInitialBalance(
      String(acc.myInitialBalance !== undefined ? acc.myInitialBalance : acc.balance)
    );
    setFormPartnerInitialBalance(String(acc.partnerInitialBalance || 0));
    setFormPartnerMonthlyDeposit(String(acc.partnerMonthlyDeposit || 0));
    setFormTargetAmount(acc.targetAmount ? String(acc.targetAmount) : '');
    setFormPartnerUserId(acc.partnerUserId || '');
    setPartnerLookupError(null);
    if (acc.partnerUserId) {
      lookupUser(acc.partnerUserId)
        .then((res) => setPartnerLookupResult(res))
        .catch(() => setPartnerLookupResult(null));
    } else {
      setPartnerLookupResult(null);
    }
    setFormHasInterest(ratePct > 0);
    setFormRatePercent(String(ratePct));
    setFormStrategy(acc.strategy);
    setFormFixedDeposit(String(acc.fixedMonthlyDeposit || 0));
    setFormSurplusPercent(String(acc.surplusAllocationPercent || 100));
    setFormError(null);
    setShowEditor(true);
  };

  const handleInitDefaultAccounts = async () => {
    setSaving(true);
    try {
      await onCreateAccount(
        savingsAccountToAccountInput({
          name: 'Ahorro Inversión 4%',
          balance: 1500000,
          annualRatePercent: 4,
          strategy: 'SURPLUS',
          surplusAllocationPercent: 60,
          fixedMonthlyDeposit: 300000,
        })
      );
      await onCreateAccount(
        savingsAccountToAccountInput({
          name: 'Fondo Emergencia 0%',
          balance: 800000,
          annualRatePercent: 0,
          strategy: 'FIXED',
          fixedMonthlyDeposit: 150000,
          surplusAllocationPercent: 40,
        })
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAccount = async () => {
    setFormError(null);
    if (!formName.trim()) {
      setFormError('Ingresa un nombre para la cuenta de ahorro.');
      return;
    }
    const rateNum = formHasInterest
      ? parseFloat(formRatePercent.replace(',', '.')) || 0
      : 0;
    const fixedNum = parseInt(formFixedDeposit.replace(/\D/g, ''), 10) || 0;
    const surplusPct = Math.min(
      100,
      Math.max(1, parseInt(formSurplusPercent.replace(/\D/g, ''), 10) || 100)
    );

    let balanceNum = 0;
    let myInitialNum = 0;
    let partnerInitialNum = 0;
    let partnerMonthlyNum = 0;
    let targetNum = 0;

    if (formIsShared) {
      myInitialNum = parseInt(formMyInitialBalance.replace(/\D/g, ''), 10) || 0;
      partnerInitialNum =
        parseInt(formPartnerInitialBalance.replace(/\D/g, ''), 10) || 0;
      balanceNum = myInitialNum + partnerInitialNum;
      partnerMonthlyNum =
        parseInt(formPartnerMonthlyDeposit.replace(/\D/g, ''), 10) || 0;
      targetNum = parseInt(formTargetAmount.replace(/\D/g, ''), 10) || 0;
    } else {
      balanceNum = parseInt(formBalance.replace(/\D/g, ''), 10) || 0;
      myInitialNum = balanceNum;
    }

    const editingAccount = editingAccountId
      ? savingsAccounts.find((a) => a.id === editingAccountId)
      : null;

    const payload = savingsAccountToAccountInput({
      name: formName,
      balance: balanceNum,
      annualRatePercent: rateNum,
      strategy: formStrategy,
      fixedMonthlyDeposit: fixedNum,
      surplusAllocationPercent: surplusPct,
      isShared: formIsShared,
      partnerName: formIsShared ? formPartnerName.trim() || 'Pareja' : undefined,
      myInitialBalance: myInitialNum,
      partnerInitialBalance: partnerInitialNum,
      partnerMonthlyDeposit: partnerMonthlyNum,
      targetAmount: targetNum,
      partnerUserId: formIsShared ? formPartnerUserId.trim() || null : null,
      isOwner: editingAccount ? editingAccount.isOwner : true,
    });

    setSaving(true);
    try {
      if (editingAccountId) {
        await onUpdateAccount(editingAccountId, payload);
      } else {
        await onCreateAccount(payload);
      }
      setShowEditor(false);
      setEditingAccountId(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Error al guardar la cuenta'
      );
    } finally {
      setSaving(false);
    }
  };

  const chartPoints = useMemo(() => {
    const pts = activeForecast.points;
    if (pts.length <= 16) return pts;
    const step = Math.ceil(pts.length / 16);
    return pts.filter(
      (_, idx) => idx % step === 0 || idx === pts.length - 1
    );
  }, [activeForecast.points]);

  const maxChartValue = useMemo(() => {
    return Math.max(...chartPoints.map((p) => p.totalBalance), 1);
  }, [chartPoints]);

  const targetFullPeriod = shiftPeriod(period, monthsAhead);
  const monthsToEndOf2027 = diffPeriodsInMonths(period, '2027-12');

  const inspectedPoint =
    selectedPointIndex !== null && chartPoints[selectedPointIndex]
      ? chartPoints[selectedPointIndex]
      : chartPoints[chartPoints.length - 1] || null;

  return (
    <View style={styles.container}>
      <AmbientHeroCard
        capsuleLabel={
          selectedAccount
            ? `${selectedAccount.name} (${activeRateLabel})`
            : `Ahorro Consolidado (${savingsAccounts.length})`
        }
        capsuleIcon={
          <PiggyBank
            size={13}
            color={theme.colors.textPrimary}
            strokeWidth={theme.icons.strokeWidth}
          />
        }
        onPressCapsule={() => {
          if (savingsAccounts.length === 0) return;
          if (!selectedAccount) {
            setSelectedTabId(savingsAccounts[0].id);
          } else {
            const idx = savingsAccounts.findIndex((a) => a.id === selectedAccount.id);
            if (idx + 1 < savingsAccounts.length) {
              setSelectedTabId(savingsAccounts[idx + 1].id);
            } else {
              setSelectedTabId('CONSOLIDATED');
            }
          }
        }}
        flameCount={expiringCommitments.length}
        ringPercent={
          activeForecast.finalBalance > 0
            ? Math.min(
                100,
                Math.round(
                  (activeForecast.totalDeposited /
                    Math.max(1, activeForecast.finalBalance)) *
                    100
                )
              )
            : 0
        }
        eyebrowLabel={`Proyección a ${monthsAhead} meses (${formatPeriodFull(targetFullPeriod)})`}
        badgeText={
          activeForecast.totalInterest > 0
            ? `+${formatCLP(activeForecast.totalInterest)} interés`
            : `${monthsAhead} meses`
        }
        badgeArrow="↑"
        heroValue={formatCLP(activeForecast.finalBalance)}
        subtitle={`Capital depositado ${formatCLP(activeForecast.totalDeposited)} · Intereses ganados ${formatCLP(activeForecast.totalInterest)}`}
        actions={[
          {
            id: 'new-savings',
            label: 'Nueva',
            icon: <FintechAddIcon active={showEditor && !editingAccountId} />,
            onPress: openCreateForm,
            active: showEditor && !editingAccountId,
          },
          {
            id: 'ten-percent',
            label: '+10% IA',
            icon: <FintechSparklesIcon active={applyTenPercentSurplus} />,
            onPress: () => setApplyTenPercentSurplus((prev) => !prev),
            active: applyTenPercentSurplus,
          },
          {
            id: 'export-csv',
            label: 'Reporte',
            icon: <FintechExportIcon />,
            onPress: () =>
              exportForecastReportToCsv({
                period,
                monthsAhead,
                accounts,
                recurringItems,
                selectedAccountId: selectedTabId,
              }),
          },
        ]}
      />

      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={styles.sectionTitle}>
            Cuentas de Ahorro y Motor de Pronóstico
          </Text>
          <Text style={styles.sectionSubtitle}>
            Crea múltiples cuentas (con o sin interés) y proyecta su evolución mes a mes
          </Text>
        </View>

        <View style={styles.headerActions}>
          {savingsAccounts.length === 0 ? (
            <Pressable
              onPress={handleInitDefaultAccounts}
              style={({ pressed }) => [
                styles.initDualBtn,
                pressed && styles.pressed,
              ]}
            >
              <Sparkles
                size={14}
                color={theme.colors.textPrimary}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.initDualBtnText}>
                {saving ? 'Creando...' : 'Cargar Cuentas 4% y 0%'}
              </Text>
            </Pressable>
          ) : null}

          {savingsAccounts.length > 0 ? (
            <Pressable
              onPress={() =>
                exportForecastReportToCsv({
                  period,
                  monthsAhead,
                  accounts,
                  recurringItems,
                  selectedAccountId: selectedTabId,
                })
              }
              style={({ pressed }) => [
                styles.initDualBtn,
                pressed && styles.pressed,
              ]}
            >
              <Download
                size={14}
                color={theme.colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={[styles.initDualBtnText, { color: theme.colors.accentLink }]}>
                Exportar Pronóstico CSV
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={openCreateForm}
            style={({ pressed }) => [styles.addPillBtn, pressed && styles.pressed]}
          >
            <Plus
              size={15}
              color={theme.colors.voltText}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.addPillBtnText}>Nueva Cuenta de Ahorro</Text>
          </Pressable>
        </View>
      </View>

      {showEditor ? (
        <GlassCard style={styles.editorCard}>
          <View style={styles.editorTopRow}>
            <Text style={styles.editorTitle}>
              {editingAccountId
                ? `Editar Cuenta: ${formName || 'Ahorro'}`
                : 'Agregar Nueva Cuenta de Ahorro'}
            </Text>
            <Pressable
              onPress={() => {
                setShowEditor(false);
                setEditingAccountId(null);
              }}
              style={styles.closeBtn}
            >
              <X
                size={15}
                color={theme.colors.textSecondary}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.closeBtnText}>Cerrar</Text>
            </Pressable>
          </View>

          <GlassInput
            label="Nombre de la Cuenta de Ahorro (ej. Ahorro Brasil, Mercado Pago)"
            placeholder="Ej. Ahorro Brasil"
            value={formName}
            onChangeText={setFormName}
          />

          <Text style={styles.fieldLabel}>MODALIDAD DE AHORRO</Text>
          <View style={styles.segmentRow}>
            <Pressable
              onPress={() => setFormIsShared(false)}
              style={[
                styles.segmentOption,
                !formIsShared && styles.segmentOptionActive,
              ]}
            >
              <View style={styles.segmentOptionContent}>
                <PiggyBank
                  size={15}
                  color={
                    !formIsShared
                      ? theme.colors.voltText
                      : theme.colors.textSecondary
                  }
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text
                  style={[
                    styles.segmentOptionText,
                    !formIsShared && styles.segmentOptionTextActive,
                  ]}
                >
                  Individual (Solo yo)
                </Text>
              </View>
            </Pressable>
            <Pressable
              onPress={() => setFormIsShared(true)}
              style={[
                styles.segmentOption,
                formIsShared && styles.segmentOptionActive,
              ]}
            >
              <View style={styles.segmentOptionContent}>
                <PiggyBank
                  size={15}
                  color={
                    formIsShared
                      ? theme.colors.voltText
                      : theme.colors.textSecondary
                  }
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Users
                  size={14}
                  color={
                    formIsShared
                      ? theme.colors.voltText
                      : theme.colors.accentLink
                  }
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text
                  style={[
                    styles.segmentOptionText,
                    formIsShared && styles.segmentOptionTextActive,
                  ]}
                >
                  En Pareja (Compartido)
                </Text>
              </View>
            </Pressable>
          </View>

          {formIsShared ? (
            <View style={styles.partnerFormSection}>
              <GlassInput
                label="ID o Correo de tu Pareja (para sincronizar en su sesión)"
                placeholder="Pega aquí el ID o correo que aparece en su perfil"
                value={formPartnerUserId}
                onChangeText={handleLookupPartner}
                autoCapitalize="none"
              />
              {partnerLookupLoading ? (
                <Text style={styles.partnerLookupHint}>Buscando usuario...</Text>
              ) : null}
              {partnerLookupResult ? (
                <View style={styles.partnerFoundBadge}>
                  <CheckCircle2
                    size={13}
                    color={theme.colors.success}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.partnerFoundText}>
                    Sincronizada con: {partnerLookupResult.name} ({partnerLookupResult.email})
                  </Text>
                </View>
              ) : null}
              {partnerLookupError ? (
                <Text style={styles.partnerLookupErrorText}>
                  {partnerLookupError}
                </Text>
              ) : null}

              <GlassInput
                label="Nombre visible de tu Pareja"
                placeholder="Ej. Pareja, Camila..."
                value={formPartnerName}
                onChangeText={setFormPartnerName}
              />

              <View style={[styles.twoCol, !isDesktop && styles.twoColMobile]}>
                <View style={styles.col}>
                  <GlassInput
                    label="Tu Saldo Inicial Hoy (CLP)"
                    placeholder="Ej. 20000"
                    keyboardType="numeric"
                    value={formMyInitialBalance}
                    onChangeText={setFormMyInitialBalance}
                  />
                </View>
                <View style={styles.col}>
                  <GlassInput
                    label={`Saldo Inicial de ${formPartnerName || 'tu pareja'} (CLP)`}
                    placeholder="Ej. 20000"
                    keyboardType="numeric"
                    value={formPartnerInitialBalance}
                    onChangeText={setFormPartnerInitialBalance}
                  />
                </View>
              </View>

              <Text style={styles.partnerSumHint}>
                Saldo inicial conjunto total: {formatCLP(
                  (parseInt(formMyInitialBalance.replace(/\D/g, ''), 10) || 0) +
                  (parseInt(formPartnerInitialBalance.replace(/\D/g, ''), 10) || 0)
                )}
              </Text>

              <GlassInput
                label="Meta Conjunta Opcional en CLP (ej. 1500000 para Viaje a Brasil)"
                placeholder="0 (deja vacío si no tienen una meta fija)"
                keyboardType="numeric"
                value={formTargetAmount}
                onChangeText={setFormTargetAmount}
              />
            </View>
          ) : (
            <GlassInput
              label="Saldo Inicial Hoy S₀ (CLP) — cuánto tienes hoy en esta cuenta"
              placeholder="Ej. 40000 (o 0 si empiezas desde cero)"
              keyboardType="numeric"
              value={formBalance}
              onChangeText={setFormBalance}
            />
          )}

          <Text style={styles.fieldLabel}>TIPO DE CUENTA (CON O SIN INTERÉS)</Text>
          <View style={styles.segmentRow}>
            <Pressable
              onPress={() => {
                setFormHasInterest(false);
                setFormRatePercent('0');
              }}
              style={[
                styles.segmentOption,
                !formHasInterest && styles.segmentOptionActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentOptionText,
                  !formHasInterest && styles.segmentOptionTextActive,
                ]}
              >
                Sin % Interés (0%)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setFormHasInterest(true);
                if (formRatePercent === '0' || !formRatePercent) {
                  setFormRatePercent('4');
                }
              }}
              style={[
                styles.segmentOption,
                formHasInterest && styles.segmentOptionActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentOptionText,
                  formHasInterest && styles.segmentOptionTextActive,
                ]}
              >
                Con % Interés Anual
              </Text>
            </Pressable>
          </View>

          {formHasInterest ? (
            <GlassInput
              label="Tasa de Interés Anual Nominal (%)"
              placeholder="Ej. 4 para 4% anual"
              keyboardType="numeric"
              value={formRatePercent}
              onChangeText={setFormRatePercent}
            />
          ) : null}

          <Text style={styles.fieldLabel}>
            {formIsShared ? 'APORTES MENSUALES INDEPENDIENTES' : 'ESTRATEGIA DE APORTE MENSUAL'}
          </Text>

          {formIsShared ? (
            <View style={styles.partnerFormSection}>
              <View style={[styles.twoCol, !isDesktop && styles.twoColMobile]}>
                <View style={styles.col}>
                  <GlassInput
                    label="Tu Aporte Fijo Mensual (CLP)"
                    placeholder="0 (o ej. 40000)"
                    keyboardType="numeric"
                    value={formFixedDeposit}
                    onChangeText={setFormFixedDeposit}
                  />
                </View>
                <View style={styles.col}>
                  <GlassInput
                    label={`Aporte de ${formPartnerName || 'tu pareja'} (CLP)`}
                    placeholder="0 (o ej. 40000)"
                    keyboardType="numeric"
                    value={formPartnerMonthlyDeposit}
                    onChangeText={setFormPartnerMonthlyDeposit}
                  />
                </View>
              </View>
              <Text style={styles.partnerSumHint}>
                Aporte mensual conjunto total: {formatCLP(
                  (parseInt(formFixedDeposit.replace(/\D/g, ''), 10) || 0) +
                  (parseInt(formPartnerMonthlyDeposit.replace(/\D/g, ''), 10) || 0)
                )} / mes
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.segmentRow}>
                <Pressable
                  onPress={() => setFormStrategy('FIXED')}
                  style={[
                    styles.segmentOption,
                    formStrategy === 'FIXED' && styles.segmentOptionActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentOptionText,
                      formStrategy === 'FIXED' && styles.segmentOptionTextActive,
                    ]}
                  >
                    Aporte Fijo Mensual
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setFormStrategy('SURPLUS')}
                  style={[
                    styles.segmentOption,
                    formStrategy === 'SURPLUS' && styles.segmentOptionActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentOptionText,
                      formStrategy === 'SURPLUS' && styles.segmentOptionTextActive,
                    ]}
                  >
                    % del Superávit Mensual
                  </Text>
                </Pressable>
              </View>

              {formStrategy === 'FIXED' ? (
                <GlassInput
                  label="Aporte Fijo que sumarás cada mes (CLP) — deja en 0 si no abonarás mensualmente"
                  placeholder="0 (o ej. 40000 si abonarás $40.000 cada mes)"
                  keyboardType="numeric"
                  value={formFixedDeposit}
                  onChangeText={setFormFixedDeposit}
                />
              ) : (
                <GlassInput
                  label="Porcentaje del Superávit Mensual Automático (1 a 100%)"
                  placeholder="Ej. 50"
                  keyboardType="numeric"
                  value={formSurplusPercent}
                  onChangeText={setFormSurplusPercent}
                />
              )}
            </>
          )}

          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

          <View style={[styles.twoCol, !isDesktop && styles.twoColMobile]}>
            <View style={styles.col}>
              <TeslaButton
                title={
                  editingAccountId
                    ? 'Guardar Cambios de la Cuenta'
                    : 'Crear Cuenta de Ahorro'
                }
                variant="accent"
                onPress={handleSaveAccount}
                loading={saving}
              />
            </View>
            {editingAccountId ? (
              <View style={styles.col}>
                <TeslaButton
                  title="Eliminar Cuenta"
                  variant="secondary"
                  onPress={async () => {
                    await onDeleteAccount(editingAccountId);
                    setShowEditor(false);
                    setEditingAccountId(null);
                  }}
                />
              </View>
            ) : null}
          </View>
        </GlassCard>
      ) : null}

      {savingsAccounts.length === 0 ? (
        <GlassCard>
          <Text style={styles.emptyText}>
            Aún no tienes cuentas de ahorro registradas. Usa el botón &quot;Nueva Cuenta de Ahorro&quot; o &quot;Cargar Cuentas 4% y 0%&quot; arriba para comenzar.
          </Text>
        </GlassCard>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.accountsSelectorScroll}
          >
            {savingsAccounts.map((acc) => {
              const isSelected = selectedTabId === acc.id;
              const ratePct = (acc.annualRate * 100)
                .toFixed(1)
                .replace(/\.0$/, '');
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => {
                    setSelectedTabId(acc.id);
                    setSelectedPointIndex(null);
                  }}
                  style={[
                    styles.accountSelectorChip,
                    isSelected && styles.accountSelectorChipActive,
                  ]}
                >
                  {acc.annualRate > 0 ? (
                    <TrendingUp
                      size={14}
                      color={
                        isSelected ? theme.colors.voltText : theme.colors.success
                      }
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  ) : (
                    <PiggyBank
                      size={14}
                      color={
                        isSelected
                          ? theme.colors.voltText
                          : theme.colors.textSecondary
                      }
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  )}
                  {acc.isShared ? (
                    <Users
                      size={13}
                      color={
                        isSelected
                          ? theme.colors.voltText
                          : theme.colors.accentLink
                      }
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.accountSelectorChipName,
                      isSelected && styles.accountSelectorChipNameActive,
                    ]}
                  >
                    {acc.name}
                  </Text>
                  <View
                    style={[
                      styles.accountSelectorRateBadge,
                      isSelected && styles.accountSelectorRateBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.accountSelectorRateText,
                        isSelected && styles.accountSelectorRateTextActive,
                      ]}
                    >
                      {ratePct}%
                    </Text>
                  </View>
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => {
                setSelectedTabId('CONSOLIDATED');
                setSelectedPointIndex(null);
              }}
              style={[
                styles.accountSelectorChip,
                selectedTabId === 'CONSOLIDATED' &&
                  styles.accountSelectorChipActive,
              ]}
            >
              <Sparkles
                size={14}
                color={
                  selectedTabId === 'CONSOLIDATED'
                    ? theme.colors.voltText
                    : theme.colors.accentLink
                }
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text
                style={[
                  styles.accountSelectorChipName,
                  selectedTabId === 'CONSOLIDATED' &&
                    styles.accountSelectorChipNameActive,
                ]}
              >
                Consolidado Total ({savingsAccounts.length})
              </Text>
            </Pressable>
          </ScrollView>

          {selectedAccount ? (
            <GlassCard style={styles.activeAccountBanner}>
              <View style={styles.activeAccountTopRow}>
                <View style={styles.activeAccountInfo}>
                  <View style={styles.activeAccountHeaderBadges}>
                    <Text style={styles.activeAccountEyebrow}>
                      CUENTA DE AHORRO SELECCIONADA
                    </Text>
                    {selectedAccount.isShared ? (
                      <>
                        <View style={styles.partnerBadge}>
                          <Users
                            size={12}
                            color={theme.colors.accentLink}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                          <Text style={styles.partnerBadgeText}>
                            EN PAREJA · TÚ + {(selectedAccount.partnerName || 'PAREJA').toUpperCase()}
                          </Text>
                        </View>
                        {selectedAccount.partnerUserId ? (
                          <View style={styles.partnerSyncedBadge}>
                            <CheckCircle2
                              size={11}
                              color={theme.colors.success}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                            <Text style={styles.partnerSyncedBadgeText}>
                              {selectedAccount.isOwner === false
                                ? `COMPARTIDA POR ${(selectedAccount.partnerName || 'PAREJA').toUpperCase()}`
                                : 'SINCRONIZADA EN VIVO'}
                            </Text>
                          </View>
                        ) : null}
                      </>
                    ) : null}
                  </View>

                  <Text style={styles.activeAccountName}>
                    {selectedAccount.name}
                  </Text>

                  {selectedAccount.isShared ? (
                    <Text style={styles.activeAccountMeta}>
                      Saldo inicial conjunto: {formatCLP(selectedAccount.balance)} ({formatCLP(selectedAccount.myInitialBalance || 0)} tú + {formatCLP(selectedAccount.partnerInitialBalance || 0)} {selectedAccount.partnerName}) · Aporte mensual conjunto: {formatCLP((selectedAccount.fixedMonthlyDeposit || 0) + (selectedAccount.partnerMonthlyDeposit || 0))}/mes ({formatCLP(selectedAccount.fixedMonthlyDeposit || 0)} tú + {formatCLP(selectedAccount.partnerMonthlyDeposit || 0)} {selectedAccount.partnerName}) · Tasa: {(selectedAccount.annualRate * 100).toFixed(2).replace(/\.00$/, '')}% anual
                    </Text>
                  ) : (
                    <Text style={styles.activeAccountMeta}>
                      Saldo inicial hoy (S₀): {formatCLP(selectedAccount.balance)} ·{' '}
                      {selectedAccount.strategy === 'FIXED'
                        ? `Aporte mensual: ${formatCLP(selectedAccount.fixedMonthlyDeposit || 0)}/mes`
                        : `Aporte mensual: ${selectedAccount.surplusAllocationPercent || 100}% del superávit`}
                      {' · '}
                      Tasa:{' '}
                      {(selectedAccount.annualRate * 100)
                        .toFixed(2)
                        .replace(/\.00$/, '')}
                      % anual
                    </Text>
                  )}

                  {selectedAccount.isShared ? (
                    <Text style={styles.formulaBreakdownText}>
                      Cálculo a {monthsAhead} {monthsAhead === 1 ? 'mes' : 'meses'}:{' '}
                      {formatCLP(selectedAccount.balance)} (S₀ conjunto: {formatCLP(selectedAccount.myInitialBalance || 0)} tú + {formatCLP(selectedAccount.partnerInitialBalance || 0)} {selectedAccount.partnerName}) +{' '}
                      {formatCLP(activeForecast.totalDeposited - selectedAccount.balance)}{' '}
                      ({monthsAhead}m aportes: {formatCLP(activeForecast.myTotalDeposited - (selectedAccount.myInitialBalance || 0))} tú + {formatCLP(activeForecast.partnerTotalDeposited - (selectedAccount.partnerInitialBalance || 0))} {selectedAccount.partnerName})
                      {selectedAccount.annualRate > 0
                        ? ` + ${formatCLP(activeForecast.totalInterest)} (intereses)`
                        : ''}{' '}
                      = {formatCLP(activeForecast.finalBalance)}
                    </Text>
                  ) : (
                    <Text style={styles.formulaBreakdownText}>
                      Cálculo a {monthsAhead} {monthsAhead === 1 ? 'mes' : 'meses'}:{' '}
                      {formatCLP(selectedAccount.balance)} (inicial) +{' '}
                      {formatCLP(
                        activeForecast.totalDeposited - selectedAccount.balance
                      )}{' '}
                      ({monthsAhead} meses de aportes)
                      {selectedAccount.annualRate > 0
                        ? ` + ${formatCLP(activeForecast.totalInterest)} (intereses)`
                        : ''}{' '}
                      = {formatCLP(activeForecast.finalBalance)}
                    </Text>
                  )}

                  {selectedAccount.isShared && activeForecast.totalDeposited > 0 ? (
                    <View style={styles.participationBox}>
                      <View style={styles.participationLabels}>
                        <Text style={styles.participationTextMy}>
                          Tú: {formatCLP(activeForecast.myTotalDeposited)} (
                          {Math.round(
                            (activeForecast.myTotalDeposited /
                              activeForecast.totalDeposited) *
                              100
                          )}
                          %)
                        </Text>
                        <Text style={styles.participationTextPartner}>
                          {selectedAccount.partnerName}:{' '}
                          {formatCLP(activeForecast.partnerTotalDeposited)} (
                          {100 -
                            Math.round(
                              (activeForecast.myTotalDeposited /
                                activeForecast.totalDeposited) *
                                100
                            )}
                          %)
                        </Text>
                      </View>
                      <View style={styles.participationBar}>
                        <View
                          style={[
                            styles.participationFillMy,
                            {
                              width: `${Math.round(
                                (activeForecast.myTotalDeposited /
                                  activeForecast.totalDeposited) *
                                  100
                              )}%`,
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.participationFillPartner,
                            {
                              width: `${
                                100 -
                                Math.round(
                                  (activeForecast.myTotalDeposited /
                                    activeForecast.totalDeposited) *
                                    100
                                )
                              }%`,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ) : null}

                  {selectedAccount.isShared &&
                  selectedAccount.targetAmount &&
                  selectedAccount.targetAmount > 0 ? (
                    <View style={styles.goalBox}>
                      <View style={styles.goalHeader}>
                        <View style={styles.goalTitleRow}>
                          <Target
                            size={14}
                            color={theme.colors.success}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                          <Text style={styles.goalTitle}>
                            META CONJUNTA: {formatCLP(selectedAccount.targetAmount)}
                          </Text>
                        </View>
                        <Text style={styles.goalStatusText}>
                          {activeForecast.targetReachedMonthLabel
                            ? `Se cumple en ${activeForecast.targetReachedMonthLabel}`
                            : `${Math.round(
                                (activeForecast.finalBalance /
                                  selectedAccount.targetAmount) *
                                  100
                              )}% alcanzado`}
                        </Text>
                      </View>
                      <View style={styles.goalBarTrack}>
                        <View
                          style={[
                            styles.goalBarFill,
                            {
                              width: `${Math.min(
                                100,
                                Math.round(
                                  (activeForecast.finalBalance /
                                    selectedAccount.targetAmount) *
                                    100
                                )
                              )}%`,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.goalRemainingText}>
                        {activeForecast.finalBalance >= selectedAccount.targetAmount
                          ? '¡Meta cumplida en este horizonte!'
                          : `Faltan ${formatCLP(
                              selectedAccount.targetAmount -
                                activeForecast.finalBalance
                            )} para completar la meta.`}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.activeAccountActions}>
                  <Pressable
                    onPress={() => openEditForm(selectedAccount)}
                    style={styles.editAccountBtn}
                  >
                    <Pencil
                      size={13}
                      color={theme.colors.textPrimary}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <Text style={styles.editAccountBtnText}>Editar Valores</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onDeleteAccount(selectedAccount.id)}
                    style={styles.iconDeleteBtn}
                  >
                    <Trash2
                      size={15}
                      color={theme.colors.textMuted}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  </Pressable>
                </View>
              </View>
            </GlassCard>
          ) : (
            <GlassCard style={styles.activeAccountBanner}>
              <Text style={styles.activeAccountEyebrow}>
                VISTA CONSOLIDADA · {savingsAccounts.length}{' '}
                {savingsAccounts.length === 1
                  ? 'CUENTA DE AHORRO ACTIVA'
                  : 'CUENTAS DE AHORRO ACTIVAS'}
              </Text>
              <View style={styles.consolidatedAccountsList}>
                {savingsAccounts.map((acc) => (
                  <View key={acc.id} style={styles.consolidatedAccountRow}>
                    <Pressable
                      onPress={() => setSelectedTabId(acc.id)}
                      style={styles.consolidatedAccountLeft}
                    >
                      <Text style={styles.consolidatedAccountName}>
                        {acc.name}
                      </Text>
                      <Text style={styles.consolidatedAccountSub}>
                        Tasa {(acc.annualRate * 100).toFixed(1).replace(/\.0$/, '')}% ·{' '}
                        {acc.strategy === 'FIXED'
                          ? `Fijo ${formatCLP(acc.fixedMonthlyDeposit || 0)}/mes`
                          : `${acc.surplusAllocationPercent || 100}% Superávit`}
                      </Text>
                    </Pressable>

                    <View style={styles.consolidatedAccountRight}>
                      <Text style={styles.consolidatedAccountBalance}>
                        {formatCLP(acc.balance)}
                      </Text>
                      <Pressable
                        onPress={() => openEditForm(acc)}
                        style={styles.smallEditIconBtn}
                      >
                        <Pencil
                          size={13}
                          color={theme.colors.textSecondary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            </GlassCard>
          )}

          <GlassCard>
            <View style={styles.horizonHeader}>
              <View style={styles.horizonTitleGroup}>
                <Calendar
                  size={16}
                  color={theme.colors.textSecondary}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text style={styles.horizonLabel}>
                  HORIZONTE DE PRONÓSTICO TEMPORAL
                </Text>
              </View>

              <View style={styles.targetDateBadge}>
                <Text style={styles.targetDateBadgeText}>
                  Objetivo: {formatPeriodFull(targetFullPeriod)} ({monthsAhead}{' '}
                  {monthsAhead === 1 ? 'mes' : 'meses'})
                </Text>
              </View>
            </View>

            <View style={styles.sliderControlRow}>
              <Pressable
                onPress={() => setMonthsAhead((m) => Math.max(1, m - 1))}
                style={({ pressed }) => [
                  styles.stepBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Minus
                  size={16}
                  color={theme.colors.textPrimary}
                  strokeWidth={theme.icons.strokeWidth}
                />
              </Pressable>

              <View style={styles.sliderTrackContainer}>
                <View style={styles.sliderTrackBg}>
                  <View
                    style={[
                      styles.sliderTrackFill,
                      { width: `${Math.min(100, (monthsAhead / 60) * 100)}%` },
                    ]}
                  />
                </View>
                <View style={styles.sliderTicksRow}>
                  {[1, 6, 12, 18, 24, 36, 48, 60].map((tick) => {
                    const isSelected = monthsAhead === tick;
                    return (
                      <Pressable
                        key={tick}
                        onPress={() => setMonthsAhead(tick)}
                        style={[
                          styles.sliderTickPill,
                          isSelected && styles.sliderTickPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.sliderTickText,
                            isSelected && styles.sliderTickTextActive,
                          ]}
                        >
                          {tick}m
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Pressable
                onPress={() => setMonthsAhead((m) => Math.min(60, m + 1))}
                style={({ pressed }) => [
                  styles.stepBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Plus
                  size={16}
                  color={theme.colors.textPrimary}
                  strokeWidth={theme.icons.strokeWidth}
                />
              </Pressable>
            </View>

            <View style={styles.quickHorizonRow}>
              {[
                { label: '6 Meses', val: 6 },
                { label: '1 Año', val: 12 },
                { label: 'Fin de 2027', val: monthsToEndOf2027 },
                { label: '3 Años', val: 36 },
              ].map((opt) => {
                const active = monthsAhead === opt.val;
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => setMonthsAhead(opt.val)}
                    style={[
                      styles.quickHorizonBtn,
                      active && styles.quickHorizonBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.quickHorizonBtnText,
                        active && styles.quickHorizonBtnTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.tenPercentDivider} />

            <Pressable
              onPress={() => setApplyTenPercentSurplus((prev) => !prev)}
              style={({ pressed }) => [
                styles.tenPercentToggleRow,
                applyTenPercentSurplus && styles.tenPercentToggleRowActive,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.toggleCheckbox,
                  applyTenPercentSurplus && styles.toggleCheckboxChecked,
                ]}
              >
                {applyTenPercentSurplus ? (
                  <CheckCircle2
                    size={15}
                    color={theme.colors.accentText}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                ) : null}
              </View>

              <View style={styles.toggleTextCol}>
                <View style={styles.toggleHeaderLine}>
                  <Text style={styles.toggleTitle}>
                    Proyectar Ahorro Acelerado (+10% del Remanente Libre)
                  </Text>
                  <View
                    style={[
                      styles.toggleBadge,
                      applyTenPercentSurplus && styles.toggleBadgeActive,
                    ]}
                  >
                    <Sparkles
                      size={11}
                      color={
                        applyTenPercentSurplus
                          ? theme.colors.accentLink
                          : theme.colors.textSecondary
                      }
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <Text
                      style={[
                        styles.toggleBadgeText,
                        applyTenPercentSurplus && styles.toggleBadgeTextActive,
                      ]}
                    >
                      {applyTenPercentSurplus ? 'ACTIVADO' : 'OPCIONAL'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.toggleSubtitle}>
                  Además de tus aportes habituales, proyecta destinar el 10% del monto total libre tras pagar todo en el checklist.
                  {currentMonthExtra > 0
                    ? ` (Est. +${formatCLP(currentMonthExtra)}/mes)`
                    : ''}
                </Text>
              </View>
            </Pressable>

            {applyTenPercentSurplus && extraFinalCapital > 0 ? (
              <View style={styles.acceleratedBenefitCard}>
                <View style={styles.acceleratedBenefitHeader}>
                  <TrendingUp
                    size={15}
                    color={theme.colors.success}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.acceleratedBenefitTitle}>
                    IMPACTO DE LA REGLA DEL 10% EN {monthsAhead} MESES
                  </Text>
                </View>
                <View style={styles.acceleratedBenefitGrid}>
                  <View style={styles.acceleratedBenefitItem}>
                    <Text style={styles.acceleratedBenefitLabel}>
                      CAPITAL EXTRA GENERADO
                    </Text>
                    <Text style={styles.acceleratedBenefitVal}>
                      +{formatCLP(extraFinalCapital)}
                    </Text>
                    <Text style={styles.acceleratedBenefitSub}>
                      Por ahorro del 10% remanente
                    </Text>
                  </View>
                  <View style={styles.acceleratedBenefitItem}>
                    <Text style={styles.acceleratedBenefitLabel}>
                      SALDO SIN REGLA 10%
                    </Text>
                    <Text style={styles.acceleratedBenefitValOld}>
                      {formatCLP(baselineForecast.finalBalance)}
                    </Text>
                    <Text style={styles.acceleratedBenefitSub}>
                      Aporte ordinario
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.acceleratedBenefitItem,
                      styles.acceleratedBenefitItemHighlight,
                    ]}
                  >
                    <Text style={styles.acceleratedBenefitLabel}>
                      SALDO TOTAL ACELERADO
                    </Text>
                    <Text style={styles.acceleratedBenefitValNew}>
                      {formatCLP(activeForecast.finalBalance)}
                    </Text>
                    <Text style={styles.acceleratedBenefitSub}>
                      {monthsFaster && monthsFaster > 0
                        ? `¡Meta ${monthsFaster} meses antes!`
                        : 'Patrimonio maximizado'}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </GlassCard>

          <View style={styles.summaryCardsGrid}>
            <GlassCard style={styles.summaryCard}>
              <Text style={styles.summaryCardLabel}>
                {selectedAccount?.isShared
                  ? `SALDO CONJUNTO EN ${formatPeriodFull(targetFullPeriod).toUpperCase()}`
                  : `SALDO ESTIMADO EN ${formatPeriodFull(targetFullPeriod).toUpperCase()}`}
              </Text>
              <Text style={styles.summaryCardPrimaryValue}>
                {formatCLP(activeForecast.finalBalance)}
              </Text>
              <Text style={styles.summaryCardHint}>
                {selectedAccount
                  ? `Cuenta: ${selectedAccount.name}${selectedAccount.isShared ? ' (En Pareja)' : ''}`
                  : `Consolidado de ${savingsAccounts.length} cuentas de ahorro`}
              </Text>
            </GlassCard>

            {selectedAccount?.isShared ? (
              <>
                <GlassCard style={styles.summaryCard}>
                  <Text style={styles.summaryCardLabel}>
                    TU CAPITAL APORTADO
                  </Text>
                  <Text style={styles.summaryCardSecondaryValue}>
                    {formatCLP(activeForecast.myTotalDeposited)}
                  </Text>
                  <Text style={styles.summaryCardHint}>
                    {activeForecast.totalDeposited > 0
                      ? `${Math.round((activeForecast.myTotalDeposited / activeForecast.totalDeposited) * 100)}% de participación propia`
                      : 'Aportes propios'}
                  </Text>
                </GlassCard>

                <GlassCard style={[styles.summaryCard, styles.summaryCardPartner]}>
                  <Text style={[styles.summaryCardLabel, styles.summaryCardPartnerLabel]}>
                    CAPITAL DE {(selectedAccount.partnerName || 'PAREJA').toUpperCase()}
                  </Text>
                  <Text style={[styles.summaryCardSecondaryValue, styles.summaryCardPartnerValue]}>
                    {formatCLP(activeForecast.partnerTotalDeposited)}
                  </Text>
                  <Text style={styles.summaryCardHint}>
                    {activeForecast.totalDeposited > 0
                      ? `${100 - Math.round((activeForecast.myTotalDeposited / activeForecast.totalDeposited) * 100)}% de participación pareja`
                      : `Aporte de ${selectedAccount.partnerName}`}
                  </Text>
                </GlassCard>
              </>
            ) : (
              <GlassCard style={styles.summaryCard}>
                <Text style={styles.summaryCardLabel}>
                  CAPITAL APORTADO DE TU BOLSILLO
                </Text>
                <Text style={styles.summaryCardSecondaryValue}>
                  {formatCLP(activeForecast.totalDeposited)}
                </Text>
                <Text style={styles.summaryCardHint}>
                  Saldo inicial S₀ + {monthsAhead} meses de aportes propios
                </Text>
              </GlassCard>
            )}

            {hasPositiveInterest ? (
              <GlassCard style={[styles.summaryCard, styles.summaryCardInterest]}>
                <View style={styles.interestHeaderRow}>
                  <Text style={styles.interestCardLabel}>
                    GANANCIA POR INTERESES
                  </Text>
                  <View style={styles.greenRateBadge}>
                    <Text style={styles.greenRateBadgeText}>
                      {activeRateLabel}
                    </Text>
                  </View>
                </View>
                <Text style={styles.interestCardValue}>
                  +{formatCLP(activeForecast.totalInterest)}
                </Text>
                <Text style={styles.interestCardHint}>
                  Rendimiento por capitalización mensual compuesta (r = i / 12)
                </Text>
              </GlassCard>
            ) : null}
          </View>

          <GlassCard>
            <View style={styles.chartHeader}>
              <View style={styles.chartTitleCol}>
                <Text style={styles.chartTitle}>
                  {selectedAccount
                    ? `EVOLUCIÓN DE ${selectedAccount.name.toUpperCase()}`
                    : 'EVOLUCIÓN DEL CONSOLIDADO TOTAL DE AHORRO'}
                </Text>
                <Text style={styles.chartSubtitle}>
                  {hasPositiveInterest
                    ? 'Gráfico de Área Apilada (Aporte Propio + Interés Compuesto)'
                    : 'Curva de Acumulación Lineal (0% Interés)'}
                </Text>
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={styles.legendDotPrincipal} />
                  <Text style={styles.legendText}>Aporte Propio</Text>
                </View>
                {hasPositiveInterest ? (
                  <View style={styles.legendItem}>
                    <View style={styles.legendDotInterest} />
                    <Text style={styles.legendText}>Interés Compuesto</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={styles.chartCanvas}>
              {chartPoints.map((pt, idx) => {
                const totalHeightPct = Math.max(
                  6,
                  Math.round((pt.totalBalance / maxChartValue) * 100)
                );
                const interestSharePct =
                  pt.totalBalance > 0
                    ? Math.min(
                        100,
                        Math.max(
                          hasPositiveInterest && pt.cumulativeInterest > 0
                            ? 10
                            : 0,
                          Math.round(
                            (pt.cumulativeInterest / pt.totalBalance) * 100
                          )
                        )
                      )
                    : 0;
                const principalSharePct = Math.max(0, 100 - interestSharePct);
                const isSelected =
                  (selectedPointIndex === null &&
                    idx === chartPoints.length - 1) ||
                  selectedPointIndex === idx;

                return (
                  <Pressable
                    key={pt.period}
                    onPress={() => setSelectedPointIndex(idx)}
                    style={styles.chartColumnWrapper}
                  >
                    <View style={styles.chartTrackArea}>
                      <View
                        style={[
                          styles.stackedColumn,
                          { height: `${totalHeightPct}%` },
                          isSelected && styles.stackedColumnSelected,
                        ]}
                      >
                        {hasPositiveInterest && interestSharePct > 0 ? (
                          <View
                            style={[
                              styles.layerInterest,
                              { flex: interestSharePct },
                            ]}
                          />
                        ) : null}

                        <View
                          style={[
                            styles.layerPrincipal,
                            !hasPositiveInterest && styles.layerLinearOnly,
                            { flex: Math.max(1, principalSharePct) },
                          ]}
                        />
                      </View>
                    </View>

                    <Text
                      numberOfLines={1}
                      style={[
                        styles.chartAxisLabel,
                        isSelected && styles.chartAxisLabelActive,
                      ]}
                    >
                      {pt.monthLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {inspectedPoint ? (
              <View style={styles.pointInspectorBox}>
                <View style={styles.inspectorHeader}>
                  <Text style={styles.inspectorMonth}>
                    {selectedAccount
                      ? `${selectedAccount.name.toUpperCase()} · `
                      : 'CONSOLIDADO · '}
                    MES #{inspectedPoint.monthIndex} (
                    {formatPeriodFull(inspectedPoint.period).toUpperCase()})
                  </Text>
                  <Text style={styles.inspectorTotal}>
                    Saldo Cierre: {formatCLP(inspectedPoint.totalBalance)}
                  </Text>
                </View>

                <View style={styles.inspectorMetricsRow}>
                  <Text style={styles.inspectorMetricItem}>
                    Aporte del mes: {formatCLP(inspectedPoint.deposit)}
                  </Text>
                  <Text style={styles.inspectorMetricItem}>
                    Acumulado propio:{' '}
                    {formatCLP(inspectedPoint.cumulativeDeposited)}
                  </Text>
                  {hasPositiveInterest ? (
                    <Text style={styles.inspectorMetricInterest}>
                      Interés acumulado: +
                      {formatCLP(inspectedPoint.cumulativeInterest)}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}
          </GlassCard>

          {expiringByMonth.length > 0 ? (
            <GlassCard>
              <View style={styles.expiringHeaderRow}>
                <View style={styles.expiringHeaderLeft}>
                  <Text style={styles.expiringTitle}>
                    IMPULSO AUTOMÁTICO DE SUPERÁVIT · DESGLOSE MES A MES DE COMPROMISOS QUE FINALIZAN
                  </Text>
                  <Text style={styles.expiringSubtitle}>
                    Al vencer estos gastos temporales o préstamos, este es el detalle mes a mes de cuánto dejarás de pagar en cada fecha:
                  </Text>
                </View>
              </View>

              <View style={styles.expiringMonthsContainer}>
                {expiringByMonth.map((group) => (
                  <View key={group.endPeriod} style={styles.expiringMonthBlock}>
                    <View style={styles.expiringMonthHeader}>
                      <View style={styles.expiringMonthTitleRow}>
                        <Calendar
                          size={14}
                          color={theme.colors.success}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <View>
                          <Text style={styles.expiringMonthTitle}>
                            {group.fullMonthLabel}
                          </Text>
                          <Text style={styles.expiringMonthCount}>
                            {group.items.length}{' '}
                            {group.items.length === 1
                              ? 'compromiso finaliza este mes'
                              : 'compromisos finalizan este mes'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.expiringTotalBadge}>
                        <Text style={styles.expiringTotalBadgeLabel}>
                          DEJAS DE PAGAR EN {group.endLabel.toUpperCase()}
                        </Text>
                        <Text style={styles.expiringTotalBadgeValue}>
                          +{formatCLP(group.monthTotal)} / mes
                        </Text>
                      </View>
                    </View>

                    <View style={styles.expiringList}>
                      {group.items.map((exp, idx) => (
                        <View
                          key={`${group.endPeriod}-${exp.title}-${idx}`}
                          style={styles.expiringRow}
                        >
                          <View style={styles.expiringLeft}>
                            <Text style={styles.expiringItemName}>
                              {exp.title}
                            </Text>
                            <Text style={styles.expiringItemDate}>
                              Último pago en {exp.endLabel}
                            </Text>
                          </View>
                          <View style={styles.expiringBadge}>
                            <Text style={styles.expiringBadgeText}>
                              +{formatCLP(exp.amount)} / mes libres
                            </Text>
                          </View>
                        </View>
                      ))}

                      {group.items.length > 1 ? (
                        <View style={styles.expiringMonthFooter}>
                          <Text style={styles.expiringMonthFooterLabel}>
                            Total que dejas de pagar en {group.fullMonthLabel}:
                          </Text>
                          <Text style={styles.expiringMonthFooterValue}>
                            +{formatCLP(group.monthTotal)} / mes
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </GlassCard>
          ) : null}
        </>
      )}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    width: '100%' as const,
    alignSelf: 'stretch' as const,
    gap: 18,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 180,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16.5,
    ...theme.typography.cardTitle,
  },
  sectionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
    ...theme.typography.body,
  },
  headerActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  initDualBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 9,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  initDualBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  addPillBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.voltBg,
  },
  addPillBtnText: {
    color: theme.colors.voltText,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.body,
    textAlign: 'center' as const,
    paddingVertical: 14,
  },
  accountsSelectorScroll: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingVertical: 2,
  },
  accountSelectorChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
  },
  accountSelectorChipActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  accountSelectorChipName: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
  },
  accountSelectorChipNameActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  accountSelectorRateBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
  },
  accountSelectorRateBadgeActive: {
    backgroundColor: theme.isDark
      ? 'rgba(10, 11, 13, 0.14)'
      : 'rgba(255, 255, 255, 0.18)',
  },
  accountSelectorRateText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  accountSelectorRateTextActive: {
    color: theme.colors.voltText,
  },
  activeAccountBanner: {
    paddingVertical: 14,
  },
  activeAccountTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
  },
  activeAccountInfo: {
    flex: 1,
    minWidth: 180,
    gap: 3,
  },
  activeAccountEyebrow: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  activeAccountName: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    ...theme.typography.screenTitle,
  },
  activeAccountMeta: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.body,
    marginTop: 2,
  },
  activeAccountHeaderBadges: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    flexWrap: 'wrap' as const,
  },
  partnerBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  partnerBadgeText: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  partnerSyncedBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  partnerSyncedBadgeText: {
    color: theme.colors.success,
    fontSize: 9,
    ...theme.typography.bodyBold,
    letterSpacing: 0.6,
  },
  participationBox: {
    marginTop: theme.spacing.md,
    gap: 6,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  participationLabels: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  participationTextMy: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  participationTextPartner: {
    color: theme.colors.accentLink,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  participationBar: {
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    flexDirection: 'row' as const,
    overflow: 'hidden' as const,
    gap: 2,
  },
  participationFillMy: {
    height: '100%' as const,
    backgroundColor: theme.colors.voltBg,
    borderRadius: theme.radius.pill,
  },
  participationFillPartner: {
    height: '100%' as const,
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.pill,
  },
  goalBox: {
    marginTop: 10,
    gap: 6,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  goalHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  goalTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  goalTitle: {
    color: theme.colors.textPrimary,
    ...theme.typography.eyebrow,
  },
  goalStatusText: {
    color: theme.colors.success,
    fontSize: 11,
    ...theme.typography.bodyBold,
  },
  goalBarTrack: {
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    overflow: 'hidden' as const,
  },
  goalBarFill: {
    height: '100%' as const,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.success,
  },
  goalRemainingText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
  },
  formulaBreakdownText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
    marginTop: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  activeAccountActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  editAccountBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  editAccountBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  iconDeleteBtn: {
    padding: theme.spacing.sm,
  },
  consolidatedAccountsList: {
    marginTop: 10,
    gap: theme.spacing.sm,
  },
  consolidatedAccountRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: 10,
  },
  consolidatedAccountLeft: {
    flex: 1,
  },
  consolidatedAccountName: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.bodyBold,
  },
  consolidatedAccountSub: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    marginTop: 2,
  },
  consolidatedAccountRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  consolidatedAccountBalance: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.kpi,
  },
  smallEditIconBtn: {
    padding: 6,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  editorCard: {
    gap: 14,
  },
  editorTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  editorTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.cardTitle,
    flex: 1,
  },
  closeBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  closeBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  twoCol: {
    flexDirection: 'row' as const,
    gap: theme.spacing.md,
  },
  twoColMobile: {
    flexDirection: 'column' as const,
  },
  col: {
    flex: 1,
    width: '100%' as const,
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginTop: theme.spacing.xs,
  },
  segmentRow: {
    flexDirection: 'row' as const,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  segmentOption: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: theme.spacing.sm,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: theme.radius.sm,
  },
  segmentOptionContent: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
  },
  segmentOptionActive: {
    backgroundColor: theme.colors.voltBg,
  },
  segmentOptionText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  segmentOptionTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  partnerFormSection: {
    gap: 10,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  partnerSumHint: {
    color: theme.colors.accentLink,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
    marginTop: 2,
  },
  partnerLookupHint: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontStyle: 'italic' as const,
  },
  partnerFoundBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  partnerFoundText: {
    color: theme.colors.success,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  partnerLookupErrorText: {
    color: theme.colors.danger,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  horizonHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
    marginBottom: 14,
  },
  horizonTitleGroup: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  horizonLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  targetDateBadge: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  targetDateBadgeText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  sliderControlRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    marginBottom: 14,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  sliderTrackContainer: {
    flex: 1,
    gap: theme.spacing.sm,
  },
  sliderTrackBg: {
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    overflow: 'hidden' as const,
  },
  sliderTrackFill: {
    height: '100%' as const,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accent,
  },
  sliderTicksRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.xs,
  },
  sliderTickPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
  },
  sliderTickPillActive: {
    backgroundColor: theme.colors.accentSoft,
  },
  sliderTickText: {
    color: theme.colors.textMuted,
    fontSize: 10,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  sliderTickTextActive: {
    color: theme.colors.accentLink,
    ...theme.typography.bodyBold,
  },
  quickHorizonRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  quickHorizonBtn: {
    flex: 1,
    minWidth: 74,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
  },
  quickHorizonBtnActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  quickHorizonBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  quickHorizonBtnTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  tenPercentDivider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginTop: theme.spacing.base,
    marginBottom: 14,
  },
  tenPercentToggleRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing.md,
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  tenPercentToggleRowActive: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  toggleCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginTop: 2,
  },
  toggleCheckboxChecked: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  toggleTextCol: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  toggleHeaderLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  toggleTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    ...theme.typography.cardTitle,
  },
  toggleBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  toggleBadgeActive: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  toggleBadgeText: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  toggleBadgeTextActive: {
    color: theme.colors.accentLink,
  },
  toggleSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    ...theme.typography.caption,
  },
  acceleratedBenefitCard: {
    marginTop: theme.spacing.md,
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.cardElevated,
    gap: 10,
  },
  acceleratedBenefitHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  acceleratedBenefitTitle: {
    color: theme.colors.success,
    ...theme.typography.eyebrow,
  },
  acceleratedBenefitGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  acceleratedBenefitItem: {
    flex: 1,
    minWidth: 120,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  acceleratedBenefitItemHighlight: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  acceleratedBenefitLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginBottom: theme.spacing.xs,
  },
  acceleratedBenefitVal: {
    color: theme.colors.success,
    fontSize: 16,
    ...theme.typography.kpi,
  },
  acceleratedBenefitValOld: {
    color: theme.colors.textSecondary,
    fontSize: 16,
    ...theme.typography.kpi,
  },
  acceleratedBenefitValNew: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    ...theme.typography.kpi,
  },
  acceleratedBenefitSub: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.caption,
    marginTop: 3,
  },
  summaryCardsGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
  },
  summaryCard: {
    flex: 1,
    minWidth: 220,
  },
  summaryCardInterest: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  summaryCardPartner: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  summaryCardLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginBottom: theme.spacing.sm,
  },
  summaryCardPartnerLabel: {
    color: theme.colors.accentLink,
  },
  summaryCardPrimaryValue: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    ...theme.typography.kpi,
  },
  summaryCardSecondaryValue: {
    color: theme.colors.textPrimary,
    fontSize: 25,
    ...theme.typography.kpi,
  },
  summaryCardPartnerValue: {
    color: theme.colors.accentLink,
  },
  summaryCardHint: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    marginTop: theme.spacing.sm,
  },
  interestHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  interestCardLabel: {
    color: theme.colors.success,
    ...theme.typography.eyebrow,
  },
  greenRateBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  greenRateBadgeText: {
    color: theme.colors.success,
    fontSize: 10,
    ...theme.typography.bodyBold,
  },
  interestCardValue: {
    color: theme.colors.success,
    fontSize: 26,
    ...theme.typography.kpi,
  },
  interestCardHint: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    marginTop: theme.spacing.sm,
  },
  chartHeader: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
    marginBottom: 18,
  },
  chartTitleCol: {
    flex: 1,
    minWidth: 180,
  },
  chartTitle: {
    color: theme.colors.textPrimary,
    ...theme.typography.eyebrow,
  },
  chartSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    marginTop: 3,
  },
  legendRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  legendDotPrincipal: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: theme.isDark
      ? 'rgba(245, 247, 250, 0.70)'
      : 'rgba(17, 19, 24, 0.75)',
  },
  legendDotInterest: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: theme.colors.accent,
  },
  legendText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  chartCanvas: {
    height: 190,
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.xs,
    paddingTop: theme.spacing.md,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  chartColumnWrapper: {
    flex: 1,
    height: '100%' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    gap: 6,
  },
  chartTrackArea: {
    flex: 1,
    width: '100%' as const,
    justifyContent: 'flex-end' as const,
    alignItems: 'center' as const,
  },
  stackedColumn: {
    width: '78%' as const,
    maxWidth: 28,
    minHeight: 6,
    borderRadius: 6,
    overflow: 'hidden' as const,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  stackedColumnSelected: {
    borderColor: theme.colors.accent,
    borderWidth: 1.5,
  },
  layerInterest: {
    width: '100%' as const,
    backgroundColor: theme.colors.accent,
  },
  layerPrincipal: {
    width: '100%' as const,
    backgroundColor: theme.isDark
      ? 'rgba(245, 247, 250, 0.70)'
      : 'rgba(17, 19, 24, 0.75)',
  },
  layerLinearOnly: {
    backgroundColor: theme.colors.voltBg,
  },
  chartAxisLabel: {
    color: theme.colors.textMuted,
    fontSize: 9,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  chartAxisLabelActive: {
    color: theme.colors.accentLink,
    ...theme.typography.bodyBold,
  },
  pointInspectorBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.cardElevated,
    gap: 6,
  },
  inspectorHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  inspectorMonth: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  inspectorTotal: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.kpi,
  },
  inspectorMetricsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 14,
  },
  inspectorMetricItem: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.caption,
    ...theme.typography.tabular,
  },
  inspectorMetricInterest: {
    color: theme.colors.accentLink,
    fontSize: 12,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  expiringHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  expiringHeaderLeft: {
    flex: 1,
    minWidth: 200,
  },
  expiringTotalBadge: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
    alignItems: 'flex-end' as const,
    justifyContent: 'center' as const,
    alignSelf: 'flex-start' as const,
  },
  expiringTotalBadgeLabel: {
    color: theme.colors.success,
    ...theme.typography.eyebrow,
  },
  expiringTotalBadgeValue: {
    color: theme.colors.success,
    fontSize: 13,
    ...theme.typography.kpi,
    marginTop: 1,
  },
  expiringTitle: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginBottom: theme.spacing.xs,
  },
  expiringSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.body,
    marginBottom: theme.spacing.sm,
  },
  expiringMonthsContainer: {
    gap: theme.spacing.md,
  },
  expiringMonthBlock: {
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: 10,
  },
  expiringMonthHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  expiringMonthTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    flex: 1,
    minWidth: 160,
  },
  expiringMonthTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.cardTitle,
  },
  expiringMonthCount: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    marginTop: 1,
  },
  expiringList: {
    gap: theme.spacing.sm,
  },
  expiringRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  expiringLeft: {
    flex: 1,
    minWidth: 150,
  },
  expiringItemName: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
  },
  expiringItemDate: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
  },
  expiringBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  expiringBadgeText: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  expiringMonthFooter: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.successBorder,
  },
  expiringMonthFooterLabel: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
  },
  expiringMonthFooterValue: {
    color: theme.colors.success,
    fontSize: 13,
    ...theme.typography.kpi,
  },
  pressed: {
    opacity: 0.75,
  },
});
