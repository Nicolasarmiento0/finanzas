// Motor puro de métricas, zona horaria, parser CLP y auto-categorización para Widgets de iPhone & Apple Pay.
// Mantiene paridad contable exacta con src/components/finance/WalletSection.tsx,
// src/components/finance/FixedItemsSection.tsx y src/lib/finance.ts.

export interface WidgetAccountInput {
  id: string;
  user_id: string;
  name: string;
  type: 'checking' | 'credit_card' | 'savings' | 'loan';
  current_balance: number;
  credit_limit: number;
  billing_day: number | null;
  card_brand: string | null;
}

export interface WidgetRecurringItemInput {
  id: string;
  account_id: string;
  account_name?: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  start_date: string;
  end_date: string | null;
  installments_count: number | null;
  total_purchase_amount: number | null;
  is_active: number | boolean;
}

export interface WidgetMonthlyPaymentInput {
  id: string;
  target_type: 'recurring_item' | 'loan_installment' | 'credit_card';
  target_id: string;
  period: string;
  is_paid: number | boolean;
  paid_at: string;
}

export interface WidgetVariableExpenseInput {
  id: string;
  account_id: string | null;
  account_name?: string | null;
  title: string;
  amount: number;
  category: string;
  period: string;
  date: string;
  notes: string | null;
  created_at: string;
}

export interface WidgetMonthlyCheckingBalanceInput {
  account_id: string;
  period: string;
  initial_balance: number;
}

export interface TimeContext {
  timeZone: string;
  todayStr: string;
  currentPeriod: string;
  year: number;
  month: number;
  day: number;
  lastDayOfCurrentMonth: number;
}

export interface WalletCheckingAccountSummary {
  id: string;
  name: string;
  base_balance: number;
  spent_in_period: number;
  available_balance: number;
}

export interface WalletWidgetSummary {
  period: string;
  base_balance: number;
  spent_variables: number;
  available_balance: number;
  spent_ratio: number;
  elapsed_month_ratio: number;
  remaining_days: number;
  daily_safe_to_spend: number;
  status: 'healthy' | 'warning' | 'danger' | 'depleted';
  pace_alert: boolean;
  expenses_count: number;
  last_expense: {
    id: string;
    title: string;
    amount: number;
    category: string;
    date: string;
    account_name: string | null;
  } | null;
  checking_accounts: WalletCheckingAccountSummary[];
  default_checking_account_id: string | null;
}

export interface FixedChecklistItemSummary {
  target_type: 'recurring_item' | 'credit_card';
  target_id: string;
  title: string;
  amount: number;
  category: string;
  account_id: string;
  account_name: string;
  is_paid: boolean;
  billing_day: number | null;
  is_urgent: boolean;
}

export interface FixedWidgetSummary {
  period: string;
  period_label: string;
  period_short: string;
  total_income: number;
  active_incomes_count: number;
  total_standalone_expenses: number;
  total_card_debt: number;
  total_commitments: number;
  paid_amount: number;
  pending_amount: number;
  monthly_surplus: number;
  paid_count: number;
  total_count: number;
  paid_percent: number;
  is_all_paid: boolean;
  has_urgent_card: boolean;
  pending_items: FixedChecklistItemSummary[];
  checklist_items: FixedChecklistItemSummary[];
  available_accounts: Array<{
    id: string;
    name: string;
    type: 'checking' | 'credit_card' | 'savings' | 'loan';
  }>;
  default_fixed_account_id: string | null;
}

export const DEFAULT_TIME_ZONE = 'America/Santiago';

export const SHARED_VARIABLE_CATEGORIES = [
  'alimentacion',
  'bebidas',
  'transporte',
  'entretenimiento',
  'prestamo',
  'general',
] as const;

export const FIXED_QUICK_CATEGORIES = [
  'fijo',
  'vivienda',
  'suscripciones',
  'transporte',
  'educacion',
  'prestamo',
  'servicios',
] as const;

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

export function resolveTimeContext(tzInput?: string | null, nowDate: Date = new Date()): TimeContext {
  let timeZone = DEFAULT_TIME_ZONE;
  if (tzInput && tzInput.trim().length > 0 && tzInput.trim().length <= 64) {
    try {
      new Intl.DateTimeFormat('en-CA', { timeZone: tzInput.trim() }).format(nowDate);
      timeZone = tzInput.trim();
    } catch {
      timeZone = DEFAULT_TIME_ZONE;
    }
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(nowDate);

  const year = Number(parts.find((p) => p.type === 'year')?.value || nowDate.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value || nowDate.getUTCMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value || nowDate.getUTCDate());
  const lastDayOfCurrentMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const monthPad = String(month).padStart(2, '0');
  const dayPad = String(day).padStart(2, '0');

  return {
    timeZone,
    todayStr: `${year}-${monthPad}-${dayPad}`,
    currentPeriod: `${year}-${monthPad}`,
    year,
    month,
    day,
    lastDayOfCurrentMonth,
  };
}

export function toYearMonth(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  return null;
}

export function shiftPeriod(period: string, deltaMonths: number): string {
  const [y, m] = period.split('-').map(Number);
  if (!y || !m) return period;
  const totalMonths = y * 12 + (m - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

export function diffPeriodsInMonthsRaw(fromPeriod: string, toPeriod: string): number {
  const [y1, m1] = fromPeriod.split('-').map(Number);
  const [y2, m2] = toPeriod.split('-').map(Number);
  if (!y1 || !m1 || !y2 || !m2) return 0;
  return (y2 - y1) * 12 + (m2 - m1);
}

export function formatPeriodFull(period: string): string {
  const ym = toYearMonth(period);
  if (!ym) return period;
  const [y, m] = ym.split('-').map(Number);
  const monthName = MONTH_NAMES_FULL[(m || 1) - 1] || '';
  return `${monthName} ${y}`;
}

export function formatPeriodShort(period: string): string {
  const ym = toYearMonth(period);
  if (!ym) return period;
  const [y, m] = ym.split('-').map(Number);
  const monthName = MONTH_NAMES_SHORT[(m || 1) - 1] || '';
  return `${monthName} ${y}`;
}

export function formatClp(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const isNegative = rounded < 0;
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isNegative ? '-' : ''}$${digits}`;
}

export function getDefaultDateForPeriod(period: string, timeCtx: TimeContext): string {
  const targetYM = toYearMonth(period) || timeCtx.currentPeriod;
  if (targetYM === timeCtx.currentPeriod) {
    return timeCtx.todayStr;
  }
  return `${targetYM}-01`;
}

export function getRemainingDaysInMonth(period: string, timeCtx: TimeContext): number {
  const ym = toYearMonth(period) || timeCtx.currentPeriod;
  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (ym === timeCtx.currentPeriod) {
    return Math.max(1, lastDay - timeCtx.day + 1);
  }
  return lastDay;
}

/**
 * Parsea montos CLP enviados desde Apple Shortcuts, Apple Pay o formularios manuales.
 * Soporta formatos chilenos ("$6.500", "CLP 1.250.000", "6.500,00") y US ("6,500.00", "6500.00").
 */
export function parseClpAmount(
  raw: unknown,
  options?: { allowNegativeSign?: boolean }
): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    const val = options?.allowNegativeSign ? Math.abs(raw) : raw;
    const rounded = Math.round(val);
    return rounded > 0 ? rounded : null;
  }

  if (typeof raw !== 'string') return null;

  let text = raw.trim();
  if (!text) return null;

  const hasLeadingMinus = /^[-−]/.test(text) || /^CLP\s*[-−]/i.test(text) || /^\$\s*[-−]/.test(text);
  if (hasLeadingMinus && !options?.allowNegativeSign) {
    return null;
  }

  // Limpiar símbolos de moneda, espacios y signos
  text = text.replace(/CLP/gi, '').replace(/[\$\s\u00A0+−-]/g, '');
  // Permitir solo dígitos, puntos y comas
  text = text.replace(/[^0-9.,]/g, '');
  if (!text) return null;

  const hasDot = text.includes('.');
  const hasComma = text.includes(',');

  let parsedFloat: number;

  if (hasDot && hasComma) {
    // El último separador define el decimal (ej: "6.500,00" -> decimal ',', "6,500.00" -> decimal '.')
    const lastDot = text.lastIndexOf('.');
    const lastComma = text.lastIndexOf(',');
    if (lastComma > lastDot) {
      parsedFloat = Number(text.replace(/\./g, '').replace(',', '.'));
    } else {
      parsedFloat = Number(text.replace(/,/g, ''));
    }
  } else if (hasDot) {
    // Ejemplos chilenos: "6.500" o "1.250.000" -> separador de miles
    if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
      parsedFloat = Number(text.replace(/\./g, ''));
    } else if (/^\d+\.\d{1,2}$/.test(text)) {
      parsedFloat = Number(text);
    } else {
      parsedFloat = Number(text.replace(/\./g, ''));
    }
  } else if (hasComma) {
    // Ejemplos: "6,500" o "1,250,000" -> miles; "6500,00" -> decimal
    if (/^\d{1,3}(,\d{3})+$/.test(text)) {
      parsedFloat = Number(text.replace(/,/g, ''));
    } else if (/^\d+,\d{1,2}$/.test(text)) {
      parsedFloat = Number(text.replace(',', '.'));
    } else {
      parsedFloat = Number(text.replace(/,/g, ''));
    }
  } else {
    parsedFloat = Number(text);
  }

  if (!Number.isFinite(parsedFloat)) return null;
  const rounded = Math.round(parsedFloat);
  return rounded > 0 ? rounded : null;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const VARIABLE_CATEGORY_ALIASES: Record<string, string> = {
  alimentacion: 'alimentacion',
  comida: 'alimentacion',
  almuerzo: 'alimentacion',
  supermercado: 'alimentacion',
  bebidas: 'bebidas',
  bebida: 'bebidas',
  cafe: 'bebidas',
  transporte: 'transporte',
  uber: 'transporte',
  metro: 'transporte',
  entretenimiento: 'entretenimiento',
  ocio: 'entretenimiento',
  salidas: 'entretenimiento',
  prestamo: 'prestamo',
  deuda: 'prestamo',
  general: 'general',
  compras: 'general',
  varios: 'general',
};

const MERCHANT_RULES: Array<{ category: string; keywords: string[] }> = [
  {
    category: 'bebidas',
    keywords: [
      'starbucks',
      'dunkin',
      'juan valdez',
      'coffee',
      'cafeteria',
      'cafe',
      'marley coffee',
      'tim hortons',
      'smoothie',
      'boba',
      'botilleria',
      'cerveceria',
      'bar ',
      'pub ',
    ],
  },
  {
    category: 'transporte',
    keywords: [
      'metro',
      'bip',
      'red movilidad',
      'uber trip',
      'uber *trip',
      'uber',
      'cabify',
      'didi',
      'indrive',
      'copec',
      'shell',
      'petrobras',
      'aramco',
      'enex',
      'terpel',
      'bencina',
      'combustible',
      'estacionamiento',
      'parking',
      'saba',
      'peaje',
      'autopista',
      'costanera',
      'vespucio',
      'turbus',
      'pullman',
      'latam',
      'jetsmart',
      'sky airline',
    ],
  },
  {
    category: 'alimentacion',
    keywords: [
      'jumbo',
      'lider',
      'unimarc',
      'santa isabel',
      'tottus',
      'acuenta',
      'ekono',
      'alvi',
      'mayorista',
      'spid',
      'oxxo',
      'ok market',
      'pronto',
      'pedidosya',
      'uber eats',
      'ubereats',
      'rappi',
      'mcdonald',
      'burger king',
      'kfc',
      'subway',
      'domino',
      'papa john',
      'little caesars',
      'wendy',
      'doggis',
      'juan maestro',
      'pedro juan',
      'castano',
      'panaderia',
      'pasteleria',
      'almacen',
      'verduleria',
      'carniceria',
      'sushi',
      'pizza',
      'restaurant',
      'restaurante',
      'cocina',
      'almuerzo',
      'casino',
      'supermercado',
      'minimarket',
      'mercado',
    ],
  },
  {
    category: 'entretenimiento',
    keywords: [
      'cinepolis',
      'cinemark',
      'cineplanet',
      'hoyts',
      'cine',
      'ticketmaster',
      'puntoticket',
      'passline',
      'teatro',
      'concierto',
      'bowling',
      'fantasilandia',
      'steam',
      'playstation',
      'nintendo',
      'xbox',
      'spotify',
      'netflix',
      'disney',
      'hbo',
      'twitch',
    ],
  },
  {
    category: 'prestamo',
    keywords: ['prestamo', 'cuota', 'devolucion', 'deuda'],
  },
];

export function normalizeVariableCategory(raw?: string | null): string | null {
  if (!raw) return null;
  const clean = normalizeText(raw);
  if (!clean) return null;
  if (VARIABLE_CATEGORY_ALIASES[clean]) return VARIABLE_CATEGORY_ALIASES[clean];
  for (const [alias, canonical] of Object.entries(VARIABLE_CATEGORY_ALIASES)) {
    if (clean.includes(alias)) return canonical;
  }
  return null;
}

export function inferCategoryFromMerchant(
  merchant: string,
  explicitCategory?: string | null
): string {
  const normalizedExplicit = normalizeVariableCategory(explicitCategory);
  if (normalizedExplicit) return normalizedExplicit;

  const clean = ` ${normalizeText(merchant)} `;
  // Evaluar Uber Eats antes de Uber transporte para evitar falsos positivos
  if (clean.includes('uber eats') || clean.includes('ubereats')) {
    return 'alimentacion';
  }

  for (const rule of MERCHANT_RULES) {
    for (const kw of rule.keywords) {
      if (clean.includes(kw)) {
        return rule.category;
      }
    }
  }

  return 'general';
}

export function normalizeFixedCategory(raw?: string | null): string {
  if (!raw) return 'fijo';
  const clean = normalizeText(raw);
  if (!clean) return 'fijo';
  const aliasMap: Record<string, string> = {
    fijo: 'fijo',
    general: 'fijo',
    vivienda: 'vivienda',
    arriendo: 'vivienda',
    dividendo: 'vivienda',
    gastos_comunes: 'vivienda',
    suscripciones: 'suscripciones',
    suscripcion: 'suscripciones',
    transporte: 'transporte',
    auto: 'transporte',
    educacion: 'educacion',
    prestamo: 'prestamo',
    credito: 'prestamo',
    servicios: 'servicios',
    luz: 'servicios',
    agua: 'servicios',
    internet: 'servicios',
    salud: 'salud',
  };
  if (aliasMap[clean]) return aliasMap[clean];
  for (const [key, canonical] of Object.entries(aliasMap)) {
    if (clean.includes(key)) return canonical;
  }
  return clean;
}

const IGNORED_ACCOUNT_TOKENS = new Set([
  'cuenta',
  'corriente',
  'vista',
  'debito',
  'tarjeta',
  'banco',
  'card',
  'debit',
  'visa',
  'mastercard',
  'credito',
  'ahorro',
]);

function extractSignificantTokens(text: string): string[] {
  return normalizeText(text)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !IGNORED_ACCOUNT_TOKENS.has(token));
}

export function resolveAccountForWidget<T extends { id: string; name: string; type: string }>(
  accounts: T[],
  options: {
    allowedTypes?: string[];
    explicitAccountId?: string | null;
    accountNameHint?: string | null;
    defaultAccountId?: string | null;
  }
): T | null {
  const candidates = options.allowedTypes
    ? accounts.filter((a) => options.allowedTypes!.includes(a.type))
    : accounts;

  if (candidates.length === 0) return null;

  if (options.explicitAccountId) {
    const byId = candidates.find((a) => a.id === options.explicitAccountId);
    if (byId) return byId;
  }

  if (options.accountNameHint && options.accountNameHint.trim()) {
    const cleanHint = normalizeText(options.accountNameHint);
    const exact = candidates.find((a) => normalizeText(a.name) === cleanHint);
    if (exact) return exact;

    const hintTokens = extractSignificantTokens(options.accountNameHint);
    if (hintTokens.length > 0) {
      let bestMatch: T | null = null;
      let bestScore = 0;
      for (const acc of candidates) {
        const accNorm = normalizeText(acc.name);
        let score = 0;
        for (const token of hintTokens) {
          if (accNorm.includes(token)) score += token.length;
        }
        if (score > bestScore) {
          bestScore = score;
          bestMatch = acc;
        }
      }
      if (bestMatch) return bestMatch;
    }
  }

  if (options.defaultAccountId) {
    const byDefault = candidates.find((a) => a.id === options.defaultAccountId);
    if (byDefault) return byDefault;
  }

  return candidates[0] ?? null;
}

export function isRecurringItemActiveInMonth(
  item: WidgetRecurringItemInput,
  period: string
): boolean {
  if (!Boolean(item.is_active)) return false;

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

function getEffectiveCardRecurringAmount(item: WidgetRecurringItemInput): number {
  const hasExplicitCount =
    typeof item.installments_count === 'number' && item.installments_count >= 1;
  const hasExplicitTotal =
    typeof item.total_purchase_amount === 'number' && item.total_purchase_amount > 0;

  let inferredFromTitle: number | null = null;
  if (!hasExplicitCount && !hasExplicitTotal && item.title) {
    const match = item.title.match(/(?:\(|^|\s)(\d+)\s*cuotas?(?:\)|$|\s)/i);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 60) {
        inferredFromTitle = n;
      }
    }
  }

  const rawAmount = Math.max(0, Math.round(item.amount || 0));
  if (!hasExplicitCount && !hasExplicitTotal && !inferredFromTitle) {
    return rawAmount;
  }

  const startPeriod = toYearMonth(item.start_date) || '2000-01';
  const endYM = toYearMonth(item.end_date);
  const totalInstallments = hasExplicitCount
    ? Math.max(1, Math.round(item.installments_count!))
    : inferredFromTitle
    ? inferredFromTitle
    : endYM
    ? Math.max(1, diffPeriodsInMonthsRaw(startPeriod, endYM) + 1)
    : 1;

  if (hasExplicitTotal) {
    const totalPurchase = Math.round(item.total_purchase_amount!);
    if (totalInstallments === 1) {
      return rawAmount > 0 ? rawAmount : totalPurchase;
    }
    if (rawAmount > 0 && rawAmount < totalPurchase) {
      return rawAmount;
    }
    return Math.round(totalPurchase / totalInstallments);
  }

  if (hasExplicitCount) {
    return rawAmount;
  }

  return Math.round(rawAmount / totalInstallments);
}

function isCardBillingUrgent(
  billingDay: number | null,
  isPaid: boolean,
  period: string,
  timeCtx: TimeContext
): boolean {
  if (isPaid || !billingDay || billingDay < 1 || billingDay > 31) return false;
  if (period !== timeCtx.currentPeriod) return false;
  const diff = billingDay - timeCtx.day;
  return diff >= 0 && diff <= 5;
}

export function computeWalletWidgetMetrics(params: {
  period: string;
  timeCtx: TimeContext;
  accounts: WidgetAccountInput[];
  variableExpenses: WidgetVariableExpenseInput[];
  monthlyCheckingBalances: WidgetMonthlyCheckingBalanceInput[];
  defaultCheckingAccountId?: string | null;
}): WalletWidgetSummary {
  const { period, timeCtx, accounts, variableExpenses, monthlyCheckingBalances } = params;
  const checkingAccounts = accounts.filter((a) => a.type === 'checking');
  const validCheckingIds = new Set(checkingAccounts.map((a) => a.id));
  const fallbackId = checkingAccounts[0]?.id;

  const periodBalanceByAccount = new Map<string, number>();
  for (const entry of monthlyCheckingBalances) {
    if (entry.period === period) {
      periodBalanceByAccount.set(entry.account_id, Math.round(entry.initial_balance || 0));
    }
  }

  const periodExpenses = variableExpenses.filter(
    (e) => (toYearMonth(e.period) || toYearMonth(e.date)) === period
  );

  const spentByAcc = new Map<string, number>();
  let totalSpentVariables = 0;

  for (const exp of periodExpenses) {
    const amt = Math.round(exp.amount || 0);
    totalSpentVariables += amt;
    const targetId =
      exp.account_id && validCheckingIds.has(exp.account_id) ? exp.account_id : fallbackId;
    if (targetId) {
      spentByAcc.set(targetId, (spentByAcc.get(targetId) || 0) + amt);
    }
  }

  const accountSummaries: WalletCheckingAccountSummary[] = checkingAccounts.map((acc) => {
    const baseBalance = periodBalanceByAccount.get(acc.id) ?? 0;
    const spentInPeriod = spentByAcc.get(acc.id) || 0;
    return {
      id: acc.id,
      name: acc.name,
      base_balance: baseBalance,
      spent_in_period: spentInPeriod,
      available_balance: baseBalance - spentInPeriod,
    };
  });

  const baseBalanceTotal = accountSummaries.reduce((sum, a) => sum + a.base_balance, 0);
  const availableBalance = baseBalanceTotal - totalSpentVariables;
  const spentRatio =
    baseBalanceTotal > 0
      ? Math.min(100, Math.round((totalSpentVariables / baseBalanceTotal) * 100))
      : 0;

  const remainingDays = getRemainingDaysInMonth(period, timeCtx);
  const dailySafeToSpend =
    availableBalance > 0 ? Math.round(availableBalance / remainingDays) : 0;

  const elapsedMonthRatio =
    period === timeCtx.currentPeriod
      ? Math.min(100, Math.round((timeCtx.day / timeCtx.lastDayOfCurrentMonth) * 100))
      : period < timeCtx.currentPeriod
      ? 100
      : 0;

  const status: WalletWidgetSummary['status'] =
    availableBalance <= 0 && (baseBalanceTotal > 0 || totalSpentVariables > 0)
      ? 'depleted'
      : spentRatio > 85
      ? 'danger'
      : spentRatio > 60
      ? 'warning'
      : 'healthy';

  const paceAlert =
    period === timeCtx.currentPeriod &&
    baseBalanceTotal > 0 &&
    (spentRatio > elapsedMonthRatio + 10 || (dailySafeToSpend > 0 && dailySafeToSpend < 5000));

  const latest = periodExpenses[0] ?? null;
  const resolvedDefault = resolveAccountForWidget(checkingAccounts, {
    defaultAccountId: params.defaultCheckingAccountId,
  });

  return {
    period,
    base_balance: baseBalanceTotal,
    spent_variables: totalSpentVariables,
    available_balance: availableBalance,
    spent_ratio: spentRatio,
    elapsed_month_ratio: elapsedMonthRatio,
    remaining_days: remainingDays,
    daily_safe_to_spend: dailySafeToSpend,
    status,
    pace_alert: paceAlert,
    expenses_count: periodExpenses.length,
    last_expense: latest
      ? {
          id: latest.id,
          title: latest.title,
          amount: Math.round(latest.amount),
          category: latest.category,
          date: latest.date,
          account_name: latest.account_name ?? null,
        }
      : null,
    checking_accounts: accountSummaries,
    default_checking_account_id: resolvedDefault?.id ?? null,
  };
}

export function computeFixedWidgetMetrics(params: {
  period: string;
  timeCtx: TimeContext;
  accounts: WidgetAccountInput[];
  recurringItems: WidgetRecurringItemInput[];
  payments: WidgetMonthlyPaymentInput[];
  defaultFixedAccountId?: string | null;
}): FixedWidgetSummary {
  const { period, timeCtx, accounts, recurringItems, payments } = params;
  const targetYM = toYearMonth(period) || timeCtx.currentPeriod;
  const currentBasePeriod = timeCtx.currentPeriod;

  const accountNameById = new Map<string, string>(accounts.map((a) => [a.id, a.name]));
  const creditCards = accounts.filter((a) => a.type === 'credit_card');
  const creditCardIds = new Set(creditCards.map((c) => c.id));

  const paidItemIds = new Set<string>();
  const paidCardIds = new Set<string>();

  for (const p of payments) {
    if (!Boolean(p.is_paid)) continue;
    if (toYearMonth(p.period) !== targetYM) continue;
    if (p.target_type === 'recurring_item') paidItemIds.add(p.target_id);
    if (p.target_type === 'credit_card') paidCardIds.add(p.target_id);
  }

  const activeInMonth = recurringItems.filter((item) =>
    isRecurringItemActiveInMonth(item, targetYM)
  );
  const activeIncomes = activeInMonth.filter((item) => item.type === 'income');
  const activeExpenses = activeInMonth.filter((item) => item.type === 'expense');

  const totalIncome = activeIncomes.reduce((sum, item) => sum + Math.round(item.amount || 0), 0);

  // 1. Gastos fijos independientes (no asociados a tarjeta de crédito)
  const standaloneExpenses = activeExpenses.filter(
    (item) => !creditCardIds.has(item.account_id || '')
  );

  let totalStandaloneExpenses = 0;
  let paidStandaloneAmount = 0;
  let paidStandaloneCount = 0;

  const checklistItems: FixedChecklistItemSummary[] = [];

  for (const item of standaloneExpenses) {
    const amount = Math.round(item.amount || 0);
    const isPaid = paidItemIds.has(item.id);
    totalStandaloneExpenses += amount;
    if (isPaid) {
      paidStandaloneAmount += amount;
      paidStandaloneCount += 1;
    }
    checklistItems.push({
      target_type: 'recurring_item',
      target_id: item.id,
      title: item.title,
      amount,
      category: item.category || 'fijo',
      account_id: item.account_id,
      account_name: item.account_name || accountNameById.get(item.account_id) || 'Cuenta',
      is_paid: isPaid,
      billing_day: null,
      is_urgent: false,
    });
  }

  // 2. Tarjetas de crédito facturadas del mes (modelo contable v4.5: solo cuota mensual + base vigente)
  let totalCardDebt = 0;
  let paidCardsAmount = 0;
  let paidCardsCount = 0;
  let activeCardsCount = 0;
  let hasUrgentCard = false;

  for (const card of creditCards) {
    const activeCardExpenses = activeExpenses.filter((item) => item.account_id === card.id);
    const recurringCharges = activeCardExpenses.reduce(
      (sum, item) => sum + getEffectiveCardRecurringAmount(item),
      0
    );

    const baseBalance = Math.max(0, Math.round(card.current_balance || 0));
    const settledBasePriorToTarget =
      targetYM > currentBasePeriod &&
      payments.some((p) => {
        if (!Boolean(p.is_paid) || p.target_type !== 'credit_card' || p.target_id !== card.id) {
          return false;
        }
        const pYM = toYearMonth(p.period);
        return Boolean(pYM && pYM >= currentBasePeriod && pYM < targetYM);
      });

    const effectiveBaseBalance = settledBasePriorToTarget ? 0 : baseBalance;
    const monthlyBilledTotal = effectiveBaseBalance + recurringCharges;

    if (monthlyBilledTotal <= 0) continue;

    activeCardsCount += 1;
    totalCardDebt += monthlyBilledTotal;

    const isPaid = paidCardIds.has(card.id);
    if (isPaid) {
      paidCardsAmount += monthlyBilledTotal;
      paidCardsCount += 1;
    }

    const urgent = isCardBillingUrgent(card.billing_day, isPaid, targetYM, timeCtx);
    if (urgent) hasUrgentCard = true;

    checklistItems.push({
      target_type: 'credit_card',
      target_id: card.id,
      title: `Tarjeta ${card.name}`,
      amount: monthlyBilledTotal,
      category: 'tarjeta',
      account_id: card.id,
      account_name: card.name,
      is_paid: isPaid,
      billing_day: card.billing_day,
      is_urgent: urgent,
    });
  }

  const totalCommitments = totalStandaloneExpenses + totalCardDebt;
  const paidAmount = paidStandaloneAmount + paidCardsAmount;
  const pendingAmount = Math.max(0, totalCommitments - paidAmount);
  const totalCount = standaloneExpenses.length + activeCardsCount;
  const paidCount = paidStandaloneCount + paidCardsCount;
  const paidPercent =
    totalCommitments > 0 ? Math.min(100, Math.round((paidAmount / totalCommitments) * 100)) : 100;
  const isAllPaid = totalCommitments > 0 && pendingAmount === 0;
  const monthlySurplus = totalIncome - totalCommitments;

  // Ordenar checklist: pendientes urgentes primero, luego pendientes por mayor monto, luego pagados
  checklistItems.sort((a, b) => {
    if (a.is_paid !== b.is_paid) return a.is_paid ? 1 : -1;
    if (a.is_urgent !== b.is_urgent) return a.is_urgent ? -1 : 1;
    return b.amount - a.amount;
  });

  const pendingItems = checklistItems.filter((item) => !item.is_paid);
  const resolvedDefaultFixed = resolveAccountForWidget(accounts, {
    defaultAccountId: params.defaultFixedAccountId,
  });

  return {
    period: targetYM,
    period_label: formatPeriodFull(targetYM),
    period_short: formatPeriodShort(targetYM),
    total_income: totalIncome,
    active_incomes_count: activeIncomes.length,
    total_standalone_expenses: totalStandaloneExpenses,
    total_card_debt: totalCardDebt,
    total_commitments: totalCommitments,
    paid_amount: paidAmount,
    pending_amount: pendingAmount,
    monthly_surplus: monthlySurplus,
    paid_count: paidCount,
    total_count: totalCount,
    paid_percent: paidPercent,
    is_all_paid: isAllPaid,
    has_urgent_card: hasUrgentCard,
    pending_items: pendingItems,
    checklist_items: checklistItems,
    available_accounts: accounts.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
    })),
    default_fixed_account_id: resolvedDefaultFixed?.id ?? null,
  };
}
