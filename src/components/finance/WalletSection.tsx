import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  Calendar,
  Check,
  Coffee,
  Coins,
  HandCoins,
  Landmark,
  Pencil,
  Plus,
  Receipt,
  Sparkles,
  Tag,
  Trash2,
  TrendingDown,
  Utensils,
  Wallet,
  X,
} from 'lucide-react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  AmbientHeroCard,
  FintechAddIcon,
  FintechWalletIcon,
} from '@/components/ui/AmbientHeroCard';
import {
  AccordionToggle,
  triggerAccordionAnimation,
} from '@/components/ui/AccordionToggle';
import { GlassInput } from '@/components/ui/GlassInput';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { QuickExpenseShortcuts } from './QuickExpenseShortcuts';
import {
  Account,
  CreateAccountInput,
  CreateVariableExpenseInput,
  MonthlyCheckingBalance,
  RecurringItem,
  UpdateAccountInput,
  UpdateVariableExpenseInput,
  VariableExpense,
} from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import {
  formatPeriodFull,
  getCategoryColor,
  getCurrentPeriod,
  getDefaultDateForPeriod,
  SHARED_EXPENSE_CATEGORIES,
  SharedExpenseCategoryIcon,
  shiftPeriod,
} from '@/lib/finance';
import { AppTheme } from '@/theme/tokens';

function renderSharedCategoryIcon(
  iconName: SharedExpenseCategoryIcon,
  size: number,
  color: string,
  strokeWidth = 1.75
) {
  switch (iconName) {
    case 'Utensils':
      return <Utensils size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Coffee':
      return <Coffee size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Tag':
      return <Tag size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Sparkles':
      return <Sparkles size={size} color={color} strokeWidth={strokeWidth} />;
    case 'HandCoins':
      return <HandCoins size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Receipt':
    default:
      return <Receipt size={size} color={color} strokeWidth={strokeWidth} />;
  }
}

interface WalletSectionProps {
  period: string;
  onChangePeriod: (nextPeriod: string) => void;
  accounts: Account[];
  recurringItems: RecurringItem[];
  variableExpenses: VariableExpense[];
  monthlyCheckingBalances?: MonthlyCheckingBalance[];
  onSaveMonthlyCheckingBalance?: (
    accountId: string,
    targetPeriod: string,
    initialBalance: number
  ) => Promise<void>;
  onCreateAccount: (input: CreateAccountInput) => Promise<void>;
  onUpdateAccount: (id: string, input: UpdateAccountInput) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  onCreateVariableExpense: (input: CreateVariableExpenseInput) => Promise<void>;
  onUpdateVariableExpense?: (id: string, input: UpdateVariableExpenseInput) => Promise<void>;
  onDeleteVariableExpense: (id: string) => Promise<void>;
  autoOpenExpenseFormTrigger?: number;
}

export function WalletSection({
  period,
  onChangePeriod,
  accounts,
  variableExpenses,
  monthlyCheckingBalances,
  onSaveMonthlyCheckingBalance,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
  onCreateVariableExpense,
  onUpdateVariableExpense,
  onDeleteVariableExpense,
  autoOpenExpenseFormTrigger,
}: WalletSectionProps) {
  const { isMobile } = useResponsive();
  usePrivacy();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  // Gestión de Cuentas Corrientes / Vista
  const [showCheckingForm, setShowCheckingForm] = useState(false);
  const [editingCheckingId, setEditingCheckingId] = useState<string | null>(null);
  const [checkingName, setCheckingName] = useState('');
  const [checkingBalance, setCheckingBalance] = useState('');
  const [submittingChecking, setSubmittingChecking] = useState(false);

  // Formulario y Acordeón de Gastos Variables
  const [isVariableListExpanded, setIsVariableListExpanded] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);

  useEffect(() => {
    if (autoOpenExpenseFormTrigger && autoOpenExpenseFormTrigger > 0) {
      setShowExpenseForm(true);
    }
  }, [autoOpenExpenseFormTrigger]);

  const toggleVariableListAccordion = () => {
    triggerAccordionAnimation();
    setIsVariableListExpanded((prev) => !prev);
  };
  const [varTitle, setVarTitle] = useState('');
  const [varAmount, setVarAmount] = useState('');
  const [varCategory, setVarCategory] = useState('alimentacion');
  const [varAccountId, setVarAccountId] = useState<string>('');
  const [deductFromBalance, setDeductFromBalance] = useState(true);
  const [submittingExpense, setSubmittingExpense] = useState(false);
  const [expenseError, setExpenseError] = useState<string | null>(null);

  // Estado Edición de Gasto Variable
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editExpenseTitle, setEditExpenseTitle] = useState('');
  const [editExpenseAmount, setEditExpenseAmount] = useState('');
  const [editExpenseCategory, setEditExpenseCategory] = useState('alimentacion');
  const [editExpenseDate, setEditExpenseDate] = useState('');
  const [editExpenseAccountId, setEditExpenseAccountId] = useState<string | null>(null);
  const [savingEditExpense, setSavingEditExpense] = useState(false);
  const [editExpenseError, setEditExpenseError] = useState<string | null>(null);

  const checkingAccounts = useMemo(
    () => accounts.filter((a) => a.type === 'checking'),
    [accounts]
  );

  const periodBalanceByAccount = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of monthlyCheckingBalances || []) {
      if (entry.period === period) {
        map.set(entry.account_id, entry.initial_balance || 0);
      }
    }
    return map;
  }, [monthlyCheckingBalances, period]);

  const periodExpenses = useMemo(
    () =>
      variableExpenses.filter(
        (e) => (e.period || e.date?.slice(0, 7)) === period
      ),
    [variableExpenses, period]
  );

  const totalSpentInVariables = useMemo(
    () => periodExpenses.reduce((sum, e) => sum + e.amount, 0),
    [periodExpenses]
  );

  const checkingAccountBalances = useMemo(() => {
    const validIds = new Set(checkingAccounts.map((a) => a.id));
    const fallbackId = checkingAccounts[0]?.id;
    const spentByAcc = new Map<string, number>();

    for (const exp of periodExpenses) {
      const targetId =
        exp.account_id && validIds.has(exp.account_id)
          ? exp.account_id
          : fallbackId;
      if (targetId) {
        spentByAcc.set(targetId, (spentByAcc.get(targetId) || 0) + exp.amount);
      }
    }

    return checkingAccounts.map((acc) => {
      const baseBalance =
        monthlyCheckingBalances !== undefined
          ? (periodBalanceByAccount.get(acc.id) ?? 0)
          : (acc.current_balance || 0);
      const spentInPeriod = spentByAcc.get(acc.id) || 0;
      const availableBalance = baseBalance - spentInPeriod;
      return {
        ...acc,
        baseBalance,
        spentInPeriod,
        availableBalance,
      };
    });
  }, [
    checkingAccounts,
    periodExpenses,
    monthlyCheckingBalances,
    periodBalanceByAccount,
  ]);

  const totalCheckingBase = useMemo(
    () => checkingAccountBalances.reduce((sum, a) => sum + a.baseBalance, 0),
    [checkingAccountBalances]
  );

  const totalCheckingAvailable = useMemo(
    () =>
      checkingAccountBalances.reduce((sum, a) => sum + a.availableBalance, 0),
    [checkingAccountBalances]
  );

  const checkingAccountsForQuickLog = useMemo(
    () =>
      checkingAccountBalances.map((acc) => ({
        ...acc,
        current_balance: acc.availableBalance,
      })),
    [checkingAccountBalances]
  );

  const initialFreeBudget = totalCheckingBase;

  const remainingFreeBudget = initialFreeBudget - totalSpentInVariables;
  const spentRatio =
    initialFreeBudget > 0
      ? Math.min(100, Math.round((totalSpentInVariables / initialFreeBudget) * 100))
      : 0;

  const remainingDaysInMonth = useMemo(() => {
    const now = new Date();
    const [y, m] = period.split('-').map(Number);
    const lastDayOfMonth = new Date(y, m, 0).getDate();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (period === currentMonthStr) {
      const today = now.getDate();
      return Math.max(1, lastDayOfMonth - today + 1);
    }
    return lastDayOfMonth;
  }, [period]);

  const dailyBudgetSuggested =
    remainingFreeBudget > 0
      ? Math.round(remainingFreeBudget / remainingDaysInMonth)
      : 0;

  const openCreateChecking = () => {
    setEditingCheckingId(null);
    setCheckingName('');
    setCheckingBalance('');
    setShowCheckingForm(true);
  };

  const openEditChecking = (acc: Account & { baseBalance?: number }) => {
    const periodBalance = acc.baseBalance ?? 0;
    setEditingCheckingId(acc.id);
    setCheckingName(acc.name);
    setCheckingBalance(periodBalance !== 0 ? String(periodBalance) : '');
    setShowCheckingForm(true);
  };

  const handleSaveChecking = async () => {
    if (!checkingName.trim()) return;
    setSubmittingChecking(true);
    try {
      const balance = Math.round(
        Number(checkingBalance.replace(/[^0-9-]/g, '') || 0)
      );
      if (editingCheckingId) {
        const trimmedName = checkingName.trim();
        const existingAcc = checkingAccounts.find(
          (a) => a.id === editingCheckingId
        );
        if (onSaveMonthlyCheckingBalance) {
          if (existingAcc && existingAcc.name !== trimmedName) {
            await onUpdateAccount(editingCheckingId, { name: trimmedName });
          }
          await onSaveMonthlyCheckingBalance(editingCheckingId, period, balance);
        } else {
          await onUpdateAccount(editingCheckingId, {
            name: trimmedName,
            current_balance: balance,
          });
        }
      } else {
        const isCurrentMonth = period === getCurrentPeriod();
        await onCreateAccount({
          name: checkingName.trim(),
          type: 'checking',
          current_balance: isCurrentMonth ? balance : 0,
          initial_period: period,
          initial_balance: balance,
        });
      }
      setShowCheckingForm(false);
      setEditingCheckingId(null);
      setCheckingName('');
      setCheckingBalance('');
    } finally {
      setSubmittingChecking(false);
    }
  };

  const handleSaveVariableExpense = async () => {
    setExpenseError(null);
    const amountNum = Math.round(Number(varAmount.replace(/\D/g, '') || 0));
    if (!varTitle.trim()) {
      setExpenseError('Ingresa una descripción para el gasto (ej. Almuerzo)');
      return;
    }
    if (amountNum <= 0) {
      setExpenseError('Ingresa un monto válido mayor a 0');
      return;
    }

    setSubmittingExpense(true);
    try {
      const targetAccId = varAccountId || checkingAccounts[0]?.id || null;
      await onCreateVariableExpense({
        title: varTitle.trim(),
        amount: amountNum,
        category: varCategory,
        period,
        date: getDefaultDateForPeriod(period),
        account_id: targetAccId,
        deduct_from_balance: deductFromBalance,
      });

      setVarTitle('');
      setVarAmount('');
      setShowExpenseForm(false);
    } catch (err) {
      setExpenseError(
        err instanceof Error ? err.message : 'Error al registrar el gasto'
      );
    } finally {
      setSubmittingExpense(false);
    }
  };

  const openEditExpense = (exp: VariableExpense) => {
    triggerAccordionAnimation();
    setIsVariableListExpanded(true);
    setEditingExpenseId(exp.id);
    setEditExpenseTitle(exp.title);
    setEditExpenseAmount(String(exp.amount));
    setEditExpenseCategory(exp.category || 'alimentacion');
    setEditExpenseDate(exp.date || '');
    setEditExpenseAccountId(exp.account_id || null);
    setEditExpenseError(null);
  };

  const closeEditExpense = () => {
    setEditingExpenseId(null);
    setEditExpenseTitle('');
    setEditExpenseAmount('');
    setEditExpenseError(null);
  };

  const handleSaveEditExpense = async () => {
    if (!editingExpenseId) return;
    setEditExpenseError(null);
    const amountNum = Math.round(Number(editExpenseAmount.replace(/\D/g, '') || 0));
    if (!editExpenseTitle.trim()) {
      setEditExpenseError('Ingresa una descripción para el gasto');
      return;
    }
    if (amountNum <= 0) {
      setEditExpenseError('Ingresa un monto válido mayor a 0');
      return;
    }

    setSavingEditExpense(true);
    try {
      const trimmedDate = editExpenseDate.trim();
      const nextPeriod =
        trimmedDate && /^\d{4}-\d{2}/.test(trimmedDate)
          ? trimmedDate.slice(0, 7)
          : period;
      if (onUpdateVariableExpense) {
        await onUpdateVariableExpense(editingExpenseId, {
          title: editExpenseTitle.trim(),
          amount: amountNum,
          category: editExpenseCategory,
          period: nextPeriod,
          date: trimmedDate || undefined,
          account_id: editExpenseAccountId || null,
        });
      }
      closeEditExpense();
    } catch (err) {
      setEditExpenseError(
        err instanceof Error ? err.message : 'Error al actualizar el gasto'
      );
    } finally {
      setSavingEditExpense(false);
    }
  };

  return (
    <View style={styles.container}>
      <AmbientHeroCard
        capsuleLabel={`Billetera · ${formatPeriodFull(period)}`}
        capsuleIcon={
          <Wallet
            size={12}
            color={theme.colors.textPrimary}
            strokeWidth={theme.icons.strokeWidth}
          />
        }
        onPrevPeriod={() => onChangePeriod(shiftPeriod(period, -1))}
        onNextPeriod={() => onChangePeriod(shiftPeriod(period, 1))}
        flameCount={periodExpenses.length}
        flameAlert={spentRatio > 85}
        ringPercent={Math.max(0, 100 - spentRatio)}
        ringAlert={spentRatio > 85}
        eyebrowLabel="Disponible restante hoy"
        badgeText={`${formatCLP(dailyBudgetSuggested)} / día (${remainingDaysInMonth}d)`}
        badgeArrow={remainingFreeBudget > 0 ? '↑' : '↓'}
        badgeNegative={remainingFreeBudget <= 0}
        heroValue={formatCLP(remainingFreeBudget)}
        subtitle={`Sueldo libre inicial ${formatCLP(initialFreeBudget)} · Gastado variables ${formatCLP(totalSpentInVariables)}`}
        actions={[
          {
            id: 'new-expense',
            label: 'Gasto',
            icon: <FintechAddIcon active={showExpenseForm} />,
            onPress: () => setShowExpenseForm((prev) => !prev),
            active: showExpenseForm,
          },
          {
            id: 'new-checking',
            label: 'Cuentas',
            icon: <FintechWalletIcon active={showCheckingForm} />,
            onPress: openCreateChecking,
            active: showCheckingForm,
          },
        ]}
      />

      <View style={[styles.bentoPairRow, isMobile && styles.bentoPairColMobile]}>
        <View style={styles.bentoLeftWidget}>
          <View style={styles.bentoWidgetTopRow}>
            <Text style={styles.bentoWidgetTitle}>Sueldo Libre Inicial</Text>
            <Coins
              size={16}
              color={theme.colors.textSecondary}
              strokeWidth={theme.icons.strokeWidth}
            />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.bentoWidgetBigValue}
          >
            {formatCLP(initialFreeBudget)}
          </Text>
          <View style={styles.bentoTrendBlock}>
            <Text style={[styles.bentoTrendBadgeText, styles.bentoTrendGood]}>
              {checkingAccounts.length > 0
                ? `${checkingAccounts.length} cuenta(s) vista/corriente`
                : 'Sin cuentas registradas'}
            </Text>
            <Text style={styles.bentoTrendSubtext}>
              Base ingresada en {formatPeriodFull(period)}
            </Text>
          </View>
        </View>

        <View style={styles.bentoRightWidget}>
          <View style={styles.bentoWidgetTopRow}>
            <Text style={styles.bentoWidgetTitle}>Gastado en Variables</Text>
            <TrendingDown
              size={16}
              color={theme.colors.warning}
              strokeWidth={theme.icons.strokeWidth}
            />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.bentoWidgetBigValue, { color: theme.colors.warning }]}
          >
            {formatCLP(totalSpentInVariables)}
          </Text>
          <View style={styles.bentoTrendBlock}>
            <Text
              style={[
                styles.bentoTrendBadgeText,
                spentRatio > 85 ? styles.bentoTrendWarn : styles.bentoTrendGood,
              ]}
            >
              {spentRatio}% consumido
            </Text>
            <Text style={styles.bentoTrendSubtext}>
              {periodExpenses.length}{' '}
              {periodExpenses.length === 1 ? 'gasto registrado' : 'gastos registrados'}
            </Text>
          </View>
        </View>
      </View>

      <GlassCard>
        <View style={styles.budgetProgressSection}>
          <View style={styles.budgetProgressHeader}>
            <Text style={styles.budgetProgressLabel}>
              Consumo de Presupuesto Libre: {spentRatio}%
            </Text>
            <Text style={styles.budgetProgressPercent}>
              {formatCLP(remainingFreeBudget)} libres
            </Text>
          </View>
          <View style={styles.budgetProgressTrack}>
            <View
              style={[
                styles.budgetProgressFill,
                {
                  width: `${Math.min(100, spentRatio)}%`,
                  backgroundColor:
                    spentRatio > 85
                      ? theme.colors.danger
                      : spentRatio > 60
                      ? theme.colors.warning
                      : theme.colors.accent,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.safeToSpendHeroBox}>
          <View style={styles.safeToSpendTopRow}>
            <View style={styles.safeToSpendIconWrap}>
              <Sparkles
                size={theme.icons.size}
                color={theme.colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <View style={styles.safeToSpendTitleCol}>
              <View style={styles.safeToSpendBadgeRow}>
                <Text style={styles.safeToSpendEyebrow}>MOTOR DE CONTROL DIARIO</Text>
                <View
                  style={[
                    styles.safeToSpendStatusBadge,
                    remainingFreeBudget <= 0
                      ? styles.statusBadgeDanger
                      : spentRatio > 80
                      ? styles.statusBadgeWarning
                      : styles.statusBadgeOptimal,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      remainingFreeBudget <= 0
                        ? styles.statusBadgeTextDanger
                        : spentRatio > 80
                        ? styles.statusBadgeTextWarning
                        : styles.statusBadgeTextOptimal,
                    ]}
                  >
                    {remainingFreeBudget <= 0
                      ? 'Presupuesto Agotado'
                      : spentRatio > 80
                      ? 'Ritmo Acelerado'
                      : 'Ritmo Saludable'}
                  </Text>
                </View>
              </View>
              <Text style={styles.safeToSpendTitle}>
                Presupuesto Diario Seguro (Safe-to-Spend)
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.safeToSpendMetricsRow,
              isMobile && styles.safeToSpendMetricsRowMobile,
            ]}
          >
            <View style={styles.safeToSpendNumberCol}>
              <Text
                style={[
                  styles.safeToSpendAmount,
                  remainingFreeBudget <= 0 && styles.safeToSpendAmountDanger,
                ]}
              >
                {formatCLP(dailyBudgetSuggested)}
                <Text style={styles.safeToSpendAmountPerDay}> / día</Text>
              </Text>
              <Text style={styles.safeToSpendSubtext}>
                Monto seguro para gastar hoy sin comprometer arriendo ni tarjetas de fin de mes
              </Text>
            </View>

            <View
              style={[
                styles.safeToSpendPillsCol,
                isMobile && styles.safeToSpendPillsColMobile,
              ]}
            >
              <View style={styles.safeToSpendMetaPill}>
                <Calendar
                  size={12}
                  color={theme.colors.textSecondary}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text style={styles.safeToSpendMetaPillText}>
                  {remainingDaysInMonth}{' '}
                  {remainingDaysInMonth === 1 ? 'día restante' : 'días restantes'}
                </Text>
              </View>
              <View style={styles.safeToSpendMetaPill}>
                <Coins
                  size={12}
                  color={theme.colors.success}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text style={styles.safeToSpendMetaPillText}>
                  {formatCLP(remainingFreeBudget)} libres totales
                </Text>
              </View>
            </View>
          </View>
        </View>
      </GlassCard>

      <GlassCard>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionHeaderTextCol}>
            <Text style={styles.sectionEyebrow}>CUENTAS BANCARIAS VISTA / CORRIENTE</Text>
            <Text style={styles.sectionTitle}>
              Saldos Base del Mes ({formatPeriodFull(period)})
            </Text>
            <Text style={styles.sectionSubtitle}>
              Total disponible en bancos: {formatCLP(totalCheckingAvailable)}
              {totalSpentInVariables > 0
                ? ` · Saldo base inicial: ${formatCLP(totalCheckingBase)}`
                : ''}
            </Text>
          </View>

          <Pressable onPress={openCreateChecking} style={styles.addPillButton}>
            <Plus
              size={14}
              color={theme.colors.voltText}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.addPillButtonText}>Agregar Cuenta</Text>
          </Pressable>
        </View>

        {checkingAccountBalances.length === 0 ? (
          <View style={styles.emptyAccountsBox}>
            <Text style={styles.emptyAccountsText}>
              No tienes cuentas corrientes o vista ingresadas. Agrega una cuenta para administrar tu dinero diario.
            </Text>
          </View>
        ) : (
          <View style={styles.accountsGrid}>
            {checkingAccountBalances.map((acc) => (
              <View
                key={acc.id}
                style={[styles.accountCard, isMobile && styles.accountCardMobile]}
              >
                <View style={styles.accountCardHeader}>
                  <View style={styles.accountCardIconWrap}>
                    <Landmark
                      size={16}
                      color={theme.colors.textPrimary}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  </View>
                  <Text style={styles.accountCardName} numberOfLines={1}>
                    {acc.name}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.accountCardBalance,
                    acc.availableBalance < 0 && { color: theme.colors.danger },
                  ]}
                >
                  {formatCLP(acc.availableBalance)}
                </Text>

                <Text style={styles.accountCardMeta}>
                  Saldo base: {formatCLP(acc.baseBalance)}
                  {acc.spentInPeriod > 0
                    ? ` · Gastos variables: -${formatCLP(acc.spentInPeriod)}`
                    : ''}
                </Text>

                <View style={styles.accountCardActions}>
                  <Pressable
                    onPress={() => openEditChecking(acc)}
                    style={styles.accountActionBtn}
                  >
                    <Pencil
                      size={12}
                      color={theme.colors.textSecondary}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <Text style={styles.accountActionBtnText}>Editar Saldo Base</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onDeleteAccount(acc.id)}
                    style={styles.accountDeleteBtn}
                  >
                    <Trash2
                      size={13}
                      color={theme.colors.textMuted}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        {showCheckingForm ? (
          <View style={styles.inlineFormBox}>
            <Text style={styles.inlineFormTitle}>
              {editingCheckingId
                ? `Editar Saldo Base (${formatPeriodFull(period)})`
                : `Nueva Cuenta Corriente / Vista (${formatPeriodFull(period)})`}
            </Text>
            <View style={[styles.formGrid, isMobile && styles.formGridMobile]}>
              <View style={styles.formCol}>
                <GlassInput
                  label="Nombre de la Cuenta"
                  placeholder="Ej: Cuenta Santander / CMR Débito"
                  value={checkingName}
                  onChangeText={setCheckingName}
                />
              </View>
              <View style={styles.formCol}>
                <GlassInput
                  label={`Saldo Base de ${formatPeriodFull(period)} (CLP)`}
                  placeholder="Ej: 150000"
                  keyboardType="numeric"
                  value={checkingBalance}
                  onChangeText={setCheckingBalance}
                />
              </View>
            </View>
            <View style={styles.inlineFormActions}>
              <TeslaButton
                title="Cancelar"
                variant="secondary"
                onPress={() => {
                  setShowCheckingForm(false);
                  setEditingCheckingId(null);
                }}
              />
              <TeslaButton
                title={editingCheckingId ? 'Guardar Saldo Base' : 'Crear Cuenta'}
                onPress={handleSaveChecking}
                loading={submittingChecking}
              />
            </View>
          </View>
        ) : null}
      </GlassCard>

      <GlassCard>
        <View style={styles.sectionHeaderRow}>
          <Pressable
            onPress={toggleVariableListAccordion}
            style={styles.sectionHeaderTextCol}
          >
            <Text style={styles.sectionEyebrow}>REGISTRO DEL DÍA A DÍA</Text>
            <Text style={styles.sectionTitle}>
              Gastos Variables del Mes ({formatPeriodFull(period)})
            </Text>
            <Text style={styles.sectionSubtitle}>
              Ingresa tus compras cotidianas (un almuerzo, una bebida, un café, etc.) y descuéntalas de tu sueldo libre.
            </Text>
          </Pressable>

          <View style={styles.sectionHeaderActions}>
            <Pressable
              onPress={() => setShowExpenseForm(!showExpenseForm)}
              style={[styles.addPillButton, styles.addPillButtonAccent]}
            >
              <Plus
                size={14}
                color={theme.colors.accentText}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.addPillButtonTextAccent}>
                {showExpenseForm ? 'Ocultar' : 'Registrar Gasto'}
              </Text>
            </Pressable>

            <AccordionToggle
              expanded={isVariableListExpanded}
              count={periodExpenses.length}
              onPress={toggleVariableListAccordion}
              accessibilityLabel="Alternar lista de gastos variables del mes"
            />
          </View>
        </View>

        <QuickExpenseShortcuts
          accounts={accounts}
          checkingAccounts={checkingAccountsForQuickLog}
          period={period}
          onQuickLog={onCreateVariableExpense}
          isMobile={isMobile}
        />

        <View style={styles.divider} />

        {showExpenseForm ? (
          <View style={styles.expenseFormBox}>
            <Text style={styles.formSectionTitle}>
              Registrar Gasto Variable Cotidiano
            </Text>

            <View style={styles.formSectionGroup}>
              <Text style={styles.fieldSectionLabel}>CATEGORÍA</Text>
              <View style={styles.chipsWrap}>
                {SHARED_EXPENSE_CATEGORIES.map((cat) => {
                  const selected = varCategory === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setVarCategory(cat.id)}
                      style={[
                        styles.chip,
                        selected && {
                          borderColor: cat.color,
                          backgroundColor: `${cat.color}20`,
                        },
                      ]}
                    >
                      {renderSharedCategoryIcon(
                        cat.iconName,
                        12,
                        selected ? cat.color : theme.colors.textSecondary,
                        theme.icons.strokeWidth
                      )}
                      <Text
                        style={[
                          styles.chipText,
                          selected && { color: cat.color, ...theme.typography.bodyBold },
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {checkingAccounts.length > 0 ? (
              <View style={styles.formSectionGroup}>
                <Text style={styles.fieldSectionLabel}>CUENTA O DÉBITO ASOCIADA</Text>
                <View style={styles.chipsWrap}>
                  {checkingAccounts.map((acc) => {
                    const selected = (varAccountId || checkingAccounts[0]?.id) === acc.id;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() => setVarAccountId(acc.id)}
                        style={[styles.chip, selected && styles.chipActive]}
                      >
                        <Landmark
                          size={12}
                          color={
                            selected ? theme.colors.voltText : theme.colors.textSecondary
                          }
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                          {acc.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.formInputsGroup}>
              <GlassInput
                label="Descripción del Gasto"
                placeholder="Ej. Almuerzo de trabajo, Café, Bebida"
                value={varTitle}
                onChangeText={setVarTitle}
              />
              <GlassInput
                label="Monto Pagado (CLP)"
                placeholder="Ej. 7500"
                keyboardType="numeric"
                value={varAmount}
                onChangeText={setVarAmount}
              />
            </View>

            {checkingAccounts.length > 0 ? (
              <Pressable
                onPress={() => setDeductFromBalance(!deductFromBalance)}
                style={styles.checkboxOptionRow}
              >
                <View
                  style={[
                    styles.checkboxBox,
                    deductFromBalance && styles.checkboxBoxChecked,
                  ]}
                >
                  {deductFromBalance ? (
                    <Check size={12} color={theme.colors.accentText} strokeWidth={3} />
                  ) : null}
                </View>
                <Text style={styles.checkboxOptionText}>
                  Descontar automáticamente este monto del saldo de la cuenta corriente
                </Text>
              </Pressable>
            ) : null}

            {expenseError ? (
              <Text style={styles.errorText}>{expenseError}</Text>
            ) : null}

            <View style={styles.formSubmitRow}>
              <TeslaButton
                title="Guardar Gasto Variable"
                variant="accent"
                onPress={handleSaveVariableExpense}
                loading={submittingExpense}
              />
            </View>
          </View>
        ) : null}

        {!isVariableListExpanded ? (
          <Pressable
            onPress={toggleVariableListAccordion}
            style={({ pressed }) => [
              styles.collapsedAccordionBar,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.collapsedAccordionInfo}>
              <Text style={styles.collapsedAccordionTitle}>
                Historial de Gastos Variables ({periodExpenses.length})
              </Text>
              <Text style={styles.collapsedAccordionSub}>
                {periodExpenses.length === 0
                  ? `Sin gastos variables en ${formatPeriodFull(period)} · Toca para abrir`
                  : `Total del mes: ${formatCLP(totalSpentInVariables)} · Toca para ver o editar`}
              </Text>
            </View>
            <AccordionToggle
              expanded={false}
              label="Desplegar"
              onPress={toggleVariableListAccordion}
              accessibilityLabel="Desplegar historial de gastos variables"
            />
          </Pressable>
        ) : periodExpenses.length === 0 ? (
          <View style={styles.emptyExpensesBox}>
            <Text style={styles.emptyExpensesText}>
              Aún no has registrado gastos variables en {formatPeriodFull(period)}.
            </Text>
            <Text style={styles.emptyExpensesSub}>
              Toca "Registrar Gasto" para ir sumando tus almuerzos, cafés o bebidas del mes.
            </Text>
          </View>
        ) : (
          <View style={styles.expenseList}>
            {periodExpenses.map((exp, idx) => {
              const catColor = getCategoryColor(exp.category);
              return (
                <View key={exp.id}>
                  {idx > 0 ? <View style={styles.itemDivider} /> : null}
                  {editingExpenseId === exp.id ? (
                    <View style={styles.inlineEditExpenseBox}>
                      <View style={styles.inlineEditHeader}>
                        <View style={styles.inlineEditHeaderLeft}>
                          <Pencil
                            size={14}
                            color={theme.colors.accentLink}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                          <Text style={styles.inlineEditTitle}>Editar Gasto Variable</Text>
                        </View>
                        <Pressable onPress={closeEditExpense} style={styles.inlineEditCloseBtn}>
                          <X
                            size={14}
                            color={theme.colors.textSecondary}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        </Pressable>
                      </View>

                      {editExpenseError ? (
                        <Text style={styles.errorText}>{editExpenseError}</Text>
                      ) : null}

                      <GlassInput
                        label="Descripción / Título"
                        placeholder="Ej. Almuerzo o Supermercado"
                        value={editExpenseTitle}
                        onChangeText={setEditExpenseTitle}
                      />

                      <GlassInput
                        label="Monto CLP"
                        placeholder="Ej. 12000"
                        keyboardType="numeric"
                        value={editExpenseAmount}
                        onChangeText={setEditExpenseAmount}
                      />

                      <GlassInput
                        label="Fecha (YYYY-MM-DD)"
                        placeholder="2026-11-06"
                        value={editExpenseDate}
                        onChangeText={setEditExpenseDate}
                      />

                      <View style={styles.formSectionGroup}>
                        <Text style={styles.fieldSectionLabel}>CATEGORÍA</Text>
                        <View style={styles.chipsWrap}>
                          {SHARED_EXPENSE_CATEGORIES.map((cat) => {
                            const isSelected = editExpenseCategory === cat.id;
                            return (
                              <Pressable
                                key={cat.id}
                                onPress={() => setEditExpenseCategory(cat.id)}
                                style={[
                                  styles.chip,
                                  isSelected && {
                                    borderColor: cat.color,
                                    backgroundColor: `${cat.color}20`,
                                  },
                                ]}
                              >
                                {renderSharedCategoryIcon(
                                  cat.iconName,
                                  13,
                                  isSelected ? cat.color : theme.colors.textSecondary,
                                  theme.icons.strokeWidth
                                )}
                                <Text
                                  style={[
                                    styles.chipText,
                                    isSelected && {
                                      color: cat.color,
                                      ...theme.typography.bodyBold,
                                    },
                                  ]}
                                >
                                  {cat.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      {checkingAccounts.length > 0 ? (
                        <View style={styles.formSectionGroup}>
                          <Text style={styles.fieldSectionLabel}>CUENTA ASOCIADA</Text>
                          <View style={styles.chipsWrap}>
                            {checkingAccounts.map((acc) => {
                              const isSelected = editExpenseAccountId === acc.id;
                              return (
                                <Pressable
                                  key={acc.id}
                                  onPress={() => setEditExpenseAccountId(acc.id)}
                                  style={[
                                    styles.chip,
                                    isSelected && styles.chipActive,
                                  ]}
                                >
                                  <Wallet
                                    size={13}
                                    color={
                                      isSelected
                                        ? theme.colors.voltText
                                        : theme.colors.textSecondary
                                    }
                                    strokeWidth={theme.icons.strokeWidth}
                                  />
                                  <Text
                                    style={[
                                      styles.chipText,
                                      isSelected && styles.chipTextActive,
                                    ]}
                                  >
                                    {acc.name}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ) : null}

                      <View style={styles.inlineEditActions}>
                        <TeslaButton
                          title="Cancelar"
                          variant="secondary"
                          onPress={closeEditExpense}
                          style={styles.inlineEditBtn}
                        />
                        <TeslaButton
                          title={savingEditExpense ? 'Guardando...' : 'Guardar Cambios'}
                          variant="primary"
                          loading={savingEditExpense}
                          onPress={handleSaveEditExpense}
                          style={styles.inlineEditBtn}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.expenseRow}>
                      <View style={styles.expenseRowLeft}>
                        <View
                          style={[
                            styles.expenseCategoryDot,
                            { backgroundColor: catColor },
                          ]}
                        />
                        <View style={styles.expenseInfoCol}>
                          <Text style={styles.expenseTitle}>{exp.title}</Text>
                          <View style={styles.expenseMetaRow}>
                            <View
                              style={[
                                styles.categoryMiniBadge,
                                {
                                  backgroundColor: `${catColor}18`,
                                  borderColor: `${catColor}45`,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.categoryMiniBadgeText,
                                  { color: catColor },
                                ]}
                              >
                                {exp.category === 'prestamo'
                                  ? 'PRÉSTAMO'
                                  : exp.category.toUpperCase()}
                              </Text>
                            </View>
                            <Text style={styles.expenseDateText}>
                              {exp.date} · {exp.account_name || 'Cuenta'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={styles.expenseRowRight}>
                        <Text style={styles.expenseAmountText}>
                          -{formatCLP(exp.amount)}
                        </Text>
                        <Pressable
                          onPress={() => openEditExpense(exp)}
                          style={styles.iconSmallBtn}
                        >
                          <Pencil
                            size={13}
                            color={theme.colors.textSecondary}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => onDeleteVariableExpense(exp.id)}
                          style={styles.iconSmallBtn}
                        >
                          <Trash2
                            size={13}
                            color={theme.colors.textMuted}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </GlassCard>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    width: '100%' as const,
    alignSelf: 'stretch' as const,
    gap: theme.spacing.base,
  },
  sectionEyebrow: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: 14,
  },
  budgetProgressSection: {
    gap: 6,
  },
  budgetProgressHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  budgetProgressLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  budgetProgressPercent: {
    color: theme.colors.success,
    fontSize: 12,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  budgetProgressTrack: {
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    overflow: 'hidden' as const,
  },
  budgetProgressFill: {
    height: '100%' as const,
    borderRadius: theme.radius.pill,
  },
  safeToSpendHeroBox: {
    marginTop: theme.spacing.base,
    padding: 18,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.md,
  },
  safeToSpendTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  safeToSpendIconWrap: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    flexShrink: 0,
    borderRadius: theme.icons.badgeRadius,
    backgroundColor: theme.colors.accentSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  safeToSpendTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  safeToSpendBadgeRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    flexWrap: 'wrap' as const,
  },
  safeToSpendEyebrow: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  safeToSpendStatusBadge: {
    paddingVertical: 2,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  statusBadgeOptimal: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  statusBadgeWarning: {
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningSoft,
  },
  statusBadgeDanger: {
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
  },
  statusBadgeText: {
    fontSize: 10,
    ...theme.typography.bodyBold,
  },
  statusBadgeTextOptimal: {
    color: theme.colors.success,
  },
  statusBadgeTextWarning: {
    color: theme.colors.warning,
  },
  statusBadgeTextDanger: {
    color: theme.colors.danger,
  },
  safeToSpendTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14.5,
    ...theme.typography.cardTitle,
  },
  safeToSpendMetricsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
  },
  safeToSpendMetricsRowMobile: {
    flexDirection: 'column' as const,
    alignItems: 'flex-start' as const,
    gap: 10,
  },
  safeToSpendNumberCol: {
    flex: 1,
    minWidth: 160,
    maxWidth: '100%' as const,
    gap: 2,
  },
  safeToSpendAmount: {
    color: theme.colors.success,
    fontSize: 28,
    ...theme.typography.kpi,
  },
  safeToSpendAmountDanger: {
    color: theme.colors.danger,
  },
  safeToSpendAmountPerDay: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    ...theme.typography.bodySemiBold,
  },
  safeToSpendSubtext: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    ...theme.typography.caption,
    ...theme.typography.tabular,
  },
  safeToSpendPillsCol: {
    flexDirection: 'row' as const,
    gap: theme.spacing.sm,
    flexWrap: 'wrap' as const,
  },
  safeToSpendPillsColMobile: {
    width: '100%' as const,
    flexDirection: 'row' as const,
  },
  safeToSpendMetaPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  safeToSpendMetaPillText: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  sectionHeaderRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  sectionHeaderTextCol: {
    flex: 1,
    minWidth: 160,
    maxWidth: '100%' as const,
    gap: 3,
  },
  sectionHeaderActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexShrink: 0,
    gap: theme.spacing.sm,
  },
  collapsedAccordionBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.md,
    paddingHorizontal: 14,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  collapsedAccordionInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  collapsedAccordionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    ...theme.typography.bodyBold,
  },
  collapsedAccordionSub: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.caption,
    ...theme.typography.tabular,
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
  addPillButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.voltBg,
  },
  addPillButtonAccent: {
    backgroundColor: theme.colors.accent,
  },
  addPillButtonText: {
    color: theme.colors.voltText,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  addPillButtonTextAccent: {
    color: theme.colors.accentText,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  emptyAccountsBox: {
    padding: theme.spacing.base,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  emptyAccountsText: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    ...theme.typography.body,
    textAlign: 'center' as const,
  },
  accountsGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
    marginTop: 6,
  },
  accountCard: {
    flex: 1,
    minWidth: 160,
    maxWidth: '100%' as const,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    flexDirection: 'column' as const,
    justifyContent: 'flex-start' as const,
    minHeight: 100,
    gap: 6,
  },
  accountCardMobile: {
    flex: 0,
    width: '100%' as const,
    minWidth: '100%' as const,
    minHeight: 'auto' as const,
  },
  accountCardHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  accountCardIconWrap: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    flexShrink: 0,
    borderRadius: theme.icons.badgeRadius,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  accountCardName: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    ...theme.typography.bodyBold,
    lineHeight: 18,
    flex: 1,
    minWidth: 0,
  },
  accountCardBalance: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    ...theme.typography.kpi,
    lineHeight: 24,
  },
  accountCardMeta: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    lineHeight: 15,
  },
  accountCardActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginTop: theme.spacing.xs,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  accountActionBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
  },
  accountActionBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  accountDeleteBtn: {
    padding: theme.spacing.xs,
  },
  inlineFormBox: {
    marginTop: 14,
    padding: theme.spacing.base,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.md,
  },
  inlineFormTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.cardTitle,
  },
  formGrid: {
    flexDirection: 'row' as const,
    gap: theme.spacing.md,
  },
  formGridMobile: {
    flexDirection: 'column' as const,
    gap: 0,
  },
  formCol: {
    flex: 1,
    minWidth: 0,
  },
  inlineFormActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'flex-end' as const,
    gap: 10,
    marginTop: theme.spacing.xs,
  },
  expenseFormBox: {
    marginTop: theme.spacing.md,
    padding: theme.spacing.base,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.base,
  },
  formSectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.cardTitle,
  },
  formSectionGroup: {
    gap: theme.spacing.sm,
  },
  fieldSectionLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  chipsWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  chipActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  chipText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  chipTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  formInputsGroup: {
    gap: 0,
  },
  checkboxOptionRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingVertical: theme.spacing.xs,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    flexShrink: 0,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  checkboxBoxChecked: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  checkboxOptionText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.body,
    flex: 1,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  formSubmitRow: {
    marginTop: theme.spacing.xs,
  },
  emptyExpensesBox: {
    padding: 24,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.xs,
  },
  emptyExpensesText: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    ...theme.typography.bodySemiBold,
    textAlign: 'center' as const,
  },
  emptyExpensesSub: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.caption,
    textAlign: 'center' as const,
  },
  expenseList: {
    gap: 2,
    marginTop: theme.spacing.sm,
  },
  itemDivider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: 10,
  },
  expenseRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    paddingVertical: 2,
  },
  expenseRowLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  expenseCategoryDot: {
    width: 8,
    height: 8,
    flexShrink: 0,
    borderRadius: 999,
  },
  expenseInfoCol: {
    gap: 3,
    flex: 1,
    minWidth: 0,
  },
  expenseTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14.5,
    ...theme.typography.bodySemiBold,
    lineHeight: 19,
    flexShrink: 1,
  },
  expenseMetaRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  categoryMiniBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  categoryMiniBadgeText: {
    fontSize: 9,
    ...theme.typography.bodyBold,
    letterSpacing: 0.4,
  },
  expenseDateText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    lineHeight: 15,
  },
  expenseRowRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexShrink: 0,
    gap: theme.spacing.sm,
  },
  expenseAmountText: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.kpi,
    lineHeight: 20,
  },
  iconSmallBtn: {
    padding: 6,
  },
  inlineEditExpenseBox: {
    width: '100%' as const,
    padding: theme.spacing.base,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.md,
    marginVertical: theme.spacing.xs,
  },
  inlineEditHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing.xs,
  },
  inlineEditHeaderLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  inlineEditTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.cardTitle,
  },
  inlineEditCloseBtn: {
    padding: theme.spacing.xs,
  },
  inlineEditActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'flex-end' as const,
    gap: 10,
    marginTop: theme.spacing.sm,
  },
  inlineEditBtn: {
    flex: 1,
    minWidth: 120,
    height: 44,
  },
  bentoPairRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing.md,
  },
  bentoPairColMobile: {
    flexDirection: 'column' as const,
  },
  bentoLeftWidget: {
    flex: 1,
    minWidth: 0,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    justifyContent: 'space-between' as const,
    minHeight: 124,
    gap: theme.spacing.sm,
    ...theme.shadows.card,
  },
  bentoRightWidget: {
    flex: 1,
    minWidth: 0,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.cardElevated,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    justifyContent: 'space-between' as const,
    minHeight: 124,
    gap: theme.spacing.sm,
    ...theme.shadows.card,
  },
  bentoWidgetTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  bentoWidgetTitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
  },
  bentoWidgetBigValue: {
    color: theme.colors.textPrimary,
    fontSize: 26,
    ...theme.typography.kpi,
  },
  bentoTrendBlock: {
    gap: 2,
  },
  bentoTrendBadgeText: {
    fontSize: 11.5,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  bentoTrendWarn: {
    color: theme.colors.danger,
  },
  bentoTrendGood: {
    color: theme.colors.success,
  },
  bentoTrendSubtext: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    ...theme.typography.caption,
  },
  pressed: {
    opacity: 0.75,
  },
});
