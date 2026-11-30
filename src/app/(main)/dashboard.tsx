import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  CheckSquare,
  ChevronRight,
  Clock,
  CreditCard,
  Landmark,
  LayoutGrid,
  PiggyBank,
  ShoppingBag,
  Sparkles,
  Wallet,
} from 'lucide-react-native';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { CreditCardsSection } from '@/components/finance/CreditCardsSection';
import { ExecutiveSummarySection } from '@/components/finance/ExecutiveSummarySection';
import { FixedItemsSection } from '@/components/finance/FixedItemsSection';
import { FuturePurchasesSection } from '@/components/finance/FuturePurchasesSection';
import { SavingsForecastSection } from '@/components/finance/SavingsForecastSection';
import { WalletSection } from '@/components/finance/WalletSection';
import {
  AmbientHeroCard,
  FintechAnalyticsIcon,
  FintechExportIcon,
  FintechGoalsIcon,
  FintechProfileIcon,
} from '@/components/ui/AmbientHeroCard';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { FinanzAITriggerButton } from '@/components/ui/FinanzAITriggerButton';
import { PrivacyToggleButton } from '@/components/ui/PrivacyToggleButton';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { useFinanzAI } from '@/context/FinanzAIContext';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import {
  Account,
  addRecurringSubItem,
  createAccount,
  CreateAccountInput,
  createFuturePurchase,
  CreateFuturePurchaseInput,
  createRecurringItem,
  CreateRecurringItemInput,
  createVariableExpense,
  CreateVariableExpenseInput,
  deleteAccount,
  deleteFuturePurchase,
  deleteRecurringItem,
  deleteVariableExpense,
  FuturePurchase,
  getAccounts,
  getCurrentUser,
  getFuturePurchases,
  getMonthlyCheckingBalances,
  getMonthlyPayments,
  getRecurringItems,
  getVariableExpenses,
  MonthlyCheckingBalance,
  MonthlyPayment,
  RecurringItem,
  removeRecurringSubItem,
  toggleMonthlyPayment,
  updateAccount,
  UpdateAccountInput,
  updateFuturePurchase,
  UpdateFuturePurchaseInput,
  updateRecurringItem,
  UpdateRecurringItemInput,
  updateVariableExpense,
  UpdateVariableExpenseInput,
  upsertMonthlyCheckingBalance,
  User,
  VariableExpense,
} from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import { exportMonthlyReportToCsv } from '@/lib/exportCsv';
import {
  calculateProjectedPosition,
  formatPeriodFull,
  getCurrentPeriod,
  getEffectiveRecurringMonthlyAmount,
  isItemActiveInMonth,
  savingsAccountToAccountInput,
  shiftPeriod,
} from '@/lib/finance';
import { generateFinancialIntelligence } from '@/lib/intelligence';
import { AppTheme } from '@/theme/tokens';

type DashboardTab = 'summary' | 'wallet' | 'fixed' | 'cards' | 'savings' | 'future_purchases';

const DASHBOARD_TABS = [
  {
    id: 'summary',
    icon: LayoutGrid,
    labelDesktop: 'Resumen Ejecutivo',
    labelMobile: 'Resumen',
  },
  {
    id: 'wallet',
    icon: Wallet,
    labelDesktop: 'Cuentas & Variables',
    labelMobile: 'Billetera',
  },
  {
    id: 'fixed',
    icon: CheckSquare,
    labelDesktop: 'Gastos e Ingresos Fijos',
    labelMobile: 'Gastos Fijos',
  },
  {
    id: 'cards',
    icon: CreditCard,
    labelDesktop: 'Tarjetas y Cupos',
    labelMobile: 'Tarjetas',
  },
  {
    id: 'savings',
    icon: PiggyBank,
    labelDesktop: 'Ahorro y Pronóstico',
    labelMobile: 'Ahorro',
  },
  {
    id: 'future_purchases',
    icon: ShoppingBag,
    labelDesktop: 'Compras Futuras',
    labelMobile: 'Compras Futuras',
  },
] as const;

export default function DashboardScreen() {
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const { isPrivacyEnabled } = usePrivacy();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const {
    syncFinancialData,
    mutationVersion,
    requestedTab,
    clearRequestedTab,
  } = useFinanzAI();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [exportingQuick, setExportingQuick] = useState(false);

  const [activeTab, setActiveTab] = useState<DashboardTab>('summary');
  const [period, setPeriod] = useState<string>(getCurrentPeriod());

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recurringItems, setRecurringItems] = useState<RecurringItem[]>([]);
  const [payments, setPayments] = useState<MonthlyPayment[]>([]);
  const [variableExpenses, setVariableExpenses] = useState<VariableExpense[]>([]);
  const [futurePurchases, setFuturePurchases] = useState<FuturePurchase[]>([]);
  const [monthlyCheckingBalances, setMonthlyCheckingBalances] = useState<
    MonthlyCheckingBalance[]
  >([]);

  const mainScrollRef = useRef<ScrollView>(null);
  const futurePurchasesTopYRef = useRef<number>(0);
  const lastMutationVersionRef = useRef<number>(0);

  const handleScrollToCardsEdit = useCallback(() => {
    mainScrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  const handleScrollToFuturePurchaseEdit = useCallback((localY?: number) => {
    const targetY = Math.max(0, futurePurchasesTopYRef.current + (localY ?? 0) - 16);
    mainScrollRef.current?.scrollTo({ y: targetY, animated: true });
  }, []);

  const loadAllData = useCallback(async () => {
    const [accList, recList, payList, varList, fpList, checkingBalList] =
      await Promise.all([
        getAccounts(),
        getRecurringItems(),
        getMonthlyPayments(),
        getVariableExpenses(),
        getFuturePurchases(),
        getMonthlyCheckingBalances().catch(() => []),
      ]);
    setAccounts(accList);
    setRecurringItems(recList);
    setPayments(payList);
    setVariableExpenses(varList);
    setFuturePurchases(fpList);
    setMonthlyCheckingBalances(checkingBalList);
  }, []);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then(async (currentUser) => {
        if (!active) return;
        if (!currentUser) {
          router.replace('/(auth)/login');
          return;
        }
        setUser(currentUser);
        await loadAllData();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router, loadAllData]);

  // Sincronizar datos financieros en tiempo real con el Asistente FinanzAI
  useEffect(() => {
    syncFinancialData({
      accounts,
      recurringItems,
      payments,
      variableExpenses,
      futurePurchases,
      period,
    });
  }, [accounts, recurringItems, payments, variableExpenses, futurePurchases, period, syncFinancialData]);

  // Recargar datos del Dashboard cuando FinanzAI ejecuta una Action Card (gasto, wishlist, pago)
  useEffect(() => {
    if (mutationVersion > lastMutationVersionRef.current) {
      lastMutationVersionRef.current = mutationVersion;
      loadAllData();
    }
  }, [mutationVersion, loadAllData]);

  // Cambiar a la pestaña solicitada desde una Action Card de navegación de FinanzAI
  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
      clearRequestedTab();
    }
  }, [requestedTab, clearRequestedTab]);

  // Cargar plantilla inicial basada en el Excel y el Motor de Ahorro Dual
  const handleSeedExcelTemplate = async () => {
    setSeeding(true);
    try {
      const checking = await createAccount({
        name: 'Cuenta Corriente Santander',
        type: 'checking',
        current_balance: 1850000,
      });

      const santanderCard = await createAccount({
        name: 'Tarjeta Santander',
        type: 'credit_card',
        card_brand: 'santander',
        credit_limit: 4000000,
        current_balance: 320000,
        billing_day: 23,
      });

      const cmrCard = await createAccount({
        name: 'CMR Falabella',
        type: 'credit_card',
        card_brand: 'falabella',
        credit_limit: 2500000,
        current_balance: 180000,
        billing_day: 5,
      });

      await createAccount(
        savingsAccountToAccountInput({
          name: 'Ahorro Inversión 4%',
          balance: 1500000,
          annualRatePercent: 4,
          strategy: 'SURPLUS',
          surplusAllocationPercent: 60,
          fixedMonthlyDeposit: 300000,
        })
      );

      await createAccount(
        savingsAccountToAccountInput({
          name: 'Fondo Emergencia 0%',
          balance: 800000,
          annualRatePercent: 0,
          strategy: 'FIXED',
          fixedMonthlyDeposit: 150000,
          surplusAllocationPercent: 40,
        })
      );

      await createRecurringItem({
        account_id: checking.id,
        title: 'Sueldo Líquido Mensual',
        amount: 2650000,
        type: 'income',
        category: 'sueldo',
        start_date: '2026-01',
        is_active: true,
      });

      await createRecurringItem({
        account_id: checking.id,
        title: 'Crédito Vehicular (Hasta Dic 2026)',
        amount: 310000,
        type: 'expense',
        category: 'transporte',
        start_date: '2025-01',
        end_date: '2026-12',
        is_active: true,
      });

      await createRecurringItem({
        account_id: cmrCard.id,
        title: 'Arancel Educación (Hasta Abr 2027)',
        amount: 215000,
        type: 'expense',
        category: 'educacion',
        start_date: '2026-03',
        end_date: '2027-04',
        is_active: true,
      });

      await createRecurringItem({
        account_id: santanderCard.id,
        title: 'Paquete Suscripciones & Gym',
        type: 'expense',
        category: 'suscripciones',
        start_date: '2026-01',
        is_active: true,
        sub_items: [
          { name: 'Apple One', amount: 14990 },
          { name: 'YouTube Premium', amount: 9500 },
          { name: 'SmartFit Black', amount: 29900 },
        ],
      });

      await createRecurringItem({
        account_id: checking.id,
        title: 'Cuota Préstamo Santander (Hasta Oct 2028)',
        amount: 245000,
        type: 'expense',
        category: 'prestamo',
        start_date: '2026-01',
        end_date: '2028-10',
        is_active: true,
      });

      await loadAllData();
    } finally {
      setSeeding(false);
    }
  };

  // Handlers de mutación conectados a Cloudflare D1
  const handleToggleRecurringPaid = async (itemId: string) => {
    const updated = await toggleMonthlyPayment({
      target_type: 'recurring_item',
      target_id: itemId,
      period,
    });
    setPayments((prev) => {
      const filtered = prev.filter(
        (p) =>
          !(
            p.target_type === 'recurring_item' &&
            p.target_id === itemId &&
            p.period === period
          )
      );
      return [...filtered, updated];
    });
  };

  const handleToggleCardPaid = async (cardId: string) => {
    const updated = await toggleMonthlyPayment({
      target_type: 'credit_card',
      target_id: cardId,
      period,
    });
    setPayments((prev) => {
      const filtered = prev.filter(
        (p) =>
          !(
            p.target_type === 'credit_card' &&
            p.target_id === cardId &&
            p.period === period
          )
      );
      return [...filtered, updated];
    });
  };

  const handleCreateAccount = async (input: CreateAccountInput) => {
    await createAccount(input);
    await loadAllData();
  };

  const handleUpdateAccount = async (id: string, input: UpdateAccountInput) => {
    await updateAccount(id, input);
    await loadAllData();
  };

  const handleDeleteAccount = async (id: string) => {
    await deleteAccount(id);
    await loadAllData();
  };

  const handleSaveMonthlyCheckingBalance = async (
    accountId: string,
    targetPeriod: string,
    initialBalance: number
  ) => {
    const saved = await upsertMonthlyCheckingBalance({
      account_id: accountId,
      period: targetPeriod,
      initial_balance: initialBalance,
    });
    setMonthlyCheckingBalances((prev) => {
      const filtered = prev.filter(
        (b) => !(b.account_id === accountId && b.period === targetPeriod)
      );
      return [saved, ...filtered];
    });
    await loadAllData();
  };

  const handleCreateRecurringItem = async (input: CreateRecurringItemInput) => {
    await createRecurringItem(input);
    await loadAllData();
  };

  const handleUpdateRecurringItem = async (
    id: string,
    input: UpdateRecurringItemInput
  ) => {
    await updateRecurringItem(id, input);
    await loadAllData();
  };

  const handleDeleteRecurringItem = async (id: string) => {
    await deleteRecurringItem(id);
    await loadAllData();
  };

  const handleAddSubItem = async (
    recurringItemId: string,
    input: { name: string; amount: number }
  ) => {
    await addRecurringSubItem(recurringItemId, input);
    await loadAllData();
  };

  const handleRemoveSubItem = async (recurringItemId: string, subItemId: string) => {
    await removeRecurringSubItem(recurringItemId, subItemId);
    await loadAllData();
  };

  const handleCreateVariableExpense = async (
    input: CreateVariableExpenseInput
  ) => {
    const defaultChecking = accounts.find((a) => a.type === 'checking');
    const payload: CreateVariableExpenseInput = {
      ...input,
      account_id: input.account_id || defaultChecking?.id || undefined,
      deduct_from_balance: false,
    };
    await createVariableExpense(payload);
    await loadAllData();
  };

  const handleDeleteVariableExpense = async (id: string) => {
    const expenseToDelete = variableExpenses.find((exp) => exp.id === id);
    const targetAcc = expenseToDelete?.account_id
      ? accounts.find((a) => a.id === expenseToDelete.account_id)
      : undefined;
    const preservedBaseBalance = targetAcc?.current_balance;

    const res = await deleteVariableExpense(id);

    if (res?.balance_restored && targetAcc && preservedBaseBalance !== undefined) {
      try {
        await updateAccount(targetAcc.id, {
          current_balance: preservedBaseBalance,
        });
      } catch (err) {
        console.error('Error al preservar saldo base de cuenta:', err);
      }
    }

    await loadAllData();
  };

  const handleUpdateVariableExpense = async (
    id: string,
    input: UpdateVariableExpenseInput
  ) => {
    const existing = variableExpenses.find((exp) => exp.id === id);
    const affectedIds = new Set<string>();
    if (existing?.account_id) affectedIds.add(existing.account_id);
    if (input.account_id) affectedIds.add(input.account_id);
    const preservedBalances = new Map<string, number>();
    for (const accId of affectedIds) {
      const acc = accounts.find((a) => a.id === accId);
      if (acc) preservedBalances.set(accId, acc.current_balance);
    }

    await updateVariableExpense(id, input);

    for (const [accId, baseBal] of preservedBalances.entries()) {
      try {
        await updateAccount(accId, { current_balance: baseBal });
      } catch (err) {
        console.error('Error al preservar saldo base tras editar gasto:', err);
      }
    }

    await loadAllData();
  };

  const handleCreateFuturePurchase = async (input: CreateFuturePurchaseInput) => {
    await createFuturePurchase(input);
    await loadAllData();
  };

  const handleUpdateFuturePurchase = async (
    id: string,
    input: UpdateFuturePurchaseInput
  ) => {
    await updateFuturePurchase(id, input);
    await loadAllData();
  };

  const handleDeleteFuturePurchase = async (id: string) => {
    await deleteFuturePurchase(id);
    await loadAllData();
  };

  const currentBasePeriod = getCurrentPeriod();
  const isCurrentPeriod = period === currentBasePeriod;

  const projected = useMemo(
    () =>
      calculateProjectedPosition(
        currentBasePeriod,
        period,
        accounts,
        recurringItems,
        { variableExpenses, payments }
      ),
    [
      currentBasePeriod,
      period,
      accounts,
      recurringItems,
      variableExpenses,
      payments,
    ]
  );

  const activeInMonth = useMemo(
    () => recurringItems.filter((item) => isItemActiveInMonth(item, period)),
    [recurringItems, period]
  );
  const monthlyIncome = useMemo(
    () =>
      activeInMonth
        .filter((i) => i.type === 'income')
        .reduce((sum, i) => sum + i.amount, 0),
    [activeInMonth]
  );
  const creditCardIdsInDashboard = useMemo(
    () => new Set(accounts.filter((a) => a.type === 'credit_card').map((a) => a.id)),
    [accounts]
  );
  const monthlyExpense = useMemo(
    () =>
      activeInMonth
        .filter((i) => i.type === 'expense')
        .reduce(
          (sum, i) =>
            sum +
            getEffectiveRecurringMonthlyAmount(i, {
              isCreditCard: Boolean(
                i.account_id && creditCardIdsInDashboard.has(i.account_id)
              ),
            }),
          0
        ),
    [activeInMonth, creditCardIdsInDashboard]
  );
  const monthlyFreeCash = monthlyIncome - monthlyExpense;

  const intelligenceReport = useMemo(
    () =>
      generateFinancialIntelligence({
        period,
        accounts,
        recurringItems,
        variableExpenses,
        payments,
        futurePurchases,
      }),
    [period, accounts, recurringItems, variableExpenses, payments, futurePurchases, isPrivacyEnabled]
  );
  const topInsight = intelligenceReport.insights[0];

  const savingsTotal = projected.savingsBalance;
  const totalDebt = projected.totalDebt;
  const netWorthWithSavings = monthlyIncome + savingsTotal - totalDebt;
  const netWorthWithoutSavings = monthlyIncome - totalDebt;

  const paidItemIdsInPeriod = useMemo(
    () =>
      new Set(
        payments
          .filter(
            (p) =>
              p.target_type === 'recurring_item' &&
              p.period === period &&
              p.is_paid
          )
          .map((p) => p.target_id)
      ),
    [payments, period]
  );

  const paidCardIdsInPeriod = useMemo(
    () =>
      new Set(
        payments
          .filter(
            (p) =>
              p.target_type === 'credit_card' &&
              p.period === period &&
              p.is_paid
          )
          .map((p) => p.target_id)
      ),
    [payments, period]
  );

  const handleQuickExportCsv = async () => {
    setExportingQuick(true);
    try {
      await exportMonthlyReportToCsv({
        period,
        accounts,
        recurringItems,
        paidItemIdsInPeriod,
        variableExpenses,
      });
    } finally {
      setExportingQuick(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer centered={false} maxWidth={740}>
        <View style={styles.loaderContainer}>
          <ActivityIndicator color={theme.colors.accent} size="large" />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollRef={mainScrollRef} centered={false} maxWidth={740}>
      <View style={styles.pageStack}>
        {/* Tarjeta Superior Ambiental de Cabecera y Resumen Ejecutivo */}
        <AmbientHeroCard
          capsuleLabel={`Hola${user?.name ? `, ${user.name}` : ''} · ${formatPeriodFull(period)}`}
          capsuleIcon={<BrandLogo size={18} />}
          onPressCapsule={() => setPeriod(getCurrentPeriod())}
          onPrevPeriod={() => setPeriod(shiftPeriod(period, -1))}
          onNextPeriod={() => setPeriod(shiftPeriod(period, 1))}
          flameCount={intelligenceReport.insights.length}
          flameAlert={intelligenceReport.overallScore < 65}
          onPressFlame={() =>
            router.push({ pathname: '/(main)/tips', params: { period } })
          }
          ringPercent={intelligenceReport.overallScore}
          ringAlert={intelligenceReport.overallScore < 50}
          eyebrowLabel={
            isCurrentPeriod
              ? 'Patrimonio neto consolidado'
              : `Patrimonio neto proyectado (${formatPeriodFull(period)})`
          }
          badgeText={
            !isCurrentPeriod
              ? `${projected.diffFromCurrentNetWorth >= 0 ? '+' : ''}${formatCLP(projected.diffFromCurrentNetWorth)} vs hoy`
              : `Margen s/ahorro ${formatCLP(netWorthWithoutSavings)}`
          }
          badgeArrow={
            !isCurrentPeriod
              ? projected.diffFromCurrentNetWorth >= 0
                ? '↑'
                : '↓'
              : netWorthWithoutSavings >= 0
                ? '↑'
                : '↓'
          }
          badgeNegative={
            !isCurrentPeriod
              ? projected.diffFromCurrentNetWorth < 0
              : netWorthWithoutSavings < 0
          }
          heroValue={formatCLP(netWorthWithSavings)}
          subtitle={`Ingresos ${formatCLP(monthlyIncome)} · Ahorro ${formatCLP(savingsTotal)} · Deudas ${formatCLP(totalDebt)} · Libre ${formatCLP(monthlyFreeCash)}`}
          actions={[
            {
              id: 'goals',
              label: 'Metas',
              icon: <FintechGoalsIcon active={activeTab === 'future_purchases'} />,
              onPress: () => setActiveTab('future_purchases'),
              active: activeTab === 'future_purchases',
            },
            {
              id: 'tips',
              label: 'Análisis',
              icon: <FintechAnalyticsIcon />,
              onPress: () =>
                router.push({ pathname: '/(main)/tips', params: { period } }),
            },
            {
              id: 'export-csv',
              label: exportingQuick ? 'CSV...' : 'Reporte',
              icon: <FintechExportIcon />,
              onPress: handleQuickExportCsv,
              disabled: exportingQuick,
            },
            {
              id: 'profile',
              label: 'Perfil',
              icon: <FintechProfileIcon />,
              onPress: () => router.push('/(main)/profile'),
            },
          ]}
          footerContent={
            <View style={{ gap: theme.spacing.md }}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.headerControlsScroll}
              >
                {period !== getCurrentPeriod() ? (
                  <Pressable
                    onPress={() => setPeriod(getCurrentPeriod())}
                    style={styles.todayChip}
                  >
                    <Text style={styles.todayChipText}>Volver a Hoy</Text>
                  </Pressable>
                ) : null}

                {/* Alternar Modo Oscuro / Claro rápido */}
                {!isDesktop ? <ThemeToggleButton variant="icon" /> : null}

                {/* Modo Privado / Ocultar Montos */}
                <PrivacyToggleButton variant={!isDesktop ? 'icon' : 'pill'} />

                {/* Asistente FinanzAI */}
                <FinanzAITriggerButton variant="inline" label="FinanzAI" />
              </ScrollView>

              {/* Composición Consolidada de Deudas del Periodo */}
              {totalDebt > 0 ? (
                <View style={styles.debtCompositionRow}>
                  <Text style={styles.debtCompositionLabel}>
                    COMPOSICIÓN DE DEUDAS ({formatPeriodFull(period).toUpperCase()}):
                  </Text>
                  <View style={styles.debtCompositionChips}>
                    {projected.creditCardsDebt > 0 ? (
                      <View style={styles.debtCompChip}>
                        <CreditCard
                          size={12}
                          color={theme.colors.textSecondary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <Text style={styles.debtCompChipText}>
                          Tarjetas: {formatCLP(projected.creditCardsDebt)}
                        </Text>
                      </View>
                    ) : null}

                    {projected.fixedLoansDebt > 0 ? (
                      <View style={[styles.debtCompChip, styles.debtCompChipWarn]}>
                        <Clock
                          size={12}
                          color={theme.colors.warning}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <Text style={[styles.debtCompChipText, { color: theme.colors.warning }]}>
                          Préstamos & Créditos Fijos: {formatCLP(projected.fixedLoansDebt)}
                        </Text>
                      </View>
                    ) : null}

                    {projected.loansDebt > 0 ? (
                      <View style={[styles.debtCompChip, styles.debtCompChipWarn]}>
                        <Landmark
                          size={12}
                          color={theme.colors.warning}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <Text style={[styles.debtCompChipText, { color: theme.colors.warning }]}>
                          Cuentas Préstamo: {formatCLP(projected.loansDebt)}
                        </Text>
                      </View>
                    ) : null}

                    {projected.variableLoansDebt > 0 ? (
                      <View style={[styles.debtCompChip, styles.debtCompChipDanger]}>
                        <Wallet
                          size={12}
                          color={theme.colors.danger}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <Text style={[styles.debtCompChipText, { color: theme.colors.danger }]}>
                          Deudas Variables: {formatCLP(projected.variableLoansDebt)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              ) : null}

              {accounts.length === 0 ? (
                <View style={styles.seedBanner}>
                  <View style={styles.seedBannerTextCol}>
                    <View style={styles.seedTitleRow}>
                      <Sparkles
                        size={16}
                        color={theme.colors.accentLink}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.seedTitle}>
                        ¿Reemplazar tu Excel con 1 clic?
                      </Text>
                    </View>
                    <Text style={styles.seedDesc}>
                      Carga tu estructura base (Santander, CMR Falabella, Apple + YouTube + SmartFit, Crédito Vehicular Dic 2026 y Cuentas de Ahorro 4% y 0%).
                    </Text>
                  </View>
                  <TeslaButton
                    title="Cargar Plantilla Excel"
                    onPress={handleSeedExcelTemplate}
                    loading={seeding}
                  />
                </View>
              ) : null}

              {/* FinanzAI Intelligence Engine Executive Banner */}
              {topInsight ? (
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/(main)/tips', params: { period } })
                  }
                  style={({ pressed }) => [
                    styles.intelligenceHighlightCard,
                    topInsight.tone === 'critical' && styles.intelligenceCardCritical,
                    topInsight.tone === 'warning' && styles.intelligenceCardWarning,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.intelligenceHighlightLeft}>
                    <View
                      style={[
                        styles.intelligenceIconBadge,
                        topInsight.tone === 'critical'
                          ? styles.intelligenceBadgeCritical
                          : topInsight.tone === 'warning'
                          ? styles.intelligenceBadgeWarning
                          : styles.intelligenceBadgeDefault,
                      ]}
                    >
                      <Sparkles
                        size={15}
                        color={
                          topInsight.tone === 'critical'
                            ? theme.colors.danger
                            : topInsight.tone === 'warning'
                            ? theme.colors.warning
                            : theme.colors.accentLink
                        }
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    </View>
                    <View style={styles.intelligenceTextCol}>
                      <View style={styles.intelligenceMetaRow}>
                        <Text style={styles.intelligenceEyebrow}>
                          FINANZAI DIAGNÓSTICO
                        </Text>
                        <View style={styles.intelligenceScorePill}>
                          <Text style={styles.intelligenceScorePillText}>
                            Score: {intelligenceReport.overallScore}/100 ·{' '}
                            {intelligenceReport.healthStatus}
                          </Text>
                        </View>
                        {topInsight.potentialSavingsCLP ? (
                          <View style={styles.intelligenceSavingsPill}>
                            <Text style={styles.intelligenceSavingsPillText}>
                              +{formatCLP(topInsight.potentialSavingsCLP)}/mes
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.intelligenceTitle} numberOfLines={1}>
                        {topInsight.title}
                      </Text>
                      <Text style={styles.intelligenceDesc} numberOfLines={2}>
                        {topInsight.summary} {topInsight.actionStep}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.intelligenceActionBtn}>
                    <Text style={styles.intelligenceActionBtnText}>Ver Análisis</Text>
                    <ChevronRight
                      size={14}
                      color={theme.colors.accentLink}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  </View>
                </Pressable>
              ) : null}
            </View>
          }
        />

        {/* Navegación Interna de Módulos (Horizontal en Desktop, Grilla Bento 3x2 en Móvil) */}
        {isDesktop ? (
          <View style={styles.moduleTabsBarShell}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.moduleTabsScrollContent}
            >
              {DASHBOARD_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                const TabIcon = tab.icon;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setActiveTab(tab.id)}
                    style={[styles.moduleTab, isActive && styles.moduleTabActive]}
                  >
                    <TabIcon
                      size={15}
                      color={
                        isActive ? theme.colors.voltText : theme.colors.textSecondary
                      }
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.moduleTabText,
                        isActive && styles.moduleTabTextActive,
                      ]}
                    >
                      {tab.labelDesktop}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : (
          <View style={styles.moduleTabsGridShell}>
            {[DASHBOARD_TABS.slice(0, 3), DASHBOARD_TABS.slice(3, 6)].map(
              (row, rowIdx) => (
                <View key={rowIdx} style={styles.moduleTabsGridRow}>
                  {row.map((tab) => {
                    const isActive = activeTab === tab.id;
                    const TabIcon = tab.icon;
                    return (
                      <Pressable
                        key={tab.id}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: isActive }}
                        onPress={() => setActiveTab(tab.id)}
                        style={({ pressed }) => [
                          styles.moduleGridTile,
                          isActive && styles.moduleGridTileActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <TabIcon
                          size={20}
                          color={
                            isActive
                              ? theme.colors.voltText
                              : theme.colors.textSecondary
                          }
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <Text
                          numberOfLines={2}
                          style={[
                            styles.moduleGridTileText,
                            isActive && styles.moduleGridTileTextActive,
                          ]}
                        >
                          {tab.labelMobile}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )
            )}
          </View>
        )}

        {/* Contenido del Módulo Seleccionado */}
        {activeTab === 'summary' ? (
          <ExecutiveSummarySection
            period={period}
            onChangePeriod={setPeriod}
            accounts={accounts}
            recurringItems={recurringItems}
            paidItemIdsInPeriod={paidItemIdsInPeriod}
            variableExpenses={variableExpenses}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        ) : null}

        {activeTab === 'wallet' ? (
          <WalletSection
            period={period}
            onChangePeriod={setPeriod}
            accounts={accounts}
            recurringItems={recurringItems}
            variableExpenses={variableExpenses}
            monthlyCheckingBalances={monthlyCheckingBalances}
            onSaveMonthlyCheckingBalance={handleSaveMonthlyCheckingBalance}
            onCreateAccount={handleCreateAccount}
            onUpdateAccount={handleUpdateAccount}
            onDeleteAccount={handleDeleteAccount}
            onCreateVariableExpense={handleCreateVariableExpense}
            onUpdateVariableExpense={handleUpdateVariableExpense}
            onDeleteVariableExpense={handleDeleteVariableExpense}
          />
        ) : null}

        {activeTab === 'fixed' ? (
          <FixedItemsSection
            period={period}
            onChangePeriod={setPeriod}
            accounts={accounts}
            recurringItems={recurringItems}
            payments={payments}
            paidItemIdsInPeriod={paidItemIdsInPeriod}
            paidCardIdsInPeriod={paidCardIdsInPeriod}
            onTogglePaid={handleToggleRecurringPaid}
            onToggleCardPaid={handleToggleCardPaid}
            onCreateRecurringItem={handleCreateRecurringItem}
            onUpdateRecurringItem={handleUpdateRecurringItem}
            onDeleteRecurringItem={handleDeleteRecurringItem}
            onAddSubItem={handleAddSubItem}
            onRemoveSubItem={handleRemoveSubItem}
          />
        ) : null}

        {activeTab === 'cards' ? (
          <CreditCardsSection
            period={period}
            accounts={accounts}
            recurringItems={recurringItems}
            payments={payments}
            onToggleCardPaid={handleToggleCardPaid}
            onScrollToEdit={handleScrollToCardsEdit}
            onCreateAccount={handleCreateAccount}
            onUpdateAccount={handleUpdateAccount}
            onDeleteAccount={handleDeleteAccount}
            onCreateRecurringItem={handleCreateRecurringItem}
            onUpdateRecurringItem={handleUpdateRecurringItem}
            onDeleteRecurringItem={handleDeleteRecurringItem}
            onAddSubItem={handleAddSubItem}
            onRemoveSubItem={handleRemoveSubItem}
          />
        ) : null}

        {activeTab === 'savings' ? (
          <SavingsForecastSection
            period={period}
            accounts={accounts}
            recurringItems={recurringItems}
            currentUserId={user?.id}
            onCreateAccount={handleCreateAccount}
            onUpdateAccount={handleUpdateAccount}
            onDeleteAccount={handleDeleteAccount}
          />
        ) : null}

        {activeTab === 'future_purchases' ? (
          <View
            onLayout={(e) => {
              futurePurchasesTopYRef.current = e.nativeEvent.layout.y;
            }}
          >
            <FuturePurchasesSection
              period={period}
              accounts={accounts}
              recurringItems={recurringItems}
              variableExpenses={variableExpenses}
              payments={payments}
              futurePurchases={futurePurchases}
              overallHealthScore={intelligenceReport.overallScore}
              onScrollToEdit={handleScrollToFuturePurchaseEdit}
              onCreateFuturePurchase={handleCreateFuturePurchase}
              onUpdateFuturePurchase={handleUpdateFuturePurchase}
              onDeleteFuturePurchase={handleDeleteFuturePurchase}
              onCreateVariableExpense={handleCreateVariableExpense}
              onCreateRecurringItem={handleCreateRecurringItem}
            />
          </View>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: AppTheme) => ({
  loaderContainer: {
    paddingVertical: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  pageStack: {
    width: '100%' as const,
    alignSelf: 'stretch' as const,
    flexGrow: 1,
    gap: 14,
    paddingBottom: theme.spacing.xxl,
  },
  headerControlsScroll: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingVertical: 2,
    paddingRight: theme.spacing.base,
  },
  todayChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
  },
  todayChipText: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  debtCompositionRow: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: 6,
  },
  debtCompositionLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  debtCompositionChips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  debtCompChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  debtCompChipWarn: {
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningSoft,
  },
  debtCompChipDanger: {
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
  },
  debtCompChipText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  seedBanner: {
    width: '100%' as const,
    padding: 18,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.md,
  },
  seedBannerTextCol: {
    gap: theme.spacing.xs,
  },
  seedTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  seedTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.cardTitle,
    flexShrink: 1,
  },
  seedDesc: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    ...theme.typography.body,
  },
  moduleTabsBarShell: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.shell,
    padding: 5,
    overflow: 'hidden' as const,
    ...theme.shadows.card,
  },
  moduleTabsScrollContent: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    flexGrow: 1,
  },
  moduleTab: {
    flexGrow: 1,
    flexShrink: 0,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
  },
  moduleTabActive: {
    backgroundColor: theme.colors.voltBg,
  },
  moduleTabText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  moduleTabTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  moduleTabsGridShell: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.shell,
    padding: 8,
    gap: 8,
    ...theme.shadows.card,
  },
  moduleTabsGridRow: {
    flexDirection: 'row' as const,
    alignItems: 'stretch' as const,
    gap: 8,
  },
  moduleGridTile: {
    flex: 1,
    minHeight: 68,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
  },
  moduleGridTileActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  moduleGridTileText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 14,
    textAlign: 'center' as const,
    ...theme.typography.bodySemiBold,
  },
  moduleGridTileTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  intelligenceHighlightCard: {
    marginTop: 4,
    padding: theme.spacing.base,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.surfaceTonal,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.md,
    flexWrap: 'wrap' as const,
  },
  intelligenceCardCritical: {
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
  },
  intelligenceCardWarning: {
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningSoft,
  },
  intelligenceHighlightLeft: {
    flex: 1,
    minWidth: 260,
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 10,
  },
  intelligenceIconBadge: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    borderRadius: theme.icons.badgeRadius,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
  },
  intelligenceBadgeDefault: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  intelligenceBadgeWarning: {
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningSoft,
  },
  intelligenceBadgeCritical: {
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
  },
  intelligenceTextCol: {
    flex: 1,
    gap: 4,
  },
  intelligenceMetaRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  intelligenceEyebrow: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  intelligenceScorePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  intelligenceScorePillText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  intelligenceSavingsPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.successSoft,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
  },
  intelligenceSavingsPillText: {
    color: theme.colors.success,
    fontSize: 10,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  intelligenceTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.cardTitle,
    lineHeight: 19,
    flexShrink: 1,
  },
  intelligenceDesc: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    ...theme.typography.body,
    flexShrink: 1,
  },
  intelligenceActionBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  intelligenceActionBtnText: {
    color: theme.colors.accentLink,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  pressed: {
    opacity: 0.85,
  },
});
