import { clearToken, getStoredItem, getToken, saveStoredItem, saveToken } from './storage';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://finanzapp-api.nsarmiento.workers.dev';

export interface User {
  id: string;
  email: string;
  name: string;
  currency: string;
}

export interface UpdateProfileInput {
  name?: string;
  email?: string;
  current_password?: string;
  new_password?: string;
}

export type AccountType = 'checking' | 'credit_card' | 'savings' | 'loan';
export type CardBrand = 'santander' | 'falabella' | 'mercadopago' | 'other';
export type RecurringItemType = 'income' | 'expense';

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  current_balance: number;
  credit_limit: number;
  interest_rate_annual: number;
  billing_day: number | null;
  card_brand?: CardBrand | null;
  savings_mode: 'fixed' | 'surplus' | null;
  fixed_contribution: number;
  is_shared?: number | boolean;
  partner_name?: string | null;
  partner_initial_balance?: number;
  partner_monthly_contribution?: number;
  target_amount?: number;
  partner_user_id?: string | null;
  creator_name?: string | null;
  partner_user_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecurringSubItem {
  id: string;
  recurring_item_id: string;
  name: string;
  amount: number;
  created_at: string;
}

export interface RecurringItem {
  id: string;
  user_id: string;
  account_id: string;
  account_name?: string;
  title: string;
  amount: number;
  type: RecurringItemType;
  category: string;
  start_date: string;
  end_date: string | null;
  installments_count?: number | null;
  total_purchase_amount?: number | null;
  is_active: boolean;
  sub_items: RecurringSubItem[];
  created_at: string;
  updated_at: string;
}

export interface CreateAccountInput {
  name: string;
  type: AccountType;
  current_balance?: number;
  initial_period?: string;
  initial_balance?: number;
  credit_limit?: number;
  interest_rate_annual?: number;
  billing_day?: number | null;
  card_brand?: CardBrand | null;
  savings_mode?: 'fixed' | 'surplus' | null;
  fixed_contribution?: number;
  is_shared?: boolean | number;
  partner_name?: string | null;
  partner_initial_balance?: number;
  partner_monthly_contribution?: number;
  target_amount?: number;
  partner_user_id?: string | null;
}

export interface MonthlyCheckingBalance {
  id: string;
  user_id: string;
  account_id: string;
  period: string;
  initial_balance: number;
  created_at: string;
  updated_at: string;
}

export type UpdateAccountInput = Partial<CreateAccountInput>;

export interface CreateRecurringItemInput {
  account_id: string;
  title: string;
  amount?: number;
  type: RecurringItemType;
  category?: string;
  start_date?: string;
  end_date?: string | null;
  installments_count?: number | null;
  total_purchase_amount?: number | null;
  is_active?: boolean;
  sub_items?: Array<{ name: string; amount: number }>;
}

export type UpdateRecurringItemInput = Partial<Omit<CreateRecurringItemInput, 'sub_items'>>;

export interface MonthlyPayment {
  id: string;
  user_id: string;
  target_type: 'recurring_item' | 'loan_installment' | 'credit_card';
  target_id: string;
  period: string;
  is_paid: boolean;
  paid_at: string;
}

export interface VariableExpense {
  id: string;
  user_id: string;
  account_id: string | null;
  title: string;
  amount: number;
  category: string;
  period: string;
  date: string;
  notes: string | null;
  created_at: string;
  account_name?: string | null;
}

export interface CreateVariableExpenseInput {
  title: string;
  amount: number;
  category?: string;
  period?: string;
  date?: string;
  account_id?: string | null;
  notes?: string;
  deduct_from_balance?: boolean;
}

export interface UpdateVariableExpenseInput {
  title?: string;
  amount?: number;
  category?: string;
  period?: string;
  date?: string;
  account_id?: string | null;
  notes?: string;
}

export type FuturePurchaseCategory =
  | 'ropa'
  | 'accesorios'
  | 'tecnologia'
  | 'suscripcion'
  | 'hogar'
  | 'experiencias'
  | 'otros';

export type FuturePurchasePaymentMode =
  | 'one_time_cash'
  | 'installments'
  | 'recurring_subscription';

export type FuturePurchasePriority = 'high' | 'medium' | 'low';
export type FuturePurchaseStatus = 'evaluating' | 'planned' | 'purchased';

export interface FuturePurchase {
  id: string;
  user_id: string;
  title: string;
  category: FuturePurchaseCategory | string;
  amount: number;
  payment_mode: FuturePurchasePaymentMode;
  installments_count: number;
  target_account_id: string | null;
  target_account_name?: string | null;
  priority: FuturePurchasePriority;
  target_period: string | null;
  status: FuturePurchaseStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateFuturePurchaseInput {
  title: string;
  category?: FuturePurchaseCategory | string;
  amount: number;
  payment_mode?: FuturePurchasePaymentMode;
  installments_count?: number;
  target_account_id?: string | null;
  priority?: FuturePurchasePriority;
  target_period?: string | null;
  status?: FuturePurchaseStatus;
  notes?: string | null;
}

export type UpdateFuturePurchaseInput = Partial<CreateFuturePurchaseInput>;

export type ProjectCategory =
  | 'vacaciones'
  | 'remodelacion'
  | 'evento'
  | 'vehiculo'
  | 'salud'
  | 'educacion'
  | 'otros';
export type ProjectStatus = 'planning' | 'active' | 'completed';
export type ProjectInterestMode =
  | 'none'
  | 'card_reference'
  | 'savings_yield'
  | 'custom'
  | 'bank_quota';
export type ProjectAccountType = 'checking' | 'credit_card' | 'savings';

export interface ProjectTranchePayment {
  id: string;
  tranche_id: string;
  project_id: string;
  user_id?: string;
  period: string;
  installment_number: number;
  amount: number;
  returned_amount: number;
  account_id: string | null;
  account_type: ProjectAccountType;
  returned_to_account: boolean;
  paid_at: string;
}

export interface ProjectTranche {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  account_id: string | null;
  account_name?: string | null;
  account_type_snapshot: ProjectAccountType;
  principal_amount: number;
  installments_count: number;
  interest_mode: ProjectInterestMode;
  monthly_interest_rate: number;
  include_ite: boolean;
  monthly_installment: number;
  total_with_interest: number;
  start_period: string;
  paid_installments: number;
  apply_to_finances: boolean;
  linked_recurring_item_id: string | null;
  paid_periods?: string[];
  tranche_payments?: ProjectTranchePayment[];
  returned_amount_total?: number;
  created_at: string;
  updated_at: string;
}

export interface ToggleProjectTranchePaymentInput {
  period: string;
  installment_number?: number;
  amount?: number;
  is_paid?: boolean;
  fallback_account?: Account | null;
  fallback_current_user_id?: string;
  fallback_monthly_checking_balance?: number;
}

export interface ToggleProjectTranchePaymentResult {
  tranche: ProjectTranche | null;
  project: Project | null;
  payment_action: {
    period: string;
    is_paid: boolean;
    amount: number;
    returned_amount: number;
    returned_to_account: boolean;
    account_id: string | null;
    account_name: string | null;
    account_type: ProjectAccountType;
  };
}

export interface Project {
  id: string;
  user_id: string;
  title: string;
  category: ProjectCategory;
  total_amount: number;
  start_period: string;
  status: ProjectStatus;
  notes: string | null;
  tranches: ProjectTranche[];
  created_at: string;
  updated_at: string;
}

export interface CreateProjectTrancheInput {
  title?: string;
  account_id?: string | null;
  account_type_snapshot?: ProjectAccountType;
  principal_amount: number;
  installments_count: number;
  interest_mode: ProjectInterestMode;
  monthly_interest_rate?: number;
  include_ite?: boolean;
  monthly_installment?: number;
  total_with_interest?: number;
  start_period?: string;
  paid_installments?: number;
  apply_to_finances?: boolean;
  deduct_source_balance?: boolean;
  create_repayment_recurring?: boolean;
}

export interface CreateProjectInput {
  title: string;
  category?: ProjectCategory;
  total_amount?: number;
  start_period?: string;
  status?: ProjectStatus;
  notes?: string | null;
  tranches?: CreateProjectTrancheInput[];
}

export type UpdateProjectInput = Partial<Omit<CreateProjectInput, 'tranches'>>;
export type UpdateProjectTrancheInput = Partial<CreateProjectTrancheInput>;


interface AuthResponse {
  token: string;
  user: User;
  error?: string;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await getToken();
  if (!token) {
    throw new Error('No hay sesión activa');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonSafe<T>(
  response: Response,
  defaultErrorMessage = 'Error de comunicación con el servidor'
): Promise<T> {
  const text = await response.text().catch(() => '');
  let parsed: any = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${defaultErrorMessage}`);
      }
      throw new Error(`Respuesta inválida del servidor: ${defaultErrorMessage}`);
    }
  }

  if (!response.ok) {
    const errorMsg =
      parsed && typeof parsed === 'object' && typeof parsed.error === 'string'
        ? parsed.error
        : `Error ${response.status}: ${defaultErrorMessage}`;
    throw new Error(errorMsg);
  }

  return (parsed ?? {}) as T;
}

// ============================================================================
// AUTENTICACIÓN
// ============================================================================

export async function loginUser(email: string, password: string): Promise<User> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = (await response.json()) as AuthResponse;

  if (!response.ok || !data.token) {
    throw new Error(data.error || 'Error al iniciar sesión');
  }

  await saveToken(data.token);
  return data.user;
}

export async function registerUser(name: string, email: string, password: string): Promise<User> {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });

  const data = (await response.json()) as AuthResponse;

  if (!response.ok || !data.token) {
    throw new Error(data.error || 'Error al crear la cuenta');
  }

  await saveToken(data.token);
  return data.user;
}

export async function getCurrentUser(): Promise<User | null> {
  const token = await getToken();
  if (!token) return null;

  try {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      await clearToken();
      return null;
    }

    const data = (await response.json()) as { user: User };
    return data.user;
  } catch {
    return null;
  }
}

export async function updateUserProfile(input: UpdateProfileInput): Promise<User> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/auth/profile`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as { user?: User; error?: string };
  if (!response.ok || !data.user) {
    throw new Error(data.error || 'Error al actualizar el perfil');
  }
  return data.user;
}

export async function lookupUser(
  query: string
): Promise<{ id: string; name: string; email: string } | null> {
  const q = query.trim();
  if (!q) return null;
  const headers = await getAuthHeaders();
  try {
    const response = await fetch(
      `${API_BASE_URL}/users/lookup?q=${encodeURIComponent(q)}`,
      {
        method: 'GET',
        headers,
      }
    );
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as {
      user?: { id: string; name: string; email: string };
    };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function logoutUser(): Promise<void> {
  const token = await getToken();
  if (token) {
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      // Ignorar fallos de red al cerrar sesión
    }
  }
  await clearToken();
}

// ============================================================================
// CUENTAS FINANCIERAS (/accounts)
// ============================================================================

export async function getAccounts(): Promise<Account[]> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/accounts`, {
    method: 'GET',
    headers,
  });

  const data = (await response.json()) as { accounts?: Account[]; error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Error al obtener las cuentas');
  }
  return data.accounts ?? [];
}

export async function createAccount(input: CreateAccountInput): Promise<Account> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/accounts`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as { account?: Account; error?: string };
  if (!response.ok || !data.account) {
    throw new Error(data.error || 'Error al crear la cuenta financiera');
  }
  return data.account;
}

export async function updateAccount(id: string, input: UpdateAccountInput): Promise<Account> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/accounts/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as { account?: Account; error?: string };
  if (!response.ok || !data.account) {
    throw new Error(data.error || 'Error al actualizar la cuenta financiera');
  }
  return data.account;
}

export async function deleteAccount(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/accounts/${id}`, {
    method: 'DELETE',
    headers,
  });

  if (!response.ok) {
    const data = (await response.json()) as { error?: string };
    throw new Error(data.error || 'Error al eliminar la cuenta financiera');
  }
}

// ============================================================================
// MOVIMIENTOS RECURRENTES (/recurring-items) Y SUB-ÍTEMS
// ============================================================================

const RECURRING_INSTALLMENT_META_KEY = '@finanzapp_recurring_installment_meta_v2';

interface LocalInstallmentMeta {
  installments_count: number | null;
  total_purchase_amount: number | null;
}

async function loadInstallmentMetaMap(): Promise<
  Record<string, LocalInstallmentMeta>
> {
  try {
    const raw = await getStoredItem(RECURRING_INSTALLMENT_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalInstallmentMeta>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function saveInstallmentMetaEntry(
  id: string,
  meta: LocalInstallmentMeta | null
): Promise<void> {
  const map = await loadInstallmentMetaMap();
  if (!meta || (meta.installments_count == null && meta.total_purchase_amount == null)) {
    delete map[id];
  } else {
    map[id] = meta;
  }
  await saveStoredItem(RECURRING_INSTALLMENT_META_KEY, JSON.stringify(map));
}

function mergeInstallmentMeta(
  item: RecurringItem,
  metaMap: Record<string, LocalInstallmentMeta>
): RecurringItem {
  const hasServerMeta =
    (typeof item.installments_count === 'number' && item.installments_count >= 1) ||
    (typeof item.total_purchase_amount === 'number' && item.total_purchase_amount > 0);
  if (hasServerMeta) {
    return item;
  }
  const localMeta = metaMap[item.id];
  if (!localMeta) return item;
  return {
    ...item,
    installments_count: localMeta.installments_count,
    total_purchase_amount: localMeta.total_purchase_amount,
  };
}

async function reconcileInstallmentMetaResponse(
  item: RecurringItem,
  meta: LocalInstallmentMeta
): Promise<RecurringItem> {
  const serverDroppedMeta =
    (meta.installments_count != null && item.installments_count == null) ||
    (meta.total_purchase_amount != null && item.total_purchase_amount == null);

  if (serverDroppedMeta) {
    await saveInstallmentMetaEntry(item.id, meta);
    return {
      ...item,
      installments_count: item.installments_count ?? meta.installments_count,
      total_purchase_amount:
        item.total_purchase_amount ?? meta.total_purchase_amount,
    };
  }

  await saveInstallmentMetaEntry(item.id, null);
  return item;
}

export async function getRecurringItems(filters?: {
  account_id?: string;
  type?: RecurringItemType;
}): Promise<RecurringItem[]> {
  const headers = await getAuthHeaders();
  const params = new URLSearchParams();
  if (filters?.account_id) params.set('account_id', filters.account_id);
  if (filters?.type) params.set('type', filters.type);

  const queryString = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/recurring-items${queryString}`, {
    method: 'GET',
    headers,
  });

  const data = (await response.json()) as { recurring_items?: RecurringItem[]; error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Error al obtener los ítems recurrentes');
  }
  const metaMap = await loadInstallmentMetaMap();
  return (data.recurring_items ?? []).map((item) =>
    mergeInstallmentMeta(item, metaMap)
  );
}

export async function createRecurringItem(
  input: CreateRecurringItemInput
): Promise<RecurringItem> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/recurring-items`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as { recurring_item?: RecurringItem; error?: string };
  if (!response.ok || !data.recurring_item) {
    throw new Error(data.error || 'Error al crear el ítem recurrente');
  }

  const created = data.recurring_item;
  if (
    input.installments_count !== undefined ||
    input.total_purchase_amount !== undefined
  ) {
    return reconcileInstallmentMetaResponse(created, {
      installments_count: input.installments_count ?? null,
      total_purchase_amount: input.total_purchase_amount ?? null,
    });
  }
  return created;
}

export async function updateRecurringItem(
  id: string,
  input: UpdateRecurringItemInput
): Promise<RecurringItem> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/recurring-items/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as { recurring_item?: RecurringItem; error?: string };
  if (!response.ok || !data.recurring_item) {
    throw new Error(data.error || 'Error al actualizar el ítem recurrente');
  }

  const updated = data.recurring_item;
  if (
    input.installments_count !== undefined ||
    input.total_purchase_amount !== undefined
  ) {
    return reconcileInstallmentMetaResponse(updated, {
      installments_count: input.installments_count ?? null,
      total_purchase_amount: input.total_purchase_amount ?? null,
    });
  }
  return updated;
}

export async function deleteRecurringItem(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/recurring-items/${id}`, {
    method: 'DELETE',
    headers,
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Error al eliminar el ítem recurrente');
  }

  await saveInstallmentMetaEntry(id, null);
}

export async function addRecurringSubItem(
  recurringItemId: string,
  input: { name: string; amount: number }
): Promise<{ sub_item: RecurringSubItem; parent_amount: number }> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/recurring-items/${recurringItemId}/sub-items`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as {
    sub_item?: RecurringSubItem;
    parent_amount?: number;
    error?: string;
  };
  if (!response.ok || !data.sub_item) {
    throw new Error(data.error || 'Error al agregar el sub-ítem');
  }
  return {
    sub_item: data.sub_item,
    parent_amount: data.parent_amount ?? 0,
  };
}

export async function removeRecurringSubItem(
  recurringItemId: string,
  subItemId: string
): Promise<{ ok: boolean; parent_amount: number }> {
  const headers = await getAuthHeaders();
  const response = await fetch(
    `${API_BASE_URL}/recurring-items/${recurringItemId}/sub-items/${subItemId}`,
    {
      method: 'DELETE',
      headers,
    }
  );

  const data = (await response.json()) as {
    ok?: boolean;
    parent_amount?: number;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || 'Error al eliminar el sub-ítem');
  }
  return {
    ok: true,
    parent_amount: data.parent_amount ?? 0,
  };
}

// ============================================================================
// CHECKLIST DE PAGOS MENSUALES Y CUOTAS DE PRÉSTAMOS (/monthly-payments)
// ============================================================================

export async function getMonthlyPayments(filters?: {
  period?: string;
  target_type?: 'recurring_item' | 'loan_installment';
  target_id?: string;
}): Promise<MonthlyPayment[]> {
  const headers = await getAuthHeaders();
  const params = new URLSearchParams();
  if (filters?.period) params.set('period', filters.period);
  if (filters?.target_type) params.set('target_type', filters.target_type);
  if (filters?.target_id) params.set('target_id', filters.target_id);

  const queryString = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/monthly-payments${queryString}`, {
    method: 'GET',
    headers,
  });

  const data = (await response.json()) as { payments?: MonthlyPayment[]; error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Error al obtener pagos mensuales');
  }
  return data.payments ?? [];
}

export async function toggleMonthlyPayment(input: {
  target_type: 'recurring_item' | 'loan_installment' | 'credit_card';
  target_id: string;
  period: string;
  is_paid?: boolean;
}): Promise<MonthlyPayment> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/monthly-payments/toggle`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as { payment?: MonthlyPayment; error?: string };
  if (!response.ok || !data.payment) {
    throw new Error(data.error || 'Error al actualizar el estado de pago');
  }
  return data.payment;
}

export async function getVariableExpenses(period?: string): Promise<VariableExpense[]> {
  const headers = await getAuthHeaders();
  const url = period
    ? `${API_BASE_URL}/variable-expenses?period=${encodeURIComponent(period)}`
    : `${API_BASE_URL}/variable-expenses`;
  const response = await fetch(url, { headers });
  const data = await parseJsonSafe<{ expenses?: VariableExpense[]; error?: string }>(
    response,
    'Error al obtener gastos variables'
  );
  return data.expenses ?? [];
}

export async function createVariableExpense(
  input: CreateVariableExpenseInput
): Promise<VariableExpense> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/variable-expenses`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ expense?: VariableExpense; error?: string }>(
    response,
    'Error al registrar gasto variable'
  );
  if (!data.expense) {
    throw new Error(data.error || 'Error al registrar gasto variable');
  }
  return data.expense;
}

export async function updateVariableExpense(
  id: string,
  input: UpdateVariableExpenseInput
): Promise<VariableExpense> {
  const headers = await getAuthHeaders();

  // 1. Endpoint nativo PUT /variable-expenses/:id
  try {
    const response = await fetch(`${API_BASE_URL}/variable-expenses/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(input),
    });

    const data = await parseJsonSafe<{ expense?: VariableExpense; error?: string }>(
      response,
      'Error al actualizar el gasto variable'
    );
    if (data?.expense) {
      return data.expense;
    }
  } catch (err) {
    const isNotFound = err instanceof Error && err.message.includes('404');
    if (!isNotFound) {
      throw err;
    }
  }

  // 2. Fallback de alta resiliencia si la ruta PUT retornase 404:
  const newExpense = await createVariableExpense({
    title: input.title || 'Gasto',
    amount: input.amount || 0,
    category: input.category || 'general',
    date: input.date,
    period: input.date ? input.date.slice(0, 7) : undefined,
    account_id: input.account_id || undefined,
    deduct_from_balance: false,
  });

  try {
    await deleteVariableExpense(id);
  } catch {
    // Si falla el borrado del anterior, retornamos el nuevo de todas formas
  }

  return newExpense;
}

export interface DeleteVariableExpenseResult {
  success?: boolean;
  balance_restored?: boolean;
  account_id?: string | null;
  restored_amount?: number;
  error?: string;
}

export async function deleteVariableExpense(
  id: string
): Promise<DeleteVariableExpenseResult> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/variable-expenses/${id}`, {
    method: 'DELETE',
    headers,
  });
  const data = await parseJsonSafe<DeleteVariableExpenseResult>(
    response,
    'Error al eliminar gasto variable'
  );
  return data || { success: true };
}

// ============================================================================
// SALDOS INICIALES MENSUALES DE CUENTAS CORRIENTES (/wallet/monthly-balances)
// ============================================================================

export async function getMonthlyCheckingBalances(
  period?: string
): Promise<MonthlyCheckingBalance[]> {
  const headers = await getAuthHeaders();
  const url = period
    ? `${API_BASE_URL}/wallet/monthly-balances?period=${encodeURIComponent(period)}`
    : `${API_BASE_URL}/wallet/monthly-balances`;
  const response = await fetch(url, { method: 'GET', headers });
  const data = await parseJsonSafe<{
    balances?: MonthlyCheckingBalance[];
    error?: string;
  }>(response, 'Error al obtener saldos iniciales mensuales');
  return data.balances ?? [];
}

export async function upsertMonthlyCheckingBalance(input: {
  account_id: string;
  period: string;
  initial_balance: number;
}): Promise<MonthlyCheckingBalance> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/wallet/monthly-balances`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{
    balance?: MonthlyCheckingBalance;
    error?: string;
  }>(response, 'Error al guardar el saldo inicial del mes');
  if (!data.balance) {
    throw new Error(data.error || 'Error al guardar el saldo inicial del mes');
  }
  return data.balance;
}

// ============================================================================
// FUTURAS COMPRAS POSIBLES & PROYECTOS (/future-purchases con respaldo local)
// ============================================================================

const FUTURE_PURCHASES_STORAGE_KEY = 'finanzapp_future_purchases_v1';
const LEGACY_FUTURE_PURCHASES_STORAGE_KEY = '@finanzapp_future_purchases_v1';

async function loadLocalFuturePurchases(): Promise<FuturePurchase[]> {
  try {
    const raw = await getStoredItem(FUTURE_PURCHASES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as FuturePurchase[]) : [];
    }
    // Migración única desde la clave legacy con '@' (incompatibilidad con SecureStore móvil)
    const legacyRaw = await getStoredItem(LEGACY_FUTURE_PURCHASES_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed)) {
        await saveStoredItem(FUTURE_PURCHASES_STORAGE_KEY, JSON.stringify(parsed));
        return parsed as FuturePurchase[];
      }
    }
    return [];
  } catch {
    return [];
  }
}

async function saveLocalFuturePurchases(items: FuturePurchase[]): Promise<void> {
  try {
    await saveStoredItem(FUTURE_PURCHASES_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage write errors
  }
}

function sortFuturePurchases(items: FuturePurchase[]): FuturePurchase[] {
  const priorityOrder: Record<string, number> = { high: 1, medium: 2, low: 3 };
  return [...items].sort((a, b) => {
    const pa = priorityOrder[a.priority] ?? 2;
    const pb = priorityOrder[b.priority] ?? 2;
    if (pa !== pb) return pa - pb;
    return (b.created_at || '').localeCompare(a.created_at || '');
  });
}

class RemoteApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RemoteApiError';
  }
}

async function postFuturePurchaseRemote(
  headers: Record<string, string>,
  input: CreateFuturePurchaseInput
): Promise<FuturePurchase | null> {
  const paymentMode: FuturePurchasePaymentMode =
    input.payment_mode || 'one_time_cash';
  const installmentsCount =
    paymentMode === 'installments'
      ? Math.max(1, Math.min(60, Math.round(Number(input.installments_count) || 3)))
      : 1;

  const response = await fetch(`${API_BASE_URL}/future-purchases`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...input,
      payment_mode: paymentMode,
      installments_count: installmentsCount,
    }),
  });

  if (response.status === 404) {
    return null;
  }

  try {
    const data = await parseJsonSafe<{ item?: FuturePurchase }>(
      response,
      'Error al guardar futura compra en el servidor'
    );
    if (!data.item) {
      throw new RemoteApiError('El servidor no devolvió el ítem creado');
    }
    return data.item;
  } catch (err) {
    if (err instanceof Error) {
      throw new RemoteApiError(err.message);
    }
    throw new RemoteApiError('Error al guardar futura compra en el servidor');
  }
}

export async function getFuturePurchases(): Promise<FuturePurchase[]> {
  const localItems = await loadLocalFuturePurchases();
  try {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE_URL}/future-purchases`, {
      method: 'GET',
      headers,
    });
    if (response.ok) {
      const data = await parseJsonSafe<{ items?: FuturePurchase[] }>(
        response,
        'Error al obtener futuras compras'
      );
      if (Array.isArray(data.items)) {
        const unsyncedLocals = localItems.filter((i) =>
          i.id.startsWith('local-fp-')
        );
        const syncedFromLocal: FuturePurchase[] = [];
        const remainingUnsynced: FuturePurchase[] = [];

        // Migrar automáticamente ítems creados en caché local mientras la ruta no estaba disponible
        for (const localItem of unsyncedLocals) {
          try {
            const promoted = await postFuturePurchaseRemote(headers, {
              title: localItem.title,
              category: localItem.category,
              amount: localItem.amount,
              payment_mode: localItem.payment_mode,
              installments_count: localItem.installments_count,
              target_account_id: localItem.target_account_id,
              priority: localItem.priority,
              target_period: localItem.target_period,
              status: localItem.status,
              notes: localItem.notes,
            });
            if (promoted) {
              syncedFromLocal.push(promoted);
            } else {
              remainingUnsynced.push(localItem);
            }
          } catch {
            remainingUnsynced.push(localItem);
          }
        }

        const merged = sortFuturePurchases([
          ...syncedFromLocal,
          ...data.items,
          ...remainingUnsynced,
        ]);
        await saveLocalFuturePurchases(merged);
        if (
          typeof window !== 'undefined' &&
          window.localStorage &&
          remainingUnsynced.length === 0
        ) {
          try {
            window.localStorage.removeItem(LEGACY_FUTURE_PURCHASES_STORAGE_KEY);
          } catch {
            // Ignore cleanup failure
          }
        }
        return merged;
      }
    }
  } catch {
    // Fallback to local storage only if remote endpoint is unreachable
  }
  return sortFuturePurchases(localItems);
}

export async function createFuturePurchase(
  input: CreateFuturePurchaseInput
): Promise<FuturePurchase> {
  const nowIso = new Date().toISOString();
  const paymentMode: FuturePurchasePaymentMode =
    input.payment_mode || 'one_time_cash';
  const installmentsCount =
    paymentMode === 'installments'
      ? Math.max(1, Math.min(60, Math.round(Number(input.installments_count) || 3)))
      : 1;

  let endpointMissing = false;
  try {
    const headers = await getAuthHeaders();
    const created = await postFuturePurchaseRemote(headers, input);
    if (created) {
      const current = await loadLocalFuturePurchases();
      await saveLocalFuturePurchases(
        sortFuturePurchases([created, ...current.filter((i) => i.id !== created.id)])
      );
      return created;
    }
    endpointMissing = true;
  } catch (err) {
    // Solo caer a respaldo local ante fallo de red o ruta 404; errores HTTP reales se propagan
    if (!endpointMissing && err instanceof RemoteApiError) {
      throw err;
    }
  }

  const localItem: FuturePurchase = {
    id: `local-fp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: 'local',
    title: input.title.trim(),
    category: input.category || 'tecnologia',
    amount: Math.max(1, Math.round(Number(input.amount) || 0)),
    payment_mode: paymentMode,
    installments_count: installmentsCount,
    target_account_id: input.target_account_id || null,
    priority: input.priority || 'medium',
    target_period: input.target_period || null,
    status: input.status || 'evaluating',
    notes: input.notes?.trim() || null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const current = await loadLocalFuturePurchases();
  await saveLocalFuturePurchases(sortFuturePurchases([localItem, ...current]));
  return localItem;
}

export async function updateFuturePurchase(
  id: string,
  input: UpdateFuturePurchaseInput
): Promise<FuturePurchase> {
  const current = await loadLocalFuturePurchases();
  const existingLocal = current.find((i) => i.id === id);

  try {
    const headers = await getAuthHeaders();

    if (id.startsWith('local-fp-') && existingLocal) {
      // Si el ítem estaba solo en caché local, promoverlo a D1 con los cambios aplicados
      const nextPaymentMode = input.payment_mode ?? existingLocal.payment_mode;
      const promoted = await postFuturePurchaseRemote(headers, {
        title: input.title !== undefined ? input.title.trim() : existingLocal.title,
        category: input.category ?? existingLocal.category,
        amount:
          input.amount !== undefined
            ? Math.max(1, Math.round(Number(input.amount) || 0))
            : existingLocal.amount,
        payment_mode: nextPaymentMode,
        installments_count:
          nextPaymentMode === 'installments'
            ? input.installments_count ?? existingLocal.installments_count
            : 1,
        target_account_id:
          input.target_account_id !== undefined
            ? input.target_account_id
            : existingLocal.target_account_id,
        priority: input.priority ?? existingLocal.priority,
        target_period:
          input.target_period !== undefined
            ? input.target_period
            : existingLocal.target_period,
        status: input.status ?? existingLocal.status,
        notes: input.notes !== undefined ? input.notes : existingLocal.notes,
      });
      if (promoted) {
        const nextList = [promoted, ...current.filter((i) => i.id !== id)];
        await saveLocalFuturePurchases(sortFuturePurchases(nextList));
        return promoted;
      }
    } else if (!id.startsWith('local-fp-')) {
      const response = await fetch(`${API_BASE_URL}/future-purchases/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(input),
      });
      if (response.status !== 404) {
        let data: { item?: FuturePurchase };
        try {
          data = await parseJsonSafe<{ item?: FuturePurchase }>(
            response,
            'Error al actualizar futura compra'
          );
        } catch (err) {
          if (err instanceof Error) {
            throw new RemoteApiError(err.message);
          }
          throw new RemoteApiError('Error al actualizar futura compra');
        }
        if (data.item) {
          const updatedList = current.map((i) => (i.id === id ? data.item! : i));
          if (!current.some((i) => i.id === id)) {
            updatedList.unshift(data.item);
          }
          await saveLocalFuturePurchases(sortFuturePurchases(updatedList));
          return data.item;
        }
      }
    }
  } catch (err) {
    if (err instanceof RemoteApiError) {
      throw err;
    }
  }

  const base: FuturePurchase = existingLocal || {
    id,
    user_id: 'local',
    title: input.title || 'Proyecto de Compra',
    category: input.category || 'tecnologia',
    amount: input.amount || 0,
    payment_mode: input.payment_mode || 'one_time_cash',
    installments_count: input.installments_count || 1,
    target_account_id: input.target_account_id || null,
    priority: input.priority || 'medium',
    target_period: input.target_period || null,
    status: input.status || 'evaluating',
    notes: input.notes || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const nextPaymentMode = input.payment_mode ?? base.payment_mode;
  const nextInstallments =
    nextPaymentMode === 'installments'
      ? Math.max(
          1,
          Math.min(
            60,
            Math.round(Number(input.installments_count ?? base.installments_count) || 3)
          )
        )
      : 1;

  const updatedLocal: FuturePurchase = {
    ...base,
    title: input.title !== undefined ? input.title.trim() : base.title,
    category: input.category !== undefined ? input.category : base.category,
    amount:
      input.amount !== undefined
        ? Math.max(1, Math.round(Number(input.amount) || 0))
        : base.amount,
    payment_mode: nextPaymentMode,
    installments_count: nextInstallments,
    target_account_id:
      input.target_account_id !== undefined
        ? input.target_account_id
        : base.target_account_id,
    priority: input.priority !== undefined ? input.priority : base.priority,
    target_period:
      input.target_period !== undefined ? input.target_period : base.target_period,
    status: input.status !== undefined ? input.status : base.status,
    notes: input.notes !== undefined ? input.notes : base.notes,
    updated_at: new Date().toISOString(),
  };

  const nextList = existingLocal
    ? current.map((i) => (i.id === id ? updatedLocal : i))
    : [updatedLocal, ...current];
  await saveLocalFuturePurchases(sortFuturePurchases(nextList));
  return updatedLocal;
}

export async function deleteFuturePurchase(
  id: string
): Promise<{ success: boolean }> {
  if (!id.startsWith('local-fp-')) {
    try {
      const headers = await getAuthHeaders();
      await fetch(`${API_BASE_URL}/future-purchases/${id}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // Ignore remote error and remove locally
    }
  }
  const current = await loadLocalFuturePurchases();
  await saveLocalFuturePurchases(current.filter((i) => i.id !== id));
  return { success: true };
}

// ============================================================================
// PROYECTOS Y VACACIONES (/projects con respaldo local resiliente)
// ============================================================================

const PROJECTS_STORAGE_KEY = 'finanzapp_projects_v1';

async function loadLocalProjects(): Promise<Project[]> {
  try {
    const raw = await getStoredItem(PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Project[]) : [];
  } catch {
    return [];
  }
}

async function saveLocalProjects(items: Project[]): Promise<void> {
  try {
    await saveStoredItem(PROJECTS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage write errors
  }
}

export async function getProjects(): Promise<Project[]> {
  const localItems = await loadLocalProjects();
  try {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE_URL}/projects`, {
      method: 'GET',
      headers,
    });
    if (response.ok) {
      const data = await parseJsonSafe<{ projects?: Project[] }>(
        response,
        'Error al obtener proyectos'
      );
      if (Array.isArray(data.projects)) {
        const localTrancheMap = new Map<string, ProjectTranche>();
        for (const lp of localItems) {
          for (const lt of lp.tranches || []) {
            localTrancheMap.set(lt.id, lt);
          }
        }
        const normalizedRemote = data.projects.map((rp) => ({
          ...rp,
          tranches: (rp.tranches || []).map((rt) => {
            if (Array.isArray(rt.paid_periods)) {
              return rt;
            }
            const cached = localTrancheMap.get(rt.id);
            if (cached && Array.isArray(cached.paid_periods)) {
              return {
                ...rt,
                paid_periods: cached.paid_periods,
                tranche_payments: cached.tranche_payments,
                returned_amount_total: cached.returned_amount_total,
              };
            }
            return rt;
          }),
        }));
        const unsynced = localItems.filter((p) => p.id.startsWith('local-proj-'));
        const merged = [...unsynced, ...normalizedRemote];
        await saveLocalProjects(merged);
        return merged;
      }
    }
  } catch {
    // Fallback to local storage if endpoint is unreachable
  }
  return localItems;
}

export async function createProject(
  input: CreateProjectInput
): Promise<Project> {
  const nowIso = new Date().toISOString();
  let endpointMissing = false;

  try {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE_URL}/projects`, {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    if (response.status === 404) {
      endpointMissing = true;
    } else {
      const data = await parseJsonSafe<{ project?: Project }>(
        response,
        'Error al crear el proyecto'
      );
      if (data.project) {
        const current = await loadLocalProjects();
        await saveLocalProjects([
          data.project,
          ...current.filter((p) => p.id !== data.project!.id),
        ]);
        return data.project;
      }
    }
  } catch (err) {
    if (!endpointMissing && err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  const projectId = `local-proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const startPeriod = input.start_period || nowIso.slice(0, 7);
  const localTranches: ProjectTranche[] = (input.tranches || []).map((t, idx) => {
    const principal = Math.max(0, Math.round(t.principal_amount || 0));
    const n = Math.max(1, Math.round(t.installments_count || 1));
    const quota = t.monthly_installment || Math.round(principal / n);
    const total = t.total_with_interest || quota * n;
    return {
      id: `local-tr-${Date.now()}-${idx}`,
      project_id: projectId,
      user_id: 'local',
      title: t.title || input.title,
      account_id: t.account_id || null,
      account_type_snapshot: t.account_type_snapshot || 'checking',
      principal_amount: principal,
      installments_count: n,
      interest_mode: t.interest_mode || 'none',
      monthly_interest_rate: t.monthly_interest_rate || 0,
      include_ite: Boolean(t.include_ite),
      monthly_installment: quota,
      total_with_interest: total,
      start_period: t.start_period || startPeriod,
      paid_installments: t.paid_installments || 0,
      apply_to_finances: Boolean(t.apply_to_finances),
      linked_recurring_item_id: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
  });
  const totalAmount =
    input.total_amount && input.total_amount > 0
      ? Math.round(input.total_amount)
      : localTranches.reduce((s, t) => s + t.principal_amount, 0);

  const localProj: Project = {
    id: projectId,
    user_id: 'local',
    title: input.title.trim(),
    category: input.category || 'vacaciones',
    total_amount: totalAmount,
    start_period: startPeriod,
    status: input.status || 'planning',
    notes: input.notes?.trim() || null,
    tranches: localTranches,
    created_at: nowIso,
    updated_at: nowIso,
  };
  const current = await loadLocalProjects();
  await saveLocalProjects([localProj, ...current]);
  return localProj;
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput
): Promise<Project> {
  const current = await loadLocalProjects();
  if (!id.startsWith('local-proj-')) {
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/projects/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(input),
      });
      if (response.status !== 404) {
        const data = await parseJsonSafe<{ project?: Project }>(
          response,
          'Error al actualizar el proyecto'
        );
        if (data.project) {
          await saveLocalProjects(
            current.map((p) => (p.id === id ? data.project! : p))
          );
          return data.project;
        }
      }
    } catch (err) {
      if (err instanceof Error && !err.message.includes('Failed to fetch')) {
        throw err;
      }
    }
  }

  const existing = current.find((p) => p.id === id);
  if (!existing) {
    throw new Error('Proyecto no encontrado');
  }
  const updated: Project = {
    ...existing,
    ...input,
    title: input.title !== undefined ? input.title.trim() : existing.title,
    updated_at: new Date().toISOString(),
  };
  await saveLocalProjects(current.map((p) => (p.id === id ? updated : p)));
  return updated;
}

export async function deleteProject(
  id: string,
  options?: { deleteLinked?: boolean }
): Promise<{ success: boolean }> {
  if (!id.startsWith('local-proj-')) {
    try {
      const headers = await getAuthHeaders();
      const qs = options?.deleteLinked ? '?delete_linked=1' : '';
      await fetch(`${API_BASE_URL}/projects/${id}${qs}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // Ignore remote error and remove locally
    }
  }
  const current = await loadLocalProjects();
  await saveLocalProjects(current.filter((p) => p.id !== id));
  return { success: true };
}

export async function createProjectTranche(
  projectId: string,
  input: CreateProjectTrancheInput
): Promise<ProjectTranche> {
  if (!projectId.startsWith('local-proj-')) {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE_URL}/projects/${projectId}/tranches`, {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const data = await parseJsonSafe<{ tranche?: ProjectTranche }>(
      response,
      'Error al agregar tramo al proyecto'
    );
    if (!data.tranche) {
      throw new Error('Error al agregar tramo al proyecto');
    }
    return data.tranche;
  }

  const nowIso = new Date().toISOString();
  const current = await loadLocalProjects();
  const target = current.find((p) => p.id === projectId);
  if (!target) throw new Error('Proyecto no encontrado');
  const principal = Math.max(0, Math.round(input.principal_amount || 0));
  const n = Math.max(1, Math.round(input.installments_count || 1));
  const quota = input.monthly_installment || Math.round(principal / n);
  const newTranche: ProjectTranche = {
    id: `local-tr-${Date.now()}`,
    project_id: projectId,
    user_id: 'local',
    title: input.title || target.title,
    account_id: input.account_id || null,
    account_type_snapshot: input.account_type_snapshot || 'checking',
    principal_amount: principal,
    installments_count: n,
    interest_mode: input.interest_mode || 'none',
    monthly_interest_rate: input.monthly_interest_rate || 0,
    include_ite: Boolean(input.include_ite),
    monthly_installment: quota,
    total_with_interest: input.total_with_interest || quota * n,
    start_period: input.start_period || target.start_period,
    paid_installments: input.paid_installments || 0,
    apply_to_finances: Boolean(input.apply_to_finances),
    linked_recurring_item_id: null,
    created_at: nowIso,
    updated_at: nowIso,
  };
  const updatedProjects = current.map((p) =>
    p.id === projectId
      ? {
          ...p,
          tranches: [...p.tranches, newTranche],
          total_amount: p.tranches.reduce((s, t) => s + t.principal_amount, 0) + principal,
        }
      : p
  );
  await saveLocalProjects(updatedProjects);
  return newTranche;
}

export async function updateProjectTranche(
  projectId: string,
  trancheId: string,
  input: UpdateProjectTrancheInput
): Promise<ProjectTranche> {
  if (!projectId.startsWith('local-proj-') && !trancheId.startsWith('local-tr-')) {
    const headers = await getAuthHeaders();
    const response = await fetch(
      `${API_BASE_URL}/projects/${projectId}/tranches/${trancheId}`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify(input),
      }
    );
    const data = await parseJsonSafe<{ tranche?: ProjectTranche }>(
      response,
      'Error al actualizar tramo del proyecto'
    );
    if (!data.tranche) {
      throw new Error('Error al actualizar tramo del proyecto');
    }
    const current = await loadLocalProjects();
    await saveLocalProjects(
      current.map((p) =>
        p.id === projectId
          ? {
              ...p,
              tranches: p.tranches.map((t) =>
                t.id === trancheId ? data.tranche! : t
              ),
            }
          : p
      )
    );
    return data.tranche;
  }

  const current = await loadLocalProjects();
  let updatedTranche: ProjectTranche | null = null;
  const nextProjects = current.map((p) => {
    if (p.id !== projectId) return p;
    const nextTranches = p.tranches.map((t) => {
      if (t.id !== trancheId) return t;
      updatedTranche = {
        ...t,
        ...input,
        updated_at: new Date().toISOString(),
      };
      return updatedTranche;
    });
    return {
      ...p,
      total_amount: nextTranches.reduce((sum, t) => sum + t.principal_amount, 0),
      tranches: nextTranches,
    };
  });
  await saveLocalProjects(nextProjects);
  if (!updatedTranche) throw new Error('Tramo no encontrado');
  return updatedTranche;
}

export async function toggleProjectTranchePayment(
  projectId: string,
  trancheId: string,
  input: ToggleProjectTranchePaymentInput
): Promise<ToggleProjectTranchePaymentResult> {
  const payload = {
    period: input.period,
    installment_number: input.installment_number,
    amount: input.amount,
    is_paid: input.is_paid,
  };

  let endpointMissing = false;

  if (!projectId.startsWith('local-proj-') && !trancheId.startsWith('local-tr-')) {
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${API_BASE_URL}/projects/${projectId}/tranches/${trancheId}/toggle-payment`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        }
      );
      if (response.status === 404) {
        endpointMissing = true;
      } else {
        const data = await parseJsonSafe<ToggleProjectTranchePaymentResult>(
          response,
          'Error al registrar cuota mensual del proyecto'
        );
        if (data.project) {
          const current = await loadLocalProjects();
          await saveLocalProjects(
            current.map((p) => (p.id === projectId ? data.project! : p))
          );
        }
        return data;
      }
    } catch (err) {
      if (!endpointMissing && err instanceof Error && !err.message.includes('Failed to fetch')) {
        throw err;
      }
    }
  }

  // Respaldo offline / compatibilidad si el endpoint aún no fue redesplegado
  const current = await loadLocalProjects();
  const project = current.find((p) => p.id === projectId);
  const tranche = project?.tranches.find((t) => t.id === trancheId);
  if (!project || !tranche) {
    throw new Error('Tramo de proyecto no encontrado');
  }

  const existingPayments = tranche.tranche_payments ? [...tranche.tranche_payments] : [];
  const existingPeriods = new Set<string>(
    tranche.paid_periods && tranche.paid_periods.length > 0
      ? tranche.paid_periods
      : existingPayments.map((p) => p.period)
  );
  const existingRow = existingPayments.find((p) => p.period === input.period);
  const wasPaid = existingPeriods.has(input.period);
  const nextPaid = input.is_paid !== undefined ? Boolean(input.is_paid) : !wasPaid;
  const quotaAmount = Math.max(
    0,
    Math.round(input.amount || tranche.monthly_installment || 0)
  );

  const acc = input.fallback_account || null;
  const accountType: ProjectAccountType =
    acc && (acc.type === 'checking' || acc.type === 'credit_card' || acc.type === 'savings')
      ? acc.type
      : tranche.account_type_snapshot;

  let returnedToAccount = false;
  let returnedAmount = 0;

  if (nextPaid && !wasPaid) {
    if (acc && quotaAmount > 0) {
      if (accountType === 'savings') {
        const isInvitedPartner = Boolean(
          acc.is_shared &&
            acc.partner_user_id &&
            input.fallback_current_user_id &&
            acc.partner_user_id === input.fallback_current_user_id &&
            acc.user_id !== input.fallback_current_user_id
        );
        await updateAccount(acc.id, {
          current_balance: (acc.current_balance || 0) + quotaAmount,
          ...(isInvitedPartner
            ? {
                partner_initial_balance:
                  (acc.partner_initial_balance || 0) + quotaAmount,
              }
            : {}),
        });
        returnedToAccount = true;
        returnedAmount = quotaAmount;
      } else if (accountType === 'checking') {
        await updateAccount(acc.id, {
          current_balance: (acc.current_balance || 0) + quotaAmount,
        });
        await upsertMonthlyCheckingBalance({
          account_id: acc.id,
          period: input.period,
          initial_balance: (input.fallback_monthly_checking_balance ?? 0) + quotaAmount,
        });
        returnedToAccount = true;
        returnedAmount = quotaAmount;
      } else if (accountType === 'credit_card') {
        if (tranche.linked_recurring_item_id) {
          returnedToAccount = true;
          returnedAmount = quotaAmount;
        } else {
          const reduction = Math.min(Math.max(0, acc.current_balance || 0), quotaAmount);
          if (reduction > 0) {
            await updateAccount(acc.id, {
              current_balance: Math.max(0, (acc.current_balance || 0) - reduction),
            });
            returnedToAccount = true;
            returnedAmount = reduction;
          }
        }
      }
    }
    if (tranche.linked_recurring_item_id) {
      await toggleMonthlyPayment({
        target_type: 'recurring_item',
        target_id: tranche.linked_recurring_item_id,
        period: input.period,
        is_paid: true,
      });
    }
    existingPeriods.add(input.period);
    existingPayments.push({
      id: `local-pay-${Date.now()}`,
      tranche_id: trancheId,
      project_id: projectId,
      period: input.period,
      installment_number: input.installment_number || 1,
      amount: quotaAmount,
      returned_amount: returnedAmount,
      account_id: acc?.id ?? tranche.account_id,
      account_type: accountType,
      returned_to_account: returnedToAccount,
      paid_at: new Date().toISOString(),
    });
  } else if (!nextPaid && wasPaid) {
    const revAmount = existingRow?.returned_amount ?? quotaAmount;
    const wasReturned = existingRow ? existingRow.returned_to_account : Boolean(acc);
    returnedToAccount = wasReturned;
    returnedAmount = wasReturned ? revAmount : 0;

    if (wasReturned && acc && revAmount > 0) {
      if (accountType === 'savings') {
        const isInvitedPartner = Boolean(
          acc.is_shared &&
            acc.partner_user_id &&
            input.fallback_current_user_id &&
            acc.partner_user_id === input.fallback_current_user_id &&
            acc.user_id !== input.fallback_current_user_id
        );
        await updateAccount(acc.id, {
          current_balance: Math.max(0, (acc.current_balance || 0) - revAmount),
          ...(isInvitedPartner
            ? {
                partner_initial_balance: Math.max(
                  0,
                  (acc.partner_initial_balance || 0) - revAmount
                ),
              }
            : {}),
        });
      } else if (accountType === 'checking') {
        await updateAccount(acc.id, {
          current_balance: Math.max(0, (acc.current_balance || 0) - revAmount),
        });
        await upsertMonthlyCheckingBalance({
          account_id: acc.id,
          period: input.period,
          initial_balance: Math.max(
            0,
            (input.fallback_monthly_checking_balance ?? 0) - revAmount
          ),
        });
      } else if (accountType === 'credit_card' && !tranche.linked_recurring_item_id) {
        await updateAccount(acc.id, {
          current_balance: (acc.current_balance || 0) + revAmount,
        });
      }
    }
    if (tranche.linked_recurring_item_id) {
      await toggleMonthlyPayment({
        target_type: 'recurring_item',
        target_id: tranche.linked_recurring_item_id,
        period: input.period,
        is_paid: false,
      });
    }
    existingPeriods.delete(input.period);
    const idx = existingPayments.findIndex((p) => p.period === input.period);
    if (idx >= 0) existingPayments.splice(idx, 1);
  }

  const nextPaidPeriods = Array.from(existingPeriods).sort();
  const nextPaidCount = Math.min(tranche.installments_count, nextPaidPeriods.length);

  if (!projectId.startsWith('local-proj-') && !trancheId.startsWith('local-tr-')) {
    try {
      await updateProjectTranche(projectId, trancheId, {
        paid_installments: nextPaidCount,
      });
    } catch {
      // Ignore if offline
    }
  }

  const updatedTranche: ProjectTranche = {
    ...tranche,
    paid_installments: nextPaidCount,
    paid_periods: nextPaidPeriods,
    tranche_payments: existingPayments.sort((a, b) => a.period.localeCompare(b.period)),
    returned_amount_total: existingPayments.reduce(
      (s, p) => s + (p.returned_to_account ? p.returned_amount : 0),
      0
    ),
    updated_at: new Date().toISOString(),
  };

  const nextTranches = project.tranches.map((t) =>
    t.id === trancheId ? updatedTranche : t
  );
  const allDone = nextTranches.every((t) => t.paid_installments >= t.installments_count);
  const anyPaid = nextTranches.some((t) => t.paid_installments > 0);
  const nextStatus: ProjectStatus = allDone
    ? 'completed'
    : project.status === 'completed' || (anyPaid && project.status === 'planning')
      ? 'active'
      : project.status;

  if (nextStatus !== project.status && !projectId.startsWith('local-proj-')) {
    try {
      await updateProject(projectId, { status: nextStatus });
    } catch {
      // Ignore if offline
    }
  }

  const updatedProject: Project = {
    ...project,
    status: nextStatus,
    tranches: nextTranches,
    updated_at: new Date().toISOString(),
  };

  await saveLocalProjects(
    current.map((p) => (p.id === projectId ? updatedProject : p))
  );

  return {
    tranche: updatedTranche,
    project: updatedProject,
    payment_action: {
      period: input.period,
      is_paid: nextPaid,
      amount: quotaAmount,
      returned_amount: returnedAmount,
      returned_to_account: returnedToAccount,
      account_id: acc?.id ?? tranche.account_id,
      account_name: acc?.name ?? tranche.account_name ?? null,
      account_type: accountType,
    },
  };
}

export async function deleteProjectTranche(
  projectId: string,
  trancheId: string,
  options?: { deleteLinked?: boolean }
): Promise<{ success: boolean }> {
  if (!projectId.startsWith('local-proj-') && !trancheId.startsWith('local-tr-')) {
    const headers = await getAuthHeaders();
    const qs = options?.deleteLinked ? '?delete_linked=1' : '';
    const response = await fetch(
      `${API_BASE_URL}/projects/${projectId}/tranches/${trancheId}${qs}`,
      {
        method: 'DELETE',
        headers,
      }
    );
    await parseJsonSafe<{ success?: boolean }>(
      response,
      'Error al eliminar tramo del proyecto'
    );
  }
  const current = await loadLocalProjects();
  await saveLocalProjects(
    current.map((p) =>
      p.id === projectId
        ? { ...p, tranches: p.tranches.filter((t) => t.id !== trancheId) }
        : p
    )
  );
  return { success: true };
}

// ============================================================================
// WIDGETS PARA IPHONE, ATAJOS DE APPLE Y AUTOMATIZACIÓN APPLE PAY
// ============================================================================

export interface WidgetTokenInfo {
  id: string;
  label: string;
  token_hint: string;
  scopes: string[];
  default_checking_account_id: string | null;
  default_checking_account_name: string | null;
  default_fixed_account_id: string | null;
  default_fixed_account_name: string | null;
  privacy_mask: boolean;
  last_used_at: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface CreateWidgetTokenInput {
  label?: string;
  default_checking_account_id?: string | null;
  default_fixed_account_id?: string | null;
  privacy_mask?: boolean;
  expires_in_days?: number;
}

export interface UpdateWidgetTokenInput {
  label?: string;
  default_checking_account_id?: string | null;
  default_fixed_account_id?: string | null;
  privacy_mask?: boolean;
}

export interface WidgetChecklistItem {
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

export interface WidgetSummaryResponse {
  period: string;
  period_label: string;
  period_short: string;
  timezone: string;
  generated_at: string;
  privacy_mask: boolean;
  user: {
    name: string;
    currency: string;
  };
  wallet: {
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
    checking_accounts: Array<{
      id: string;
      name: string;
      base_balance: number;
      spent_in_period: number;
      available_balance: number;
    }>;
    default_checking_account_id: string | null;
  };
  fixed: {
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
    pending_items: WidgetChecklistItem[];
    checklist_items: WidgetChecklistItem[];
    available_accounts: Array<{
      id: string;
      name: string;
      type: AccountType;
    }>;
    default_fixed_account_id: string | null;
  };
  categories: {
    variable: string[];
    fixed: string[];
  };
}

export async function getWidgetTokens(): Promise<WidgetTokenInfo[]> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/widget-tokens`, {
    method: 'GET',
    headers,
  });
  const data = await parseJsonSafe<{ widget_tokens?: WidgetTokenInfo[] }>(
    response,
    'Error al obtener los tokens de widgets'
  );
  return data.widget_tokens ?? [];
}

export async function createWidgetToken(
  input: CreateWidgetTokenInput = {}
): Promise<{ token: string; widget_token: WidgetTokenInfo }> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/widget-tokens`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{
    token?: string;
    widget_token?: WidgetTokenInfo;
  }>(response, 'Error al generar el Widget Token');
  if (!data.token || !data.widget_token) {
    throw new Error('El servidor no devolvió un Widget Token válido');
  }
  return {
    token: data.token,
    widget_token: data.widget_token,
  };
}

export async function updateWidgetToken(
  id: string,
  input: UpdateWidgetTokenInput
): Promise<WidgetTokenInfo> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/widget-tokens/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ widget_token?: WidgetTokenInfo }>(
    response,
    'Error al actualizar la configuración del Widget Token'
  );
  if (!data.widget_token) {
    throw new Error('No se pudo actualizar el Widget Token');
  }
  return data.widget_token;
}

export async function revokeWidgetToken(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/widget-tokens/${id}`, {
    method: 'DELETE',
    headers,
  });
  await parseJsonSafe<{ success?: boolean }>(
    response,
    'Error al revocar el Widget Token'
  );
}

export async function getWidgetSummary(options?: {
  period?: string;
  tz?: string;
}): Promise<WidgetSummaryResponse> {
  const headers = await getAuthHeaders();
  const params = new URLSearchParams();
  if (options?.period) params.set('period', options.period);
  if (options?.tz) params.set('tz', options.tz);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/widgets/summary${qs}`, {
    method: 'GET',
    headers,
  });
  return parseJsonSafe<WidgetSummaryResponse>(
    response,
    'Error al obtener la vista previa de widgets'
  );
}



