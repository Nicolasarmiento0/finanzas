import {
  Account,
  CreateAccountInput,
  FuturePurchase,
  MonthlyPayment,
  RecurringItem,
  VariableExpense,
} from './api';
import { formatCLP } from './currency';

const MONTH_NAMES_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MONTH_NAMES_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

/**
 * Obtiene el periodo actual en formato YYYY-MM
 */
export function getCurrentPeriod(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Devuelve una fecha YYYY-MM-DD por defecto coherente con el periodo seleccionado
 * (hoy en hora local si es el mes vigente, o el primer día del mes si es pasado/futuro).
 */
export function getDefaultDateForPeriod(period: string): string {
  const targetYM = toYearMonth(period) || getCurrentPeriod();
  const now = new Date();
  if (targetYM === getCurrentPeriod()) {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return `${targetYM}-01`;
}

/**
 * Normaliza una fecha ISO (YYYY-MM-DD o YYYY-MM) a formato YYYY-MM
 */
export function toYearMonth(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  return null;
}

/**
 * Desplaza un periodo YYYY-MM en N meses hacia adelante o atrás
 */
export function shiftPeriod(period: string, deltaMonths: number): string {
  const [y, m] = period.split('-').map(Number);
  if (!y || !m) return getCurrentPeriod();
  const totalMonths = y * 12 + (m - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

/**
 * Calcula la cantidad de meses entre dos periodos YYYY-MM
 */
export function diffPeriodsInMonths(fromPeriod: string, toPeriod: string): number {
  const [y1, m1] = fromPeriod.split('-').map(Number);
  const [y2, m2] = toPeriod.split('-').map(Number);
  if (!y1 || !m1 || !y2 || !m2) return 12;
  return Math.max(1, (y2 - y1) * 12 + (m2 - m1));
}

export type SharedExpenseCategoryIcon =
  | 'Utensils'
  | 'Coffee'
  | 'Tag'
  | 'Sparkles'
  | 'HandCoins'
  | 'Receipt';

export interface SharedExpenseCategory {
  id: string;
  label: string;
  color: string;
  iconName: SharedExpenseCategoryIcon;
}

/**
 * Catálogo unificado de categorías para Gastos Variables del Mes y Gastos en Tarjetas de Crédito
 */
export const SHARED_EXPENSE_CATEGORIES: SharedExpenseCategory[] = [
  { id: 'alimentacion', label: 'Almuerzo / Comida', iconName: 'Utensils', color: '#3FB984' },
  { id: 'bebidas', label: 'Bebida / Café', iconName: 'Coffee', color: '#D4A054' },
  { id: 'transporte', label: 'Transporte / Uber', iconName: 'Tag', color: '#5DA0A8' },
  { id: 'entretenimiento', label: 'Ocio / Salidas', iconName: 'Sparkles', color: '#C77D98' },
  { id: 'prestamo', label: 'Préstamo / Deuda', iconName: 'HandCoins', color: '#FA6B6B' },
  { id: 'general', label: 'Compras / Varios', iconName: 'Receipt', color: '#8C93A0' },
];

export const SHARED_EXPENSE_CATEGORY_IDS = new Set(
  SHARED_EXPENSE_CATEGORIES.map((c) => c.id)
);

/**
 * Etiquetas legibles para categorías de gastos (unificadas + compatibilidad retroactiva)
 */
export const CATEGORY_LABELS: Record<string, string> = {
  alimentacion: 'Almuerzo / Comida',
  bebidas: 'Bebida / Café',
  transporte: 'Transporte / Uber',
  entretenimiento: 'Ocio / Salidas',
  prestamo: 'Préstamo / Deuda',
  general: 'Compras / Varios',
  educacion: 'Educación & Cursos',
  vivienda: 'Vivienda & Arriendo',
  salud: 'Salud & Seguros',
  suscripciones: 'Suscripciones & Apps',
  tecnologia: 'Tecnología',
  servicios: 'Servicios Básicos',
  fijo: 'Gastos Fijos Generales',
};

/**
 * Paleta semántica fija "Titanium & Coral Editorial" alineada al sistema visual
 * Titanium Monochrome + Coral Red
 */
export const CATEGORY_COLORS: Record<string, string> = {
  alimentacion: '#3FB984',    // Esmeralda Salvia (token success)
  bebidas: '#D4A054',         // Oro Champaña (token warning)
  transporte: '#5DA0A8',      // Teal Pizarra
  entretenimiento: '#C77D98', // Rosa Polvoriento
  prestamo: '#FA6B6B',        // Rojo Coral (acento marca)
  general: '#8C93A0',         // Titanio Neutro
  educacion: '#7C93B0',       // Azul Acero Titanio
  vivienda: '#D97A64',        // Terracota Coral
  salud: '#CF6A7E',           // Frambuesa Mate
  suscripciones: '#9F88C4',   // Lavanda Ahumada
  tecnologia: '#7A8EC2',      // Índigo Acero
  servicios: '#6B8E9B',       // Azul Petróleo Suave
  fijo: '#8FA1B3',            // Plata Azulada
};

export const FALLBACK_CATEGORY_PALETTE = [
  '#FA6B6B',
  '#7C93B0',
  '#3FB984',
  '#D4A054',
  '#9F88C4',
  '#5DA0A8',
  '#D97A64',
  '#C77D98',
  '#7A8EC2',
  '#6B8E9B',
  '#CF6A7E',
  '#8FA1B3',
  '#8C93A0',
];

export function getCategoryLabel(categoryKey: string): string {
  const clean = (categoryKey || 'general').trim().toLowerCase();
  if (CATEGORY_LABELS[clean]) return CATEGORY_LABELS[clean];
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function getCategoryColor(categoryKey: string, fallbackIdx = 0): string {
  const clean = (categoryKey || '').trim().toLowerCase();
  if (CATEGORY_COLORS[clean]) {
    return CATEGORY_COLORS[clean];
  }
  if (clean.includes('educ') || clean.includes('colegio') || clean.includes('univers')) return CATEGORY_COLORS.educacion;
  if (clean.includes('viv') || clean.includes('arriend') || clean.includes('depa')) return CATEGORY_COLORS.vivienda;
  if (clean.includes('bebid') || clean.includes('cafe') || clean.includes('café') || clean.includes('jugo')) return CATEGORY_COLORS.bebidas;
  if (clean.includes('transp') || clean.includes('auto') || clean.includes('vehic') || clean.includes('bencina') || clean.includes('tag') || clean.includes('uber')) return CATEGORY_COLORS.transporte;
  if (clean.includes('alim') || clean.includes('super') || clean.includes('comida') || clean.includes('almuerz')) return CATEGORY_COLORS.alimentacion;
  if (clean.includes('salud') || clean.includes('medic') || clean.includes('segur') || clean.includes('isapre') || clean.includes('fonasa')) return CATEGORY_COLORS.salud;
  if (clean.includes('suscrip') || clean.includes('app') || clean.includes('stream') || clean.includes('spotify') || clean.includes('netflix') || clean.includes('apple')) return CATEGORY_COLORS.suscripciones;
  if (clean.includes('prest') || clean.includes('cred') || clean.includes('cuota') || clean.includes('deuda')) return CATEGORY_COLORS.prestamo;
  if (clean.includes('serv') || clean.includes('luz') || clean.includes('agua') || clean.includes('gas') || clean.includes('inter')) return CATEGORY_COLORS.servicios;
  if (clean.includes('entret') || clean.includes('ocio') || clean.includes('cine') || clean.includes('juego')) return CATEGORY_COLORS.entretenimiento;
  if (clean.includes('fijo')) return CATEGORY_COLORS.fijo;

  return FALLBACK_CATEGORY_PALETTE[fallbackIdx % FALLBACK_CATEGORY_PALETTE.length];
}

/**
 * Formatea un periodo YYYY-MM como "Noviembre 2026"
 */
export function formatPeriodFull(period: string): string {
  const ym = toYearMonth(period);
  if (!ym) return period;
  const [y, m] = ym.split('-').map(Number);
  const monthName = MONTH_NAMES_FULL[(m || 1) - 1] || '';
  return `${monthName} ${y}`;
}

/**
 * Formatea un periodo YYYY-MM como "Abr 2027"
 */
export function formatPeriodShort(period: string | null | undefined): string {
  const ym = toYearMonth(period);
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  const monthName = MONTH_NAMES_SHORT[(m || 1) - 1] || '';
  return `${monthName} ${y}`;
}

/**
 * Tarea 2.1: Regla de vigencia temporal.
 * Determina si un gasto o ingreso recurrente está vigente en el mes `period` (YYYY-MM).
 * Si tiene `end_date` (ej. "2027-04" o "2026-12-31"), se omite automáticamente en meses posteriores.
 */
export function isItemActiveInMonth(item: RecurringItem, period: string): boolean {
  if (!item.is_active) return false;

  const targetYM = toYearMonth(period);
  if (!targetYM) return true;

  const startYM = toYearMonth(item.start_date);
  if (startYM && targetYM < startYM) {
    return false;
  }

  const endYM = toYearMonth(item.end_date);
  if (endYM && targetYM > endYM) {
    return false;
  }

  return true;
}

export interface InstallmentSchedule {
  totalInstallments: number;
  installmentAmount: number;
  totalPurchaseAmount: number;
  startPeriod: string;
  endPeriod: string;
  periods: string[];
}

export interface InstallmentProgress {
  isInstallment: boolean;
  totalInstallments: number;
  currentInstallmentNumber: number | null;
  installmentAmount: number;
  totalPurchaseAmount: number;
  paidInstallmentsCount: number;
  remainingInstallmentsCount: number;
  committedAmount: number;
  recoveredAmount: number;
  isPaidInCurrentPeriod: boolean;
  startPeriod: string;
  endPeriod: string;
}

export interface InstallmentCommittedSummary {
  hasInstallments: boolean;
  committedTotal: number;
  recoveredTotal: number;
  originalTotal: number;
  paidInstallmentsCount: number;
  totalInstallmentsCount: number;
}

function getMonthDifference(fromPeriod: string, toPeriod: string): number {
  const [y1, m1] = fromPeriod.split('-').map(Number);
  const [y2, m2] = toPeriod.split('-').map(Number);
  if (!y1 || !m1 || !y2 || !m2) return 0;
  return (y2 - y1) * 12 + (m2 - m1);
}

/**
 * Obtiene el calendario de cuotas de una compra en cuotas.
 * Soporta metadatos explícitos (`installments_count` / `total_purchase_amount`) y también
 * compras heredadas en tarjetas con `"N cuotas"` en el título.
 * Un cargo recurrente con `end_date` finito pero sin metadatos de cuotas se mantiene como
 * cobro mensual íntegro (nunca se divide su monto entre la cantidad de meses).
 */
export function getInstallmentSchedule(
  item: RecurringItem,
  options?: { isCreditCard?: boolean }
): InstallmentSchedule | null {
  const hasExplicitCount =
    typeof item.installments_count === 'number' && item.installments_count >= 1;
  const hasExplicitTotal =
    typeof item.total_purchase_amount === 'number' && item.total_purchase_amount > 0;

  const startPeriod = toYearMonth(item.start_date) || getCurrentPeriod();
  const endYM = toYearMonth(item.end_date);

  let inferredFromTitle: number | null = null;
  if (
    options?.isCreditCard === true &&
    !hasExplicitCount &&
    !hasExplicitTotal &&
    item.title
  ) {
    const match = item.title.match(/(?:\(|^|\s)(\d+)\s*cuotas?(?:\)|$|\s)/i);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 60) {
        inferredFromTitle = n;
      }
    }
  }

  if (!hasExplicitCount && !hasExplicitTotal && !inferredFromTitle) {
    return null;
  }

  const totalInstallments = hasExplicitCount
    ? Math.max(1, Math.round(item.installments_count!))
    : inferredFromTitle
    ? inferredFromTitle
    : endYM
    ? Math.max(1, getMonthDifference(startPeriod, endYM) + 1)
    : 1;
  const endPeriod = shiftPeriod(startPeriod, totalInstallments - 1);
  const rawAmount = Math.max(0, Math.round(item.amount || 0));

  let totalPurchaseAmount = 0;
  let installmentAmount = 0;

  if (hasExplicitTotal) {
    totalPurchaseAmount = Math.round(item.total_purchase_amount!);
    if (totalInstallments === 1) {
      installmentAmount = rawAmount > 0 ? rawAmount : totalPurchaseAmount;
      totalPurchaseAmount = installmentAmount;
    } else if (rawAmount > 0 && rawAmount < totalPurchaseAmount) {
      installmentAmount = rawAmount;
    } else {
      installmentAmount = Math.round(totalPurchaseAmount / totalInstallments);
    }
  } else if (hasExplicitCount) {
    installmentAmount = rawAmount;
    totalPurchaseAmount = rawAmount * totalInstallments;
  } else {
    totalPurchaseAmount = rawAmount;
    installmentAmount = Math.round(totalPurchaseAmount / totalInstallments);
  }

  const periods: string[] = [];
  for (let i = 0; i < totalInstallments; i++) {
    periods.push(shiftPeriod(startPeriod, i));
  }

  return {
    totalInstallments,
    installmentAmount,
    totalPurchaseAmount,
    startPeriod,
    endPeriod,
    periods,
  };
}

/**
 * Devuelve el monto mensual efectivo de un ítem recurrente:
 * si es una compra en cuotas (explícita o legacy en tarjeta), devuelve el valor de la cuota mensual (`installmentAmount`);
 * de lo contrario, devuelve `item.amount`.
 */
export function getEffectiveRecurringMonthlyAmount(
  item: RecurringItem,
  options?: { isCreditCard?: boolean }
): number {
  const schedule = getInstallmentSchedule(item, {
    isCreditCard: options?.isCreditCard,
  });
  return schedule
    ? schedule.installmentAmount
    : Math.max(0, Math.round(item.amount || 0));
}

/**
 * Calcula el progreso de cuotas, capital pendiente en cupo y cupo recuperado para un ítem en `period`.
 */
export function getInstallmentProgress(
  item: RecurringItem,
  period: string,
  payments?: MonthlyPayment[],
  cardId?: string,
  options?: { isCreditCard?: boolean }
): InstallmentProgress | null {
  const schedule = getInstallmentSchedule(item, {
    isCreditCard: options?.isCreditCard ?? Boolean(cardId),
  });
  if (!schedule) return null;

  const targetYM = toYearMonth(period) || getCurrentPeriod();
  const targetCardId = cardId || item.account_id;

  const paidPeriods = new Set<string>();
  if (payments && payments.length > 0) {
    for (const p of payments) {
      if (!p.is_paid) continue;
      const pYM = toYearMonth(p.period);
      if (!pYM) continue;
      if (
        (p.target_type === 'credit_card' && p.target_id === targetCardId) ||
        (p.target_type === 'recurring_item' && p.target_id === item.id)
      ) {
        paidPeriods.add(pYM);
      }
    }
  }

  if (targetYM < schedule.startPeriod) {
    return {
      isInstallment: true,
      totalInstallments: schedule.totalInstallments,
      currentInstallmentNumber: null,
      installmentAmount: schedule.installmentAmount,
      totalPurchaseAmount: schedule.totalPurchaseAmount,
      paidInstallmentsCount: 0,
      remainingInstallmentsCount: schedule.totalInstallments,
      committedAmount: 0,
      recoveredAmount: 0,
      isPaidInCurrentPeriod: false,
      startPeriod: schedule.startPeriod,
      endPeriod: schedule.endPeriod,
    };
  }

  let paidInstallmentsCount = 0;
  for (const m of schedule.periods) {
    if (m <= targetYM && paidPeriods.has(m)) {
      paidInstallmentsCount += 1;
    }
  }

  const remainingInstallmentsCount = Math.max(
    0,
    schedule.totalInstallments - paidInstallmentsCount
  );
  const recoveredAmount =
    paidInstallmentsCount >= schedule.totalInstallments
      ? schedule.totalPurchaseAmount
      : Math.min(
          schedule.totalPurchaseAmount,
          paidInstallmentsCount * schedule.installmentAmount
        );
  const committedAmount = Math.max(0, schedule.totalPurchaseAmount - recoveredAmount);

  const monthOffset = getMonthDifference(schedule.startPeriod, targetYM);
  const currentInstallmentNumber =
    monthOffset >= 0 && monthOffset < schedule.totalInstallments
      ? monthOffset + 1
      : null;

  return {
    isInstallment: true,
    totalInstallments: schedule.totalInstallments,
    currentInstallmentNumber,
    installmentAmount: schedule.installmentAmount,
    totalPurchaseAmount: schedule.totalPurchaseAmount,
    paidInstallmentsCount,
    remainingInstallmentsCount,
    committedAmount,
    recoveredAmount,
    isPaidInCurrentPeriod: paidPeriods.has(targetYM),
    startPeriod: schedule.startPeriod,
    endPeriod: schedule.endPeriod,
  };
}

/**
 * Consolida el capital comprometido en cuotas pendientes y el cupo recuperado para una tarjeta.
 */
export function calculateInstallmentCommittedBalance(
  card: Account,
  cardRecurringExpenses: RecurringItem[],
  period: string,
  payments?: MonthlyPayment[]
): InstallmentCommittedSummary {
  const targetYM = toYearMonth(period) || getCurrentPeriod();
  let hasInstallments = false;
  let committedTotal = 0;
  let recoveredTotal = 0;
  let originalTotal = 0;
  let paidInstallmentsCount = 0;
  let totalInstallmentsCount = 0;

  for (const item of cardRecurringExpenses) {
    if (!item.is_active || item.type !== 'expense') continue;
    if (item.account_id && item.account_id !== card.id) continue;

    const progress = getInstallmentProgress(item, period, payments, card.id, {
      isCreditCard: true,
    });
    if (!progress || targetYM < progress.startPeriod) continue;

    hasInstallments = true;
    committedTotal += progress.committedAmount;
    recoveredTotal += progress.recoveredAmount;
    originalTotal += progress.totalPurchaseAmount;
    paidInstallmentsCount += progress.paidInstallmentsCount;
    totalInstallmentsCount += progress.totalInstallments;
  }

  return {
    hasInstallments,
    committedTotal,
    recoveredTotal,
    originalTotal,
    paidInstallmentsCount,
    totalInstallmentsCount,
  };
}

/**
 * Tarea 2.2 + v4.5: Cálculo dinámico de cupo disponible, facturación del mes y recuperación de cupo.
 * - `monthlyBilledCharges` / `recurringCharges`: solo lo facturable en el mes (cuota del mes + suscripciones).
 * - `installmentCommittedTotal`: capital pendiente de todas las cuotas por pagar (evidenciado solo en la tarjeta).
 * - `usedAmount`: saldo base pendiente + cargos continuos impagos del mes + capital pendiente en cuotas.
 */
export interface CreditCardMetrics {
  creditLimit: number;
  baseBalance: number;
  effectiveBaseBalance: number;
  pendingBaseBalance: number;
  recurringCharges: number;
  monthlyBilledCharges: number;
  monthlyBilledTotal: number;
  pendingBilledTotal: number;
  nonInstallmentCharges: number;
  unpaidNonInstallmentCharges: number;
  installmentMonthlyCharges: number;
  installmentCommittedTotal: number;
  recoveredCredit: number;
  paidInstallmentsCount: number;
  totalInstallmentsCount: number;
  isPaidInPeriod: boolean;
  usedAmount: number;
  availableCredit: number;
  usagePercent: number;
  billingAlert: {
    billingDay: number | null;
    daysRemaining: number | null;
    label: string;
    isUrgent: boolean;
  };
}

export function calculateCreditCardMetrics(
  card: Account,
  cardRecurringExpenses: RecurringItem[],
  period: string,
  payments?: MonthlyPayment[]
): CreditCardMetrics {
  const targetYM = toYearMonth(period) || getCurrentPeriod();
  const cardExpenses = cardRecurringExpenses.filter(
    (item) => item.type === 'expense' && (!item.account_id || item.account_id === card.id)
  );
  const activeExpenses = cardExpenses.filter((item) =>
    isItemActiveInMonth(item, targetYM)
  );

  const isPaidInPeriod = Boolean(
    payments?.some(
      (p) =>
        p.target_type === 'credit_card' &&
        p.target_id === card.id &&
        toYearMonth(p.period) === targetYM &&
        p.is_paid
    )
  );

  const paidRecurringItemIds = new Set(
    (payments || [])
      .filter(
        (p) =>
          p.target_type === 'recurring_item' &&
          toYearMonth(p.period) === targetYM &&
          p.is_paid
      )
      .map((p) => p.target_id)
  );

  let installmentMonthlyCharges = 0;
  let unpaidInstallmentMonthlyCharges = 0;
  let nonInstallmentCharges = 0;
  let unpaidNonInstallmentCharges = 0;

  for (const item of activeExpenses) {
    const schedule = getInstallmentSchedule(item, { isCreditCard: true });
    if (schedule) {
      installmentMonthlyCharges += schedule.installmentAmount;
      if (!isPaidInPeriod && !paidRecurringItemIds.has(item.id)) {
        unpaidInstallmentMonthlyCharges += schedule.installmentAmount;
      }
    } else {
      nonInstallmentCharges += item.amount;
      if (!isPaidInPeriod && !paidRecurringItemIds.has(item.id)) {
        unpaidNonInstallmentCharges += item.amount;
      }
    }
  }

  const recurringCharges = installmentMonthlyCharges + nonInstallmentCharges;
  const baseBalance = Math.max(0, card.current_balance || 0);
  const currentBasePeriod = getCurrentPeriod();
  const settledBasePriorToTarget =
    targetYM > currentBasePeriod &&
    Boolean(
      payments?.some((p) => {
        if (
          !p.is_paid ||
          p.target_type !== 'credit_card' ||
          p.target_id !== card.id
        ) {
          return false;
        }
        const pYM = toYearMonth(p.period);
        return Boolean(pYM && pYM >= currentBasePeriod && pYM < targetYM);
      })
    );
  const effectiveBaseBalance = settledBasePriorToTarget ? 0 : baseBalance;
  const pendingBaseBalance = isPaidInPeriod ? 0 : effectiveBaseBalance;
  const monthlyBilledTotal = effectiveBaseBalance + recurringCharges;
  const pendingBilledTotal = isPaidInPeriod
    ? 0
    : Math.max(
        0,
        pendingBaseBalance +
          unpaidNonInstallmentCharges +
          unpaidInstallmentMonthlyCharges
      );

  const installmentSummary = calculateInstallmentCommittedBalance(
    card,
    cardExpenses,
    targetYM,
    payments
  );

  const usedAmount =
    pendingBaseBalance +
    unpaidNonInstallmentCharges +
    installmentSummary.committedTotal;

  const paidNonInstallment = Math.max(
    0,
    nonInstallmentCharges - unpaidNonInstallmentCharges
  );
  const recoveredCredit =
    installmentSummary.recoveredTotal +
    (settledBasePriorToTarget || isPaidInPeriod ? baseBalance : 0) +
    paidNonInstallment;

  const creditLimit = Math.max(0, card.credit_limit || 0);
  const availableCredit = Math.max(0, creditLimit - usedAmount);
  const usagePercent =
    creditLimit > 0 ? Math.min(100, Math.round((usedAmount / creditLimit) * 100)) : 0;

  const billingDay = card.billing_day;
  let daysRemaining: number | null = null;
  let label = 'Sin fecha de corte definida';
  let isUrgent = false;

  if (billingDay && billingDay >= 1 && billingDay <= 31) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let nextCutDate = new Date(now.getFullYear(), now.getMonth(), billingDay);

    if (nextCutDate < today) {
      nextCutDate = new Date(now.getFullYear(), now.getMonth() + 1, billingDay);
    }

    const diffMs = nextCutDate.getTime() - today.getTime();
    daysRemaining = Math.round(diffMs / (1000 * 60 * 60 * 24));
    isUrgent = daysRemaining <= 5;

    if (daysRemaining === 0) {
      label = `Corte de facturación HOY (día ${billingDay})`;
    } else if (daysRemaining === 1) {
      label = `Corte mañana (día ${billingDay} de cada mes)`;
    } else {
      label = `Corte día ${billingDay} · Faltan ${daysRemaining} días`;
    }
  }

  return {
    creditLimit,
    baseBalance,
    effectiveBaseBalance,
    pendingBaseBalance,
    recurringCharges,
    monthlyBilledCharges: recurringCharges,
    monthlyBilledTotal,
    pendingBilledTotal,
    nonInstallmentCharges,
    unpaidNonInstallmentCharges,
    installmentMonthlyCharges,
    installmentCommittedTotal: installmentSummary.committedTotal,
    recoveredCredit,
    paidInstallmentsCount: installmentSummary.paidInstallmentsCount,
    totalInstallmentsCount: installmentSummary.totalInstallmentsCount,
    isPaidInPeriod,
    usedAmount,
    availableCredit,
    usagePercent,
    billingAlert: {
      billingDay,
      daysRemaining,
      label,
      isUrgent,
    },
  };
}

// ============================================================================
// FASE 3: MÓDULO DE CUENTAS DE AHORRO Y MOTOR DE PRONÓSTICO DUAL
// ============================================================================

/**
 * Tarea 3.1: Modelo de Datos y Tipado de Cuentas de Ahorro
 */
export type DepositStrategy = 'FIXED' | 'SURPLUS';

export interface SavingsAccount {
  id: string;
  name: string; // ej: "Ahorro Inversión 4%", "Fondo Emergencia 0%", "Ahorro Brasil"
  balance: number; // Saldo inicial total actual en la cuenta (S_0 = myInitialBalance + partnerInitialBalance)
  annualRate: number; // 0.04 para 4% anual, 0.00 para cuenta sin rentabilidad
  strategy: DepositStrategy;
  fixedMonthlyDeposit?: number; // Tu aporte fijo mensual si strategy === 'FIXED'
  surplusAllocationPercent?: number; // 1 - 100% si strategy === 'SURPLUS'
  isShared?: boolean; // true si es Ahorro en Pareja
  partnerName?: string; // Nombre de la pareja
  myInitialBalance?: number; // Saldo inicial puesto por ti
  partnerInitialBalance?: number; // Saldo inicial puesto por tu pareja
  partnerMonthlyDeposit?: number; // Aporte mensual fijo de tu pareja
  targetAmount?: number; // Meta opcional en CLP
  partnerUserId?: string | null; // ID del usuario pareja vinculado
  creatorName?: string | null; // Nombre del usuario creador si eres el invitado
  isOwner?: boolean; // true si eres el creador titular, false si eres la pareja vinculada
  colorTheme?: string; // Para gráficos y visualización
  createdAt: string;
}

/**
 * Convierte un registro Account (de Cloudflare D1) a la interfaz tipada SavingsAccount
 */
export function accountToSavingsAccount(
  acc: Account,
  currentUserId?: string
): SavingsAccount {
  // Normalizar tasa anual: en D1 se almacena siempre en porcentaje (ej. 4 para 4%, 1 para 1%, 0 para 0%)
  const rawRate = Number(acc.interest_rate_annual || 0);
  const annualRate = Math.max(0, rawRate / 100);
  const strategy: DepositStrategy =
    acc.savings_mode === 'surplus' ? 'SURPLUS' : 'FIXED';
  const surplusPercent =
    acc.credit_limit > 0 && acc.credit_limit <= 100 ? acc.credit_limit : 100;

  const isShared = Boolean(acc.is_shared);
  const totalBalance = acc.current_balance || 0;
  const isInvitedPartner =
    Boolean(
      isShared &&
      acc.partner_user_id &&
      currentUserId &&
      acc.user_id !== currentUserId &&
      acc.partner_user_id === currentUserId
    );

  let myInitial: number;
  let partnerInitial: number;
  let myMonthly: number;
  let partnerMonthly: number;
  let partnerName: string;
  let partnerUserId: string | null;

  if (isInvitedPartner) {
    // Para el usuario invitado, su saldo inicial es partner_initial_balance
    // y el saldo de su pareja (el creador) es la diferencia
    partnerInitial = Math.max(
      0,
      totalBalance - (acc.partner_initial_balance || 0)
    );
    myInitial = Math.max(0, acc.partner_initial_balance || 0);
    myMonthly = Math.max(0, acc.partner_monthly_contribution || 0);
    partnerMonthly = Math.max(0, acc.fixed_contribution || 0);
    partnerName = acc.creator_name || 'Pareja';
    partnerUserId = acc.user_id;
  } else {
    partnerInitial = isShared
      ? Math.max(0, acc.partner_initial_balance || 0)
      : 0;
    myInitial = isShared
      ? Math.max(0, totalBalance - partnerInitial)
      : totalBalance;
    myMonthly = acc.fixed_contribution || 0;
    partnerMonthly = isShared
      ? Math.max(0, acc.partner_monthly_contribution || 0)
      : 0;
    partnerName = acc.partner_name || acc.partner_user_name || 'Pareja';
    partnerUserId = acc.partner_user_id || null;
  }

  const targetAmount = Math.max(0, acc.target_amount || 0);

  return {
    id: acc.id,
    name: acc.name,
    balance: totalBalance,
    annualRate,
    strategy,
    fixedMonthlyDeposit: myMonthly,
    surplusAllocationPercent: surplusPercent,
    isShared,
    partnerName,
    myInitialBalance: myInitial,
    partnerInitialBalance: partnerInitial,
    partnerMonthlyDeposit: partnerMonthly,
    targetAmount,
    partnerUserId,
    creatorName: acc.creator_name || null,
    isOwner: !isInvitedPartner,
    colorTheme: annualRate > 0 ? '#34D399' : '#FFFFFF',
    createdAt: acc.created_at,
  };
}

/**
 * Convierte los datos de creación/edición de una SavingsAccount al payload de D1 Account
 */
export function savingsAccountToAccountInput(input: {
  name: string;
  balance: number;
  annualRatePercent: number; // ej. 4 para 4% o 0 para 0%
  strategy: DepositStrategy;
  fixedMonthlyDeposit?: number;
  surplusAllocationPercent?: number;
  isShared?: boolean;
  partnerName?: string;
  myInitialBalance?: number;
  partnerInitialBalance?: number;
  partnerMonthlyDeposit?: number;
  targetAmount?: number;
  partnerUserId?: string | null;
  isOwner?: boolean;
}): CreateAccountInput {
  const isShared = Boolean(input.isShared);
  const isOwner = input.isOwner !== false;

  let totalBalance: number;
  let partnerInitial: number;
  let fixedContribution: number;
  let partnerMonthly: number;

  if (isShared && !isOwner) {
    // Si quien edita es el invitado, invertimos al guardar para que la base de datos
    // mantenga la consistencia canónica (user_id = titular creador, partner_user_id = invitado)
    const myInitial = Math.max(0, Math.round(input.myInitialBalance || 0));
    const creatorInitial = Math.max(
      0,
      Math.round(input.partnerInitialBalance || 0)
    );
    totalBalance = myInitial + creatorInitial;
    partnerInitial = myInitial;
    fixedContribution = Math.round(input.partnerMonthlyDeposit || 0);
    partnerMonthly = Math.round(input.fixedMonthlyDeposit || 0);
  } else {
    partnerInitial = isShared
      ? Math.max(0, Math.round(input.partnerInitialBalance || 0))
      : 0;
    const myInitial =
      isShared && input.myInitialBalance !== undefined
        ? Math.max(0, Math.round(input.myInitialBalance || 0))
        : Math.max(0, Math.round(input.balance || 0));
    totalBalance = isShared
      ? myInitial + partnerInitial
      : Math.round(input.balance || 0);
    fixedContribution = Math.round(input.fixedMonthlyDeposit || 0);
    partnerMonthly = isShared
      ? Math.max(0, Math.round(input.partnerMonthlyDeposit || 0))
      : 0;
  }

  return {
    name: input.name.trim(),
    type: 'savings',
    current_balance: totalBalance,
    interest_rate_annual: Number(input.annualRatePercent || 0),
    savings_mode: input.strategy === 'SURPLUS' ? 'surplus' : 'fixed',
    fixed_contribution: fixedContribution,
    credit_limit: Math.min(
      100,
      Math.max(1, Math.round(input.surplusAllocationPercent ?? 100))
    ),
    is_shared: isShared,
    partner_name: isShared ? (input.partnerName || 'Pareja').trim() : null,
    partner_initial_balance: partnerInitial,
    partner_monthly_contribution: partnerMonthly,
    target_amount: Math.max(0, Math.round(input.targetAmount || 0)),
    partner_user_id: isShared ? input.partnerUserId?.trim() || null : null,
  };
}

/**
 * Tarea 3.2: Motor de Cálculo y Pronóstico Temporal (Individual y en Pareja)
 */
export interface MonthProjectionPoint {
  monthIndex: number; // 1, 2, ..., n
  monthLabel: string; // ej. "Dic 2026", "Ene 2027"
  period: string; // YYYY-MM
  myDeposit: number;
  partnerDeposit: number;
  deposit: number;
  interestEarned: number;
  totalBalance: number;
  myCumulativeDeposited: number;
  partnerCumulativeDeposited: number;
  cumulativeDeposited: number;
  cumulativeInterest: number;
}

export interface ForecastResponse {
  monthsAhead: number;
  targetMonthLabel: string;
  finalBalance: number;
  myTotalDeposited: number;
  partnerTotalDeposited: number;
  totalDeposited: number;
  totalInterest: number;
  targetAmount: number;
  targetReachedMonthLabel: string | null;
  monthsToReachTarget: number | null;
  points: MonthProjectionPoint[];
}

/**
 * Construye el arreglo de superávit mensual proyectado para los próximos `monthsAhead` meses,
 * aplicando automáticamente la regla de vigencia temporal (los gastos o préstamos que expiran
 * en el camino liberan flujo de caja automáticamente para los meses siguientes).
 */
export function buildMonthlySurplusList(
  recurringItems: RecurringItem[],
  basePeriod: string,
  monthsAhead: number
): number[] {
  const surplusList: number[] = [];

  for (let k = 1; k <= monthsAhead; k++) {
    const targetPeriod = shiftPeriod(basePeriod, k);
    const activeItems = recurringItems.filter((item) =>
      isItemActiveInMonth(item, targetPeriod)
    );
    const monthIncome = activeItems
      .filter((i) => i.type === 'income')
      .reduce((sum, i) => sum + i.amount, 0);
    const monthExpense = activeItems
      .filter((i) => i.type === 'expense')
      .reduce(
        (sum, i) =>
          sum +
          getEffectiveRecurringMonthlyAmount(i, {
            isCreditCard: false,
          }),
        0
      );

    surplusList.push(monthIncome - monthExpense);
  }

  return surplusList;
}

/**
 * Identifica qué gastos fijos o préstamos terminan dentro del horizonte de proyección,
 * liberando liquidez adicional para el ahorro por superávit.
 */
export function getExpiringExpensesInHorizon(
  recurringItems: RecurringItem[],
  basePeriod: string,
  monthsAhead: number
): Array<{ title: string; amount: number; endPeriod: string; endLabel: string }> {
  const horizonEndPeriod = shiftPeriod(basePeriod, monthsAhead);
  const results: Array<{
    title: string;
    amount: number;
    endPeriod: string;
    endLabel: string;
  }> = [];

  for (const item of recurringItems) {
    if (!item.is_active || item.type !== 'expense' || !item.end_date) continue;
    const endYM = toYearMonth(item.end_date);
    if (!endYM) continue;

    if (endYM >= basePeriod && endYM < horizonEndPeriod) {
      results.push({
        title: item.title,
        amount: getEffectiveRecurringMonthlyAmount(item, {
          isCreditCard: false,
        }),
        endPeriod: endYM,
        endLabel: formatPeriodShort(endYM),
      });
    }
  }

  return results.sort((a, b) => a.endPeriod.localeCompare(b.endPeriod));
}

/**
 * Calcula la proyección mes a mes para una cuenta de ahorro (Individual o en Pareja, Rentable o 0%)
 */
export function calculateForecast(
  account: SavingsAccount,
  monthsAhead: number,
  monthlySurplusList: number[], // Array con el flujo libre proyectado mes a mes
  startMonthDate: Date = new Date(),
  options?: { applyTenPercentSurplusRule?: boolean }
): ForecastResponse {
  const r = account.annualRate / 12;
  const isShared = Boolean(account.isShared);
  const partnerInitial = isShared ? Math.max(0, account.partnerInitialBalance || 0) : 0;
  const myInitial = isShared
    ? Math.max(0, account.myInitialBalance ?? account.balance - partnerInitial)
    : account.balance;

  let currentBalance = myInitial + partnerInitial;
  let myTotalDeposited = myInitial;
  let partnerTotalDeposited = partnerInitial;
  let totalDeposited = currentBalance;
  let totalInterest = 0;
  const points: MonthProjectionPoint[] = [];

  const baseYear = startMonthDate.getFullYear();
  const baseMonth = startMonthDate.getMonth() + 1;
  const basePeriod = `${baseYear}-${String(baseMonth).padStart(2, '0')}`;

  const targetAmount = Math.max(0, account.targetAmount || 0);
  let targetReachedMonthLabel: string | null =
    targetAmount > 0 && currentBalance >= targetAmount ? 'Meta ya alcanzada' : null;
  let monthsToReachTarget: number | null =
    targetAmount > 0 && currentBalance >= targetAmount ? 0 : null;

  for (let k = 1; k <= monthsAhead; k++) {
    const surplus = monthlySurplusList[k - 1] ?? 0;

    // 1. Determinar tu aporte de este mes
    let myDeposit = 0;
    if (account.strategy === 'FIXED') {
      myDeposit = account.fixedMonthlyDeposit || 0;
    } else {
      const share = (account.surplusAllocationPercent ?? 100) / 100;
      myDeposit = Math.max(0, surplus * share);
    }

    // Regla inteligente: Aporte adicional del 10% del remanente libre del checklist
    if (options?.applyTenPercentSurplusRule && surplus > 0) {
      myDeposit += Math.round(surplus * 0.10);
    }

    // 2. Determinar aporte de tu pareja en este mes (si es en pareja)
    const partnerDeposit = isShared ? Math.max(0, account.partnerMonthlyDeposit || 0) : 0;
    const deposit = myDeposit + partnerDeposit;

    // 3. Interés devengado: I_k = S_{k-1} * r
    const interest = currentBalance * r;

    // 4. Cierre de mes: S_k = S_{k-1} + A_k + I_k
    currentBalance += deposit + interest;
    myTotalDeposited += myDeposit;
    partnerTotalDeposited += partnerDeposit;
    totalDeposited += deposit;
    totalInterest += interest;

    // Formatear etiqueta de mes
    const pointPeriod = shiftPeriod(basePeriod, k);
    const monthLabel = formatPeriodShort(pointPeriod);

    if (
      targetAmount > 0 &&
      targetReachedMonthLabel === null &&
      currentBalance >= targetAmount
    ) {
      targetReachedMonthLabel = monthLabel;
      monthsToReachTarget = k;
    }

    points.push({
      monthIndex: k,
      monthLabel,
      period: pointPeriod,
      myDeposit: Math.round(myDeposit),
      partnerDeposit: Math.round(partnerDeposit),
      deposit: Math.round(deposit),
      interestEarned: Math.round(interest),
      totalBalance: Math.round(currentBalance),
      myCumulativeDeposited: Math.round(myTotalDeposited),
      partnerCumulativeDeposited: Math.round(partnerTotalDeposited),
      cumulativeDeposited: Math.round(totalDeposited),
      cumulativeInterest: Math.round(totalInterest),
    });
  }

  // Si tiene meta pero aún no se alcanza en `monthsAhead`, estimar hasta 240 meses adelante
  if (targetAmount > 0 && targetReachedMonthLabel === null) {
    let simBalance = currentBalance;
    const lastKnownSurplus =
      monthlySurplusList[monthlySurplusList.length - 1] ?? 0;
    for (let k = monthsAhead + 1; k <= 240; k++) {
      let myDep =
        account.strategy === 'FIXED'
          ? account.fixedMonthlyDeposit || 0
          : Math.max(
              0,
              lastKnownSurplus * ((account.surplusAllocationPercent ?? 100) / 100)
            );
      if (options?.applyTenPercentSurplusRule && lastKnownSurplus > 0) {
        myDep += Math.round(lastKnownSurplus * 0.10);
      }
      const partnerDep = isShared ? Math.max(0, account.partnerMonthlyDeposit || 0) : 0;
      const interest = simBalance * r;
      if (myDep + partnerDep + interest <= 0) break;
      simBalance += myDep + partnerDep + interest;
      if (simBalance >= targetAmount) {
        const reachPeriod = shiftPeriod(basePeriod, k);
        targetReachedMonthLabel = formatPeriodShort(reachPeriod);
        monthsToReachTarget = k;
        break;
      }
    }
  }

  return {
    monthsAhead,
    targetMonthLabel: points[points.length - 1]?.monthLabel ?? '',
    finalBalance: Math.round(currentBalance),
    myTotalDeposited: Math.round(myTotalDeposited),
    partnerTotalDeposited: Math.round(partnerTotalDeposited),
    totalDeposited: Math.round(totalDeposited),
    totalInterest: Math.round(totalInterest),
    targetAmount,
    targetReachedMonthLabel,
    monthsToReachTarget,
    points,
  };
}

/**
 * Calcula el pronóstico consolidado sumando múltiples cuentas de ahorro
 */
export function calculateConsolidatedForecast(
  accounts: SavingsAccount[],
  monthsAhead: number,
  monthlySurplusList: number[],
  startMonthDate: Date = new Date(),
  options?: { applyTenPercentSurplusRule?: boolean }
): ForecastResponse {
  if (accounts.length === 0) {
    return {
      monthsAhead,
      targetMonthLabel: '',
      finalBalance: 0,
      myTotalDeposited: 0,
      partnerTotalDeposited: 0,
      totalDeposited: 0,
      totalInterest: 0,
      targetAmount: 0,
      targetReachedMonthLabel: null,
      monthsToReachTarget: null,
      points: [],
    };
  }

  const individualForecasts = accounts.map((acc) =>
    calculateForecast(acc, monthsAhead, monthlySurplusList, startMonthDate, options)
  );

  const combinedPoints: MonthProjectionPoint[] = [];
  for (let i = 0; i < monthsAhead; i++) {
    const basePoint = individualForecasts[0].points[i];
    if (!basePoint) continue;

    let myDeposit = 0;
    let partnerDeposit = 0;
    let deposit = 0;
    let interestEarned = 0;
    let totalBalance = 0;
    let myCumulativeDeposited = 0;
    let partnerCumulativeDeposited = 0;
    let cumulativeDeposited = 0;
    let cumulativeInterest = 0;

    for (const f of individualForecasts) {
      const p = f.points[i];
      if (!p) continue;
      myDeposit += p.myDeposit;
      partnerDeposit += p.partnerDeposit;
      deposit += p.deposit;
      interestEarned += p.interestEarned;
      totalBalance += p.totalBalance;
      myCumulativeDeposited += p.myCumulativeDeposited;
      partnerCumulativeDeposited += p.partnerCumulativeDeposited;
      cumulativeDeposited += p.cumulativeDeposited;
      cumulativeInterest += p.cumulativeInterest;
    }

    combinedPoints.push({
      monthIndex: basePoint.monthIndex,
      monthLabel: basePoint.monthLabel,
      period: basePoint.period,
      myDeposit,
      partnerDeposit,
      deposit,
      interestEarned,
      totalBalance,
      myCumulativeDeposited,
      partnerCumulativeDeposited,
      cumulativeDeposited,
      cumulativeInterest,
    });
  }

  const last = combinedPoints[combinedPoints.length - 1];
  return {
    monthsAhead,
    targetMonthLabel: last?.monthLabel ?? '',
    finalBalance: last?.totalBalance ?? 0,
    myTotalDeposited: last?.myCumulativeDeposited ?? 0,
    partnerTotalDeposited: last?.partnerCumulativeDeposited ?? 0,
    totalDeposited: last?.cumulativeDeposited ?? 0,
    totalInterest: last?.cumulativeInterest ?? 0,
    targetAmount: 0,
    targetReachedMonthLabel: null,
    monthsToReachTarget: null,
    points: combinedPoints,
  };
}

/**
 * Tarea 4.1+: Proyección Temporal del Patrimonio Neto y Liquidez Consolidada.
 * Simula la acumulación mensual de superávit libre (Ingresos - Gastos), aportes e intereses de ahorro,
 * y deudas activas mes a mes a partir del periodo actual base (basePeriod) hasta el mes seleccionado (targetPeriod).
 */
export interface ProjectedPosition {
  checkingBalance: number;
  savingsBalance: number;
  creditCardsDebt: number;
  loansDebt: number;
  fixedLoansDebt: number;
  variableLoansDebt: number;
  totalDebt: number;
  netWorth: number;
  baseNetWorth: number;
  baseChecking: number;
  baseSavings: number;
  baseTotalDebt: number;
  diffFromCurrentNetWorth: number;
  diffFromCurrentChecking: number;
  diffFromCurrentSavings: number;
  deltaMonths: number;
}

export const DEBT_TITLE_KEYWORDS = [
  'prestamo',
  'préstamo',
  'crédito',
  'credito',
  'cuota',
  'hipotecario',
  'automotriz',
  'vehicular',
  'cae',
  'financiamiento',
  'deuda',
];

export function isNonCardDebtItem(
  item: {
    category?: string;
    title?: string;
    account_id?: string | null;
  },
  creditCardAccountIds: Set<string>,
  loanAccountIds: Set<string>
): boolean {
  // Si está vinculado a una tarjeta de crédito, ya se computa en targetCreditCardsDebt
  if (item.account_id && creditCardAccountIds.has(item.account_id)) {
    return false;
  }

  // Si está vinculado a una cuenta de tipo préstamo
  if (item.account_id && loanAccountIds.has(item.account_id)) {
    return true;
  }

  // Si su categoría es préstamo
  const cat = (item.category || '').toLowerCase().trim();
  if (cat === 'prestamo') {
    return true;
  }

  // Si el título contiene palabras clave de deuda, cuota o crédito
  const title = (item.title || '').toLowerCase();
  if (DEBT_TITLE_KEYWORDS.some((kw) => title.includes(kw))) {
    return true;
  }

  return false;
}

export function calculateProjectedPosition(
  basePeriod: string,
  targetPeriod: string,
  accounts: Account[],
  recurringItems: RecurringItem[],
  options?: {
    applyTenPercentSurplusRule?: boolean;
    variableExpenses?: VariableExpense[];
    payments?: MonthlyPayment[];
  }
): ProjectedPosition {
  const checkingAccounts = accounts.filter((a) => a.type === 'checking');
  const personalSavingsAccounts = accounts.filter(
    (a) => a.type === 'savings' && !a.is_shared
  );
  const sharedSavingsAccounts = accounts.filter(
    (a) => a.type === 'savings' && Boolean(a.is_shared)
  );
  const creditCardAccounts = accounts.filter((a) => a.type === 'credit_card');
  const loanAccounts = accounts.filter((a) => a.type === 'loan');

  // Saldos base actuales hoy (basePeriod) y descuento de gastos variables del periodo
  const baseCheckingRaw = checkingAccounts.reduce(
    (sum, a) => sum + (a.current_balance || 0),
    0
  );
  const baseVariableSpent = (options?.variableExpenses || [])
    .filter((exp) => (exp.period || exp.date?.slice(0, 7)) === basePeriod)
    .reduce((sum, exp) => sum + exp.amount, 0);
  const targetVariableSpent = (options?.variableExpenses || [])
    .filter((exp) => (exp.period || exp.date?.slice(0, 7)) === targetPeriod)
    .reduce((sum, exp) => sum + exp.amount, 0);

  const baseChecking = Math.max(0, baseCheckingRaw - baseVariableSpent);
  let currentChecking = Math.max(0, baseCheckingRaw - targetVariableSpent);

  // Estado mutable de cuentas de ahorro personales
  const savingsState = personalSavingsAccounts.map((acc) => {
    const rawRate = Number(acc.interest_rate_annual || 0);
    const annualRate = Math.max(0, rawRate / 100);
    const strategy = acc.savings_mode === 'surplus' ? 'SURPLUS' : 'FIXED';
    const surplusPercent =
      acc.credit_limit > 0 && acc.credit_limit <= 100 ? acc.credit_limit : 100;
    return {
      id: acc.id,
      balance: acc.current_balance || 0,
      annualRate,
      strategy,
      fixedDeposit: acc.fixed_contribution || 0,
      surplusPercent,
    };
  });

  const baseSavings = savingsState.reduce((sum, s) => sum + s.balance, 0);

  // Aportes de ahorro en pareja que salen del flujo de caja cada mes
  const sharedSavingsMonthly = sharedSavingsAccounts.reduce(
    (sum, a) => sum + (a.fixed_contribution || 0),
    0
  );

  const creditCardAccountIds = new Set(creditCardAccounts.map((c) => c.id));
  const loanAccountIds = new Set(loanAccounts.map((l) => l.id));

  // Calcular diferencia en meses entre basePeriod y targetPeriod
  const [by, bm] = basePeriod.split('-').map(Number);
  const [ty, tm] = targetPeriod.split('-').map(Number);
  const deltaMonths = (ty * 12 + tm) - (by * 12 + bm);

  if (deltaMonths > 0) {
    // Proyección hacia el futuro de las cuentas de ahorro con sus aportes e intereses
    for (let step = 1; step <= deltaMonths; step++) {
      const monthPeriod = shiftPeriod(basePeriod, step);
      const monthItems = recurringItems.filter((item) =>
        isItemActiveInMonth(item, monthPeriod)
      );
      const mIncome = monthItems
        .filter((i) => i.type === 'income')
        .reduce((sum, i) => sum + i.amount, 0);
      const mExpense = monthItems
        .filter((i) => i.type === 'expense')
        .reduce(
          (sum, i) =>
            sum +
            getEffectiveRecurringMonthlyAmount(i, {
              isCreditCard: Boolean(
                i.account_id && creditCardAccountIds.has(i.account_id)
              ),
            }),
          0
        );
      const mSurplus = mIncome - mExpense;

      for (const s of savingsState) {
        let deposit = 0;
        if (s.strategy === 'FIXED') {
          deposit = s.fixedDeposit;
        } else if (s.strategy === 'SURPLUS') {
          deposit =
            mSurplus > 0
              ? Math.round(mSurplus * (s.surplusPercent / 100))
              : 0;
        }
        if (options?.applyTenPercentSurplusRule && mSurplus > 0) {
          deposit += Math.round(mSurplus * 0.10);
        }
        const monthlyRate = s.annualRate / 12;
        const interest = Math.round(s.balance * monthlyRate);
        s.balance += deposit + interest;
      }
    }
  } else if (deltaMonths < 0) {
    // Retrospectiva hacia el pasado de las cuentas de ahorro
    for (let step = 0; step > deltaMonths; step--) {
      const monthPeriod = shiftPeriod(basePeriod, step);
      const monthItems = recurringItems.filter((item) =>
        isItemActiveInMonth(item, monthPeriod)
      );
      const mIncome = monthItems
        .filter((i) => i.type === 'income')
        .reduce((sum, i) => sum + i.amount, 0);
      const mExpense = monthItems
        .filter((i) => i.type === 'expense')
        .reduce(
          (sum, i) =>
            sum +
            getEffectiveRecurringMonthlyAmount(i, {
              isCreditCard: Boolean(
                i.account_id && creditCardAccountIds.has(i.account_id)
              ),
            }),
          0
        );
      const mSurplus = mIncome - mExpense;

      for (const s of savingsState) {
        let deposit = 0;
        if (s.strategy === 'FIXED') {
          deposit = s.fixedDeposit;
        } else if (s.strategy === 'SURPLUS') {
          deposit =
            mSurplus > 0
              ? Math.round(mSurplus * (s.surplusPercent / 100))
              : 0;
        }
        if (options?.applyTenPercentSurplusRule && mSurplus > 0) {
          deposit += Math.round(mSurplus * 0.10);
        }
        const monthlyRate = s.annualRate / 12;
        const interest = Math.round(
          (s.balance / (1 + monthlyRate)) * monthlyRate
        );
        s.balance = Math.max(0, s.balance - deposit - interest);
      }
    }
  }

  // 1. Deuda de Tarjetas de Crédito: considera saldo base, cargos activos y cuotas pendientes de pago
  const targetCreditCardsDebt = creditCardAccounts.reduce((sum, card) => {
    const cardExpenses = recurringItems.filter(
      (item) => item.account_id === card.id && item.type === 'expense'
    );
    return (
      sum +
      calculateCreditCardMetrics(card, cardExpenses, targetPeriod, options?.payments)
        .usedAmount
    );
  }, 0);

  // 2. Deuda de Cuentas tipo Préstamo
  const targetLoansDebt = loanAccounts.reduce(
    (sum, a) => sum + (a.current_balance || 0),
    0
  );

  // 3. Deuda de Gastos Fijos de Préstamo / Crédito fuera de tarjetas
  const targetFixedLoansDebt = recurringItems
    .filter(
      (item) =>
        item.type === 'expense' &&
        isItemActiveInMonth(item, targetPeriod) &&
        isNonCardDebtItem(item, creditCardAccountIds, loanAccountIds)
    )
    .reduce((s, item) => s + item.amount, 0);

  // 4. Deuda en Gastos Variables del periodo (ej. categoría 'prestamo' o título de crédito)
  const targetVariableDebts = (options?.variableExpenses || [])
    .filter((exp) => {
      const expPeriod = exp.period || exp.date?.slice(0, 7);
      if (expPeriod !== targetPeriod) return false;
      const cat = (exp.category || '').toLowerCase().trim();
      const title = (exp.title || '').toLowerCase();
      return (
        cat === 'prestamo' ||
        DEBT_TITLE_KEYWORDS.some((kw) => title.includes(kw))
      );
    })
    .reduce((s, exp) => s + exp.amount, 0);

  const targetTotalDebt =
    targetCreditCardsDebt + targetLoansDebt + targetFixedLoansDebt + targetVariableDebts;

  const totalSavings = savingsState.reduce((sum, s) => sum + s.balance, 0);
  const netWorth = currentChecking + totalSavings - targetTotalDebt;

  // Cálculo en basePeriod para diffFromCurrentNetWorth
  const baseCreditCardsDebt = creditCardAccounts.reduce((sum, card) => {
    const cardExpenses = recurringItems.filter(
      (item) => item.account_id === card.id && item.type === 'expense'
    );
    return (
      sum +
      calculateCreditCardMetrics(card, cardExpenses, basePeriod, options?.payments)
        .usedAmount
    );
  }, 0);

  const baseFixedLoansDebt = recurringItems
    .filter(
      (item) =>
        item.type === 'expense' &&
        isItemActiveInMonth(item, basePeriod) &&
        isNonCardDebtItem(item, creditCardAccountIds, loanAccountIds)
    )
    .reduce((s, item) => s + item.amount, 0);

  const baseVariableDebts = (options?.variableExpenses || [])
    .filter((exp) => {
      const expPeriod = exp.period || exp.date?.slice(0, 7);
      if (expPeriod !== basePeriod) return false;
      const cat = (exp.category || '').toLowerCase().trim();
      const title = (exp.title || '').toLowerCase();
      return (
        cat === 'prestamo' ||
        DEBT_TITLE_KEYWORDS.some((kw) => title.includes(kw))
      );
    })
    .reduce((s, exp) => s + exp.amount, 0);

  const baseTotalDebt =
    baseCreditCardsDebt + targetLoansDebt + baseFixedLoansDebt + baseVariableDebts;
  const baseNetWorth = baseChecking + baseSavings - baseTotalDebt;

  return {
    checkingBalance: currentChecking,
    savingsBalance: totalSavings,
    creditCardsDebt: targetCreditCardsDebt,
    loansDebt: targetLoansDebt,
    fixedLoansDebt: targetFixedLoansDebt,
    variableLoansDebt: targetVariableDebts,
    totalDebt: targetTotalDebt,
    netWorth,
    baseNetWorth,
    baseChecking,
    baseSavings,
    baseTotalDebt,
    diffFromCurrentNetWorth: netWorth - baseNetWorth,
    diffFromCurrentChecking: currentChecking - baseChecking,
    diffFromCurrentSavings: totalSavings - baseSavings,
    deltaMonths,
  };
}

// ============================================================================
// FASE 5: MOTOR CUANTITATIVO DE VIABILIDAD DE FUTURAS COMPRAS Y MODO CARRITO
// ============================================================================

export type PurchaseViabilityVerdict = 'viable_today' | 'viable_planned' | 'postpone';

export interface DebtReleaseMilestone {
  endPeriod: string; // Mes en que se paga la última cuota (ej. "2026-12")
  releasePeriod: string; // Primer mes libre de ese gasto (ej. "2027-01")
  endLabel: string; // "Dic 2026"
  releaseLabel: string; // "Ene 2027"
  releasedMonthlyAmount: number;
  cumulativeReleasedAmount: number;
  itemTitles: string[];
}

export interface FuturePurchaseEvaluation {
  itemId: string;
  verdict: PurchaseViabilityVerdict;
  verdictBadge: string;
  verdictHeadline: string;
  verdictExplanation: string;
  // Camino A: Contado Hoy
  cashPath: {
    isViableToday: boolean;
    safeAvailableToday: number;
    currentSafePerDay: number;
    resultingSafePerDay: number;
    remainingDaysInMonth: number;
  };
  // Camino B: Tarjeta en N Cuotas
  installmentsPath: {
    installmentsCount: number;
    monthlyInstallment: number;
    cardId: string | null;
    cardName: string;
    availableCredit: number;
    currentUsagePercent: number;
    resultingUsagePercent: number;
    fitsInCardCredit: boolean;
    billingDay: number | null;
    billingAdvice: string;
    isViableInInstallments: boolean;
  };
  // Camino C: Meta de Ahorro Previo
  savingsGoalPath: {
    monthlySavingQuota: number;
    monthsRequired: number;
    estimatedReadyPeriod: string;
    estimatedReadyLabel: string;
  };
  // Cruce con Liberación de Deudas (Smart Debt-Release Matching)
  debtReleaseMatch: {
    hasUpcomingRelease: boolean;
    optimalPurchasePeriod: string | null;
    optimalPurchaseLabel: string | null;
    endPeriodLabel: string | null;
    releasedMonthlyAmount: number;
    releasedItemTitles: string[];
    recommendationText: string | null;
  };
  // Indicadores Anti-Impulso
  antiImpulse: {
    hourlyWage: number;
    workHoursRequired: number;
    workDaysRequired: number;
    bestSavingsAccountName: string;
    bestAnnualRatePercent: number;
    opportunityCost1YearTotal: number;
    opportunityCost1YearInterest: number;
    isSubscription: boolean;
    annualizedSubscriptionCost: number;
    threeYearSubscriptionCost: number;
    currentFixedRatioPercent: number;
    newFixedRatioPercent: number;
  };
}

export interface FuturePurchaseCartSimulation {
  selectedCount: number;
  totalCatalogValue: number;
  immediateCashOutflow: number;
  additionalMonthlyOutflow: number;
  additionalInstallmentsMonthly: number;
  additionalSubscriptionsMonthly: number;
  currentFreeCashFlow: number;
  projectedFreeCashFlow: number;
  currentSafePerDay: number;
  projectedSafePerDay: number;
  currentHealthScore: number;
  projectedHealthScore: number;
  cartVerdict: PurchaseViabilityVerdict;
  cartVerdictLabel: string;
}

/**
 * Obtiene los hitos futuros donde finalizan gastos fijos o créditos (`end_date`),
 * agrupados por mes de término y calculando el primer mes en que ese flujo queda liberado.
 */
export function getDebtReleaseMilestones(
  recurringItems: RecurringItem[],
  basePeriod: string,
  monthsAhead = 24
): DebtReleaseMilestone[] {
  const expiring = getExpiringExpensesInHorizon(recurringItems, basePeriod, monthsAhead);
  if (expiring.length === 0) return [];

  const grouped = new Map<string, { amount: number; titles: string[] }>();
  for (const exp of expiring) {
    const prev = grouped.get(exp.endPeriod) || { amount: 0, titles: [] };
    prev.amount += exp.amount;
    prev.titles.push(exp.title);
    grouped.set(exp.endPeriod, prev);
  }

  const sortedPeriods = Array.from(grouped.keys()).sort((a, b) => a.localeCompare(b));
  let cumulative = 0;

  return sortedPeriods.map((endPeriod) => {
    const entry = grouped.get(endPeriod)!;
    cumulative += entry.amount;
    const releasePeriod = shiftPeriod(endPeriod, 1);
    return {
      endPeriod,
      releasePeriod,
      endLabel: formatPeriodFull(endPeriod),
      releaseLabel: formatPeriodFull(releasePeriod),
      releasedMonthlyAmount: entry.amount,
      cumulativeReleasedAmount: cumulative,
      itemTitles: entry.titles,
    };
  });
}

/**
 * Evalúa integralmente un ítem de Futura Compra o Nueva Suscripción contra la situación
 * financiera en vivo del usuario (Safe-to-Spend, Cupo de Tarjetas, Deudas que Expiran, Horas de Trabajo).
 */
export function evaluateFuturePurchase(
  item: Pick<
    FuturePurchase,
    | 'id'
    | 'title'
    | 'category'
    | 'amount'
    | 'payment_mode'
    | 'installments_count'
    | 'target_account_id'
    | 'priority'
  >,
  context: {
    period: string;
    accounts: Account[];
    recurringItems: RecurringItem[];
    variableExpenses?: VariableExpense[];
    payments?: MonthlyPayment[];
  },
  overrideInstallments?: number,
  overridePaymentMode?: FuturePurchase['payment_mode']
): FuturePurchaseEvaluation {
  const { period, accounts, recurringItems, variableExpenses = [], payments = [] } = context;
  const amount = Math.max(0, Math.round(item.amount || 0));
  const paymentMode = overridePaymentMode || item.payment_mode || 'one_time_cash';
  const installmentsCount =
    paymentMode === 'installments'
      ? Math.max(1, Math.round(overrideInstallments ?? item.installments_count ?? 3))
      : overrideInstallments && overrideInstallments > 1
      ? Math.round(overrideInstallments)
      : Math.max(3, Math.round(item.installments_count > 1 ? item.installments_count : 6));

  const isSubscription =
    paymentMode === 'recurring_subscription' || item.category === 'suscripcion';

  // 1. Flujo de caja y liquidez del período
  const creditCardIdSet = new Set(
    accounts.filter((a) => a.type === 'credit_card').map((a) => a.id)
  );
  const activeRecurring = recurringItems.filter((r) => isItemActiveInMonth(r, period));
  const monthlyIncome = activeRecurring
    .filter((r) => r.type === 'income')
    .reduce((sum, r) => sum + r.amount, 0);
  const monthlyFixedExpenses = activeRecurring
    .filter((r) => r.type === 'expense')
    .reduce(
      (sum, r) =>
        sum +
        getEffectiveRecurringMonthlyAmount(r, {
          isCreditCard: Boolean(r.account_id && creditCardIdSet.has(r.account_id)),
        }),
      0
    );

  const periodVariables = variableExpenses.filter(
    (v) => (v.period || v.date?.slice(0, 7)) === period
  );
  const variableSpentTotal = periodVariables.reduce((sum, v) => sum + v.amount, 0);

  const freeCashFlow = monthlyIncome - monthlyFixedExpenses - variableSpentTotal;

  // Días restantes del mes
  const now = new Date();
  const [py, pm] = period.split('-').map(Number);
  const isCurrentCalendarMonth =
    py === now.getFullYear() && pm === now.getMonth() + 1;
  const totalDaysInMonth = new Date(py || now.getFullYear(), pm || now.getMonth() + 1, 0).getDate();
  const remainingDaysInMonth = isCurrentCalendarMonth
    ? Math.max(1, totalDaysInMonth - now.getDate() + 1)
    : totalDaysInMonth;

  // Liquidez disponible hoy protegiendo gastos fijos pendientes
  const checkingAccounts = accounts.filter((a) => a.type === 'checking');
  const checkingRawTotal = checkingAccounts.reduce(
    (sum, a) => sum + (a.current_balance || 0),
    0
  );
  const checkingAvailableAfterVar = Math.max(0, checkingRawTotal - variableSpentTotal);

  const paidRecurringIds = new Set(
    payments
      .filter((p) => p.target_type === 'recurring_item' && p.period === period && p.is_paid)
      .map((p) => p.target_id)
  );
  const pendingFixedExpenses = activeRecurring
    .filter((r) => r.type === 'expense' && !paidRecurringIds.has(r.id))
    .reduce((sum, r) => sum + r.amount, 0);

  // Presupuesto libre disponible (usando el mayor entre margen operativo del mes y liquidez neta protegida)
  const operatingRemainingBudget = monthlyIncome - monthlyFixedExpenses - variableSpentTotal;
  const protectedAccountMargin = checkingAvailableAfterVar - pendingFixedExpenses;
  const effectiveFreeBudget = Math.max(operatingRemainingBudget, protectedAccountMargin);

  const currentSafePerDay = Math.max(
    0,
    Math.round(effectiveFreeBudget / remainingDaysInMonth)
  );
  const MIN_HEALTHY_DAILY_CLP = 8000;
  const safeCushionForRestOfMonth = MIN_HEALTHY_DAILY_CLP * remainingDaysInMonth;
  const safeAvailableToday = Math.max(0, effectiveFreeBudget - safeCushionForRestOfMonth);

  const resultingSafePerDay = Math.round(
    (effectiveFreeBudget - amount) / remainingDaysInMonth
  );
  const isCashViableToday =
    amount <= safeAvailableToday && resultingSafePerDay >= MIN_HEALTHY_DAILY_CLP;

  // 2. Camino B: Evaluación en Tarjeta de Crédito en N cuotas
  const creditCards = accounts.filter((a) => a.type === 'credit_card');
  const preferredCard =
    creditCards.find((c) => c.id === item.target_account_id) ||
    creditCards.sort((a, b) => (b.credit_limit || 0) - (a.credit_limit || 0))[0] ||
    null;

  const monthlyInstallment = Math.max(1, Math.round(amount / installmentsCount));
  let cardName = 'Tarjeta de Crédito';
  let availableCredit = 0;
  let currentUsagePercent = 0;
  let resultingUsagePercent = 0;
  let fitsInCardCredit = false;
  let billingDay: number | null = null;
  let billingAdvice = 'Configura el día de facturación de tu tarjeta para optimizar la primera cuota.';

  if (preferredCard) {
    cardName = preferredCard.name;
    const cardRecurring = recurringItems.filter((r) => r.account_id === preferredCard.id);
    const metrics = calculateCreditCardMetrics(preferredCard, cardRecurring, period, payments);
    availableCredit = metrics.availableCredit;
    currentUsagePercent = metrics.usagePercent;
    const newUsed = metrics.usedAmount + amount;
    resultingUsagePercent =
      metrics.creditLimit > 0
        ? Math.min(100, Math.round((newUsed / metrics.creditLimit) * 100))
        : 100;
    fitsInCardCredit = amount <= availableCredit && resultingUsagePercent <= 60;
    billingDay = preferredCard.billing_day;

    if (billingDay && billingDay >= 1 && billingDay <= 31) {
      billingAdvice = `Si compras después del día ${billingDay} en tu ${cardName}, la 1ª cuota de ${formatCLP(monthlyInstallment)} pasa al subsiguiente estado de cuenta.`;
    }
  } else {
    // Si aún no registra tarjeta, evaluar por peso sobre el flujo libre
    fitsInCardCredit = true;
    resultingUsagePercent = 25;
  }

  const baseMonthlySurplus = Math.max(0, monthlyIncome - monthlyFixedExpenses);
  const installmentWeightOnSurplus =
    baseMonthlySurplus > 0 ? monthlyInstallment / baseMonthlySurplus : 1;
  const isViableInInstallments =
    fitsInCardCredit &&
    baseMonthlySurplus > monthlyInstallment &&
    installmentWeightOnSurplus <= 0.25;

  // 3. Camino C: Meta de Ahorro Previo (apartando 10% del flujo libre mensual, piso $25.000)
  const tenPercentSurplus = Math.round(baseMonthlySurplus * 0.1);
  const monthlySavingQuota = Math.max(25000, tenPercentSurplus);
  const monthsRequired = Math.max(1, Math.ceil(amount / monthlySavingQuota));
  const estimatedReadyPeriod = shiftPeriod(period, monthsRequired);
  const estimatedReadyLabel = formatPeriodFull(estimatedReadyPeriod);

  // 4. Cruce con Liberación de Deudas Mes a Mes (Smart Debt-Release Matching)
  const milestones = getDebtReleaseMilestones(recurringItems, period, 24);
  const targetMonthlyNeed = isSubscription
    ? amount
    : paymentMode === 'installments'
    ? monthlyInstallment
    : Math.round(amount / 3);

  const matchingMilestone =
    milestones.find((m) => m.cumulativeReleasedAmount >= targetMonthlyNeed) ||
    milestones[0] ||
    null;

  let debtReleaseRecommendation: string | null = null;
  if (matchingMilestone) {
    const titlesJoined = matchingMilestone.itemTitles.slice(0, 3).join(', ');
    debtReleaseRecommendation = `En ${matchingMilestone.endLabel} dejas de pagar +${formatCLP(
      matchingMilestone.releasedMonthlyAmount
    )}/mes (${titlesJoined}). Si programas esta compra para ${
      matchingMilestone.releaseLabel
    }, la absorbes con tu flujo recién liberado sin disminuir tu capacidad de ahorro actual.`;
  }

  // 5. Indicadores Anti-Impulso: Horas de Trabajo y Costo de Oportunidad
  const hourlyWage = monthlyIncome > 0 ? monthlyIncome / 180 : 10000;
  const workHoursRequired = Math.max(0.5, Number((amount / hourlyWage).toFixed(1)));
  const workDaysRequired = Number((workHoursRequired / 8).toFixed(1));

  const savingsAccounts = accounts
    .filter((a) => a.type === 'savings')
    .map((a) => accountToSavingsAccount(a));
  const bestSavings = [...savingsAccounts].sort((a, b) => b.annualRate - a.annualRate)[0];
  const bestAnnualRate =
    bestSavings && bestSavings.annualRate > 0 ? bestSavings.annualRate : 0.045;
  const bestAnnualRatePercent = Number((bestAnnualRate * 100).toFixed(1));
  const bestSavingsAccountName =
    bestSavings && bestSavings.annualRate > 0
      ? bestSavings.name
      : 'Cuenta Rentable (4.5% ref.)';

  const opportunityCost1YearTotal = Math.round(
    amount * Math.pow(1 + bestAnnualRate / 12, 12)
  );
  const opportunityCost1YearInterest = Math.max(0, opportunityCost1YearTotal - amount);

  const currentFixedRatioPercent =
    monthlyIncome > 0 ? Math.round((monthlyFixedExpenses / monthlyIncome) * 100) : 0;
  const addedMonthlyFixed = isSubscription
    ? amount
    : paymentMode === 'installments'
    ? monthlyInstallment
    : 0;
  const newFixedRatioPercent =
    monthlyIncome > 0
      ? Math.round(((monthlyFixedExpenses + addedMonthlyFixed) / monthlyIncome) * 100)
      : 0;

  // 6. Dictamen Final del Semáforo (Luz Verde / Ámbar / Roja)
  let verdict: PurchaseViabilityVerdict = 'postpone';
  let verdictBadge = 'POSPONER';
  let verdictHeadline = 'Riesgo de Descalce · Posponer';
  let verdictExplanation = '';

  if (isSubscription) {
    const subscriptionFitsEasily =
      freeCashFlow - amount >= safeCushionForRestOfMonth && newFixedRatioPercent <= 55;
    const subscriptionFitsTight =
      baseMonthlySurplus > amount * 2 && newFixedRatioPercent <= 65;

    if (subscriptionFitsEasily) {
      verdict = 'viable_today';
      verdictBadge = 'VIABLE HOY';
      verdictHeadline = 'Suscripción Viable sin Descalce';
      verdictExplanation = `Tu flujo libre absorbe los ${formatCLP(amount)}/mes (${formatCLP(
        amount * 12
      )}/año) manteniendo tu rigidez fija en ${newFixedRatioPercent}%.`;
    } else if (subscriptionFitsTight || matchingMilestone) {
      verdict = 'viable_planned';
      verdictBadge = matchingMilestone
        ? `MEJOR EN ${formatPeriodShort(matchingMilestone.releasePeriod).toUpperCase()}`
        : 'CON PLANIFICACIÓN';
      verdictHeadline = matchingMilestone
        ? `Ideal activar en ${matchingMilestone.releaseLabel}`
        : 'Viable si reemplazas otra suscripción';
      verdictExplanation = matchingMilestone
        ? `Hoy sumaría rigidez (${newFixedRatioPercent}%), pero en ${matchingMilestone.releaseLabel} liberas +${formatCLP(
            matchingMilestone.releasedMonthlyAmount
          )}/mes.`
        : `Representa ${formatCLP(amount * 12)} al año. Conviene dar de baja una app que no uses antes de activarla.`;
    } else {
      verdict = 'postpone';
      verdictBadge = 'SOBRECARGA FIJA';
      verdictHeadline = 'Posponer Nueva Suscripción';
      verdictExplanation = `Comprometería tu margen mensual llevándote a ${newFixedRatioPercent}% de gastos fijos sobre ingreso.`;
    }
  } else if (paymentMode === 'installments') {
    if (isViableInInstallments && installmentWeightOnSurplus <= 0.12) {
      verdict = 'viable_today';
      verdictBadge = `VIABLE EN ${installmentsCount} CUOTAS`;
      verdictHeadline = `Compra Viable en ${installmentsCount} Cuotas de ${formatCLP(monthlyInstallment)}`;
      verdictExplanation = `La cuota representa solo el ${Math.round(
        installmentWeightOnSurplus * 100
      )}% de tu superávit mensual y deja tu ${cardName} en ${resultingUsagePercent}% de uso.`;
    } else if (isViableInInstallments || isCashViableToday) {
      verdict = 'viable_planned';
      verdictBadge = matchingMilestone
        ? `EN ${installmentsCount} CUOTAS O ${formatPeriodShort(matchingMilestone.releasePeriod).toUpperCase()}`
        : `EN ${installmentsCount} CUOTAS`;
      verdictHeadline = `Viable en ${installmentsCount} Cuotas (${formatCLP(monthlyInstallment)}/mes)`;
      verdictExplanation = `Al contado golpearía tu liquidez diaria (${formatCLP(
         Math.max(0, resultingSafePerDay)
      )}/día), pero en ${installmentsCount} cuotas sin interés cabe en tu flujo mensual.`;
    } else {
      verdict = 'postpone';
      verdictBadge = matchingMilestone
        ? `MEJOR EN ${formatPeriodShort(matchingMilestone.releasePeriod).toUpperCase()}`
        : 'POSPONER';
      verdictHeadline = !fitsInCardCredit
        ? `Excede umbral prudente en ${cardName} (${resultingUsagePercent}%)`
        : 'Cuota compromete tu margen libre';
      verdictExplanation = matchingMilestone
        ? `Conviene esperar a ${matchingMilestone.releaseLabel} cuando liberas +${formatCLP(
            matchingMilestone.releasedMonthlyAmount
          )}/mes.`
        : `Ahorrando ${formatCLP(monthlySavingQuota)}/mes lo compras al contado en ${monthsRequired} ${
            monthsRequired === 1 ? 'mes' : 'meses'
          } (${estimatedReadyLabel}).`;
    }
  } else {
    // Pago único al contado (one_time_cash)
    if (isCashViableToday) {
      verdict = 'viable_today';
      verdictBadge = 'VIABLE HOY';
      verdictHeadline = 'Compra Viable al Contado Hoy';
      verdictExplanation = `Cuentas con margen seguro inmediato (${formatCLP(
        safeAvailableToday
      )}) y tu presupuesto diario queda saludable en ${formatCLP(resultingSafePerDay)}/día.`;
    } else if (isViableInInstallments || monthsRequired <= 3) {
      verdict = 'viable_planned';
      verdictBadge = isViableInInstallments
        ? `EN ${installmentsCount} CUOTAS`
        : matchingMilestone
        ? `MEJOR EN ${formatPeriodShort(matchingMilestone.releasePeriod).toUpperCase()}`
        : `AHORRO ${monthsRequired}M`;
      verdictHeadline = isViableInInstallments
        ? `Mejor en ${installmentsCount} Cuotas (${formatCLP(monthlyInstallment)}/mes) o Ahorro`
        : `Meta alcanzable en ${monthsRequired} ${monthsRequired === 1 ? 'mes' : 'meses'}`;
      verdictExplanation = `Al contado hoy reduciría tu presupuesto diario a ${formatCLP(
        Math.max(0, resultingSafePerDay)
      )}/día. En ${installmentsCount} cuotas sin interés pagas solo ${formatCLP(
        monthlyInstallment
      )}/mes.`;
    } else {
      verdict = 'postpone';
      verdictBadge = matchingMilestone
        ? `MEJOR EN ${formatPeriodShort(matchingMilestone.releasePeriod).toUpperCase()}`
        : 'POSPONER';
      verdictHeadline = matchingMilestone
        ? `Programar para ${matchingMilestone.releaseLabel}`
        : 'Posponer y Construir Fondo Previo';
      verdictExplanation =
        debtReleaseRecommendation ||
        `Comprarlo hoy descalzaría tu liquidez del mes. Ahorrando ${formatCLP(
          monthlySavingQuota
        )}/mes lo adquieres sin deuda en ${estimatedReadyLabel}.`;
    }
  }

  return {
    itemId: item.id,
    verdict,
    verdictBadge,
    verdictHeadline,
    verdictExplanation,
    cashPath: {
      isViableToday: isCashViableToday,
      safeAvailableToday,
      currentSafePerDay,
      resultingSafePerDay: Math.max(0, resultingSafePerDay),
      remainingDaysInMonth,
    },
    installmentsPath: {
      installmentsCount,
      monthlyInstallment,
      cardId: preferredCard?.id || null,
      cardName,
      availableCredit,
      currentUsagePercent,
      resultingUsagePercent,
      fitsInCardCredit,
      billingDay,
      billingAdvice,
      isViableInInstallments,
    },
    savingsGoalPath: {
      monthlySavingQuota,
      monthsRequired,
      estimatedReadyPeriod,
      estimatedReadyLabel,
    },
    debtReleaseMatch: {
      hasUpcomingRelease: Boolean(matchingMilestone),
      optimalPurchasePeriod: matchingMilestone?.releasePeriod || null,
      optimalPurchaseLabel: matchingMilestone?.releaseLabel || null,
      endPeriodLabel: matchingMilestone?.endLabel || null,
      releasedMonthlyAmount: matchingMilestone?.releasedMonthlyAmount || 0,
      releasedItemTitles: matchingMilestone?.itemTitles || [],
      recommendationText: debtReleaseRecommendation,
    },
    antiImpulse: {
      hourlyWage: Math.round(hourlyWage),
      workHoursRequired,
      workDaysRequired,
      bestSavingsAccountName,
      bestAnnualRatePercent,
      opportunityCost1YearTotal,
      opportunityCost1YearInterest,
      isSubscription,
      annualizedSubscriptionCost: amount * 12,
      threeYearSubscriptionCost: amount * 36,
      currentFixedRatioPercent,
      newFixedRatioPercent,
    },
  };
}

/**
 * Simula el impacto combinado de múltiples futuras compras seleccionadas en el Modo Carrito.
 */
export function evaluateFuturePurchasesCart(
  selectedItems: FuturePurchase[],
  context: {
    period: string;
    accounts: Account[];
    recurringItems: RecurringItem[];
    variableExpenses?: VariableExpense[];
    payments?: MonthlyPayment[];
    currentHealthScore?: number;
  }
): FuturePurchaseCartSimulation {
  const {
    period,
    accounts,
    recurringItems,
    variableExpenses = [],
    payments = [],
    currentHealthScore = 85,
  } = context;

  const activeRecurring = recurringItems.filter((r) => isItemActiveInMonth(r, period));
  const monthlyIncome = activeRecurring
    .filter((r) => r.type === 'income')
    .reduce((sum, r) => sum + r.amount, 0);
  const monthlyFixedExpenses = activeRecurring
    .filter((r) => r.type === 'expense')
    .reduce((sum, r) => sum + r.amount, 0);
  const variableSpentTotal = variableExpenses
    .filter((v) => (v.period || v.date?.slice(0, 7)) === period)
    .reduce((sum, v) => sum + v.amount, 0);

  const currentFreeCashFlow = monthlyIncome - monthlyFixedExpenses - variableSpentTotal;

  const now = new Date();
  const [py, pm] = period.split('-').map(Number);
  const isCurrentCalendarMonth =
    py === now.getFullYear() && pm === now.getMonth() + 1;
  const totalDaysInMonth = new Date(py || now.getFullYear(), pm || now.getMonth() + 1, 0).getDate();
  const remainingDaysInMonth = isCurrentCalendarMonth
    ? Math.max(1, totalDaysInMonth - now.getDate() + 1)
    : totalDaysInMonth;

  const checkingRawTotal = accounts
    .filter((a) => a.type === 'checking')
    .reduce((sum, a) => sum + (a.current_balance || 0), 0);
  const checkingAvailableAfterVar = Math.max(0, checkingRawTotal - variableSpentTotal);
  const paidRecurringIds = new Set(
    payments
      .filter((p) => p.target_type === 'recurring_item' && p.period === period && p.is_paid)
      .map((p) => p.target_id)
  );
  const pendingFixedExpenses = activeRecurring
    .filter((r) => r.type === 'expense' && !paidRecurringIds.has(r.id))
    .reduce((sum, r) => sum + r.amount, 0);

  const effectiveFreeBudget = Math.max(
    currentFreeCashFlow,
    checkingAvailableAfterVar - pendingFixedExpenses
  );
  const currentSafePerDay = Math.max(
    0,
    Math.round(effectiveFreeBudget / remainingDaysInMonth)
  );

  let totalCatalogValue = 0;
  let immediateCashOutflow = 0;
  let additionalInstallmentsMonthly = 0;
  let additionalSubscriptionsMonthly = 0;

  for (const item of selectedItems) {
    const amt = Math.max(0, item.amount || 0);
    totalCatalogValue += amt;
    if (item.payment_mode === 'recurring_subscription' || item.category === 'suscripcion') {
      additionalSubscriptionsMonthly += amt;
    } else if (item.payment_mode === 'installments') {
      const n = Math.max(1, item.installments_count || 3);
      additionalInstallmentsMonthly += Math.round(amt / n);
    } else {
      immediateCashOutflow += amt;
    }
  }

  const additionalMonthlyOutflow =
    additionalInstallmentsMonthly + additionalSubscriptionsMonthly;
  const totalThisMonthImpact = immediateCashOutflow + additionalMonthlyOutflow;
  const projectedFreeCashFlow = currentFreeCashFlow - totalThisMonthImpact;
  const projectedSafePerDay = Math.max(
    0,
    Math.round((effectiveFreeBudget - totalThisMonthImpact) / remainingDaysInMonth)
  );

  // Estimar impacto en el Score de Salud Financiera (0-100)
  let scorePenalty = 0;
  if (projectedFreeCashFlow < 0) scorePenalty += 25;
  else if (projectedSafePerDay < 8000 && totalThisMonthImpact > 0) scorePenalty += 12;

  const newFixedRatio =
    monthlyIncome > 0
      ? ((monthlyFixedExpenses + additionalMonthlyOutflow) / monthlyIncome) * 100
      : 0;
  if (newFixedRatio > 65) scorePenalty += 15;
  else if (newFixedRatio > 55 && additionalMonthlyOutflow > 0) scorePenalty += 8;

  const projectedHealthScore = Math.max(
    10,
    Math.min(100, Math.round(currentHealthScore - scorePenalty))
  );

  let cartVerdict: PurchaseViabilityVerdict = 'viable_today';
  let cartVerdictLabel = 'CARRITO VIABLE HOY';
  if (selectedItems.length === 0) {
    cartVerdict = 'viable_today';
    cartVerdictLabel = 'SELECCIONA ÍTEMS PARA SIMULAR';
  } else if (projectedFreeCashFlow < 0 || projectedSafePerDay < 4000) {
    cartVerdict = 'postpone';
    cartVerdictLabel = 'RIESGO DE DESCALCE COMBINADO';
  } else if (projectedSafePerDay < 8000 || scorePenalty >= 10) {
    cartVerdict = 'viable_planned';
    cartVerdictLabel = 'ESCALONAR COMPRAS EN MESES';
  }

  return {
    selectedCount: selectedItems.length,
    totalCatalogValue,
    immediateCashOutflow,
    additionalMonthlyOutflow,
    additionalInstallmentsMonthly,
    additionalSubscriptionsMonthly,
    currentFreeCashFlow,
    projectedFreeCashFlow,
    currentSafePerDay,
    projectedSafePerDay,
    currentHealthScore,
    projectedHealthScore,
    cartVerdict,
    cartVerdictLabel,
  };
}

// ============================================================================
// FASE 6: MÓDULO DE PROYECTOS & VACACIONES (CUOTAS CON/SIN INTERÉS MULTICUENTA)
// ============================================================================

export interface ChileCreditCardRatePreset {
  id: 'none' | 'card_avg' | 'card_tmc_mid' | 'card_tmc_short';
  label: string;
  shortLabel: string;
  monthlyRatePercent: number;
  description: string;
}

/**
 * Tasas referenciales de tarjetas de crédito en Chile (CMF Chile · Certificado Nov 2026)
 * Siempre editables por el usuario según su estado de cuenta o simulador bancario.
 */
export const CHILE_CREDIT_CARD_INTEREST_PRESETS: ChileCreditCardRatePreset[] = [
  {
    id: 'none',
    label: 'Sin Interés (0%)',
    shortLabel: '0% Contado',
    monthlyRatePercent: 0,
    description: 'Cuotas precio contado sin recargo financiero',
  },
  {
    id: 'card_avg',
    label: 'Promedio TC Chile (~2,1%/mes)',
    shortLabel: '2,1%/mes',
    monthlyRatePercent: 2.1,
    description: 'Referencia promedio bancario/retail (~25,2% anual lineal)',
  },
  {
    id: 'card_tmc_mid',
    label: 'Tope Ref. CMF ≤ 50 UF (~2,9%/mes)',
    shortLabel: '2,9%/mes',
    monthlyRatePercent: 2.9,
    description: 'Referencial bajo TMC CMF Nov 2026 (41,12% anual ≥ 90 días)',
  },
  {
    id: 'card_tmc_short',
    label: 'Corto Plazo < 90d CMF (~3,5%/mes)',
    shortLabel: '3,5%/mes',
    monthlyRatePercent: 3.5,
    description: 'Referencial operaciones < 90 días (TMC 46,89% anual)',
  },
];

export interface ProjectAmortizationRow {
  installmentNumber: number;
  period: string;
  periodLabel: string;
  quota: number;
  principalPart: number;
  interestPart: number;
  remainingBalance: number;
}

export interface ProjectInstallmentPlan {
  principalAmount: number;
  iteTaxAmount: number;
  financedPrincipal: number;
  installmentsCount: number;
  interestMode: 'none' | 'card_reference' | 'savings_yield' | 'custom' | 'bank_quota';
  monthlyInterestRatePercent: number;
  annualLinearRatePercent: number;
  caeEquivalentPercent: number;
  monthlyInstallment: number;
  totalWithInterest: number;
  totalInterestPaid: number;
  zeroInterestMonthlyQuota: number;
  extraMonthlyVsNoInterest: number;
  extraTotalVsNoInterest: number;
  startPeriod: string;
  endPeriod: string;
  schedule: ProjectAmortizationRow[];
}

function solveImpliedMonthlyRate(
  principal: number,
  installments: number,
  targetQuota: number
): number {
  if (principal <= 0 || installments <= 1 || targetQuota * installments <= principal) {
    return 0;
  }
  let low = 0;
  let high = 0.25;
  for (let iter = 0; iter < 40; iter++) {
    const mid = (low + high) / 2;
    const est = (principal * mid) / (1 - Math.pow(1 + mid, -installments));
    if (est < targetQuota) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

/**
 * Calcula el plan de cuotas y tabla de amortización francesa (con o sin interés)
 * para un tramo de Proyecto / Vacaciones en CLP.
 */
export function calculateProjectInstallmentPlan(params: {
  principalAmount: number;
  installmentsCount: number;
  interestMode: 'none' | 'card_reference' | 'savings_yield' | 'custom' | 'bank_quota';
  monthlyInterestRatePercent?: number;
  startPeriod?: string;
  includeIte?: boolean;
  explicitBankQuota?: number;
}): ProjectInstallmentPlan {
  const principalAmount = Math.max(0, Math.round(params.principalAmount || 0));
  const installmentsCount = Math.max(
    1,
    Math.min(60, Math.round(params.installmentsCount || 1))
  );
  const startPeriod = toYearMonth(params.startPeriod) || getCurrentPeriod();
  const endPeriod =
    installmentsCount === 1
      ? startPeriod
      : shiftPeriod(startPeriod, installmentsCount - 1);

  const includeIte = Boolean(params.includeIte);
  const iteRate = includeIte ? Math.min(0.008, installmentsCount * 0.00066) : 0;
  const iteTaxAmount = Math.round(principalAmount * iteRate);
  const financedPrincipal = principalAmount + iteTaxAmount;

  const zeroInterestMonthlyQuota =
    installmentsCount > 0
      ? Math.round(principalAmount / installmentsCount)
      : principalAmount;

  let monthlyRateDecimal = 0;
  let explicitQuota: number | null = null;

  if (params.interestMode === 'bank_quota' && (params.explicitBankQuota || 0) > 0) {
    explicitQuota = Math.round(params.explicitBankQuota!);
    monthlyRateDecimal = solveImpliedMonthlyRate(
      financedPrincipal,
      installmentsCount,
      explicitQuota
    );
  } else if (params.interestMode !== 'none') {
    monthlyRateDecimal =
      Math.max(0, Number(params.monthlyInterestRatePercent || 0)) / 100;
  }

  const schedule: ProjectAmortizationRow[] = [];
  let remaining = financedPrincipal;
  let monthlyInstallment = 0;

  if (monthlyRateDecimal <= 0 || financedPrincipal <= 0) {
    const baseQuota =
      explicitQuota !== null
        ? explicitQuota
        : installmentsCount > 0
          ? Math.round(financedPrincipal / installmentsCount)
          : financedPrincipal;
    monthlyInstallment = baseQuota;

    for (let k = 1; k <= installmentsCount; k++) {
      const pPeriod = shiftPeriod(startPeriod, k - 1);
      const principalPart =
        k === installmentsCount
          ? remaining
          : Math.min(remaining, baseQuota);
      const quota =
        explicitQuota !== null && k < installmentsCount
          ? explicitQuota
          : principalPart;
      remaining = Math.max(0, remaining - principalPart);
      schedule.push({
        installmentNumber: k,
        period: pPeriod,
        periodLabel: formatPeriodShort(pPeriod),
        quota,
        principalPart,
        interestPart: Math.max(0, quota - principalPart),
        remainingBalance: remaining,
      });
    }
  } else {
    const rawQuota =
      explicitQuota !== null
        ? explicitQuota
        : (financedPrincipal * monthlyRateDecimal) /
          (1 - Math.pow(1 + monthlyRateDecimal, -installmentsCount));
    monthlyInstallment = Math.round(rawQuota);

    for (let k = 1; k <= installmentsCount; k++) {
      const pPeriod = shiftPeriod(startPeriod, k - 1);
      const interestPart = Math.round(remaining * monthlyRateDecimal);
      let principalPart = 0;
      let quota = monthlyInstallment;

      if (k === installmentsCount) {
        principalPart = remaining;
        quota =
          explicitQuota !== null
            ? Math.max(principalPart, explicitQuota)
            : principalPart + interestPart;
        remaining = 0;
      } else {
        principalPart = Math.max(
          0,
          Math.min(remaining, monthlyInstallment - interestPart)
        );
        quota = principalPart + interestPart;
        remaining = Math.max(0, remaining - principalPart);
      }

      schedule.push({
        installmentNumber: k,
        period: pPeriod,
        periodLabel: formatPeriodShort(pPeriod),
        quota,
        principalPart,
        interestPart: Math.max(0, quota - principalPart),
        remainingBalance: remaining,
      });
    }
  }

  const totalWithInterest = schedule.reduce((sum, r) => sum + r.quota, 0);
  const totalInterestPaid = Math.max(
    0,
    totalWithInterest - principalAmount - iteTaxAmount
  );
  const monthlyInterestRatePercent = Number((monthlyRateDecimal * 100).toFixed(2));
  const annualLinearRatePercent = Number(
    (monthlyInterestRatePercent * 12).toFixed(1)
  );
  const caeEquivalentPercent = Number(
    ((Math.pow(1 + monthlyRateDecimal, 12) - 1) * 100).toFixed(1)
  );

  return {
    principalAmount,
    iteTaxAmount,
    financedPrincipal,
    installmentsCount,
    interestMode: params.interestMode,
    monthlyInterestRatePercent,
    annualLinearRatePercent,
    caeEquivalentPercent,
    monthlyInstallment,
    totalWithInterest,
    totalInterestPaid,
    zeroInterestMonthlyQuota,
    extraMonthlyVsNoInterest: Math.max(
      0,
      monthlyInstallment - zeroInterestMonthlyQuota
    ),
    extraTotalVsNoInterest: Math.max(0, totalWithInterest - principalAmount),
    startPeriod,
    endPeriod,
    schedule,
  };
}

export interface ProjectTrancheAccountImpact {
  accountId: string;
  accountName: string;
  accountType: 'checking' | 'credit_card' | 'savings';
  currentAvailable: number;
  currentLimitOrBalance: number;
  currentUsagePercent: number;
  projectedUsagePercent: number;
  fitsLimit: boolean;
  fitsComfortably: boolean;
  isSharedSavings: boolean;
  savingsAnnualRatePercent: number;
  billingDay: number | null;
  statusMessage: string;
}

/**
 * Evalúa el impacto real de un tramo de proyecto sobre la cuenta origen seleccionada
 * (cupo disponible de tarjeta, saldo disponible de cuenta de ahorro o liquidez mensual en vista/corriente).
 */
export function evaluateProjectTrancheAccountImpact(params: {
  account: Account;
  principalAmount: number;
  totalWithInterest: number;
  period: string;
  recurringItems: RecurringItem[];
  payments?: MonthlyPayment[];
  variableExpenses?: VariableExpense[];
  monthlyCheckingBalance?: number | null;
}): ProjectTrancheAccountImpact {
  const {
    account,
    principalAmount,
    totalWithInterest,
    period,
    recurringItems,
    payments,
    variableExpenses = [],
    monthlyCheckingBalance,
  } = params;
  const cleanPrincipal = Math.max(0, Math.round(principalAmount || 0));
  const cleanTotal = Math.max(cleanPrincipal, Math.round(totalWithInterest || 0));

  if (account.type === 'credit_card') {
    const cardExpenses = recurringItems.filter(
      (r) => r.account_id === account.id && r.type === 'expense'
    );
    const metrics = calculateCreditCardMetrics(account, cardExpenses, period, payments);
    const newUsed = metrics.usedAmount + cleanTotal;
    const projectedUsagePercent =
      metrics.creditLimit > 0
        ? Math.min(100, Math.round((newUsed / metrics.creditLimit) * 100))
        : 100;
    const fitsLimit = cleanTotal <= metrics.availableCredit;
    const fitsComfortably = fitsLimit && projectedUsagePercent <= 65;

    let statusMessage = '';
    if (!fitsLimit) {
      statusMessage = `El total comprometido (${formatCLP(cleanTotal)}) supera tu cupo disponible actual (${formatCLP(metrics.availableCredit)}).`;
    } else if (!fitsComfortably) {
      statusMessage = `Cabe en tu cupo (${formatCLP(metrics.availableCredit)}), pero elevaría el uso al ${projectedUsagePercent}%.`;
    } else {
      statusMessage = `Cupo suficiente: quedarían ${formatCLP(Math.max(0, metrics.availableCredit - cleanTotal))} libres (${projectedUsagePercent}% uso).`;
    }

    return {
      accountId: account.id,
      accountName: account.name,
      accountType: 'credit_card',
      currentAvailable: metrics.availableCredit,
      currentLimitOrBalance: metrics.creditLimit,
      currentUsagePercent: metrics.usagePercent,
      projectedUsagePercent,
      fitsLimit,
      fitsComfortably,
      isSharedSavings: false,
      savingsAnnualRatePercent: 0,
      billingDay: account.billing_day,
      statusMessage,
    };
  }

  if (account.type === 'savings') {
    const currentBal = Math.max(0, account.current_balance || 0);
    const fitsLimit = cleanPrincipal <= currentBal;
    const remaining = Math.max(0, currentBal - cleanPrincipal);
    const pctUsed =
      currentBal > 0 ? Math.min(100, Math.round((cleanPrincipal / currentBal) * 100)) : 100;
    const isShared = Boolean(account.is_shared);

    let statusMessage = '';
    if (!fitsLimit) {
      statusMessage = `Supera el saldo actual de ${account.name} (${formatCLP(currentBal)}).`;
    } else if (isShared) {
      statusMessage = `Cuenta compartida en pareja: quedarían ${formatCLP(remaining)}. Considera si corresponde reponer cuotas solo desde tu parte.`;
    } else {
      statusMessage = `Saldo suficiente: quedarían ${formatCLP(remaining)} en ${account.name} (${pctUsed}% utilizado).`;
    }

    return {
      accountId: account.id,
      accountName: account.name,
      accountType: 'savings',
      currentAvailable: currentBal,
      currentLimitOrBalance: currentBal,
      currentUsagePercent: 0,
      projectedUsagePercent: pctUsed,
      fitsLimit,
      fitsComfortably: fitsLimit && pctUsed <= 80,
      isSharedSavings: isShared,
      savingsAnnualRatePercent: Number(account.interest_rate_annual || 0),
      billingDay: null,
      statusMessage,
    };
  }

  // Cuenta Vista / Corriente
  const baseInMonth =
    monthlyCheckingBalance !== undefined && monthlyCheckingBalance !== null
      ? monthlyCheckingBalance
      : account.current_balance || 0;
  const spentInMonth = variableExpenses
    .filter(
      (e) =>
        (e.period || e.date?.slice(0, 7)) === period &&
        e.account_id === account.id
    )
    .reduce((sum, e) => sum + e.amount, 0);
  const currentAvailable = Math.max(0, baseInMonth - spentInMonth);
  const fitsLimit = cleanPrincipal <= currentAvailable;
  const remaining = Math.max(0, currentAvailable - cleanPrincipal);
  const pctUsed =
    currentAvailable > 0
      ? Math.min(100, Math.round((cleanPrincipal / currentAvailable) * 100))
      : 100;

  return {
    accountId: account.id,
    accountName: account.name,
    accountType: 'checking',
    currentAvailable,
    currentLimitOrBalance: baseInMonth,
    currentUsagePercent: 0,
    projectedUsagePercent: pctUsed,
    fitsLimit,
    fitsComfortably: fitsLimit && pctUsed <= 85,
    isSharedSavings: false,
    savingsAnnualRatePercent: 0,
    billingDay: null,
    statusMessage: fitsLimit
      ? `Disponible en ${formatPeriodShort(period)}: quedarían ${formatCLP(remaining)} libres en esta cuenta.`
      : `El monto (${formatCLP(cleanPrincipal)}) excede el disponible de ${formatPeriodShort(period)} (${formatCLP(currentAvailable)}).`,
  };
}


