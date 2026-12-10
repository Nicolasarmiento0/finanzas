import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  AmbientHeroCard,
  FintechAddIcon,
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
import { resolveCardBrand } from './CreditCardVisual';
import {
  Account,
  CreateRecurringItemInput,
  MonthlyPayment,
  RecurringItem,
  RecurringItemType,
  UpdateRecurringItemInput,
} from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import {
  calculateCreditCardMetrics,
  CreditCardMetrics,
  formatPeriodFull,
  formatPeriodShort,
  getCategoryColor,
  getCategoryLabel,
  getInstallmentProgress,
  isItemActiveInMonth,
  shiftPeriod,
} from '@/lib/finance';
import { AppTheme } from '@/theme/tokens';

const QUICK_CATEGORIES = [
  'fijo',
  'vivienda',
  'suscripciones',
  'transporte',
  'educacion',
  'prestamo',
  'servicios',
];

interface FixedItemsSectionProps {
  period: string;
  onChangePeriod: (nextPeriod: string) => void;
  accounts: Account[];
  recurringItems: RecurringItem[];
  payments?: MonthlyPayment[];
  paidItemIdsInPeriod: Set<string>;
  paidCardIdsInPeriod?: Set<string>;
  onTogglePaid: (itemId: string) => Promise<void>;
  onToggleCardPaid?: (cardId: string) => Promise<void>;
  onCreateRecurringItem: (input: CreateRecurringItemInput) => Promise<void>;
  onUpdateRecurringItem: (
    id: string,
    input: UpdateRecurringItemInput
  ) => Promise<void>;
  onDeleteRecurringItem: (id: string) => Promise<void>;
  onAddSubItem?: (
    recurringItemId: string,
    input: { name: string; amount: number }
  ) => Promise<void>;
  onRemoveSubItem?: (
    recurringItemId: string,
    subItemId: string
  ) => Promise<void>;
  autoOpenAddFormTrigger?: number;
}

export function FixedItemsSection({
  period,
  onChangePeriod,
  accounts,
  recurringItems,
  payments,
  paidItemIdsInPeriod,
  paidCardIdsInPeriod,
  onTogglePaid,
  onToggleCardPaid,
  onCreateRecurringItem,
  onUpdateRecurringItem,
  onDeleteRecurringItem,
  onAddSubItem,
  onRemoveSubItem,
  autoOpenAddFormTrigger,
}: FixedItemsSectionProps) {
  const { isDesktop } = useResponsive();
  usePrivacy();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [isChecklistExpanded, setIsChecklistExpanded] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    if (autoOpenAddFormTrigger && autoOpenAddFormTrigger > 0) {
      setItemType('expense');
      setStartDate(period);
      if (accounts[0]?.id) {
        setSelectedAccountId((prev) => prev || accounts[0].id);
      }
      setShowAddForm(true);
    }
  }, [autoOpenAddFormTrigger, period, accounts]);

  const toggleChecklistAccordion = () => {
    triggerAccordionAnimation();
    setIsChecklistExpanded((prev) => !prev);
  };
  const [itemType, setItemType] = useState<RecurringItemType>('expense');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    accounts[0]?.id || ''
  );
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('fijo');
  const [startDate, setStartDate] = useState(period);
  const [endDate, setEndDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editAccountId, setEditAccountId] = useState<string>('');
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('fijo');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editErrorMsg, setEditErrorMsg] = useState<string | null>(null);

  const [newSubName, setNewSubName] = useState('');
  const [newSubAmount, setNewSubAmount] = useState('');
  const [addingSub, setAddingSub] = useState(false);

  const activeInMonth = recurringItems.filter((item) =>
    isItemActiveInMonth(item, period)
  );
  const expiredOrFutureInMonth = recurringItems.filter(
    (item) => !isItemActiveInMonth(item, period)
  );

  const activeIncomes = activeInMonth.filter((item) => item.type === 'income');
  const activeExpenses = activeInMonth.filter((item) => item.type === 'expense');

  const creditCards = accounts.filter((a) => a.type === 'credit_card');
  const creditCardIdSet = useMemo(
    () => new Set(creditCards.map((c) => c.id)),
    [creditCards]
  );

  const cardMetricsMap = useMemo(() => {
    const map = new Map<
      string,
      { metrics: CreditCardMetrics; cardItems: RecurringItem[] }
    >();
    for (const card of creditCards) {
      const allCardExpenses = recurringItems.filter(
        (item) => item.account_id === card.id && item.type === 'expense'
      );
      const cardItems = allCardExpenses.filter((item) =>
        isItemActiveInMonth(item, period)
      );
      const metrics = calculateCreditCardMetrics(
        card,
        allCardExpenses,
        period,
        payments
      );
      map.set(card.id, { metrics, cardItems });
    }
    return map;
  }, [creditCards, recurringItems, period, payments]);

  const activeCards = creditCards.filter((c) => {
    const data = cardMetricsMap.get(c.id);
    return data ? data.metrics.monthlyBilledTotal > 0 : (c.current_balance || 0) > 0;
  });

  const totalCardDebt = activeCards.reduce((sum, c) => {
    const data = cardMetricsMap.get(c.id);
    return sum + (data ? data.metrics.monthlyBilledTotal : (c.current_balance || 0));
  }, 0);

  const paidCards = activeCards.filter((c) => paidCardIdsInPeriod?.has(c.id));
  const paidCardsAmount = paidCards.reduce((sum, c) => {
    const data = cardMetricsMap.get(c.id);
    return sum + (data ? data.metrics.monthlyBilledTotal : (c.current_balance || 0));
  }, 0);

  const standaloneExpenses = activeExpenses.filter(
    (item) => !creditCardIdSet.has(item.account_id || '')
  );
  const cardAssignedExpenses = activeExpenses.filter(
    (item) => creditCardIdSet.has(item.account_id || '')
  );

  const totalIncome = activeIncomes.reduce((sum, item) => sum + item.amount, 0);
  const totalStandaloneExpenses = standaloneExpenses.reduce(
    (sum, item) => sum + item.amount,
    0
  );

  const totalMonthlyCommitments = totalStandaloneExpenses + totalCardDebt;

  const paidExpensesCount = standaloneExpenses.filter((item) =>
    paidItemIdsInPeriod.has(item.id)
  ).length;
  const paidExpensesAmount = standaloneExpenses
    .filter((item) => paidItemIdsInPeriod.has(item.id))
    .reduce((sum, item) => sum + item.amount, 0);

  const totalPaidAmount = paidExpensesAmount + paidCardsAmount;
  const pendingCommitmentsAmount = Math.max(0, totalMonthlyCommitments - totalPaidAmount);
  const totalCommitmentsCount = standaloneExpenses.length + activeCards.length;
  const totalPaidCount = paidExpensesCount + paidCards.length;

  const checkingAccounts = accounts.filter((a) => a.type === 'checking');
  const totalCheckingBalance = checkingAccounts.reduce(
    (sum, a) => sum + (a.current_balance || 0),
    0
  );

  const paidPercent =
    totalMonthlyCommitments > 0
      ? Math.min(100, Math.round((totalPaidAmount / totalMonthlyCommitments) * 100))
      : 100;
  const isAllPaid = totalMonthlyCommitments > 0 && pendingCommitmentsAmount === 0;

  const monthlySurplus = totalIncome - totalMonthlyCommitments;
  const projectedCheckingAfterPending = Math.max(
    0,
    totalCheckingBalance - pendingCommitmentsAmount
  );

  const startEditingItem = (item: RecurringItem) => {
    if (editingItemId === item.id) {
      setEditingItemId(null);
      setEditErrorMsg(null);
      return;
    }
    setIsChecklistExpanded(true);
    setEditingItemId(item.id);
    setEditAccountId(item.account_id);
    setEditTitle(item.title);
    setEditAmount(String(item.amount));
    setEditCategory(item.category || 'fijo');
    setEditStartDate(item.start_date || period);
    setEditEndDate(item.end_date || '');
    setEditIsActive(item.is_active);
    setEditErrorMsg(null);
    setNewSubName('');
    setNewSubAmount('');
  };

  const handleSaveEdit = async (item: RecurringItem) => {
    setEditErrorMsg(null);
    if (!editTitle.trim()) {
      setEditErrorMsg('El título no puede estar vacío.');
      return;
    }
    const hasSubItems = item.sub_items && item.sub_items.length > 0;
    const numericAmount = hasSubItems
      ? item.amount
      : parseInt(editAmount.replace(/\D/g, ''), 10);

    if (!hasSubItems && (!numericAmount || numericAmount <= 0)) {
      setEditErrorMsg('Ingresa un monto válido en CLP.');
      return;
    }

    setSavingEdit(true);
    try {
      const hasInstallmentMeta =
        typeof item.installments_count === 'number' && item.installments_count >= 1;
      await onUpdateRecurringItem(item.id, {
        account_id: editAccountId || item.account_id,
        title: editTitle.trim(),
        amount: numericAmount,
        category: editCategory.trim() || 'general',
        start_date: editStartDate.trim() || item.start_date,
        end_date: editEndDate.trim() ? editEndDate.trim() : null,
        is_active: editIsActive,
        ...(hasInstallmentMeta
          ? {
              installments_count: item.installments_count,
              total_purchase_amount: numericAmount * item.installments_count!,
            }
          : {}),
      });
      setEditingItemId(null);
    } catch (err) {
      setEditErrorMsg(
        err instanceof Error ? err.message : 'Error al actualizar el movimiento'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddSubFromEditor = async (recurringItemId: string) => {
    if (!onAddSubItem || !newSubName.trim()) return;
    const subAmt = parseInt(newSubAmount.replace(/\D/g, ''), 10) || 0;
    if (subAmt <= 0) return;

    setAddingSub(true);
    try {
      await onAddSubItem(recurringItemId, {
        name: newSubName.trim(),
        amount: subAmt,
      });
      setNewSubName('');
      setNewSubAmount('');
    } finally {
      setAddingSub(false);
    }
  };

  const handleCreate = async () => {
    setErrorMsg(null);
    const targetAccount = selectedAccountId || accounts[0]?.id;
    if (!targetAccount) {
      setErrorMsg('Primero crea al menos una cuenta en la pestaña Tarjetas o Cuentas.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Ingresa un título para el movimiento fijo.');
      return;
    }
    const numericAmount = parseInt(amount.replace(/\D/g, ''), 10);
    if (!numericAmount || numericAmount <= 0) {
      setErrorMsg('Ingresa un monto válido en CLP.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateRecurringItem({
        account_id: targetAccount,
        title: title.trim(),
        amount: numericAmount,
        type: itemType,
        category: category.trim() || 'general',
        start_date: startDate.trim() || period,
        end_date: endDate.trim() ? endDate.trim() : null,
        is_active: true,
      });
      setTitle('');
      setAmount('');
      setEndDate('');
      setShowAddForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSubmitting(false);
    }
  };

  const renderEditPanel = (item: RecurringItem) => {
    if (editingItemId !== item.id) return null;
    const hasSubItems = item.sub_items && item.sub_items.length > 0;

    return (
      <View style={styles.editPanel}>
        <View style={styles.editHeaderRow}>
          <Text style={styles.editPanelTitle}>
            Editar {item.type === 'expense' ? 'Gasto Fijo' : 'Ingreso Fijo'}
          </Text>
          <Pressable
            onPress={() => setEditingItemId(null)}
            style={styles.closeEditBtn}
          >
            <X
              size={15}
              color={theme.colors.textSecondary}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.closeEditText}>Cerrar</Text>
          </Pressable>
        </View>

        <GlassInput
          label="Título del compromiso"
          placeholder="Ej. Crédito Vehicular"
          value={editTitle}
          onChangeText={setEditTitle}
        />

        {hasSubItems ? (
          <View style={styles.subItemsNoticeBox}>
            <Text style={styles.subItemsNoticeLabel}>
              MONTO CALCULADO POR SUB-ÍTEMS: {formatCLP(item.amount)}
            </Text>
            <Text style={styles.subItemsNoticeSub}>
              Este gasto tiene servicios anidados. Edita o agrega sub-ítems abajo para ajustar su total automáticamente.
            </Text>
          </View>
        ) : (
          <GlassInput
            label="Monto Mensual (CLP)"
            placeholder="Ej. 310000"
            keyboardType="numeric"
            value={editAmount}
            onChangeText={setEditAmount}
          />
        )}

        <View style={styles.formSectionGroup}>
          <Text style={styles.fieldSectionLabel}>CUENTA O TARJETA DE CARGO</Text>
          <View style={styles.chipsWrap}>
            {accounts.map((acc) => {
              const selected = editAccountId === acc.id;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setEditAccountId(acc.id)}
                  style={[styles.chip, selected && styles.chipActive]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                    {acc.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {item.type === 'expense' ? (
          <View style={styles.formSectionGroup}>
            <Text style={styles.fieldSectionLabel}>CATEGORÍA</Text>
            <View style={styles.chipsWrap}>
              {QUICK_CATEGORIES.map((cat) => {
                const selected = editCategory.toLowerCase() === cat;
                const catColor = getCategoryColor(cat);
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setEditCategory(cat)}
                    style={[
                      styles.chip,
                      selected && {
                        borderColor: catColor,
                        backgroundColor: `${catColor}20`,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.categoryChipDot,
                        { backgroundColor: catColor },
                      ]}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        selected && { color: catColor, ...theme.typography.bodyBold },
                      ]}
                    >
                      {cat.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.formSectionGroup}>
          <Text style={styles.fieldSectionLabel}>VIGENCIA TEMPORAL</Text>
          <View style={[styles.dateRow, !isDesktop && styles.dateRowMobile]}>
            <View style={styles.dateCol}>
              <GlassInput
                label="Mes Inicio (YYYY-MM)"
                placeholder="2026-01"
                value={editStartDate}
                onChangeText={setEditStartDate}
              />
            </View>
            <View style={styles.dateCol}>
              <GlassInput
                label="Mes Límite (YYYY-MM o vacío)"
                placeholder="Ej. 2026-12 o 2027-04"
                value={editEndDate}
                onChangeText={setEditEndDate}
              />
            </View>
          </View>
        </View>

        <View style={styles.quickValidityRow}>
          {editEndDate ? (
            <Pressable
              onPress={() => setEditEndDate('')}
              style={styles.ghostPill}
            >
              <Text style={styles.ghostPillText}>
                Dejar sin fecha límite (Indefinido)
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => setEditIsActive((prev) => !prev)}
            style={[
              styles.ghostPill,
              !editIsActive && styles.ghostPillInactive,
            ]}
          >
            <Text style={styles.ghostPillText}>
              Estado: {editIsActive ? 'ACTIVO' : 'PAUSADO'} (Toca para cambiar)
            </Text>
          </Pressable>
        </View>

        {item.type === 'expense' && onAddSubItem && onRemoveSubItem ? (
          <View style={styles.editSubSection}>
            <Text style={styles.fieldLabel}>
              DESGLOSE DE SUB-ÍTEMS ANIDADOS ({item.sub_items.length})
            </Text>

            {item.sub_items.length > 0 ? (
              <View style={styles.editSubList}>
                {item.sub_items.map((sub) => (
                  <View key={sub.id} style={styles.editSubRow}>
                    <Text style={styles.editSubName}>{sub.name}</Text>
                    <View style={styles.editSubRight}>
                      <Text style={styles.editSubAmount}>
                        {formatCLP(sub.amount)}
                      </Text>
                      <Pressable
                        onPress={() => onRemoveSubItem(item.id, sub.id)}
                        style={styles.iconActionBtn}
                      >
                        <X
                          size={14}
                          color={theme.colors.textSecondary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={[styles.dateRow, !isDesktop && styles.dateRowMobile]}>
              <View style={styles.dateCol}>
                <GlassInput
                  label="Nuevo Sub-ítem (ej. Apple, SmartFit)"
                  placeholder="Nombre sub-ítem"
                  value={newSubName}
                  onChangeText={setNewSubName}
                />
              </View>
              <View style={styles.dateCol}>
                <GlassInput
                  label="Monto Sub-ítem (CLP)"
                  placeholder="Ej. 14990"
                  keyboardType="numeric"
                  value={newSubAmount}
                  onChangeText={setNewSubAmount}
                />
              </View>
            </View>

            {newSubName.trim() ? (
              <TeslaButton
                title="Agregar Sub-ítem al Gasto"
                variant="secondary"
                onPress={() => handleAddSubFromEditor(item.id)}
                loading={addingSub}
              />
            ) : null}
          </View>
        ) : null}

        {editErrorMsg ? (
          <Text style={styles.errorText}>{editErrorMsg}</Text>
        ) : null}

        <View style={[styles.editActionsRow, !isDesktop && styles.dateRowMobile]}>
          <View style={styles.dateCol}>
            <TeslaButton
              title="Guardar Cambios"
              onPress={() => handleSaveEdit(item)}
              loading={savingEdit}
            />
          </View>
          <View style={styles.dateCol}>
            <TeslaButton
              title="Cancelar"
              variant="secondary"
              onPress={() => setEditingItemId(null)}
            />
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <AmbientHeroCard
        capsuleLabel={`Checklist Fijos · ${formatPeriodFull(period)}`}
        capsuleIcon={
          <CheckCircle2
            size={12}
            color={theme.colors.textPrimary}
            strokeWidth={theme.icons.strokeWidth}
          />
        }
        onPrevPeriod={() => onChangePeriod(shiftPeriod(period, -1))}
        onNextPeriod={() => onChangePeriod(shiftPeriod(period, 1))}
        flameCount={`${totalPaidCount}/${totalCommitmentsCount}`}
        flameAlert={!isAllPaid && totalCommitmentsCount > 0}
        ringPercent={paidPercent}
        ringAlert={monthlySurplus < 0}
        eyebrowLabel="Remanente libre post-pago"
        badgeText={`${paidPercent}% pagado`}
        badgeArrow={monthlySurplus >= 0 ? '↑' : '↓'}
        badgeNegative={monthlySurplus < 0}
        heroValue={formatCLP(monthlySurplus)}
        subtitle={`Ingresos ${formatCLP(totalIncome)} · Compromisos ${formatCLP(totalMonthlyCommitments)} · Pendiente ${formatCLP(pendingCommitmentsAmount)}`}
        actions={[
          {
            id: 'new-item',
            label: 'Nuevo',
            icon: <FintechAddIcon active={showAddForm} />,
            onPress: () => setShowAddForm((prev) => !prev),
            active: showAddForm,
          },
        ]}
      />

      <View style={[styles.bentoPairRow, !isDesktop && styles.bentoPairColMobile]}>
        <View style={styles.bentoLeftWidget}>
          <View style={styles.bentoWidgetTopRow}>
            <Text style={styles.bentoWidgetTitle}>Ingresos Fijos</Text>
            <Wallet
              size={16}
              color={theme.colors.success}
              strokeWidth={theme.icons.strokeWidth}
            />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.bentoWidgetBigValue}
          >
            {formatCLP(totalIncome)}
          </Text>
          <View style={styles.bentoTrendBlock}>
            <Text style={[styles.bentoTrendBadgeText, styles.bentoTrendGood]}>
              {activeIncomes.length}{' '}
              {activeIncomes.length === 1 ? 'ingreso activo' : 'ingresos activos'}
            </Text>
            <Text style={styles.bentoTrendSubtext}>
              Base mensual en {formatPeriodFull(period)}
            </Text>
          </View>
        </View>

        <View style={styles.bentoRightWidget}>
          <View style={styles.bentoWidgetTopRow}>
            <Text style={styles.bentoWidgetTitle}>Gastos y Tarjetas</Text>
            <CreditCard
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
            {formatCLP(totalMonthlyCommitments)}
          </Text>
          <View style={styles.bentoTrendBlock}>
            <Text
              style={[
                styles.bentoTrendBadgeText,
                isAllPaid ? styles.bentoTrendGood : styles.bentoTrendWarn,
              ]}
            >
              {totalPaidCount}/{totalCommitmentsCount} pagados · {paidPercent}%
            </Text>
            <Text style={styles.bentoTrendSubtext}>
              Restan {formatCLP(pendingCommitmentsAmount)} por pagar
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionHeaderRow}>
        <Pressable
          onPress={toggleChecklistAccordion}
          style={styles.sectionHeaderTextCol}
        >
          <Text style={styles.sectionTitle}>Checklist Mensual de Gastos Fijos</Text>
          <Text style={styles.sectionSubtitle}>
            Marca los compromisos pagados o toca el ícono de lápiz para editarlos
          </Text>
        </Pressable>
        <View style={styles.sectionHeaderActions}>
          <Pressable
            onPress={() => {
              if (!selectedAccountId && accounts[0]?.id) {
                setSelectedAccountId(accounts[0].id);
              }
              setShowAddForm((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.addPillButton,
              pressed && styles.pressed,
            ]}
          >
            {showAddForm ? (
              <X
                size={15}
                color={theme.colors.voltText}
                strokeWidth={theme.icons.strokeWidth}
              />
            ) : (
              <Plus
                size={15}
                color={theme.colors.voltText}
                strokeWidth={theme.icons.strokeWidth}
              />
            )}
            <Text style={styles.addPillButtonText}>
              {showAddForm ? 'Cerrar' : 'Nuevo Fijo'}
            </Text>
          </Pressable>

          <AccordionToggle
            expanded={isChecklistExpanded}
            count={totalCommitmentsCount}
            onPress={toggleChecklistAccordion}
            accessibilityLabel="Alternar checklist mensual de gastos fijos"
          />
        </View>
      </View>

      {showAddForm ? (
        <GlassCard style={styles.formCard}>
          <Text style={styles.formTitle}>Agregar Movimiento Recurrente</Text>

          <View style={styles.segmentRow}>
            <Pressable
              onPress={() => setItemType('expense')}
              style={[
                styles.segmentOption,
                itemType === 'expense' && styles.segmentOptionActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentOptionText,
                  itemType === 'expense' && styles.segmentOptionTextActive,
                ]}
              >
                Gasto Fijo
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setItemType('income')}
              style={[
                styles.segmentOption,
                itemType === 'income' && styles.segmentOptionActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentOptionText,
                  itemType === 'income' && styles.segmentOptionTextActive,
                ]}
              >
                Ingreso Fijo
              </Text>
            </Pressable>
          </View>

          <View style={styles.formSectionGroup}>
            <Text style={styles.fieldSectionLabel}>CUENTA O TARJETA ASOCIADA</Text>
            <View style={styles.chipsWrap}>
              {accounts.map((acc) => {
                const selected = (selectedAccountId || accounts[0]?.id) === acc.id;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => setSelectedAccountId(acc.id)}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {acc.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {itemType === 'expense' ? (
            <View style={styles.formSectionGroup}>
              <Text style={styles.fieldSectionLabel}>CATEGORÍA</Text>
              <View style={styles.chipsWrap}>
                {QUICK_CATEGORIES.map((cat) => {
                  const selected = category.toLowerCase() === cat;
                  const catColor = getCategoryColor(cat);
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={[
                        styles.chip,
                        selected && {
                          borderColor: catColor,
                          backgroundColor: `${catColor}20`,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.categoryChipDot,
                          { backgroundColor: catColor },
                        ]}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          selected && { color: catColor, ...theme.typography.bodyBold },
                        ]}
                      >
                        {cat.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.formInputsGroup}>
            <GlassInput
              label="Título (ej. Arriendo, Crédito Vehicular, Sueldo)"
              placeholder="Ej. Crédito Vehicular"
              value={title}
              onChangeText={setTitle}
            />
            <GlassInput
              label="Monto Mensual (CLP)"
              placeholder="Ej. 285000"
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />

            <View style={styles.formSectionGroup}>
              <Text style={styles.fieldSectionLabel}>VIGENCIA TEMPORAL</Text>
              <View style={[styles.dateRow, !isDesktop && styles.dateRowMobile]}>
                <View style={styles.dateCol}>
                  <GlassInput
                    label="Mes Inicio (YYYY-MM)"
                    placeholder="2026-01"
                    value={startDate}
                    onChangeText={setStartDate}
                  />
                </View>
                <View style={styles.dateCol}>
                  <GlassInput
                    label="Mes Límite Opcional (YYYY-MM)"
                    placeholder="Ej. 2026-12 o 2027-04"
                    value={endDate}
                    onChangeText={setEndDate}
                  />
                </View>
              </View>
            </View>
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <View style={styles.submitButtonWrap}>
            <TeslaButton
              title="Guardar Movimiento Recurrente"
              variant="accent"
              onPress={handleCreate}
              loading={submitting}
            />
          </View>
        </GlassCard>
      ) : null}

      <GlassCard
        style={[
          styles.postPaymentCard,
          isAllPaid && styles.postPaymentCardComplete,
        ]}
      >
        <View style={styles.postPaymentHeader}>
          <View style={styles.postPaymentTitleRow}>
            <CheckCircle2
              size={18}
              color={isAllPaid ? theme.colors.success : theme.colors.accentLink}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text
              style={[
                styles.postPaymentTitle,
                isAllPaid && styles.postPaymentTitleComplete,
              ]}
            >
              {isAllPaid
                ? 'COMPROMISOS DEL MES 100% LIQUIDADOS'
                : 'CONTROL DE SALDO Y PAGOS DEL CHECKLIST'}
            </Text>
          </View>
          <View
            style={[
              styles.progressBadge,
              isAllPaid && styles.progressBadgeComplete,
            ]}
          >
            <Text
              style={[
                styles.progressBadgeText,
                isAllPaid && styles.progressBadgeTextComplete,
              ]}
            >
              {paidPercent}% PAGADO
            </Text>
          </View>
        </View>

        <View style={styles.progressBarTrack}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${paidPercent}%` },
              isAllPaid && styles.progressBarFillComplete,
            ]}
          />
        </View>

        <View style={styles.postPaymentGrid}>
          <View style={styles.postPaymentMetric}>
            <Text style={styles.postPaymentMetricLabel}>PAGADO HASTA HOY</Text>
            <Text style={styles.postPaymentMetricVal}>
              {formatCLP(totalPaidAmount)}
            </Text>
            <Text style={styles.postPaymentMetricSub}>
              {totalPaidCount} de {totalCommitmentsCount} compromisos
            </Text>
          </View>

          <View style={styles.postPaymentMetric}>
            <Text style={styles.postPaymentMetricLabel}>RESTA POR PAGAR</Text>
            <Text
              style={[
                styles.postPaymentMetricVal,
                {
                  color:
                    pendingCommitmentsAmount > 0
                      ? theme.colors.warning
                      : theme.colors.success,
                },
              ]}
            >
              {formatCLP(pendingCommitmentsAmount)}
            </Text>
            <Text style={styles.postPaymentMetricSub}>
              {isAllPaid
                ? 'Todos los ítems al día'
                : `${totalCommitmentsCount - totalPaidCount} pendientes`}
            </Text>
          </View>

          <View
            style={[
              styles.postPaymentMetric,
              styles.postPaymentMetricHighlight,
              isAllPaid && styles.postPaymentMetricHighlightComplete,
            ]}
          >
            <Text style={styles.postPaymentMetricLabel}>
              SALDO FINAL TRAS PAGAR TODO
            </Text>
            <Text
              style={[
                styles.postPaymentMetricVal,
                {
                  color:
                    monthlySurplus >= 0
                      ? theme.colors.success
                      : theme.colors.danger,
                },
              ]}
            >
              {formatCLP(monthlySurplus)}
            </Text>
            <Text style={styles.postPaymentMetricSub}>
              {monthlySurplus >= 0
                ? 'Remanente libre del mes'
                : 'Déficit mensual'}
            </Text>
          </View>
        </View>

        {totalCheckingBalance > 0 ? (
          <View style={styles.postPaymentFooterRow}>
            <Wallet
              size={14}
              color={theme.colors.textSecondary}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.postPaymentFooterText}>
              Saldo estimado en cuenta corriente al liquidar pendientes:{' '}
              <Text style={styles.postPaymentFooterBold}>
                {formatCLP(projectedCheckingAfterPending)}
              </Text>
            </Text>
          </View>
        ) : null}
      </GlassCard>

      <GlassCard>
        {!isChecklistExpanded ? (
          <Pressable
            onPress={toggleChecklistAccordion}
            style={({ pressed }) => [
              styles.collapsedChecklistBar,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.collapsedChecklistInfo}>
              <Text style={styles.collapsedChecklistTitle}>
                Checklist Mensual de Gastos Fijos
              </Text>
              <Text style={styles.collapsedChecklistSub}>
                {totalCommitmentsCount === 0
                  ? `Sin compromisos registrados en ${formatPeriodFull(period)}`
                  : `${totalPaidCount} de ${totalCommitmentsCount} compromisos pagados · ${formatCLP(
                      pendingCommitmentsAmount
                    )} pendientes`}
              </Text>
            </View>
            <AccordionToggle
              expanded={false}
              label="Desplegar"
              onPress={toggleChecklistAccordion}
              accessibilityLabel="Desplegar checklist mensual de gastos fijos"
            />
          </Pressable>
        ) : standaloneExpenses.length === 0 &&
          cardAssignedExpenses.length === 0 &&
          activeCards.length === 0 ? (
          <Text style={styles.emptyText}>
            No hay gastos fijos ni compromisos de tarjetas para {formatPeriodFull(period)}.
          </Text>
        ) : (
          <View style={styles.listStack}>
            {activeCards.map((card, idx) => {
              const isPaid = Boolean(paidCardIdsInPeriod?.has(card.id));
              const brand = resolveCardBrand(card);
              const isSantander = brand === 'santander';
              const isFalabella = brand === 'falabella';
              const isMercadoPago = brand === 'mercadopago';
              const brandColor = isSantander
                ? theme.colors.accentLink
                : isFalabella
                ? theme.colors.success
                : isMercadoPago
                ? '#009EE3'
                : theme.colors.textSecondary;
              const brandLabel = isSantander
                ? 'Santander LATAM Pass'
                : isFalabella
                ? 'CMR Banco Falabella'
                : isMercadoPago
                ? 'Mercado Pago Mastercard'
                : 'Tarjeta de Crédito';

              const cardData = cardMetricsMap.get(card.id);
              const cardMetrics = cardData?.metrics;
              const cardItems = cardData?.cardItems || [];
              const billedAmount = cardMetrics
                ? cardMetrics.monthlyBilledTotal
                : (card.current_balance || 0);
              const baseBal = cardMetrics
                ? cardMetrics.effectiveBaseBalance
                : (card.current_balance || 0);
              const recurringTotal = cardMetrics ? cardMetrics.recurringCharges : 0;

              return (
                <View key={`card-${card.id}`}>
                  {idx > 0 ? <View style={styles.itemDivider} /> : null}
                  <View style={styles.itemRow}>
                    <Pressable
                      onPress={() => onToggleCardPaid?.(card.id)}
                      style={({ pressed }) => [
                        styles.checkbox,
                        isPaid && styles.checkboxChecked,
                        pressed && styles.pressed,
                      ]}
                    >
                      {isPaid ? (
                        <Check
                          size={14}
                          color={theme.colors.voltText}
                          strokeWidth={3}
                        />
                      ) : null}
                    </Pressable>

                    <View style={styles.itemInfo}>
                      <View style={styles.itemTitleRow}>
                        <Text
                          style={[
                            styles.itemTitle,
                            isPaid && styles.itemTitlePaid,
                          ]}
                        >
                          {card.name}
                        </Text>
                        <View
                          style={[
                            styles.cardBrandPill,
                            {
                              backgroundColor: `${brandColor}18`,
                              borderColor: `${brandColor}45`,
                            },
                          ]}
                        >
                          <CreditCard
                            size={11}
                            color={brandColor}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                          <Text
                            style={[
                              styles.cardBrandPillText,
                              { color: brandColor },
                            ]}
                          >
                            {brandLabel}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.itemMeta}>
                        ESTADO DE CUENTA MENSUAL · VENCE DÍA {card.billing_day || 25}
                        {isPaid ? ' · PAGADO' : ' · PENDIENTE DE PAGO'}
                      </Text>

                      {recurringTotal > 0 ? (
                        <View style={styles.cardBreakdownBox}>
                          <Text style={styles.cardBreakdownDetailText}>
                            {baseBal > 0
                              ? `Saldo base: ${formatCLP(baseBal)} + ${cardItems.length} cargo(s): ${formatCLP(recurringTotal)}`
                              : `${cardItems.length} cargo(s) recurrente(s) facturado(s): ${formatCLP(recurringTotal)}`}
                          </Text>
                          <View style={styles.cardChargesChipRow}>
                            {cardItems.map((cItem) => {
                              const cProg = getInstallmentProgress(
                                cItem,
                                period,
                                payments,
                                card.id
                              );
                              return (
                                <View key={cItem.id} style={styles.cardChargeMiniChip}>
                                  <Text
                                    style={styles.cardChargeMiniChipText}
                                    numberOfLines={1}
                                  >
                                    {cItem.title}
                                    {cProg && cProg.currentInstallmentNumber !== null
                                      ? ` (Cuota ${cProg.currentInstallmentNumber}/${cProg.totalInstallments})`
                                      : ''}
                                    : {formatCLP(cProg ? cProg.installmentAmount : cItem.amount)}
                                  </Text>
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.itemRight}>
                      <Text
                        style={[
                          styles.itemAmount,
                          isPaid && styles.itemAmountPaid,
                        ]}
                      >
                        {formatCLP(billedAmount)}
                      </Text>
                      <View style={styles.cardPaymentStatusBadge}>
                        <Text
                          style={[
                            styles.cardPaymentStatusText,
                            isPaid
                              ? styles.cardStatusPaid
                              : styles.cardStatusPending,
                          ]}
                        >
                          {isPaid ? 'PAGADO' : 'POR PAGAR'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}

            {activeCards.length > 0 && standaloneExpenses.length > 0 ? (
              <View style={styles.itemDivider} />
            ) : null}

            {standaloneExpenses.map((item, idx) => {
              const isPaid = paidItemIdsInPeriod.has(item.id);
              const endShort = formatPeriodShort(item.end_date);
              const isEditing = editingItemId === item.id;

              return (
                <View key={item.id}>
                  {idx > 0 ? <View style={styles.itemDivider} /> : null}
                  <View style={styles.itemRow}>
                    <Pressable
                      onPress={() => onTogglePaid(item.id)}
                      style={({ pressed }) => [
                        styles.checkbox,
                        isPaid && styles.checkboxChecked,
                        pressed && styles.pressed,
                      ]}
                    >
                      {isPaid ? (
                        <Check
                          size={14}
                          color={theme.colors.voltText}
                          strokeWidth={3}
                        />
                      ) : null}
                    </Pressable>

                    <Pressable
                      onPress={() => startEditingItem(item)}
                      style={styles.itemInfo}
                    >
                      <View style={styles.itemTitleRow}>
                        <Text
                          style={[
                            styles.itemTitle,
                            isPaid && styles.itemTitlePaid,
                          ]}
                        >
                          {item.title}
                        </Text>
                        {endShort ? (
                          <View style={styles.validityBadge}>
                            <Clock
                              size={11}
                              color={theme.colors.textSecondary}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                            <Text style={styles.validityBadgeText}>
                              Hasta {endShort}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.itemMetaRow}>
                        <View
                          style={[
                            styles.categoryMiniBadge,
                            {
                              backgroundColor: `${getCategoryColor(item.category)}18`,
                              borderColor: `${getCategoryColor(item.category)}45`,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.categoryMiniDot,
                              { backgroundColor: getCategoryColor(item.category) },
                            ]}
                          />
                          <Text
                            style={[
                              styles.categoryMiniBadgeText,
                              { color: getCategoryColor(item.category) },
                            ]}
                          >
                            {item.category.toUpperCase()}
                          </Text>
                        </View>
                        <Text style={styles.itemMeta}>
                          {item.account_name || 'Cuenta'}
                          {isPaid ? ' · PAGADO' : ' · PENDIENTE'}
                        </Text>
                      </View>

                      {item.sub_items && item.sub_items.length > 0 ? (
                        <View style={styles.subItemsInline}>
                          {item.sub_items.map((sub) => (
                            <Text key={sub.id} style={styles.subItemChip}>
                              {sub.name}: {formatCLP(sub.amount)}
                            </Text>
                          ))}
                        </View>
                      ) : null}
                    </Pressable>

                    <View style={styles.itemRight}>
                      <Text
                        style={[
                          styles.itemAmount,
                          isPaid && styles.itemAmountPaid,
                        ]}
                      >
                        {formatCLP(item.amount)}
                      </Text>
                      <View style={styles.rowActions}>
                        <Pressable
                          onPress={() => startEditingItem(item)}
                          style={[
                            styles.actionIconBtn,
                            isEditing && styles.actionIconBtnActive,
                          ]}
                        >
                          <Pencil
                            size={14}
                            color={
                              isEditing
                                ? theme.colors.voltText
                                : theme.colors.textSecondary
                            }
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => onDeleteRecurringItem(item.id)}
                          style={styles.actionIconBtn}
                        >
                          <Trash2
                            size={14}
                            color={theme.colors.textMuted}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        </Pressable>
                      </View>
                    </View>
                  </View>

                  {renderEditPanel(item)}
                </View>
              );
            })}

            {cardAssignedExpenses.length > 0 ? (
              <View style={styles.cardAssignedSection}>
                <View style={styles.cardAssignedHeader}>
                  <Text style={styles.cardAssignedHeaderTitle}>
                    CARGOS VIGENTES EN TARJETAS ({cardAssignedExpenses.length})
                  </Text>
                  <Text style={styles.cardAssignedHeaderSub}>
                    Consolidados y liquidados dentro del total facturado de tus tarjetas arriba
                  </Text>
                </View>

                {cardAssignedExpenses.map((item, idx) => {
                  const parentCard = creditCards.find((c) => c.id === item.account_id);
                  const isEditing = editingItemId === item.id;
                  const endShort = formatPeriodShort(item.end_date);
                  const isCardPaid = Boolean(
                    parentCard && paidCardIdsInPeriod?.has(parentCard.id)
                  );
                  const progress = getInstallmentProgress(
                    item,
                    period,
                    payments,
                    item.account_id
                  );

                  return (
                    <View key={`card-exp-${item.id}`}>
                      {idx > 0 ? <View style={styles.itemDivider} /> : null}
                      <View style={styles.itemRow}>
                        <View
                          style={[
                            styles.cardChargeIndicator,
                            isCardPaid && styles.cardChargeIndicatorPaid,
                          ]}
                        >
                          <CreditCard
                            size={13}
                            color={
                              isCardPaid
                                ? theme.colors.success
                                : theme.colors.accentLink
                            }
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        </View>

                        <Pressable
                          onPress={() => startEditingItem(item)}
                          style={styles.itemInfo}
                        >
                          <View style={styles.itemTitleRow}>
                            <Text
                              style={[
                                styles.itemTitle,
                                isCardPaid && styles.itemTitlePaid,
                              ]}
                            >
                              {item.title}
                            </Text>
                            {progress && progress.currentInstallmentNumber !== null ? (
                              <View style={styles.installmentQuotaPill}>
                                <Text style={styles.installmentQuotaPillText}>
                                  Cuota {progress.currentInstallmentNumber}/
                                  {progress.totalInstallments}
                                </Text>
                              </View>
                            ) : endShort ? (
                              <View style={styles.validityBadge}>
                                <Clock
                                  size={11}
                                  color={theme.colors.textSecondary}
                                  strokeWidth={theme.icons.strokeWidth}
                                />
                                <Text style={styles.validityBadgeText}>
                                  Hasta {endShort}
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          <View style={styles.itemMetaRow}>
                            <View
                              style={[
                                styles.categoryMiniBadge,
                                {
                                  backgroundColor: `${getCategoryColor(item.category)}18`,
                                  borderColor: `${getCategoryColor(item.category)}45`,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.categoryMiniDot,
                                  { backgroundColor: getCategoryColor(item.category) },
                                ]}
                              />
                              <Text
                                style={[
                                  styles.categoryMiniBadgeText,
                                  { color: getCategoryColor(item.category) },
                                ]}
                              >
                                {getCategoryLabel(item.category).toUpperCase()}
                              </Text>
                            </View>
                            <Text style={styles.itemMeta}>
                              En {parentCard?.name || 'Tarjeta de Crédito'}
                              {progress ? ' · Cuota del mes' : ''}
                              {isCardPaid
                                ? ' · PAGADO CON TARJETA'
                                : ' · INCLUIDO EN FACTURACIÓN'}
                            </Text>
                          </View>

                          {item.sub_items && item.sub_items.length > 0 ? (
                            <View style={styles.subItemsInline}>
                              {item.sub_items.map((sub) => (
                                <Text key={sub.id} style={styles.subItemChip}>
                                  {sub.name}: {formatCLP(sub.amount)}
                                </Text>
                              ))}
                            </View>
                          ) : null}
                        </Pressable>

                        <View style={styles.itemRight}>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text
                              style={[
                                styles.itemAmount,
                                isCardPaid && styles.itemAmountPaid,
                              ]}
                            >
                              {formatCLP(progress ? progress.installmentAmount : item.amount)}
                            </Text>
                            {progress ? (
                              <Text style={styles.itemQuotaSubLabel}>
                                cuota / mes
                              </Text>
                            ) : null}
                          </View>
                          <View style={styles.rowActions}>
                            <Pressable
                              onPress={() => startEditingItem(item)}
                              style={[
                                styles.actionIconBtn,
                                isEditing && styles.actionIconBtnActive,
                              ]}
                            >
                              <Pencil
                                size={14}
                                color={
                                  isEditing
                                    ? theme.colors.voltText
                                    : theme.colors.textSecondary
                                }
                                strokeWidth={theme.icons.strokeWidth}
                              />
                            </Pressable>
                            <Pressable
                              onPress={() => onDeleteRecurringItem(item.id)}
                              style={styles.actionIconBtn}
                            >
                              <Trash2
                                size={14}
                                color={theme.colors.textMuted}
                                strokeWidth={theme.icons.strokeWidth}
                              />
                            </Pressable>
                          </View>
                        </View>
                      </View>

                      {renderEditPanel(item)}
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        )}
      </GlassCard>

      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionHeaderTextCol}>
          <Text style={styles.sectionTitle}>Ingresos Fijos Mensuales</Text>
          <Text style={styles.sectionSubtitle}>
            Entradas fijas activas en {formatPeriodFull(period)}
          </Text>
        </View>
      </View>

      <GlassCard>
        {activeIncomes.length === 0 ? (
          <Text style={styles.emptyText}>
            No hay ingresos fijos registrados en este mes.
          </Text>
        ) : (
          <View style={styles.listStack}>
            {activeIncomes.map((item, idx) => {
              const isEditing = editingItemId === item.id;
              return (
                <View key={item.id}>
                  {idx > 0 ? <View style={styles.itemDivider} /> : null}
                  <View style={styles.itemRow}>
                    <Pressable
                      onPress={() => startEditingItem(item)}
                      style={styles.itemInfo}
                    >
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemMeta}>
                        {item.account_name || 'Cuenta Principal'} · INGRESO MENSUAL
                      </Text>
                    </Pressable>
                    <View style={styles.itemRight}>
                      <Text style={styles.itemAmount}>{formatCLP(item.amount)}</Text>
                      <View style={styles.rowActions}>
                        <Pressable
                          onPress={() => startEditingItem(item)}
                          style={[
                            styles.actionIconBtn,
                            isEditing && styles.actionIconBtnActive,
                          ]}
                        >
                          <Pencil
                            size={14}
                            color={
                              isEditing
                                ? theme.colors.voltText
                                : theme.colors.textSecondary
                            }
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => onDeleteRecurringItem(item.id)}
                          style={styles.actionIconBtn}
                        >
                          <Trash2
                            size={14}
                            color={theme.colors.textMuted}
                            strokeWidth={theme.icons.strokeWidth}
                          />
                        </Pressable>
                      </View>
                    </View>
                  </View>

                  {renderEditPanel(item)}
                </View>
              );
            })}
          </View>
        )}
      </GlassCard>

      {expiredOrFutureInMonth.length > 0 ? (
        <GlassCard style={styles.omittedCard}>
          <Text style={styles.omittedTitle}>
            REGLA DE VIGENCIA TEMPORAL · OMITIDOS EN{' '}
            {formatPeriodFull(period).toUpperCase()}
          </Text>
          <Text style={styles.omittedSubtitle}>
            Estos compromisos se excluyen automáticamente del cálculo de este mes porque su fecha límite ya venció, están pausados o aún no inician (puedes editarlos para cambiar su vigencia):
          </Text>
          <View style={styles.omittedList}>
            {expiredOrFutureInMonth.map((item) => {
              const isEditing = editingItemId === item.id;
              return (
                <View key={item.id}>
                  <View style={styles.omittedRow}>
                    <View style={styles.omittedTextCol}>
                      <Text style={styles.omittedItemName}>
                        {item.title} ({formatCLP(item.amount)})
                      </Text>
                      <Text style={styles.omittedItemDates}>
                        Vigencia: {formatPeriodShort(item.start_date)} →{' '}
                        {item.end_date
                          ? formatPeriodShort(item.end_date)
                          : 'Indefinido'}
                        {!item.is_active ? ' · PAUSADO' : ''}
                      </Text>
                    </View>
                    <View style={styles.rowActions}>
                      <Pressable
                        onPress={() => startEditingItem(item)}
                        style={[
                          styles.actionIconBtn,
                          isEditing && styles.actionIconBtnActive,
                        ]}
                      >
                        <Pencil
                          size={13}
                          color={
                            isEditing
                              ? theme.colors.voltText
                              : theme.colors.textSecondary
                          }
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => onDeleteRecurringItem(item.id)}
                        style={styles.actionIconBtn}
                      >
                        <Trash2
                          size={13}
                          color={theme.colors.textMuted}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      </Pressable>
                    </View>
                  </View>
                  {renderEditPanel(item)}
                </View>
              );
            })}
          </View>
        </GlassCard>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    width: '100%' as const,
    alignSelf: 'stretch' as const,
    gap: 18,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: 18,
  },
  sectionHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
    marginTop: theme.spacing.xs,
  },
  sectionHeaderTextCol: {
    flex: 1,
    minWidth: 150,
    maxWidth: '100%' as const,
  },
  sectionHeaderActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexShrink: 0,
    gap: theme.spacing.sm,
  },
  collapsedChecklistBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.md,
  },
  collapsedChecklistInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  collapsedChecklistTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    ...theme.typography.bodyBold,
  },
  collapsedChecklistSub: {
    color: theme.colors.textSecondary,
    fontSize: 12,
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
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.voltBg,
  },
  addPillButtonText: {
    color: theme.colors.voltText,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  postPaymentCard: {
    gap: theme.spacing.md,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.shell,
  },
  postPaymentCardComplete: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  postPaymentHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  postPaymentTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  postPaymentTitle: {
    color: theme.colors.textPrimary,
    ...theme.typography.eyebrow,
  },
  postPaymentTitleComplete: {
    color: theme.colors.success,
  },
  progressBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  progressBadgeComplete: {
    backgroundColor: theme.colors.successSoft,
    borderColor: theme.colors.successBorder,
  },
  progressBadgeText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  progressBadgeTextComplete: {
    color: theme.colors.success,
  },
  progressBarTrack: {
    height: 7,
    width: '100%' as const,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    overflow: 'hidden' as const,
  },
  progressBarFill: {
    height: '100%' as const,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accent,
  },
  progressBarFillComplete: {
    backgroundColor: theme.colors.success,
  },
  postPaymentGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
  },
  postPaymentMetric: {
    flex: 1,
    minWidth: 132,
    maxWidth: '100%' as const,
    paddingHorizontal: 14,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  postPaymentMetricHighlight: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  postPaymentMetricHighlightComplete: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  postPaymentMetricLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginBottom: 5,
  },
  postPaymentMetricVal: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    ...theme.typography.kpi,
  },
  postPaymentMetricSub: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    ...theme.typography.caption,
    marginTop: theme.spacing.xs,
  },
  postPaymentFooterRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  postPaymentFooterText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.body,
  },
  postPaymentFooterBold: {
    color: theme.colors.textPrimary,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  formCard: {
    gap: theme.spacing.lg,
  },
  formTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    ...theme.typography.cardTitle,
    marginBottom: theme.spacing.xs,
  },
  segmentRow: {
    flexDirection: 'row' as const,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    marginBottom: theme.spacing.xs,
  },
  segmentOption: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center' as const,
    borderRadius: theme.radius.sm,
  },
  segmentOptionActive: {
    backgroundColor: theme.colors.voltBg,
  },
  segmentOptionText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
  },
  segmentOptionTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  formSectionGroup: {
    gap: 10,
  },
  fieldSectionLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  chipsWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  categoryChipDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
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
    marginTop: theme.spacing.xs,
  },
  dateRow: {
    flexDirection: 'row' as const,
    gap: 14,
  },
  dateRowMobile: {
    flexDirection: 'column' as const,
    gap: theme.spacing.md,
  },
  submitButtonWrap: {
    marginTop: theme.spacing.sm,
  },
  dateCol: {
    flex: 1,
    width: '100%' as const,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.body,
    textAlign: 'center' as const,
    paddingVertical: theme.spacing.md,
  },
  listStack: {
    gap: 2,
  },
  itemDivider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: theme.spacing.md,
  },
  itemRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: theme.radius.xs,
    borderWidth: 1.5,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  checkboxChecked: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  itemInfo: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  itemTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  itemTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.bodySemiBold,
    flexShrink: 1,
  },
  itemTitlePaid: {
    color: theme.colors.textSecondary,
    textDecorationLine: 'line-through' as const,
  },
  validityBadge: {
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
  validityBadgeText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.bodySemiBold,
  },
  cardBrandPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  cardBrandPillText: {
    fontSize: 10,
    ...theme.typography.bodyBold,
  },
  cardPaymentStatusBadge: {
    marginTop: 2,
  },
  cardPaymentStatusText: {
    ...theme.typography.eyebrow,
  },
  cardStatusPaid: {
    color: theme.colors.success,
  },
  cardStatusPending: {
    color: theme.colors.textSecondary,
  },
  itemMetaRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  categoryMiniBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  categoryMiniDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
  },
  categoryMiniBadgeText: {
    fontSize: 9.5,
    ...theme.typography.bodyBold,
    letterSpacing: 0.5,
  },
  itemMeta: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
  },
  subItemsInline: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
    marginTop: theme.spacing.xs,
  },
  subItemChip: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  itemRight: {
    alignItems: 'flex-end' as const,
    gap: 6,
  },
  itemAmount: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.kpi,
  },
  itemAmountPaid: {
    color: theme.colors.textSecondary,
  },
  rowActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  actionIconBtn: {
    width: 28,
    height: 28,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  actionIconBtnActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  editPanel: {
    marginTop: theme.spacing.md,
    padding: theme.spacing.base,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.md,
  },
  editHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  editPanelTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.cardTitle,
  },
  closeEditBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  closeEditText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  subItemsNoticeBox: {
    padding: theme.spacing.md,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    gap: theme.spacing.xs,
  },
  subItemsNoticeLabel: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  subItemsNoticeSub: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
  },
  quickValidityRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  ghostPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  ghostPillInactive: {
    opacity: 0.6,
  },
  ghostPillText: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  editSubSection: {
    marginTop: theme.spacing.xs,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: 10,
  },
  editSubList: {
    gap: 6,
  },
  editSubRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
  },
  editSubName: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.body,
  },
  editSubRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  editSubAmount: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  iconActionBtn: {
    padding: theme.spacing.xs,
  },
  editActionsRow: {
    flexDirection: 'row' as const,
    gap: 10,
    marginTop: theme.spacing.xs,
  },
  omittedCard: {
    opacity: 0.92,
  },
  omittedTitle: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginBottom: theme.spacing.xs,
  },
  omittedSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.body,
    marginBottom: theme.spacing.md,
  },
  omittedList: {
    gap: theme.spacing.sm,
  },
  omittedRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingVertical: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  omittedTextCol: {
    flex: 1,
    gap: 2,
  },
  omittedItemName: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.body,
    textDecorationLine: 'line-through' as const,
  },
  omittedItemDates: {
    color: theme.colors.textMuted,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  cardBreakdownBox: {
    marginTop: 6,
    gap: theme.spacing.xs,
  },
  cardBreakdownDetailText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    ...theme.typography.bodyMedium,
  },
  cardChargesChipRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
    marginTop: 2,
  },
  cardChargeMiniChip: {
    backgroundColor: theme.colors.pillBg,
    borderColor: theme.colors.glassBorder,
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  cardChargeMiniChipText: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    ...theme.typography.bodyMedium,
  },
  cardAssignedSection: {
    marginTop: 18,
    paddingTop: theme.spacing.base,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  cardAssignedHeader: {
    marginBottom: theme.spacing.md,
  },
  cardAssignedHeaderTitle: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  cardAssignedHeaderSub: {
    fontSize: 11,
    color: theme.colors.textMuted,
    ...theme.typography.caption,
    marginTop: 2,
  },
  cardChargeIndicator: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  cardChargeIndicatorPaid: {
    backgroundColor: theme.colors.successSoft,
    borderColor: theme.colors.successBorder,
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
  installmentQuotaPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
  },
  installmentQuotaPillText: {
    color: theme.colors.accentLink,
    fontSize: 10,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  itemQuotaSubLabel: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.caption,
  },
});
