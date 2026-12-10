import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ArrowUp,
  Briefcase,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Compass,
  CreditCard,
  Edit3,
  Home,
  Laptop,
  PiggyBank,
  Plus,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Square,
  Trash2,
  TrendingUp,
  Wallet,
  Watch,
  X,
} from 'lucide-react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  AmbientHeroCard,
  FintechAddIcon,
  FintechCheckIcon,
  FintechGoalsIcon,
} from '@/components/ui/AmbientHeroCard';
import {
  AccordionToggle,
  triggerAccordionAnimation,
} from '@/components/ui/AccordionToggle';
import { GlassInput } from '@/components/ui/GlassInput';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { usePrivacy } from '@/context/PrivacyContext';
import { useResponsive } from '@/hooks/useResponsive';
import {
  Account,
  CreateFuturePurchaseInput,
  CreateRecurringItemInput,
  CreateVariableExpenseInput,
  FuturePurchase,
  FuturePurchaseCategory,
  FuturePurchasePaymentMode,
  FuturePurchasePriority,
  MonthlyPayment,
  RecurringItem,
  UpdateFuturePurchaseInput,
  VariableExpense,
} from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import {
  evaluateFuturePurchase,
  evaluateFuturePurchasesCart,
  formatPeriodFull,
  getDebtReleaseMilestones,
  PurchaseViabilityVerdict,
  shiftPeriod,
} from '@/lib/finance';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

interface FuturePurchasesSectionProps {
  period: string;
  accounts: Account[];
  recurringItems: RecurringItem[];
  variableExpenses: VariableExpense[];
  payments: MonthlyPayment[];
  futurePurchases: FuturePurchase[];
  overallHealthScore: number;
  onScrollToEdit?: (localY?: number) => void;
  onCreateFuturePurchase: (input: CreateFuturePurchaseInput) => Promise<void>;
  onUpdateFuturePurchase: (id: string, input: UpdateFuturePurchaseInput) => Promise<void>;
  onDeleteFuturePurchase: (id: string) => Promise<void>;
  onCreateVariableExpense: (input: CreateVariableExpenseInput) => Promise<void>;
  onCreateRecurringItem: (input: CreateRecurringItemInput) => Promise<void>;
}

interface CategoryCatalogItem {
  key: FuturePurchaseCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  defaultTitle: string;
  defaultAmount: string;
  defaultMode: FuturePurchasePaymentMode;
  defaultInstallments: number;
  expenseCategory: string;
  color: string;
}

const CATEGORIES_CATALOG: CategoryCatalogItem[] = [
  {
    key: 'ropa',
    label: 'Ropa & Calzado',
    shortLabel: 'Ropa / Calzado',
    emoji: '👕',
    defaultTitle: 'Zapatillas / Chaqueta',
    defaultAmount: '79990',
    defaultMode: 'one_time_cash',
    defaultInstallments: 3,
    expenseCategory: 'general',
    color: '#7C93B0',
  },
  {
    key: 'accesorios',
    label: 'Accesorios & Estilo',
    shortLabel: 'Accesorio',
    emoji: '⌚',
    defaultTitle: 'Reloj / Lentes / Mochila',
    defaultAmount: '64990',
    defaultMode: 'one_time_cash',
    defaultInstallments: 3,
    expenseCategory: 'general',
    color: '#9F88C4',
  },
  {
    key: 'tecnologia',
    label: 'Tecnología & Gadgets',
    shortLabel: 'Tecnología',
    emoji: '💻',
    defaultTitle: 'Audífonos / Monitor / Gadget',
    defaultAmount: '189990',
    defaultMode: 'installments',
    defaultInstallments: 6,
    expenseCategory: 'entretenimiento',
    color: '#3FB984',
  },
  {
    key: 'suscripcion',
    label: 'Suscripción / Membresía',
    shortLabel: 'Nueva Suscripción',
    emoji: '🔄',
    defaultTitle: 'ChatGPT Plus / Streaming / App',
    defaultAmount: '19990',
    defaultMode: 'recurring_subscription',
    defaultInstallments: 1,
    expenseCategory: 'suscripciones',
    color: '#FA6B6B',
  },
  {
    key: 'hogar',
    label: 'Hogar & Equipamiento',
    shortLabel: 'Hogar',
    emoji: '🏠',
    defaultTitle: 'Silla Ergonómica / Cafetera',
    defaultAmount: '149990',
    defaultMode: 'installments',
    defaultInstallments: 6,
    expenseCategory: 'general',
    color: '#D4A054',
  },
  {
    key: 'experiencias',
    label: 'Viajes & Experiencias',
    shortLabel: 'Viaje / Experiencia',
    emoji: '✈️',
    defaultTitle: 'Escapada Fin de Semana / Concierto',
    defaultAmount: '120000',
    defaultMode: 'one_time_cash',
    defaultInstallments: 3,
    expenseCategory: 'entretenimiento',
    color: '#C77D98',
  },
  {
    key: 'otros',
    label: 'Otros Proyectos',
    shortLabel: 'Otro Proyecto',
    emoji: '📦',
    defaultTitle: 'Equipamiento Deportivo / Regalo',
    defaultAmount: '55000',
    defaultMode: 'one_time_cash',
    defaultInstallments: 3,
    expenseCategory: 'general',
    color: '#949AA6',
  },
];

function getPriorityMeta(
  theme: AppTheme
): Record<
  FuturePurchasePriority,
  { label: string; shortLabel: string; color: string; bg: string; border: string }
> {
  return {
    high: {
      label: '🔴 Alta / Necesidad',
      shortLabel: 'Prioridad Alta',
      color: theme.colors.danger,
      bg: theme.colors.dangerSoft,
      border: theme.colors.dangerBorder,
    },
    medium: {
      label: '🟡 Media / Planificada',
      shortLabel: 'Planificada',
      color: theme.colors.warning,
      bg: theme.colors.warningSoft,
      border: theme.colors.warningBorder,
    },
    low: {
      label: 'Coral / Capricho',
      shortLabel: 'Capricho / Baja',
      color: theme.colors.accentLink,
      bg: theme.colors.accentSoft,
      border: theme.colors.accentBorder,
    },
  };
}

const INSTALLMENT_QUICK_OPTIONS = [3, 6, 12];

function getCategoryMeta(catKey: string): CategoryCatalogItem {
  return (
    CATEGORIES_CATALOG.find((c) => c.key === catKey) ||
    CATEGORIES_CATALOG[CATEGORIES_CATALOG.length - 1]
  );
}

function renderCategoryIcon(
  catKey: string,
  size = 15,
  color = '#F5F7FA',
  strokeWidth = 1.75
) {
  switch (catKey) {
    case 'ropa':
      return <Shirt size={size} color={color} strokeWidth={strokeWidth} />;
    case 'accesorios':
      return <Watch size={size} color={color} strokeWidth={strokeWidth} />;
    case 'tecnologia':
      return <Laptop size={size} color={color} strokeWidth={strokeWidth} />;
    case 'suscripcion':
      return <Repeat size={size} color={color} strokeWidth={strokeWidth} />;
    case 'hogar':
      return <Home size={size} color={color} strokeWidth={strokeWidth} />;
    case 'experiencias':
      return <Compass size={size} color={color} strokeWidth={strokeWidth} />;
    default:
      return <ShoppingBag size={size} color={color} strokeWidth={strokeWidth} />;
  }
}

function getVerdictTheme(verdict: PurchaseViabilityVerdict, theme: AppTheme) {
  switch (verdict) {
    case 'viable_today':
      return {
        color: theme.colors.success,
        bg: theme.colors.successSoft,
        border: theme.colors.successBorder,
        dot: '●',
      };
    case 'viable_planned':
      return {
        color: theme.colors.warning,
        bg: theme.colors.warningSoft,
        border: theme.colors.warningBorder,
        dot: '●',
      };
    case 'postpone':
    default:
      return {
        color: theme.colors.danger,
        bg: theme.colors.dangerSoft,
        border: theme.colors.dangerBorder,
        dot: '●',
      };
  }
}

export function FuturePurchasesSection({
  period,
  accounts,
  recurringItems,
  variableExpenses,
  payments,
  futurePurchases,
  overallHealthScore,
  onScrollToEdit,
  onCreateFuturePurchase,
  onUpdateFuturePurchase,
  onDeleteFuturePurchase,
  onCreateVariableExpense,
  onCreateRecurringItem,
}: FuturePurchasesSectionProps) {
  const { isDesktop } = useResponsive();
  const { theme, colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const priorityMetaMap = useMemo(() => getPriorityMeta(theme), [theme]);
  usePrivacy(); // Suscripción reactiva al modo privado global

  // Referencias y animaciones para desplazar y resaltar el módulo de edición
  const formCardRef = useRef<View>(null);
  const formCardYRef = useRef<number>(0);
  const editHighlightAnim = useRef(new Animated.Value(0)).current;
  const formEntranceAnim = useRef(new Animated.Value(1)).current;

  const triggerEditFocusAnimation = useCallback(() => {
    formEntranceAnim.setValue(0);
    editHighlightAnim.setValue(0);

    Animated.parallel([
      Animated.timing(formEntranceAnim, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.timing(editHighlightAnim, {
          toValue: 1,
          duration: 320,
          useNativeDriver: false,
        }),
        Animated.timing(editHighlightAnim, {
          toValue: 0.35,
          duration: 240,
          useNativeDriver: false,
        }),
        Animated.timing(editHighlightAnim, {
          toValue: 1,
          duration: 280,
          useNativeDriver: false,
        }),
        Animated.timing(editHighlightAnim, {
          toValue: 0,
          duration: 520,
          useNativeDriver: false,
        }),
      ]),
    ]).start();
  }, [editHighlightAnim, formEntranceAnim]);

  const scrollToEditForm = useCallback(() => {
    setTimeout(() => {
      if (Platform.OS === 'web') {
        const el = formCardRef.current as unknown as HTMLElement | null;
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({
            behavior: 'smooth',
            block: isDesktop ? 'center' : 'start',
          });
          return;
        }
      }
      onScrollToEdit?.(formCardYRef.current);
    }, 75);
  }, [isDesktop, onScrollToEdit]);

  // Estado del formulario de creación / edición
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<FuturePurchaseCategory>('tecnologia');
  const [paymentMode, setPaymentMode] =
    useState<FuturePurchasePaymentMode>('one_time_cash');
  const [installmentsCount, setInstallmentsCount] = useState<number>(6);
  const [priority, setPriority] = useState<FuturePurchasePriority>('medium');
  const [targetAccountId, setTargetAccountId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  // Filtros y Modo Carrito
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusView, setStatusView] = useState<'active' | 'purchased'>('active');
  const [selectedCartIds, setSelectedCartIds] = useState<Set<string>>(new Set());
  const [expandedProductIds, setExpandedProductIds] = useState<Set<string>>(
    () => new Set()
  );

  const toggleProductAccordion = (id: string) => {
    triggerAccordionAnimation();
    setExpandedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Simuladores en línea por tarjeta (override temporal sin guardar o con guardado rápido)
  const [cardSimOverrides, setCardSimOverrides] = useState<
    Record<string, { mode: FuturePurchasePaymentMode; installments: number }>
  >({});

  const checkingAccounts = useMemo(
    () => accounts.filter((a) => a.type === 'checking'),
    [accounts]
  );
  const creditCards = useMemo(
    () => accounts.filter((a) => a.type === 'credit_card'),
    [accounts]
  );

  // Evaluación base para métricas de cabecera
  const baselineEval = useMemo(
    () =>
      evaluateFuturePurchase(
        {
          id: 'baseline-probe',
          title: 'Referencia',
          category: 'otros',
          amount: 10000,
          payment_mode: 'one_time_cash',
          installments_count: 1,
          target_account_id: null,
          priority: 'medium',
        },
        { period, accounts, recurringItems, variableExpenses, payments }
      ),
    [period, accounts, recurringItems, variableExpenses, payments]
  );

  const milestones = useMemo(
    () => getDebtReleaseMilestones(recurringItems, period, 24),
    [recurringItems, period]
  );
  const nextMilestone = milestones[0] || null;

  const activeItems = useMemo(
    () => futurePurchases.filter((fp) => fp.status !== 'purchased'),
    [futurePurchases]
  );
  const purchasedItems = useMemo(
    () => futurePurchases.filter((fp) => fp.status === 'purchased'),
    [futurePurchases]
  );

  const filteredItems = useMemo(() => {
    const source = statusView === 'active' ? activeItems : purchasedItems;
    if (categoryFilter === 'all') return source;
    return source.filter((item) => item.category === categoryFilter);
  }, [statusView, activeItems, purchasedItems, categoryFilter]);

  // Ítems seleccionados en el Modo Carrito (si no hay ninguno marcado manualmente, permite simular los seleccionados)
  const selectedCartItems = useMemo(
    () => activeItems.filter((item) => selectedCartIds.has(item.id)),
    [activeItems, selectedCartIds]
  );

  const cartSimulation = useMemo(
    () =>
      evaluateFuturePurchasesCart(selectedCartItems, {
        period,
        accounts,
        recurringItems,
        variableExpenses,
        payments,
        currentHealthScore: overallHealthScore,
      }),
    [
      selectedCartItems,
      period,
      accounts,
      recurringItems,
      variableExpenses,
      payments,
      overallHealthScore,
    ]
  );

  const handleToggleCartItem = (id: string) => {
    setSelectedCartIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllCart = () => {
    if (selectedCartIds.size === activeItems.length) {
      setSelectedCartIds(new Set());
    } else {
      setSelectedCartIds(new Set(activeItems.map((i) => i.id)));
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setAmountStr('');
    setCategory('tecnologia');
    setPaymentMode('one_time_cash');
    setInstallmentsCount(6);
    setPriority('medium');
    setTargetAccountId(null);
    setNotes('');
    setFormError('');
  };

  const handleApplyQuickTemplate = (tpl: CategoryCatalogItem) => {
    setShowForm(true);
    setEditingId(null);
    setCategory(tpl.key);
    setTitle(tpl.defaultTitle);
    setAmountStr(tpl.defaultAmount);
    setPaymentMode(tpl.defaultMode);
    setInstallmentsCount(tpl.defaultInstallments);
    setPriority(tpl.key === 'suscripcion' ? 'low' : 'medium');
    if (tpl.defaultMode === 'installments' && creditCards[0]) {
      setTargetAccountId(creditCards[0].id);
    } else if (checkingAccounts[0]) {
      setTargetAccountId(checkingAccounts[0].id);
    }
  };

  const handleStartEdit = (item: FuturePurchase) => {
    setEditingId(item.id);
    setTitle(item.title);
    setAmountStr(String(item.amount));
    setCategory((item.category as FuturePurchaseCategory) || 'tecnologia');
    setPaymentMode(item.payment_mode);
    setInstallmentsCount(item.installments_count || 3);
    setPriority(item.priority || 'medium');
    setTargetAccountId(item.target_account_id);
    setNotes(item.notes || '');
    setShowForm(true);
    triggerEditFocusAnimation();
    scrollToEditForm();
  };

  const handleSaveForm = async () => {
    const cleanTitle = title.trim();
    const numericAmount = Math.round(
      Number(amountStr.replace(/[^0-9]/g, '')) || 0
    );
    if (!cleanTitle || numericAmount <= 0) {
      setFormError('Ingresa un nombre válido y un monto mayor a $0.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const effectiveMode: FuturePurchasePaymentMode =
        category === 'suscripcion' ? 'recurring_subscription' : paymentMode;
      const payload: CreateFuturePurchaseInput = {
        title: cleanTitle,
        category,
        amount: numericAmount,
        payment_mode: effectiveMode,
        installments_count:
          effectiveMode === 'installments' ? installmentsCount : 1,
        target_account_id: targetAccountId,
        priority,
        notes: notes.trim() || null,
      };

      if (editingId) {
        await onUpdateFuturePurchase(editingId, payload);
      } else {
        await onCreateFuturePurchase(payload);
      }
      resetForm();
      setShowForm(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar en el servidor. Inténtalo nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeedSampleWishlist = async () => {
    setSubmitting(true);
    try {
      const defaultCardId = creditCards[0]?.id || checkingAccounts[0]?.id || null;
      const defaultCheckingId = checkingAccounts[0]?.id || null;

      await onCreateFuturePurchase({
        title: 'Zapatillas Running / Urbano',
        category: 'ropa',
        amount: 84990,
        payment_mode: 'one_time_cash',
        installments_count: 1,
        target_account_id: defaultCheckingId,
        priority: 'high',
        notes: 'Reemplazo calzado diario',
      });

      await onCreateFuturePurchase({
        title: 'Monitor UltraWide 34" / Audífonos Pro',
        category: 'tecnologia',
        amount: 249990,
        payment_mode: 'installments',
        installments_count: 6,
        target_account_id: defaultCardId,
        priority: 'medium',
        notes: 'Ideal comprar en cuotas sin interés o cuando termine crédito',
      });

      await onCreateFuturePurchase({
        title: 'Suscripción IA Pro / Streaming Extra',
        category: 'suscripcion',
        amount: 19990,
        payment_mode: 'recurring_subscription',
        installments_count: 1,
        target_account_id: defaultCardId,
        priority: 'low',
        notes: 'Evaluar costo anualizado antes de activar',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Flujo de Conversión en 1 Toque ("Marcar como Comprado", Sección 4 del Plan)
  const handleMarkAsPurchased = async (
    item: FuturePurchase,
    effectiveMode: FuturePurchasePaymentMode,
    effectiveInstallments: number
  ) => {
    setConvertingId(item.id);
    try {
      const catMeta = getCategoryMeta(item.category);
      const defaultChecking = checkingAccounts[0];
      const defaultCard = creditCards[0] || defaultChecking;

      if (
        effectiveMode === 'recurring_subscription' ||
        item.category === 'suscripcion'
      ) {
        const targetAccId =
          item.target_account_id || defaultCard?.id || defaultChecking?.id;
        if (targetAccId) {
          await onCreateRecurringItem({
            account_id: targetAccId,
            title: item.title,
            amount: item.amount,
            type: 'expense',
            category: 'suscripciones',
            start_date: period,
            is_active: true,
          });
        }
      } else if (effectiveMode === 'installments') {
        const n = Math.max(1, effectiveInstallments || item.installments_count || 3);
        const monthlyQuota = Math.max(1, Math.round(item.amount / n));
        const endDate = shiftPeriod(period, n - 1);
        const targetCardId =
          creditCards.find((c) => c.id === item.target_account_id)?.id ||
          defaultCard?.id ||
          defaultChecking?.id;

        if (targetCardId) {
          await onCreateRecurringItem({
            account_id: targetCardId,
            title: item.title,
            amount: monthlyQuota,
            type: 'expense',
            category: catMeta.expenseCategory,
            start_date: period,
            end_date: endDate,
            installments_count: n,
            total_purchase_amount: item.amount,
            is_active: true,
          });
        }
      } else {
        // Pago único al contado -> Gasto Variable del mes
        const targetCheckingId =
          checkingAccounts.find((c) => c.id === item.target_account_id)?.id ||
          defaultChecking?.id ||
          null;
        await onCreateVariableExpense({
          title: item.title,
          amount: item.amount,
          category: catMeta.expenseCategory,
          period,
          date: `${period}-${String(new Date().getDate()).padStart(2, '0')}`,
          account_id: targetCheckingId,
          notes: `Convertido desde Compras Futuras (${catMeta.label})`,
        });
      }

      await onUpdateFuturePurchase(item.id, {
        status: 'purchased',
        payment_mode: effectiveMode,
        installments_count: effectiveInstallments,
      });

      setSelectedCartIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    } finally {
      setConvertingId(null);
    }
  };

  return (
    <View style={styles.sectionStack}>
      {/* HERO AMBIENTAL: CAPACIDAD DE COMPRA Y VIABILIDAD DE METAS */}
      <AmbientHeroCard
        capsuleLabel={`Compras Futuras · ${formatPeriodFull(period)}`}
        capsuleIcon={
          <ShoppingBag
            size={13}
            color="#F5F7FA"
            strokeWidth={theme.icons.strokeWidth}
          />
        }
        flameCount={activeItems.length}
        ringPercent={overallHealthScore}
        ringAlert={overallHealthScore < 50}
        eyebrowLabel="Capacidad de compra al contado hoy"
        badgeText={`Safe ${formatCLP(baselineEval.cashPath.currentSafePerDay)}/día`}
        badgeArrow={baselineEval.cashPath.safeAvailableToday > 0 ? '↑' : '↓'}
        badgeNegative={baselineEval.cashPath.safeAvailableToday <= 0}
        heroValue={formatCLP(baselineEval.cashPath.safeAvailableToday)}
        subtitle={
          nextMilestone
            ? `Próximo impulso +${formatCLP(nextMilestone.releasedMonthlyAmount)}/mes desde ${nextMilestone.releaseLabel}`
            : `${activeItems.length} meta(s) en evaluación · ${purchasedItems.length} comprada(s)`
        }
        actions={[
          {
            id: 'new-purchase',
            label: 'Nueva',
            icon: <FintechAddIcon active={showForm && !editingId} />,
            onPress: () => {
              resetForm();
              setShowForm((prev) => !prev);
            },
            active: showForm && !editingId,
          },
          {
            id: 'view-active',
            label: 'Metas',
            icon: <FintechGoalsIcon active={statusView === 'active'} />,
            onPress: () => setStatusView('active'),
            active: statusView === 'active',
          },
          {
            id: 'view-purchased',
            label: 'Logradas',
            icon: <FintechCheckIcon active={statusView === 'purchased'} />,
            onPress: () => setStatusView('purchased'),
            active: statusView === 'purchased',
          },
        ]}
      />

      {/* CABECERA EJECUTIVA DE CAPACIDAD DE COMPRA (3 Tarjetas Bento) */}
      <View style={[styles.kpiGrid, isDesktop && styles.kpiGridDesktop]}>
        {/* Tarjeta 1: Presupuesto Seguro para Compras Hoy */}
        <View style={[styles.kpiCard, styles.bentoKpiCard]}>
          <View style={styles.kpiHeaderRow}>
            <View style={[styles.kpiIconBadge, styles.kpiIconSuccess]}>
              <Wallet
                size={16}
                color={colors.success}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <Text style={styles.kpiEyebrow}>CAPACIDAD AL CONTADO HOY</Text>
          </View>
          <Text style={[styles.kpiMainValue, { color: colors.success }]}>
            {formatCLP(baselineEval.cashPath.safeAvailableToday)}
          </Text>
          <Text style={styles.kpiSubText}>
            Protegiendo tus gastos fijos y un colchón saludable de $8.000/día (
            actual: {formatCLP(baselineEval.cashPath.currentSafePerDay)}/día).
          </Text>
        </View>

        {/* Tarjeta 2: Próximo Impulso de Liquidez (Smart Debt-Release) */}
        <View style={[styles.kpiCard, styles.bentoKpiCardElevated]}>
          <View style={styles.kpiHeaderRow}>
            <View style={[styles.kpiIconBadge, styles.kpiIconCoral]}>
              <Calendar
                size={16}
                color={colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <Text style={styles.kpiEyebrow}>PRÓXIMO IMPULSO DE LIQUIDEZ</Text>
          </View>
          {nextMilestone ? (
            <>
              <Text style={[styles.kpiMainValue, { color: colors.accentLink }]}>
                +{formatCLP(nextMilestone.releasedMonthlyAmount)}/mes
              </Text>
              <Text style={styles.kpiSubText} numberOfLines={2}>
                Desde {nextMilestone.releaseLabel} (termina{' '}
                {nextMilestone.itemTitles.slice(0, 2).join(', ')} en{' '}
                {nextMilestone.endLabel}).
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.kpiMainValue}>Estable</Text>
              <Text style={styles.kpiSubText}>
                Sin créditos o cuotas con fecha de término próxima registrada en{' '}
                {formatPeriodFull(period)}.
              </Text>
            </>
          )}
        </View>

        {/* Tarjeta 3: Simulador de Carrito Activo */}
        <View style={[styles.kpiCard, styles.bentoKpiCard]}>
          <View style={styles.kpiHeaderRow}>
            <View style={[styles.kpiIconBadge, styles.kpiIconAmber]}>
              <ShoppingCart
                size={16}
                color={colors.warning}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <Text style={styles.kpiEyebrow}>
              SIMULADOR CARRITO ({cartSimulation.selectedCount} SELECC.)
            </Text>
          </View>
          {cartSimulation.selectedCount > 0 ? (
            <>
              <Text style={[styles.kpiMainValue, { color: colors.warning }]}>
                {formatCLP(cartSimulation.immediateCashOutflow)}{' '}
                {cartSimulation.additionalMonthlyOutflow > 0
                  ? `+ ${formatCLP(cartSimulation.additionalMonthlyOutflow)}/m`
                  : ''}
              </Text>
              <Text style={styles.kpiSubText}>
                Safe-to-Spend quedaría en{' '}
                {formatCLP(cartSimulation.projectedSafePerDay)}/día · Score:{' '}
                {cartSimulation.projectedHealthScore}/100.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.kpiMainValue}>
                {formatCLP(
                  activeItems.reduce((sum, i) => sum + (i.amount || 0), 0)
                )}
              </Text>
              <Text style={styles.kpiSubText}>
                Total en {activeItems.length}{' '}
                {activeItems.length === 1 ? 'deseo activo' : 'deseos activos'}.
                Marca ítems abajo para simular tu carrito.
              </Text>
            </>
          )}
        </View>
      </View>

      {/* BARRA DE PLANTILLAS RÁPIDAS 1-TOQUE + BOTÓN NUEVA COMPRA */}
      <Animated.View
        ref={formCardRef}
        onLayout={(e) => {
          formCardYRef.current = e.nativeEvent.layout.y;
        }}
        style={[
          styles.animatedFormCardWrapper,
          {
            borderColor: editHighlightAnim.interpolate({
              inputRange: [0, 1],
              outputRange: ['rgba(250, 107, 107, 0)', colors.accent],
            }),
          },
        ]}
      >
      <GlassCard>
        <View style={styles.catalogHeaderRow}>
          <View style={styles.catalogTitleCol}>
            <Text style={styles.sectionEyebrow}>
              PLANIFICADOR INTELIGENTE DE DESEOS Y SUSCRIPCIONES
            </Text>
            <Text style={styles.sectionTitle}>
              Catálogo Rápido de Simulación (1 Toque)
            </Text>
          </View>

          <View style={styles.catalogHeaderActions}>
            {activeItems.length > 0 ? (
              <Pressable
                onPress={handleSelectAllCart}
                style={({ pressed }) => [
                  styles.secondaryActionPill,
                  pressed && styles.pressed,
                ]}
              >
                <ShoppingCart
                  size={13}
                  color={colors.textPrimary}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text style={styles.secondaryActionPillText}>
                  {selectedCartIds.size === activeItems.length
                    ? 'Limpiar Carrito'
                    : 'Simular Todo'}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => {
                if (showForm) {
                  resetForm();
                  setShowForm(false);
                } else {
                  resetForm();
                  setShowForm(true);
                }
              }}
              style={({ pressed }) => [
                styles.primaryActionPill,
                pressed && styles.pressed,
              ]}
            >
              {showForm ? (
                <>
                  <X
                    size={14}
                    color={colors.voltText}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.primaryActionPillText}>Cerrar</Text>
                </>
              ) : (
                <>
                  <Plus
                    size={14}
                    color={colors.voltText}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.primaryActionPillText}>
                    Nueva Futura Compra
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickTemplatesRow}
        >
          {CATEGORIES_CATALOG.map((tpl) => (
            <Pressable
              key={tpl.key}
              onPress={() => handleApplyQuickTemplate(tpl)}
              style={({ pressed }) => [
                styles.quickTemplateChip,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.quickTemplateEmoji}>{tpl.emoji}</Text>
              <Text style={styles.quickTemplateText}>{tpl.shortLabel}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* FORMULARIO DESPLEGABLE DE REGISTRO / EDICIÓN */}
        {showForm ? (
          <Animated.View
            style={[
              styles.formContainer,
              {
                opacity: formEntranceAnim,
                transform: [
                  {
                    translateY: formEntranceAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-10, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.formHeading}>
              {editingId
                ? 'Editar Proyecto de Compra / Suscripción'
                : 'Registrar Nueva Compra o Suscripción en Evaluación'}
            </Text>

            <View style={[styles.formGrid, isDesktop && styles.formGridDesktop]}>
              <View style={styles.formFieldFlex2}>
                <GlassInput
                  label="Nombre del Producto, Prenda o Suscripción"
                  placeholder="Ej: Zapatillas Nike, Monitor LG, ChatGPT Plus..."
                  value={title}
                  onChangeText={setTitle}
                />
              </View>
              <View style={styles.formFieldFlex1}>
                <GlassInput
                  label={
                    paymentMode === 'recurring_subscription' ||
                    category === 'suscripcion'
                      ? 'Costo Mensual (CLP)'
                      : 'Precio Total (CLP)'
                  }
                  placeholder="Ej: 89990"
                  keyboardType="numeric"
                  value={amountStr}
                  onChangeText={setAmountStr}
                />
              </View>
            </View>

            {/* Selector de Categoría */}
            <View style={styles.selectorGroup}>
              <Text style={styles.selectorLabel}>CATEGORÍA</Text>
              <View style={styles.chipsWrap}>
                {CATEGORIES_CATALOG.map((cat) => {
                  const active = category === cat.key;
                  return (
                    <Pressable
                      key={cat.key}
                      onPress={() => {
                        setCategory(cat.key);
                        if (cat.key === 'suscripcion') {
                          setPaymentMode('recurring_subscription');
                        } else if (paymentMode === 'recurring_subscription') {
                          setPaymentMode('one_time_cash');
                        }
                      }}
                      style={[
                        styles.optionChip,
                        active && {
                          borderColor: cat.color,
                          backgroundColor: colors.pillHover,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          active && { color: colors.textPrimary },
                        ]}
                      >
                        {cat.emoji} {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Selector de Modalidad de Pago y Prioridad */}
            <View style={[styles.formGrid, isDesktop && styles.formGridDesktop]}>
              <View style={styles.formFieldFlex1}>
                <Text style={styles.selectorLabel}>MODALIDAD DE PAGO A SIMULAR</Text>
                <View style={styles.chipsWrap}>
                  <Pressable
                    onPress={() => setPaymentMode('one_time_cash')}
                    style={[
                      styles.optionChip,
                      paymentMode === 'one_time_cash' && styles.optionChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        paymentMode === 'one_time_cash' &&
                          styles.optionChipTextActive,
                      ]}
                    >
                      💵 Contado / Débito
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setPaymentMode('installments')}
                    style={[
                      styles.optionChip,
                      paymentMode === 'installments' && styles.optionChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        paymentMode === 'installments' &&
                          styles.optionChipTextActive,
                      ]}
                    >
                      💳 Tarjeta en Cuotas
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setPaymentMode('recurring_subscription')}
                    style={[
                      styles.optionChip,
                      paymentMode === 'recurring_subscription' &&
                        styles.optionChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        paymentMode === 'recurring_subscription' &&
                          styles.optionChipTextActive,
                      ]}
                    >
                      🔄 Suscripción Mensual
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.formFieldFlex1}>
                <Text style={styles.selectorLabel}>NIVEL DE PRIORIDAD</Text>
                <View style={styles.chipsWrap}>
                  {(['high', 'medium', 'low'] as FuturePurchasePriority[]).map(
                    (prioKey) => {
                      const pMeta = priorityMetaMap[prioKey];
                      const active = priority === prioKey;
                      return (
                        <Pressable
                          key={prioKey}
                          onPress={() => setPriority(prioKey)}
                          style={[
                            styles.optionChip,
                            active && {
                              backgroundColor: pMeta.bg,
                              borderColor: pMeta.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.optionChipText,
                              active && [
                                theme.typography.bodySemiBold,
                                { color: pMeta.color },
                              ],
                            ]}
                          >
                            {pMeta.label}
                          </Text>
                        </Pressable>
                      );
                    }
                  )}
                </View>
              </View>
            </View>

            {/* Si es en cuotas: selector de número de cuotas y tarjeta */}
            {paymentMode === 'installments' ? (
              <View style={[styles.formGrid, isDesktop && styles.formGridDesktop]}>
                <View style={styles.formFieldFlex1}>
                  <Text style={styles.selectorLabel}>NÚMERO DE CUOTAS SIN INTERÉS</Text>
                  <View style={styles.chipsWrap}>
                    {[1, 3, 6, 12, 18, 24].map((n) => (
                      <Pressable
                        key={n}
                        onPress={() => setInstallmentsCount(n)}
                        style={[
                          styles.optionChip,
                          installmentsCount === n && styles.optionChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionChipText,
                            installmentsCount === n &&
                              styles.optionChipTextActive,
                          ]}
                        >
                          {n} {n === 1 ? 'cuota' : 'cuotas'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {creditCards.length > 0 ? (
                  <View style={styles.formFieldFlex1}>
                    <Text style={styles.selectorLabel}>TARJETA PREFERIDA</Text>
                    <View style={styles.chipsWrap}>
                      {creditCards.map((card) => (
                        <Pressable
                          key={card.id}
                          onPress={() => setTargetAccountId(card.id)}
                          style={[
                            styles.optionChip,
                            targetAccountId === card.id && styles.optionChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.optionChipText,
                              targetAccountId === card.id &&
                                styles.optionChipTextActive,
                            ]}
                          >
                            💳 {card.name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            <GlassInput
              label="Notas / Link o Motivo (Opcional)"
              placeholder="Ej: Esperar CyberDay o fin del crédito vehicular en diciembre"
              value={notes}
              onChangeText={setNotes}
            />

            {formError ? (
              <Text style={styles.formErrorText}>{formError}</Text>
            ) : null}

            <View style={styles.formFooterRow}>
              <TeslaButton
                title="Cancelar"
                variant="secondary"
                onPress={() => {
                  resetForm();
                  setShowForm(false);
                }}
              />
              <TeslaButton
                title={editingId ? 'Guardar Cambios' : 'Agregar y Evaluar Viabilidad'}
                onPress={handleSaveForm}
                loading={submitting}
              />
            </View>
          </Animated.View>
        ) : null}
      </GlassCard>
      </Animated.View>

      {/* BARRA ACTIVA DEL MODO CARRITO (Cuando hay >= 1 ítems seleccionados) */}
      {selectedCartItems.length > 0 ? (
        <GlassCard style={styles.cartBannerCard}>
          <View style={styles.cartBannerContent}>
            <View style={styles.cartBannerTopRow}>
            <View style={styles.cartBannerTitleCol}>
              <View style={styles.cartBadgeRow}>
                <ShoppingCart
                  size={15}
                  color={colors.warning}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text style={styles.cartEyebrow}>
                  SIMULACIÓN COMBINADA MULTI-ÍTEM ({cartSimulation.selectedCount}{' '}
                  SELECCIONADOS)
                </Text>
              </View>
              <Text style={styles.cartHeadline}>
                {cartSimulation.cartVerdictLabel}
              </Text>
            </View>

            <Pressable
              onPress={() => setSelectedCartIds(new Set())}
              style={styles.clearCartBtn}
            >
              <Text style={styles.clearCartBtnText}>Limpiar Selección</Text>
            </Pressable>
          </View>

          <View style={styles.cartMetricsRow}>
            <View style={styles.cartMetricBox}>
              <Text style={styles.cartMetricLabel}>IMPACTO AL CONTADO HOY</Text>
              <Text style={styles.cartMetricValue}>
                {formatCLP(cartSimulation.immediateCashOutflow)}
              </Text>
            </View>
            <View style={styles.cartMetricBox}>
              <Text style={styles.cartMetricLabel}>NUEVO CARGO MENSUAL</Text>
              <Text style={styles.cartMetricValue}>
                +{formatCLP(cartSimulation.additionalMonthlyOutflow)}/mes
              </Text>
            </View>
            <View style={styles.cartMetricBox}>
              <Text style={styles.cartMetricLabel}>FLUJO LIBRE RESULTANTE</Text>
              <Text
                style={[
                  styles.cartMetricValue,
                  {
                    color:
                      cartSimulation.projectedFreeCashFlow >= 0
                        ? colors.success
                        : colors.danger,
                  },
                ]}
              >
                {formatCLP(cartSimulation.projectedFreeCashFlow)}
              </Text>
            </View>
            <View style={styles.cartMetricBox}>
              <Text style={styles.cartMetricLabel}>SAFE-TO-SPEND DIARIO</Text>
              <Text
                style={[
                  styles.cartMetricValue,
                  {
                    color:
                      cartSimulation.projectedSafePerDay >= 8000
                        ? colors.success
                        : colors.warning,
                  },
                ]}
              >
                {formatCLP(cartSimulation.projectedSafePerDay)}/día
              </Text>
            </View>
            <View style={styles.cartMetricBox}>
              <Text style={styles.cartMetricLabel}>SCORE SALUD ESTIMADO</Text>
              <Text style={styles.cartMetricValue}>
                {cartSimulation.currentHealthScore} →{' '}
                {cartSimulation.projectedHealthScore}/100
              </Text>
            </View>
          </View>
          </View>
        </GlassCard>
      ) : null}

      {/* FILTROS POR CATEGORÍA Y ESTADO */}
      <View style={styles.filtersBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsScroll}
        >
          <Pressable
            onPress={() => setCategoryFilter('all')}
            style={[
              styles.filterPill,
              categoryFilter === 'all' && styles.filterPillActive,
            ]}
          >
            <Text
              style={[
                styles.filterPillText,
                categoryFilter === 'all' && styles.filterPillTextActive,
              ]}
            >
              Todos ({statusView === 'active' ? activeItems.length : purchasedItems.length})
            </Text>
          </Pressable>

          {CATEGORIES_CATALOG.map((cat) => {
            const count = (
              statusView === 'active' ? activeItems : purchasedItems
            ).filter((i) => i.category === cat.key).length;
            if (count === 0 && categoryFilter !== cat.key) return null;
            return (
              <Pressable
                key={cat.key}
                onPress={() => setCategoryFilter(cat.key)}
                style={[
                  styles.filterPill,
                  categoryFilter === cat.key && styles.filterPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    categoryFilter === cat.key && styles.filterPillTextActive,
                  ]}
                >
                  {cat.emoji} {cat.shortLabel} ({count})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.statusToggleGroup}>
          <Pressable
            onPress={() => setStatusView('active')}
            style={[
              styles.statusTabBtn,
              statusView === 'active' && styles.statusTabBtnActive,
            ]}
          >
            <Text
              style={[
                styles.statusTabText,
                statusView === 'active' && styles.statusTabTextActive,
              ]}
            >
              En Evaluación ({activeItems.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setStatusView('purchased')}
            style={[
              styles.statusTabBtn,
              statusView === 'purchased' && styles.statusTabBtnActive,
            ]}
          >
            <Text
              style={[
                styles.statusTabText,
                statusView === 'purchased' && styles.statusTabTextActive,
              ]}
            >
              Comprados ({purchasedItems.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {/* ESTADO VACÍO CON CARGADOR 1-CLIC DE EJEMPLOS */}
      {filteredItems.length === 0 ? (
        <GlassCard style={styles.emptyCard}>
          <View style={styles.emptyCardContent}>
          <Sparkles
            size={26}
            color={colors.accent}
            strokeWidth={theme.icons.strokeWidth}
          />
          <Text style={styles.emptyTitle}>
            {statusView === 'active'
              ? 'Tu Simulador de Futuras Compras está listo'
              : 'Aún no has marcado deseos como comprados'}
          </Text>
          <Text style={styles.emptyDesc}>
            {statusView === 'active'
              ? 'Agrega ropa, tecnología, accesorios o nuevas suscripciones para evaluar al instante si puedes comprarlos hoy al contado, en cuotas sin interés o aprovechar el mes en que vencen tus créditos actuales.'
              : 'Cuando adquieras un ítem en evaluación y pulses "Lo Compré", se convertirá automáticamente en gasto real de tu mes o cuota de tarjeta.'}
          </Text>
          {statusView === 'active' ? (
            <View style={styles.emptyActionsRow}>
              <TeslaButton
                title="Cargar 3 Ejemplos de Simulación"
                variant="secondary"
                onPress={handleSeedSampleWishlist}
                loading={submitting}
              />
              <TeslaButton
                title="+ Registrar Mi Primera Compra"
                onPress={() => setShowForm(true)}
              />
            </View>
          ) : null}
          </View>
        </GlassCard>
      ) : null}

      {/* LISTA DE TARJETAS INTELIGENTES POR ÍTEM (FuturePurchaseCard) */}
      <View style={styles.cardsStack}>
        {filteredItems.map((item) => {
          const catMeta = getCategoryMeta(item.category);
          const prioMeta =
            priorityMetaMap[item.priority as FuturePurchasePriority] ||
            priorityMetaMap.medium;
          const override = cardSimOverrides[item.id];
          const effectiveMode = override?.mode ?? item.payment_mode;
          const effectiveInstallments =
            override?.installments ??
            (item.installments_count > 1 ? item.installments_count : 6);

          const evaluation = evaluateFuturePurchase(
            item,
            { period, accounts, recurringItems, variableExpenses, payments },
            effectiveInstallments,
            effectiveMode
          );

          const vTheme = getVerdictTheme(evaluation.verdict, theme);
          const isSelectedInCart = selectedCartIds.has(item.id);
          const isPurchased = item.status === 'purchased';
          const isExpanded = expandedProductIds.has(item.id);

          return (
            <GlassCard
              key={item.id}
              style={[
                styles.purchaseCard,
                isSelectedInCart && styles.purchaseCardSelected,
              ]}
            >
              <View style={styles.purchaseCardContent}>
              {/* Fila Superior: Checkbox Carrito + Categoría + Prioridad + Semáforo + Acordeón */}
              <View style={styles.cardTopRow}>
                <View style={styles.cardTopLeft}>
                  {!isPurchased ? (
                    <Pressable
                      onPress={() => handleToggleCartItem(item.id)}
                      style={styles.cartCheckBtn}
                      hitSlop={8}
                    >
                      {isSelectedInCart ? (
                        <CheckSquare
                          size={18}
                          color={colors.warning}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      ) : (
                        <Square
                          size={18}
                          color={colors.textSecondary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      )}
                    </Pressable>
                  ) : (
                    <CheckCircle2
                      size={18}
                      color={colors.success}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  )}

                  <View
                    style={[
                      styles.categoryBadge,
                      { borderColor: `${catMeta.color}55` },
                    ]}
                  >
                    {renderCategoryIcon(
                      item.category,
                      13,
                      catMeta.color,
                      theme.icons.strokeWidth
                    )}
                    <Text
                      style={[styles.categoryBadgeText, { color: catMeta.color }]}
                    >
                      {catMeta.label}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.priorityBadge,
                      {
                        backgroundColor: prioMeta.bg,
                        borderColor: prioMeta.border,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.priorityBadgeText, { color: prioMeta.color }]}
                    >
                      {prioMeta.shortLabel}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardTopRight}>
                  {/* Semáforo de Viabilidad */}
                  <View
                    style={[
                      styles.verdictPill,
                      {
                        backgroundColor: vTheme.bg,
                        borderColor: vTheme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.verdictPillText, { color: vTheme.color }]}>
                      {vTheme.dot} {evaluation.verdictBadge}
                    </Text>
                  </View>

                  <AccordionToggle
                    expanded={isExpanded}
                    onPress={() => toggleProductAccordion(item.id)}
                    accessibilityLabel={`Desplegar detalles de ${item.title}`}
                  />
                </View>
              </View>

              {/* Título y Precio Principal (tocar también despliega el acordeón) */}
              <Pressable
                onPress={() => toggleProductAccordion(item.id)}
                style={({ pressed }) => [
                  styles.cardMainRow,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.cardTitleCol}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  {item.notes ? (
                    <Text
                      style={styles.itemNotes}
                      numberOfLines={isExpanded ? undefined : 1}
                    >
                      {item.notes}
                    </Text>
                  ) : null}
                  {editingId === item.id && showForm && !isExpanded ? (
                    <View style={styles.editingInlineHint}>
                      <ArrowUp
                        size={11}
                        color={colors.accentLink}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.editingIndicatorText}>
                        Editando arriba
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.cardPriceCol}>
                  <Text style={styles.itemPrice}>
                    {formatCLP(item.amount)}
                    {evaluation.antiImpulse.isSubscription ? '/mes' : ''}
                  </Text>
                  {effectiveMode === 'installments' &&
                  !evaluation.antiImpulse.isSubscription ? (
                    <Text style={styles.itemPriceSub}>
                      {effectiveInstallments} cuotas de{' '}
                      {formatCLP(evaluation.installmentsPath.monthlyInstallment)}/mes
                    </Text>
                  ) : evaluation.antiImpulse.isSubscription ? (
                    <Text style={styles.itemPriceSub}>
                      {formatCLP(evaluation.antiImpulse.annualizedSubscriptionCost)}
                      /año ·{' '}
                      {formatCLP(evaluation.antiImpulse.threeYearSubscriptionCost)} en
                      3 años
                    </Text>
                  ) : (
                    <Text style={styles.itemPriceSub}>Pago único al contado</Text>
                  )}
                </View>
              </Pressable>

              {isExpanded ? (
                <View style={styles.purchaseCardExpandedBody}>

              {/* Dictamen Explicativo del Motor */}
              <View
                style={[
                  styles.verdictExplanationBox,
                  {
                    borderColor: vTheme.border,
                    backgroundColor: vTheme.bg,
                  },
                ]}
              >
                <Text
                  style={[styles.verdictHeadlineText, { color: vTheme.color }]}
                >
                  {evaluation.verdictHeadline}
                </Text>
                <Text style={styles.verdictExplanationText}>
                  {evaluation.verdictExplanation}
                </Text>
              </View>

              {/* Selector Interactivo Rápido en la Tarjeta: Contado vs 3 / 6 / 12 Cuotas */}
              {!isPurchased && !evaluation.antiImpulse.isSubscription ? (
                <View style={styles.inlineSimulatorBar}>
                  <Text style={styles.inlineSimLabel}>SIMULAR MODALIDAD:</Text>
                  <View style={styles.inlineSimPills}>
                    <Pressable
                      onPress={() =>
                        setCardSimOverrides((prev) => ({
                          ...prev,
                          [item.id]: {
                            mode: 'one_time_cash',
                            installments: effectiveInstallments,
                          },
                        }))
                      }
                      style={[
                        styles.simModePill,
                        effectiveMode === 'one_time_cash' &&
                          styles.simModePillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.simModePillText,
                          effectiveMode === 'one_time_cash' &&
                            styles.simModePillTextActive,
                        ]}
                      >
                        Contado
                      </Text>
                    </Pressable>

                    {INSTALLMENT_QUICK_OPTIONS.map((n) => {
                      const isThisQuota =
                        effectiveMode === 'installments' &&
                        effectiveInstallments === n;
                      return (
                        <Pressable
                          key={n}
                          onPress={() =>
                            setCardSimOverrides((prev) => ({
                              ...prev,
                              [item.id]: {
                                mode: 'installments',
                                installments: n,
                              },
                            }))
                          }
                          style={[
                            styles.simModePill,
                            isThisQuota && styles.simModePillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.simModePillText,
                              isThisQuota && styles.simModePillTextActive,
                            ]}
                          >
                            {n} Cuotas
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Cruce con Liberación de Deudas Mes a Mes (Smart Debt-Release Matching) */}
              {evaluation.debtReleaseMatch.hasUpcomingRelease &&
              evaluation.debtReleaseMatch.recommendationText ? (
                <View style={styles.debtReleaseBanner}>
                  <View style={styles.debtReleaseHeader}>
                    <Sparkles
                      size={14}
                      color={colors.accentLink}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <Text style={styles.debtReleaseTitle}>
                      VENTANA ÓPTIMA DETECTADA ·{' '}
                      {evaluation.debtReleaseMatch.optimalPurchaseLabel?.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.debtReleaseText}>
                    {evaluation.debtReleaseMatch.recommendationText}
                  </Text>
                </View>
              ) : null}

              {/* Comparador Inteligente de 3 Caminos: Contado vs Cuotas vs Ahorro Previo */}
              {!evaluation.antiImpulse.isSubscription ? (() => {
                const isCashRecommended =
                  evaluation.cashPath.isViableToday &&
                  (effectiveMode === 'one_time_cash' ||
                    !evaluation.installmentsPath.isViableInInstallments);
                const isInstallmentsRecommended =
                  !isCashRecommended &&
                  evaluation.installmentsPath.isViableInInstallments;
                const isSavingsRecommended =
                  !isCashRecommended && !isInstallmentsRecommended;

                return (
                <View
                  style={[
                    styles.pathsComparatorGrid,
                    isDesktop && styles.pathsComparatorGridDesktop,
                  ]}
                >
                  {/* Camino A: Al Contado Hoy */}
                  <View
                    style={[
                      styles.pathBox,
                      isCashRecommended
                        ? styles.pathBoxRecommendedSuccess
                        : styles.pathBoxSecondary,
                    ]}
                  >
                    <View style={styles.pathHeader}>
                      <Wallet
                        size={13}
                        color={colors.success}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.pathTitle}>CAMINO A · CONTADO HOY</Text>
                    </View>
                    <Text style={styles.pathMainMetric}>
                      {formatCLP(evaluation.cashPath.resultingSafePerDay)}/día
                    </Text>
                    <Text style={styles.pathSubDesc}>
                      Nuevo Safe-to-Spend diario por los{' '}
                      {evaluation.cashPath.remainingDaysInMonth} días restantes del
                      mes.
                    </Text>
                  </View>

                  {/* Camino B: Tarjeta en N Cuotas */}
                  <View
                    style={[
                      styles.pathBox,
                      isInstallmentsRecommended
                        ? styles.pathBoxRecommendedCoral
                        : styles.pathBoxSecondary,
                    ]}
                  >
                    <View style={styles.pathHeader}>
                      <CreditCard
                        size={13}
                        color={colors.accentLink}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.pathTitle}>
                        CAMINO B · {evaluation.installmentsPath.installmentsCount}{' '}
                        CUOTAS (0%)
                      </Text>
                    </View>
                    <Text style={styles.pathMainMetric}>
                      {formatCLP(evaluation.installmentsPath.monthlyInstallment)}/mes
                    </Text>
                    <Text style={styles.pathSubDesc}>
                      {evaluation.installmentsPath.cardName} queda en{' '}
                      {evaluation.installmentsPath.resultingUsagePercent}% de cupo.{' '}
                      {evaluation.installmentsPath.billingAdvice}
                    </Text>
                  </View>

                  {/* Camino C: Meta de Ahorro Previo */}
                  <View
                    style={[
                      styles.pathBox,
                      isSavingsRecommended
                        ? styles.pathBoxRecommendedAmber
                        : styles.pathBoxSecondary,
                    ]}
                  >
                    <View style={styles.pathHeader}>
                      <PiggyBank
                        size={13}
                        color={colors.warning}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.pathTitle}>
                        CAMINO C · AHORRO PREVIO
                      </Text>
                    </View>
                    <Text style={styles.pathMainMetric}>
                      {evaluation.savingsGoalPath.monthsRequired}{' '}
                      {evaluation.savingsGoalPath.monthsRequired === 1
                        ? 'mes'
                        : 'meses'}{' '}
                      ({evaluation.savingsGoalPath.estimatedReadyLabel})
                    </Text>
                    <Text style={styles.pathSubDesc}>
                      Apartando {formatCLP(evaluation.savingsGoalPath.monthlySavingQuota)}
                      /mes (10% de tu superávit) sin tocar tu liquidez operativa.
                    </Text>
                  </View>
                </View>
                );
              })() : null}

              {/* Indicadores Anti-Impulso: Horas de Trabajo y Costo de Oportunidad */}
              <View style={styles.antiImpulseBar}>
                <View style={styles.antiImpulseChip}>
                  <Briefcase
                    size={12}
                    color={colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.antiImpulseText}>
                    Esfuerzo laboral:{' '}
                    <Text style={styles.antiImpulseStrong}>
                      {evaluation.antiImpulse.workHoursRequired} hrs de tu trabajo
                    </Text>{' '}
                    (~{evaluation.antiImpulse.workDaysRequired} días laborales)
                  </Text>
                </View>

                <View style={styles.antiImpulseChip}>
                  <TrendingUp
                    size={12}
                    color={colors.success}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.antiImpulseText}>
                    Costo oportunidad (1 año en{' '}
                    {evaluation.antiImpulse.bestSavingsAccountName} al{' '}
                    {evaluation.antiImpulse.bestAnnualRatePercent}%):{' '}
                    <Text style={styles.antiImpulseStrongSuccess}>
                      {formatCLP(evaluation.antiImpulse.opportunityCost1YearTotal)}
                    </Text>{' '}
                    (+{formatCLP(evaluation.antiImpulse.opportunityCost1YearInterest)}{' '}
                    interés)
                  </Text>
                </View>
              </View>

              {/* Acciones Inferiores: Conversión en 1 Toque ("Lo Compré"), Editar, Eliminar */}
              <View style={styles.cardFooterRow}>
                {!isPurchased ? (
                  <Pressable
                    onPress={() =>
                      handleMarkAsPurchased(
                        item,
                        effectiveMode,
                        effectiveInstallments
                      )
                    }
                    disabled={convertingId === item.id}
                    style={({ pressed }) => [
                      styles.markPurchasedBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <CheckCircle2
                      size={15}
                      color={colors.accentText}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <Text style={styles.markPurchasedBtnText}>
                      {convertingId === item.id
                        ? 'Registrando...'
                        : effectiveMode === 'installments'
                        ? `Lo Compré (${effectiveInstallments} Cuotas)`
                        : effectiveMode === 'recurring_subscription'
                        ? 'Ya me Suscribí · Agregar a Fijos'
                        : 'Lo Compré al Contado · Registrar Gasto'}
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.purchasedDoneBadge}>
                    <CheckCircle2
                      size={14}
                      color={colors.success}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <Text style={styles.purchasedDoneText}>
                      Adquirido e integrado en tus finanzas
                    </Text>
                  </View>
                )}

                <View style={styles.cardIconActions}>
                  <Pressable
                    onPress={() => {
                      if (editingId === item.id && showForm) {
                        triggerEditFocusAnimation();
                        scrollToEditForm();
                      } else {
                        handleStartEdit(item);
                      }
                    }}
                    style={[
                      styles.iconBtn,
                      editingId === item.id && showForm && styles.iconBtnEditing,
                    ]}
                    hitSlop={8}
                    accessibilityLabel={`Editar ${item.title}`}
                  >
                    <Edit3
                      size={15}
                      strokeWidth={theme.icons.strokeWidth}
                      color={
                        editingId === item.id && showForm
                          ? colors.accentLink
                          : colors.textSecondary
                      }
                    />
                  </Pressable>
                  {editingId === item.id && showForm ? (
                    <Pressable
                      onPress={() => {
                        triggerEditFocusAnimation();
                        scrollToEditForm();
                      }}
                      style={({ pressed }) => [
                        styles.editingIndicatorPill,
                        pressed && styles.pressed,
                      ]}
                    >
                      <ArrowUp
                        size={11}
                        color={colors.accentLink}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.editingIndicatorText}>
                        Editando arriba
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => onDeleteFuturePurchase(item.id)}
                    style={styles.iconBtn}
                    hitSlop={8}
                  >
                    <Trash2
                      size={15}
                      color={colors.danger}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  </Pressable>
                </View>
              </View>
                </View>
              ) : null}
              </View>
            </GlassCard>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  sectionStack: {
    gap: 16,
  },
  kpiGrid: {
    gap: 14,
  },
  kpiGridDesktop: {
    flexDirection: 'row' as const,
  },
  kpiCard: {
    flex: 1,
    gap: 6,
  },
  bentoKpiCard: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    paddingHorizontal: 18,
    paddingVertical: 16,
    ...theme.shadows.card,
  },
  bentoKpiCardElevated: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.cardElevated,
    paddingHorizontal: 18,
    paddingVertical: 16,
    ...theme.shadows.card,
  },
  kpiHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  kpiIconBadge: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    borderRadius: theme.icons.badgeRadius,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
  },
  kpiIconSuccess: {
    backgroundColor: theme.colors.successSoft,
    borderColor: theme.colors.successBorder,
  },
  kpiIconCoral: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentBorder,
  },
  kpiIconAmber: {
    backgroundColor: theme.colors.warningSoft,
    borderColor: theme.colors.warningBorder,
  },
  kpiEyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.textSecondary,
    flexShrink: 1,
  },
  kpiMainValue: {
    ...theme.typography.kpi,
    color: theme.colors.textPrimary,
    fontSize: 22,
  },
  kpiSubText: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
    lineHeight: 16,
  },
  catalogHeaderRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 12,
    marginBottom: 12,
  },
  catalogTitleCol: {
    gap: 2,
    flexShrink: 1,
  },
  sectionEyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.accentLink,
  },
  sectionTitle: {
    ...theme.typography.cardTitle,
    color: theme.colors.textPrimary,
    fontSize: 17,
  },
  catalogHeaderActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    flexWrap: 'wrap' as const,
  },
  primaryActionPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.voltBg,
  },
  primaryActionPillText: {
    ...theme.typography.bodySemiBold,
    color: theme.colors.voltText,
    fontSize: 12,
  },
  secondaryActionPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  secondaryActionPillText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.textPrimary,
    fontSize: 12,
  },
  quickTemplatesRow: {
    flexDirection: 'row' as const,
    gap: 8,
    paddingVertical: 4,
  },
  quickTemplateChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  quickTemplateEmoji: {
    fontSize: 13,
  },
  quickTemplateText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.textPrimary,
    fontSize: 12,
  },
  formContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: 14,
  },
  formHeading: {
    ...theme.typography.cardTitle,
    color: theme.colors.textPrimary,
    fontSize: 15,
  },
  formGrid: {
    gap: 12,
  },
  formGridDesktop: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
  },
  formFieldFlex2: {
    flex: 2,
    minWidth: 0,
  },
  formFieldFlex1: {
    flex: 1,
    minWidth: 0,
  },
  selectorGroup: {
    gap: 6,
  },
  selectorLabel: {
    ...theme.typography.eyebrow,
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  chipsWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  optionChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  optionChipActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  optionChipText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  optionChipTextActive: {
    ...theme.typography.bodySemiBold,
    color: theme.colors.voltText,
    fontSize: 12,
  },
  formFooterRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'flex-end' as const,
    gap: 10,
    marginTop: 4,
  },
  cartBannerCard: {
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningSoft,
  },
  cartBannerContent: {
    width: '100%' as const,
    gap: 12,
  },
  cartBannerTopRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  cartBannerTitleCol: {
    gap: 2,
  },
  cartBadgeRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  cartEyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.warning,
  },
  cartHeadline: {
    ...theme.typography.cardTitle,
    color: theme.colors.textPrimary,
    fontSize: 15,
  },
  clearCartBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  clearCartBtnText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.textSecondary,
    fontSize: 11,
  },
  cartMetricsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  cartMetricBox: {
    flex: 1,
    minWidth: 132,
    maxWidth: '100%' as const,
    padding: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.cardMuted,
    gap: 3,
  },
  cartMetricLabel: {
    ...theme.typography.eyebrow,
    color: theme.colors.textSecondary,
    fontSize: 9.5,
  },
  cartMetricValue: {
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
    color: theme.colors.textPrimary,
    fontSize: 14,
  },
  filtersBar: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  filterPillsScroll: {
    flexDirection: 'row' as const,
    gap: 6,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
  },
  filterPillActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  filterPillText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  filterPillTextActive: {
    ...theme.typography.bodySemiBold,
    color: theme.colors.voltText,
    fontSize: 12,
  },
  statusToggleGroup: {
    flexDirection: 'row' as const,
    padding: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
  },
  statusTabBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
  },
  statusTabBtnActive: {
    backgroundColor: theme.colors.pillHover,
  },
  statusTabText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.textSecondary,
    fontSize: 11.5,
  },
  statusTabTextActive: {
    ...theme.typography.bodySemiBold,
    color: theme.colors.textPrimary,
    fontSize: 11.5,
  },
  emptyCard: {
    paddingVertical: 14,
  },
  emptyCardContent: {
    width: '100%' as const,
    alignItems: 'center' as const,
    paddingVertical: 18,
    gap: 10,
  },
  emptyTitle: {
    ...theme.typography.cardTitle,
    color: theme.colors.textPrimary,
    fontSize: 16,
    textAlign: 'center' as const,
  },
  emptyDesc: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center' as const,
    maxWidth: 540,
  },
  emptyActionsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'center' as const,
    gap: 10,
    marginTop: 8,
  },
  cardsStack: {
    gap: 12,
  },
  purchaseCard: {},
  purchaseCardContent: {
    width: '100%' as const,
    gap: 12,
  },
  purchaseCardExpandedBody: {
    width: '100%' as const,
    gap: 12,
  },
  purchaseCardSelected: {
    borderColor: theme.colors.warningBorder,
  },
  cardTopRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  cardTopLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    flexShrink: 1,
  },
  cardTopRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  editingInlineHint: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    marginTop: 2,
  },
  cartCheckBtn: {
    padding: 2,
  },
  categoryBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    backgroundColor: theme.colors.pillBg,
  },
  categoryBadgeText: {
    ...theme.typography.bodySemiBold,
    fontSize: 11,
  },
  priorityBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  priorityBadgeText: {
    ...theme.typography.bodySemiBold,
    fontSize: 10.5,
  },
  verdictPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  verdictPillText: {
    ...theme.typography.eyebrow,
    fontSize: 10.5,
    letterSpacing: 0.4,
  },
  cardMainRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    flexWrap: 'wrap' as const,
    gap: 12,
  },
  cardTitleCol: {
    flex: 1,
    minWidth: 150,
    maxWidth: '100%' as const,
    gap: 3,
  },
  itemTitle: {
    ...theme.typography.cardTitle,
    color: theme.colors.textPrimary,
    fontSize: 18,
    flexShrink: 1,
  },
  itemNotes: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  cardPriceCol: {
    alignItems: 'flex-end' as const,
  },
  itemPrice: {
    ...theme.typography.kpi,
    color: theme.colors.textPrimary,
    fontSize: 22,
  },
  itemPriceSub: {
    ...theme.typography.caption,
    ...theme.typography.tabular,
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    marginTop: 2,
  },
  verdictExplanationBox: {
    padding: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    gap: 3,
  },
  verdictHeadlineText: {
    ...theme.typography.bodySemiBold,
    fontSize: 13,
  },
  verdictExplanationText: {
    ...theme.typography.body,
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  inlineSimulatorBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceTonal,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  inlineSimLabel: {
    ...theme.typography.eyebrow,
    color: theme.colors.textSecondary,
    letterSpacing: 0.9,
  },
  inlineSimPills: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  simModePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  simModePillActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  simModePillText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.textSecondary,
    fontSize: 11,
  },
  simModePillTextActive: {
    ...theme.typography.bodySemiBold,
    color: theme.colors.voltText,
    fontSize: 11,
  },
  debtReleaseBanner: {
    padding: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
    gap: 4,
  },
  debtReleaseHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  debtReleaseTitle: {
    ...theme.typography.eyebrow,
    color: theme.colors.accentLink,
    letterSpacing: 0.9,
  },
  debtReleaseText: {
    ...theme.typography.body,
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  pathsComparatorGrid: {
    gap: 8,
  },
  pathsComparatorGridDesktop: {
    flexDirection: 'row' as const,
  },
  pathBox: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.cardMuted,
    gap: 4,
  },
  pathBoxRecommendedSuccess: {
    borderWidth: 1.5,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  pathBoxRecommendedCoral: {
    borderWidth: 1.5,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  pathBoxRecommendedAmber: {
    borderWidth: 1.5,
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningSoft,
  },
  pathBoxSecondary: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    opacity: 0.88,
  },
  pathHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  pathTitle: {
    ...theme.typography.eyebrow,
    color: theme.colors.textSecondary,
    fontSize: 9.5,
    letterSpacing: 0.8,
    flexShrink: 1,
  },
  pathMainMetric: {
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
    color: theme.colors.textPrimary,
    fontSize: 15,
  },
  pathSubDesc: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    flexShrink: 1,
  },
  antiImpulseBar: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingTop: 4,
  },
  antiImpulseChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  antiImpulseText: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
    fontSize: 11,
    flexShrink: 1,
  },
  antiImpulseStrong: {
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
    color: theme.colors.textPrimary,
    fontSize: 11,
  },
  antiImpulseStrongSuccess: {
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
    color: theme.colors.success,
    fontSize: 11,
  },
  cardFooterRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  markPurchasedBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accent,
  },
  markPurchasedBtnText: {
    ...theme.typography.bodySemiBold,
    color: theme.colors.accentText,
    fontSize: 12,
  },
  purchasedDoneBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  purchasedDoneText: {
    ...theme.typography.bodySemiBold,
    color: theme.colors.success,
    fontSize: 12,
  },
  cardIconActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  iconBtn: {
    padding: 7,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  iconBtnEditing: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  editingIndicatorPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  editingIndicatorText: {
    ...theme.typography.bodySemiBold,
    color: theme.colors.accentLink,
    fontSize: 10.5,
  },
  animatedFormCardWrapper: {
    borderRadius: theme.radius.lg,
    borderWidth: 1.5,
  },
  formErrorText: {
    ...theme.typography.bodyMedium,
    color: theme.colors.danger,
    fontSize: 12.5,
  },
  pressed: {
    opacity: 0.82,
  },
});
