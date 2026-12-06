import { Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import { generateSessionToken, hashPassword, hashToken, verifyPassword } from './auth';
import {
  computeFixedWidgetMetrics,
  computeWalletWidgetMetrics,
  FIXED_QUICK_CATEGORIES,
  formatClp,
  formatPeriodFull,
  formatPeriodShort,
  getDefaultDateForPeriod,
  inferCategoryFromMerchant,
  normalizeFixedCategory,
  normalizeVariableCategory,
  parseClpAmount,
  resolveAccountForWidget,
  resolveTimeContext,
  SHARED_VARIABLE_CATEGORIES,
  shiftPeriod,
  toYearMonth,
  WidgetAccountInput,
  WidgetMonthlyCheckingBalanceInput,
  WidgetMonthlyPaymentInput,
  WidgetRecurringItemInput,
  WidgetVariableExpenseInput,
} from './widgetMetrics';

export type Bindings = {
  DB: D1Database;
};

export type AccountType = 'checking' | 'credit_card' | 'savings' | 'loan';
export type CardBrand = 'santander' | 'falabella' | 'mercadopago' | 'other';
export type RecurringItemType = 'income' | 'expense';

function parseCardBrand(value: unknown): CardBrand | null {
  if (
    value === 'santander' ||
    value === 'falabella' ||
    value === 'mercadopago' ||
    value === 'other'
  ) {
    return value;
  }
  return null;
}

function isCheckConstraintError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return msg.toLowerCase().includes('check constraint');
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  currency: string;
}

export interface AccountRow {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  current_balance: number;
  credit_limit: number;
  interest_rate_annual: number;
  billing_day: number | null;
  card_brand: CardBrand | null;
  savings_mode: 'fixed' | 'surplus' | null;
  fixed_contribution: number;
  is_shared: number;
  partner_name: string | null;
  partner_initial_balance: number;
  partner_monthly_contribution: number;
  target_amount: number;
  partner_user_id: string | null;
  creator_name?: string | null;
  partner_user_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecurringItemRow {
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
  installments_count: number | null;
  total_purchase_amount: number | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface RecurringSubItemRow {
  id: string;
  recurring_item_id: string;
  name: string;
  amount: number;
  created_at: string;
}

export interface MonthlyPaymentRow {
  id: string;
  user_id: string;
  target_type: 'recurring_item' | 'loan_installment' | 'credit_card';
  target_id: string;
  period: string;
  is_paid: number;
  paid_at: string;
}

export interface VariableExpenseRow {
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

export interface MonthlyCheckingBalanceRow {
  id: string;
  user_id: string;
  account_id: string;
  period: string;
  initial_balance: number;
  created_at: string;
  updated_at: string;
}

let monthlyCheckingBalancesEnsured = false;

async function ensureMonthlyCheckingBalancesTable(db: D1Database): Promise<void> {
  if (monthlyCheckingBalancesEnsured) return;

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS monthly_checking_balances (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        account_id TEXT NOT NULL,
        period TEXT NOT NULL,
        initial_balance INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
        UNIQUE(user_id, account_id, period)
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_monthly_checking_balances_user_period
       ON monthly_checking_balances(user_id, period)`
    )
    .run();

  monthlyCheckingBalancesEnsured = true;
}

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

export interface ProjectRow {
  id: string;
  user_id: string;
  title: string;
  category: ProjectCategory;
  total_amount: number;
  start_period: string;
  status: ProjectStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectTrancheRow {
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
  include_ite: number;
  monthly_installment: number;
  total_with_interest: number;
  start_period: string;
  paid_installments: number;
  apply_to_finances: number;
  linked_recurring_item_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectTranchePaymentRow {
  id: string;
  tranche_id: string;
  project_id: string;
  user_id: string;
  period: string;
  installment_number: number;
  amount: number;
  returned_amount: number;
  account_id: string | null;
  account_type: ProjectAccountType;
  returned_to_account: number;
  paid_at: string;
}

let projectsTablesEnsured = false;

async function ensureProjectsTables(db: D1Database): Promise<void> {
  if (projectsTablesEnsured) return;

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'vacaciones' CHECK (category IN ('vacaciones', 'remodelacion', 'evento', 'vehiculo', 'salud', 'educacion', 'otros')),
        total_amount INTEGER NOT NULL DEFAULT 0,
        start_period TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'active', 'completed')),
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`
    )
    .run();

  await db
    .prepare(`CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id)`)
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS project_tranches (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        account_id TEXT,
        account_type_snapshot TEXT NOT NULL CHECK (account_type_snapshot IN ('checking', 'credit_card', 'savings')),
        principal_amount INTEGER NOT NULL DEFAULT 0,
        installments_count INTEGER NOT NULL DEFAULT 1,
        interest_mode TEXT NOT NULL DEFAULT 'none' CHECK (interest_mode IN ('none', 'card_reference', 'savings_yield', 'custom', 'bank_quota')),
        monthly_interest_rate REAL NOT NULL DEFAULT 0,
        include_ite INTEGER NOT NULL DEFAULT 0,
        monthly_installment INTEGER NOT NULL DEFAULT 0,
        total_with_interest INTEGER NOT NULL DEFAULT 0,
        start_period TEXT NOT NULL,
        paid_installments INTEGER NOT NULL DEFAULT 0,
        apply_to_finances INTEGER NOT NULL DEFAULT 0,
        linked_recurring_item_id TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL,
        FOREIGN KEY (linked_recurring_item_id) REFERENCES recurring_items(id) ON DELETE SET NULL
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_project_tranches_project_id ON project_tranches(project_id)`
    )
    .run();

  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_project_tranches_user_id ON project_tranches(user_id)`
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS project_tranche_payments (
        id TEXT PRIMARY KEY,
        tranche_id TEXT NOT NULL,
        project_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        period TEXT NOT NULL,
        installment_number INTEGER NOT NULL DEFAULT 1,
        amount INTEGER NOT NULL DEFAULT 0,
        returned_amount INTEGER NOT NULL DEFAULT 0,
        account_id TEXT,
        account_type TEXT NOT NULL DEFAULT 'checking',
        returned_to_account INTEGER NOT NULL DEFAULT 0,
        paid_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (tranche_id) REFERENCES project_tranches(id) ON DELETE CASCADE,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(tranche_id, period)
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_project_tranche_payments_tranche ON project_tranche_payments(tranche_id)`
    )
    .run();

  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_project_tranche_payments_user ON project_tranche_payments(user_id, project_id)`
    )
    .run();

  projectsTablesEnsured = true;
}

export interface FuturePurchaseRow {
  id: string;
  user_id: string;
  title: string;
  category: string;
  amount: number;
  payment_mode: 'one_time_cash' | 'installments' | 'recurring_subscription';
  installments_count: number;
  target_account_id: string | null;
  target_account_name?: string | null;
  priority: 'high' | 'medium' | 'low';
  target_period: string | null;
  status: 'evaluating' | 'planned' | 'purchased';
  notes: string | null;
  created_at: string;
  updated_at: string;
}


const VALID_ACCOUNT_TYPES: AccountType[] = ['checking', 'credit_card', 'savings', 'loan'];
const VALID_RECURRING_TYPES: RecurringItemType[] = ['income', 'expense'];

const app = new Hono<{ Bindings: Bindings }>();

app.use(
  '*',
  cors({
    origin: '*',
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  })
);

async function getAuthenticatedUser(c: Context<{ Bindings: Bindings }>): Promise<AuthUser | null> {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7);
  const tokenHash = await hashToken(token);

  const session = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.currency, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`
  )
    .bind(tokenHash)
    .first<AuthUser & { expires_at: string }>();

  if (!session || new Date(session.expires_at) < new Date()) {
    return null;
  }

  return {
    id: session.id,
    email: session.email,
    name: session.name,
    currency: session.currency,
  };
}

async function recalculateParentAmount(db: D1Database, recurringItemId: string): Promise<number | null> {
  const stats = await db
    .prepare(
      `SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total
       FROM recurring_sub_items
       WHERE recurring_item_id = ?`
    )
    .bind(recurringItemId)
    .first<{ count: number; total: number }>();

  if (stats && stats.count > 0) {
    await db
      .prepare(`UPDATE recurring_items SET amount = ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(Math.round(stats.total), recurringItemId)
      .run();
    return Math.round(stats.total);
  }
  return null;
}

app.get('/', (c) => {
  return c.json({
    service: 'FinanzApp Cloudflare API',
    currency: 'CLP',
    status: 'ok',
  });
});

// ============================================================================
// AUTENTICACIÓN (/auth)
// ============================================================================

app.post('/auth/register', async (c) => {
  const body = await c.req.json<{ email?: string; password?: string; name?: string }>();
  const email = body.email?.trim().toLowerCase();
  const password = body.password;
  const name = body.name?.trim();

  if (!email || !password || !name) {
    return c.json({ error: 'Nombre, correo y contraseña requeridos' }, 400);
  }
  if (password.length < 6) {
    return c.json({ error: 'La contraseña debe tener al menos 6 caracteres' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?')
    .bind(email)
    .first();

  if (existing) {
    return c.json({ error: 'El correo ya está registrado' }, 409);
  }

  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);

  await c.env.DB.prepare(
    'INSERT INTO users (id, email, name, password_hash, currency) VALUES (?, ?, ?, ?, ?)'
  )
    .bind(userId, email, name, passwordHash, 'CLP')
    .run();

  const token = generateSessionToken();
  const tokenHash = await hashToken(token);
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();

  await c.env.DB.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)'
  )
    .bind(sessionId, userId, tokenHash, expiresAt)
    .run();

  return c.json({
    token,
    user: { id: userId, email, name, currency: 'CLP' },
  });
});

app.post('/auth/login', async (c) => {
  const body = await c.req.json<{ email?: string; password?: string }>();
  const email = body.email?.trim().toLowerCase();
  const password = body.password;

  if (!email || !password) {
    return c.json({ error: 'Correo y contraseña requeridos' }, 400);
  }

  const user = await c.env.DB.prepare(
    'SELECT id, email, name, password_hash, currency FROM users WHERE email = ?'
  )
    .bind(email)
    .first<{
      id: string;
      email: string;
      name: string;
      password_hash: string;
      currency: string;
    }>();

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return c.json({ error: 'Credenciales inválidas' }, 401);
  }

  const token = generateSessionToken();
  const tokenHash = await hashToken(token);
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();

  await c.env.DB.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)'
  )
    .bind(sessionId, user.id, tokenHash, expiresAt)
    .run();

  return c.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      currency: user.currency,
    },
  });
});

app.get('/auth/me', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'Sesión expirada o inválida' }, 401);
  }

  return c.json({ user });
});

app.put('/auth/profile', async (c) => {
  const authUser = await getAuthenticatedUser(c);
  if (!authUser) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const body = await c.req.json<{
    name?: string;
    email?: string;
    current_password?: string;
    new_password?: string;
  }>();

  const existingUser = await c.env.DB.prepare(
    'SELECT id, email, name, password_hash, currency FROM users WHERE id = ?'
  )
    .bind(authUser.id)
    .first<{
      id: string;
      email: string;
      name: string;
      password_hash: string;
      currency: string;
    }>();

  if (!existingUser) {
    return c.json({ error: 'Usuario no encontrado' }, 404);
  }

  const updatedName = body.name !== undefined ? body.name.trim() : existingUser.name;
  const updatedEmail =
    body.email !== undefined ? body.email.trim().toLowerCase() : existingUser.email;

  if (!updatedName) {
    return c.json({ error: 'El nombre no puede estar vacío' }, 400);
  }
  if (!updatedEmail || !updatedEmail.includes('@')) {
    return c.json({ error: 'Ingresa un correo electrónico válido' }, 400);
  }

  if (updatedEmail !== existingUser.email) {
    const emailConflict = await c.env.DB.prepare(
      'SELECT id FROM users WHERE email = ? AND id != ?'
    )
      .bind(updatedEmail, existingUser.id)
      .first();

    if (emailConflict) {
      return c.json({ error: 'Ese correo electrónico ya está registrado por otra cuenta' }, 409);
    }
  }

  let updatedPasswordHash = existingUser.password_hash;
  if (body.new_password !== undefined && body.new_password.length > 0) {
    if (body.new_password.length < 6) {
      return c.json(
        { error: 'La nueva contraseña debe tener al menos 6 caracteres' },
        400
      );
    }
    if (!body.current_password) {
      return c.json(
        { error: 'Debes ingresar tu contraseña actual para cambiar la contraseña' },
        400
      );
    }
    const validCurrent = await verifyPassword(
      body.current_password,
      existingUser.password_hash
    );
    if (!validCurrent) {
      return c.json({ error: 'La contraseña actual es incorrecta' }, 401);
    }
    updatedPasswordHash = await hashPassword(body.new_password);
  }

  await c.env.DB.prepare(
    `UPDATE users
     SET name = ?, email = ?, password_hash = ?
     WHERE id = ?`
  )
    .bind(updatedName, updatedEmail, updatedPasswordHash, existingUser.id)
    .run();

  return c.json({
    user: {
      id: existingUser.id,
      email: updatedEmail,
      name: updatedName,
      currency: existingUser.currency,
    },
  });
});

app.get('/users/lookup', async (c) => {
  const authUser = await getAuthenticatedUser(c);
  if (!authUser) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const query = c.req.query('q')?.trim();
  if (!query) {
    return c.json({ error: 'Parámetro de búsqueda requerido' }, 400);
  }

  const found = await c.env.DB.prepare(
    `SELECT id, name, email
     FROM users
     WHERE (id = ? OR LOWER(email) = LOWER(?)) AND id != ?`
  )
    .bind(query, query, authUser.id)
    .first<{ id: string; name: string; email: string }>();

  if (!found) {
    return c.json({ error: 'Usuario no encontrado' }, 404);
  }

  return c.json({ user: found });
});

app.post('/auth/logout', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const tokenHash = await hashToken(token);
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  }
  return c.json({ ok: true });
});

// ============================================================================
// TAREA 1.2: ENDPOINTS CRUD DE CUENTAS FINANCIERAS (/accounts)
// ============================================================================

// Listar cuentas del usuario (incluyendo cuentas compartidas donde sea titular o pareja)
app.get('/accounts', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const { results } = await c.env.DB.prepare(
    `SELECT a.id, a.user_id, a.name, a.type, a.current_balance, a.credit_limit, a.interest_rate_annual,
            a.billing_day, a.card_brand, a.savings_mode, a.fixed_contribution,
            a.is_shared, a.partner_name, a.partner_initial_balance, a.partner_monthly_contribution, a.target_amount,
            a.partner_user_id,
            u_creator.name as creator_name,
            u_partner.name as partner_user_name,
            a.created_at, a.updated_at
     FROM accounts a
     LEFT JOIN users u_creator ON a.user_id = u_creator.id
     LEFT JOIN users u_partner ON a.partner_user_id = u_partner.id
     WHERE a.user_id = ? OR a.partner_user_id = ?
     ORDER BY a.created_at ASC`
  )
    .bind(user.id, user.id)
    .all<AccountRow>();

  return c.json({ accounts: results ?? [] });
});

// Crear cuenta financiera
app.post('/accounts', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const body = await c.req.json<{
    name?: string;
    type?: AccountType;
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
  }>();

  const name = body.name?.trim();
  const type = body.type;

  if (!name) {
    return c.json({ error: 'El nombre de la cuenta es obligatorio' }, 400);
  }
  if (!type || !VALID_ACCOUNT_TYPES.includes(type)) {
    return c.json(
      { error: 'Tipo de cuenta inválido. Debe ser checking, credit_card, savings o loan' },
      400
    );
  }

  const id = crypto.randomUUID();
  const currentBalance = Math.round(Number(body.current_balance ?? 0));
  const creditLimit = Math.round(Number(body.credit_limit ?? 0));
  const interestRateAnnual = Number(body.interest_rate_annual ?? 0);
  const billingDay = body.billing_day != null ? Number(body.billing_day) : null;
  const cardBrand = parseCardBrand(body.card_brand);
  const savingsMode =
    body.savings_mode === 'fixed' || body.savings_mode === 'surplus' ? body.savings_mode : null;
  const fixedContribution = Math.round(Number(body.fixed_contribution ?? 0));
  const isShared = body.is_shared ? 1 : 0;
  let partnerName = body.partner_name ? body.partner_name.trim() : null;
  const partnerInitialBalance = Math.max(0, Math.round(Number(body.partner_initial_balance ?? 0)));
  const partnerMonthlyContribution = Math.max(
    0,
    Math.round(Number(body.partner_monthly_contribution ?? 0))
  );
  const targetAmount = Math.max(0, Math.round(Number(body.target_amount ?? 0)));

  let resolvedPartnerUserId: string | null = null;
  const rawPartnerInput = body.partner_user_id ? body.partner_user_id.trim() : null;

  if (isShared && rawPartnerInput) {
    const partnerUser = await c.env.DB.prepare(
      'SELECT id, name, email FROM users WHERE id = ? OR LOWER(email) = LOWER(?)'
    )
      .bind(rawPartnerInput, rawPartnerInput)
      .first<{ id: string; name: string; email: string }>();

    if (!partnerUser) {
      return c.json(
        { error: 'No se encontró ningún usuario con ese ID o correo' },
        400
      );
    }
    if (partnerUser.id === user.id) {
      return c.json(
        { error: 'No puedes compartir una cuenta contigo mismo' },
        400
      );
    }
    resolvedPartnerUserId = partnerUser.id;
    if (!partnerName || partnerName === 'Pareja') {
      partnerName = partnerUser.name;
    }
  }

  const insertAccount = (brandValue: CardBrand | null) =>
    c.env.DB.prepare(
      `INSERT INTO accounts (
        id, user_id, name, type, current_balance, credit_limit, interest_rate_annual,
        billing_day, card_brand, savings_mode, fixed_contribution,
        is_shared, partner_name, partner_initial_balance, partner_monthly_contribution, target_amount, partner_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        user.id,
        name,
        type,
        currentBalance,
        creditLimit,
        interestRateAnnual,
        billingDay,
        brandValue,
        savingsMode,
        fixedContribution,
        isShared,
        partnerName,
        partnerInitialBalance,
        partnerMonthlyContribution,
        targetAmount,
        resolvedPartnerUserId
      )
      .run();

  try {
    await insertAccount(cardBrand);
  } catch (err) {
    if (cardBrand === 'mercadopago' && isCheckConstraintError(err)) {
      await insertAccount(null);
    } else {
      throw err;
    }
  }

  if (type === 'checking') {
    const rawInitialPeriod = body.initial_period?.trim();
    const hasValidInitialPeriod = Boolean(rawInitialPeriod && /^\d{4}-\d{2}$/.test(rawInitialPeriod));
    const targetInitialPeriod = hasValidInitialPeriod
      ? rawInitialPeriod!
      : new Date().toISOString().slice(0, 7);
    const seedBalance =
      body.initial_balance !== undefined
        ? Math.round(Number(body.initial_balance))
        : currentBalance;

    if (hasValidInitialPeriod || seedBalance !== 0) {
      await ensureMonthlyCheckingBalancesTable(c.env.DB);
      await c.env.DB.prepare(
        `INSERT INTO monthly_checking_balances (id, user_id, account_id, period, initial_balance)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id, account_id, period) DO UPDATE SET
           initial_balance = excluded.initial_balance,
           updated_at = datetime('now')`
      )
        .bind(crypto.randomUUID(), user.id, id, targetInitialPeriod, seedBalance)
        .run();
    }
  }

  const created = await c.env.DB.prepare(
    `SELECT a.*, u_creator.name as creator_name, u_partner.name as partner_user_name
     FROM accounts a
     LEFT JOIN users u_creator ON a.user_id = u_creator.id
     LEFT JOIN users u_partner ON a.partner_user_id = u_partner.id
     WHERE a.id = ?`
  )
    .bind(id)
    .first<AccountRow>();

  return c.json({ account: created }, 201);
});

// Editar cuenta financiera
app.put('/accounts/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const accountId = c.req.param('id');
  const existing = await c.env.DB.prepare(
    'SELECT * FROM accounts WHERE id = ? AND (user_id = ? OR partner_user_id = ?)'
  )
    .bind(accountId, user.id, user.id)
    .first<AccountRow>();

  if (!existing) {
    return c.json({ error: 'Cuenta no encontrada' }, 404);
  }

  const body = await c.req.json<{
    name?: string;
    type?: AccountType;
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
  }>();

  const name = body.name !== undefined ? body.name.trim() : existing.name;
  const type = body.type !== undefined ? body.type : existing.type;

  if (!name) {
    return c.json({ error: 'El nombre de la cuenta no puede estar vacío' }, 400);
  }
  if (!VALID_ACCOUNT_TYPES.includes(type)) {
    return c.json(
      { error: 'Tipo de cuenta inválido. Debe ser checking, credit_card, savings o loan' },
      400
    );
  }

  const currentBalance =
    body.current_balance !== undefined
      ? Math.round(Number(body.current_balance))
      : existing.current_balance;
  const creditLimit =
    body.credit_limit !== undefined ? Math.round(Number(body.credit_limit)) : existing.credit_limit;
  const interestRateAnnual =
    body.interest_rate_annual !== undefined
      ? Number(body.interest_rate_annual)
      : existing.interest_rate_annual;
  const billingDay =
    body.billing_day !== undefined
      ? body.billing_day != null
        ? Number(body.billing_day)
        : null
      : existing.billing_day;
  const cardBrand =
    body.card_brand !== undefined
      ? parseCardBrand(body.card_brand)
      : existing.card_brand;
  const savingsMode =
    body.savings_mode !== undefined ? body.savings_mode : existing.savings_mode;
  const fixedContribution =
    body.fixed_contribution !== undefined
      ? Math.round(Number(body.fixed_contribution))
      : existing.fixed_contribution;
  const isShared =
    body.is_shared !== undefined ? (body.is_shared ? 1 : 0) : existing.is_shared;
  let partnerName =
    body.partner_name !== undefined
      ? body.partner_name
        ? body.partner_name.trim()
        : null
      : existing.partner_name;
  const partnerInitialBalance =
    body.partner_initial_balance !== undefined
      ? Math.max(0, Math.round(Number(body.partner_initial_balance)))
      : existing.partner_initial_balance;
  const partnerMonthlyContribution =
    body.partner_monthly_contribution !== undefined
      ? Math.max(0, Math.round(Number(body.partner_monthly_contribution)))
      : existing.partner_monthly_contribution;
  const targetAmount =
    body.target_amount !== undefined
      ? Math.max(0, Math.round(Number(body.target_amount)))
      : existing.target_amount;

  let resolvedPartnerUserId = existing.partner_user_id;
  if (body.partner_user_id !== undefined) {
    const raw = body.partner_user_id ? body.partner_user_id.trim() : null;
    if (!raw) {
      resolvedPartnerUserId = null;
    } else {
      const partnerUser = await c.env.DB.prepare(
        'SELECT id, name, email FROM users WHERE id = ? OR LOWER(email) = LOWER(?)'
      )
        .bind(raw, raw)
        .first<{ id: string; name: string; email: string }>();

      if (!partnerUser) {
        return c.json(
          { error: 'No se encontró ningún usuario con ese ID o correo' },
          400
        );
      }
      if (partnerUser.id === existing.user_id) {
        return c.json(
          { error: 'No puedes compartir una cuenta contigo mismo' },
          400
        );
      }
      resolvedPartnerUserId = partnerUser.id;
      if (!partnerName || partnerName === 'Pareja') {
        partnerName = partnerUser.name;
      }
    }
  }

  const updateAccountRow = (brandValue: CardBrand | null) =>
    c.env.DB.prepare(
      `UPDATE accounts
       SET name = ?,
           type = ?,
           current_balance = ?,
           credit_limit = ?,
           interest_rate_annual = ?,
           billing_day = ?,
           card_brand = ?,
           savings_mode = ?,
           fixed_contribution = ?,
           is_shared = ?,
           partner_name = ?,
           partner_initial_balance = ?,
           partner_monthly_contribution = ?,
           target_amount = ?,
           partner_user_id = ?,
           updated_at = datetime('now')
       WHERE id = ? AND (user_id = ? OR partner_user_id = ?)`
    )
      .bind(
        name,
        type,
        currentBalance,
        creditLimit,
        interestRateAnnual,
        billingDay,
        brandValue,
        savingsMode,
        fixedContribution,
        isShared,
        partnerName,
        partnerInitialBalance,
        partnerMonthlyContribution,
        targetAmount,
        resolvedPartnerUserId,
        accountId,
        user.id,
        user.id
      )
      .run();

  try {
    await updateAccountRow(cardBrand);
  } catch (err) {
    if (cardBrand === 'mercadopago' && isCheckConstraintError(err)) {
      await updateAccountRow(null);
    } else {
      throw err;
    }
  }

  const updated = await c.env.DB.prepare(
    `SELECT a.*, u_creator.name as creator_name, u_partner.name as partner_user_name
     FROM accounts a
     LEFT JOIN users u_creator ON a.user_id = u_creator.id
     LEFT JOIN users u_partner ON a.partner_user_id = u_partner.id
     WHERE a.id = ?`
  )
    .bind(accountId)
    .first<AccountRow>();

  return c.json({ account: updated });
});

// Eliminar cuenta financiera
app.delete('/accounts/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const accountId = c.req.param('id');
  const existing = await c.env.DB.prepare(
    'SELECT id FROM accounts WHERE id = ? AND (user_id = ? OR partner_user_id = ?)'
  )
    .bind(accountId, user.id, user.id)
    .first();

  if (!existing) {
    return c.json({ error: 'Cuenta no encontrada' }, 404);
  }

  await c.env.DB.prepare('DELETE FROM accounts WHERE id = ? AND (user_id = ? OR partner_user_id = ?)')
    .bind(accountId, user.id, user.id)
    .run();

  return c.json({ ok: true });
});

let recurringInstallmentColumnsEnsured = false;

async function ensureRecurringInstallmentColumns(db: D1Database): Promise<void> {
  if (recurringInstallmentColumnsEnsured) return;

  const { results } = await db
    .prepare('PRAGMA table_info(recurring_items)')
    .all<{ name: string }>();

  const existingColumns = new Set((results ?? []).map((col) => col.name));

  if (!existingColumns.has('installments_count')) {
    await db
      .prepare('ALTER TABLE recurring_items ADD COLUMN installments_count INTEGER')
      .run();
  }

  if (!existingColumns.has('total_purchase_amount')) {
    await db
      .prepare('ALTER TABLE recurring_items ADD COLUMN total_purchase_amount INTEGER')
      .run();
  }

  recurringInstallmentColumnsEnsured = true;
}

function normalizeInstallmentsCount(value: number | null | undefined): number | null {
  if (value === undefined || value === null) return null;
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed) || parsed < 1) return null;
  return parsed;
}

function normalizeTotalPurchaseAmount(value: number | null | undefined): number | null {
  if (value === undefined || value === null) return null;
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

// ============================================================================
// TAREA 1.2: ENDPOINTS CRUD DE MOVIMIENTOS RECURRENTES (/recurring-items)
// ============================================================================

// Listar ítems recurrentes (incluyendo sub-ítems anidados)
app.get('/recurring-items', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureRecurringInstallmentColumns(c.env.DB);

  const accountIdFilter = c.req.query('account_id');
  const typeFilter = c.req.query('type');

  let query = `
    SELECT r.*, a.name as account_name
    FROM recurring_items r
    JOIN accounts a ON a.id = r.account_id
    WHERE r.user_id = ?
  `;
  const params: (string | number)[] = [user.id];

  if (accountIdFilter) {
    query += ` AND r.account_id = ?`;
    params.push(accountIdFilter);
  }
  if (typeFilter && VALID_RECURRING_TYPES.includes(typeFilter as RecurringItemType)) {
    query += ` AND r.type = ?`;
    params.push(typeFilter);
  }

  query += ` ORDER BY r.created_at ASC`;

  const { results: items } = await c.env.DB.prepare(query)
    .bind(...params)
    .all<RecurringItemRow>();

  const itemList = items ?? [];
  if (itemList.length === 0) {
    return c.json({ recurring_items: [] });
  }

  // Obtener todos los sub-ítems asociados a los ítems recurrentes del usuario
  const { results: subItems } = await c.env.DB.prepare(
    `SELECT s.*
     FROM recurring_sub_items s
     JOIN recurring_items r ON r.id = s.recurring_item_id
     WHERE r.user_id = ?
     ORDER BY s.created_at ASC`
  )
    .bind(user.id)
    .all<RecurringSubItemRow>();

  const subItemsByParent = new Map<string, RecurringSubItemRow[]>();
  for (const sub of subItems ?? []) {
    const group = subItemsByParent.get(sub.recurring_item_id) ?? [];
    group.push(sub);
    subItemsByParent.set(sub.recurring_item_id, group);
  }

  const enriched = itemList.map((item) => ({
    ...item,
    is_active: Boolean(item.is_active),
    sub_items: subItemsByParent.get(item.id) ?? [],
  }));

  return c.json({ recurring_items: enriched });
});

// Crear ítem recurrente (ingreso fijo o gasto fijo, con soporte opcional para sub-ítems iniciales)
app.post('/recurring-items', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureRecurringInstallmentColumns(c.env.DB);

  const body = await c.req.json<{
    account_id?: string;
    title?: string;
    amount?: number;
    type?: RecurringItemType;
    category?: string;
    start_date?: string;
    end_date?: string | null;
    installments_count?: number | null;
    total_purchase_amount?: number | null;
    is_active?: boolean;
    sub_items?: Array<{ name: string; amount: number }>;
  }>();

  const accountId = body.account_id?.trim();
  const title = body.title?.trim();
  const type = body.type;

  if (!accountId || !title || !type) {
    return c.json({ error: 'Cuenta (account_id), título (title) y tipo (type) son obligatorios' }, 400);
  }
  if (!VALID_RECURRING_TYPES.includes(type)) {
    return c.json({ error: 'El tipo debe ser income o expense' }, 400);
  }

  const account = await c.env.DB.prepare(
    'SELECT id, name FROM accounts WHERE id = ? AND user_id = ?'
  )
    .bind(accountId, user.id)
    .first<{ id: string; name: string }>();

  if (!account) {
    return c.json({ error: 'La cuenta especificada no existe o no pertenece al usuario' }, 404);
  }

  const itemId = crypto.randomUUID();
  const category = body.category?.trim() || 'general';
  const startDate = body.start_date?.trim() || new Date().toISOString().slice(0, 10);
  const endDate = body.end_date ? body.end_date.trim() : null;
  const installmentsCount = normalizeInstallmentsCount(body.installments_count);
  const totalPurchaseAmount = normalizeTotalPurchaseAmount(body.total_purchase_amount);
  const isActive = body.is_active === false ? 0 : 1;

  const initialSubItems = Array.isArray(body.sub_items) ? body.sub_items : [];
  const calculatedAmount =
    initialSubItems.length > 0
      ? initialSubItems.reduce((sum, s) => sum + Math.round(Number(s.amount || 0)), 0)
      : Math.round(Number(body.amount ?? 0));

  await c.env.DB.prepare(
    `INSERT INTO recurring_items (
      id, user_id, account_id, title, amount, type, category, start_date, end_date, installments_count, total_purchase_amount, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      itemId,
      user.id,
      accountId,
      title,
      calculatedAmount,
      type,
      category,
      startDate,
      endDate,
      installmentsCount,
      totalPurchaseAmount,
      isActive
    )
    .run();

  const createdSubItems: RecurringSubItemRow[] = [];
  for (const sub of initialSubItems) {
    const subName = sub.name?.trim();
    if (!subName) continue;
    const subId = crypto.randomUUID();
    const subAmount = Math.round(Number(sub.amount ?? 0));
    await c.env.DB.prepare(
      `INSERT INTO recurring_sub_items (id, recurring_item_id, name, amount)
       VALUES (?, ?, ?, ?)`
    )
      .bind(subId, itemId, subName, subAmount)
      .run();

    const row = await c.env.DB.prepare('SELECT * FROM recurring_sub_items WHERE id = ?')
      .bind(subId)
      .first<RecurringSubItemRow>();
    if (row) createdSubItems.push(row);
  }

  const created = await c.env.DB.prepare('SELECT * FROM recurring_items WHERE id = ?')
    .bind(itemId)
    .first<RecurringItemRow>();

  return c.json(
    {
      recurring_item: created
        ? {
            ...created,
            account_name: account.name,
            is_active: Boolean(created.is_active),
            sub_items: createdSubItems,
          }
        : null,
    },
    201
  );
});

// Editar ítem recurrente
app.put('/recurring-items/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureRecurringInstallmentColumns(c.env.DB);

  const itemId = c.req.param('id');
  const existing = await c.env.DB.prepare(
    'SELECT * FROM recurring_items WHERE id = ? AND user_id = ?'
  )
    .bind(itemId, user.id)
    .first<RecurringItemRow>();

  if (!existing) {
    return c.json({ error: 'Ítem recurrente no encontrado' }, 404);
  }

  const body = await c.req.json<{
    account_id?: string;
    title?: string;
    amount?: number;
    type?: RecurringItemType;
    category?: string;
    start_date?: string;
    end_date?: string | null;
    installments_count?: number | null;
    total_purchase_amount?: number | null;
    is_active?: boolean;
  }>();

  const accountId = body.account_id !== undefined ? body.account_id.trim() : existing.account_id;
  if (accountId !== existing.account_id) {
    const accountCheck = await c.env.DB.prepare(
      'SELECT id FROM accounts WHERE id = ? AND user_id = ?'
    )
      .bind(accountId, user.id)
      .first();
    if (!accountCheck) {
      return c.json({ error: 'La cuenta de destino no existe o no pertenece al usuario' }, 404);
    }
  }

  const title = body.title !== undefined ? body.title.trim() : existing.title;
  const type = body.type !== undefined ? body.type : existing.type;
  if (!title) {
    return c.json({ error: 'El título no puede estar vacío' }, 400);
  }
  if (!VALID_RECURRING_TYPES.includes(type)) {
    return c.json({ error: 'El tipo debe ser income o expense' }, 400);
  }

  const amount =
    body.amount !== undefined ? Math.round(Number(body.amount)) : existing.amount;
  const category =
    body.category !== undefined ? body.category.trim() : existing.category;
  const startDate =
    body.start_date !== undefined ? body.start_date.trim() : existing.start_date;
  const endDate =
    body.end_date !== undefined
      ? body.end_date
        ? body.end_date.trim()
        : null
      : existing.end_date;
  const installmentsCount =
    body.installments_count !== undefined
      ? normalizeInstallmentsCount(body.installments_count)
      : existing.installments_count ?? null;
  const totalPurchaseAmount =
    body.total_purchase_amount !== undefined
      ? normalizeTotalPurchaseAmount(body.total_purchase_amount)
      : existing.total_purchase_amount ?? null;
  const isActive =
    body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active;

  await c.env.DB.prepare(
    `UPDATE recurring_items
     SET account_id = ?,
         title = ?,
         amount = ?,
         type = ?,
         category = ?,
         start_date = ?,
         end_date = ?,
         installments_count = ?,
         total_purchase_amount = ?,
         is_active = ?,
         updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  )
    .bind(
      accountId,
      title,
      amount,
      type,
      category,
      startDate,
      endDate,
      installmentsCount,
      totalPurchaseAmount,
      isActive,
      itemId,
      user.id
    )
    .run();

  const updated = await c.env.DB.prepare('SELECT * FROM recurring_items WHERE id = ?')
    .bind(itemId)
    .first<RecurringItemRow>();

  const { results: subItems } = await c.env.DB.prepare(
    'SELECT * FROM recurring_sub_items WHERE recurring_item_id = ? ORDER BY created_at ASC'
  )
    .bind(itemId)
    .all<RecurringSubItemRow>();

  return c.json({
    recurring_item: updated
      ? {
          ...updated,
          is_active: Boolean(updated.is_active),
          sub_items: subItems ?? [],
        }
      : null,
  });
});

// Eliminar ítem recurrente
app.delete('/recurring-items/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const itemId = c.req.param('id');
  const existing = await c.env.DB.prepare(
    'SELECT id FROM recurring_items WHERE id = ? AND user_id = ?'
  )
    .bind(itemId, user.id)
    .first();

  if (!existing) {
    return c.json({ error: 'Ítem recurrente no encontrado' }, 404);
  }

  await c.env.DB.prepare('DELETE FROM recurring_items WHERE id = ? AND user_id = ?')
    .bind(itemId, user.id)
    .run();

  return c.json({ ok: true });
});

// ============================================================================
// TAREA 1.2: SUB-ÍTEMS ANIDADOS (/recurring-items/:id/sub-items)
// ============================================================================

// Agregar sub-ítem anidado a un gasto/ítem recurrente matriz (ej: Apple + YouTube + SmartFit)
app.post('/recurring-items/:id/sub-items', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const recurringItemId = c.req.param('id');
  const parentItem = await c.env.DB.prepare(
    'SELECT * FROM recurring_items WHERE id = ? AND user_id = ?'
  )
    .bind(recurringItemId, user.id)
    .first<RecurringItemRow>();

  if (!parentItem) {
    return c.json({ error: 'Ítem recurrente matriz no encontrado' }, 404);
  }

  const body = await c.req.json<{ name?: string; amount?: number }>();
  const name = body.name?.trim();
  if (!name || body.amount === undefined) {
    return c.json({ error: 'Nombre (name) y monto (amount) del sub-ítem son obligatorios' }, 400);
  }

  const subId = crypto.randomUUID();
  const amount = Math.round(Number(body.amount));

  await c.env.DB.prepare(
    `INSERT INTO recurring_sub_items (id, recurring_item_id, name, amount)
     VALUES (?, ?, ?, ?)`
  )
    .bind(subId, recurringItemId, name, amount)
    .run();

  const newParentAmount = await recalculateParentAmount(c.env.DB, recurringItemId);

  const subItem = await c.env.DB.prepare('SELECT * FROM recurring_sub_items WHERE id = ?')
    .bind(subId)
    .first<RecurringSubItemRow>();

  return c.json(
    {
      sub_item: subItem,
      parent_amount: newParentAmount ?? parentItem.amount,
    },
    201
  );
});

// Remover sub-ítem anidado de un gasto/ítem recurrente matriz
app.delete('/recurring-items/:id/sub-items/:subId', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const recurringItemId = c.req.param('id');
  const subId = c.req.param('subId');

  const parentItem = await c.env.DB.prepare(
    'SELECT * FROM recurring_items WHERE id = ? AND user_id = ?'
  )
    .bind(recurringItemId, user.id)
    .first<RecurringItemRow>();

  if (!parentItem) {
    return c.json({ error: 'Ítem recurrente matriz no encontrado' }, 404);
  }

  const existingSub = await c.env.DB.prepare(
    'SELECT id FROM recurring_sub_items WHERE id = ? AND recurring_item_id = ?'
  )
    .bind(subId, recurringItemId)
    .first();

  if (!existingSub) {
    return c.json({ error: 'Sub-ítem no encontrado' }, 404);
  }

  await c.env.DB.prepare(
    'DELETE FROM recurring_sub_items WHERE id = ? AND recurring_item_id = ?'
  )
    .bind(subId, recurringItemId)
    .run();

  const newParentAmount = await recalculateParentAmount(c.env.DB, recurringItemId);

  return c.json({
    ok: true,
    parent_amount: newParentAmount ?? 0,
  });
});

// ============================================================================
// FASE 2: CHECKLIST DE PAGOS MENSUALES Y CUOTAS DE PRÉSTAMOS (/monthly-payments)
// ============================================================================

app.get('/monthly-payments', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const period = c.req.query('period');
  const targetType = c.req.query('target_type');
  const targetId = c.req.query('target_id');

  let query = `SELECT * FROM monthly_payments WHERE user_id = ?`;
  const params: string[] = [user.id];

  if (period) {
    query += ` AND period = ?`;
    params.push(period);
  }
  if (targetType) {
    query += ` AND target_type = ?`;
    params.push(targetType);
  }
  if (targetId) {
    query += ` AND target_id = ?`;
    params.push(targetId);
  }

  const { results } = await c.env.DB.prepare(query)
    .bind(...params)
    .all<MonthlyPaymentRow>();

  return c.json({
    payments: (results ?? []).map((row) => ({
      ...row,
      is_paid: Boolean(row.is_paid),
    })),
  });
});

app.post('/monthly-payments/toggle', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const body = await c.req.json<{
    target_type?: 'recurring_item' | 'loan_installment' | 'credit_card';
    target_id?: string;
    period?: string;
    is_paid?: boolean;
  }>();

  const targetType = body.target_type;
  const targetId = body.target_id?.trim();
  const period = body.period?.trim();

  if (
    !targetType ||
    (targetType !== 'recurring_item' &&
      targetType !== 'loan_installment' &&
      targetType !== 'credit_card') ||
    !targetId ||
    !period
  ) {
    return c.json(
      { error: 'target_type, target_id y period (YYYY-MM) son obligatorios' },
      400
    );
  }

  const existing = await c.env.DB.prepare(
    `SELECT * FROM monthly_payments
     WHERE user_id = ? AND target_type = ? AND target_id = ? AND period = ?`
  )
    .bind(user.id, targetType, targetId, period)
    .first<MonthlyPaymentRow>();

  if (existing) {
    const nextPaid =
      body.is_paid !== undefined ? (body.is_paid ? 1 : 0) : existing.is_paid ? 0 : 1;

    await c.env.DB.prepare(
      `UPDATE monthly_payments
       SET is_paid = ?, paid_at = datetime('now')
       WHERE id = ?`
    )
      .bind(nextPaid, existing.id)
      .run();

    return c.json({
      payment: {
        ...existing,
        is_paid: Boolean(nextPaid),
      },
    });
  }

  const id = crypto.randomUUID();
  const nextPaid = body.is_paid !== undefined ? (body.is_paid ? 1 : 0) : 1;

  await c.env.DB.prepare(
    `INSERT INTO monthly_payments (id, user_id, target_type, target_id, period, is_paid)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(id, user.id, targetType, targetId, period, nextPaid)
    .run();

  const created = await c.env.DB.prepare('SELECT * FROM monthly_payments WHERE id = ?')
    .bind(id)
    .first<MonthlyPaymentRow>();

  return c.json({
    payment: created
      ? {
          ...created,
          is_paid: Boolean(created.is_paid),
        }
      : null,
  });
});

// ============================================================================
// GASTOS VARIABLES DIARIOS (Billetera / Almuerzos, Bebidas, Gastos Menores)
// ============================================================================
app.get('/variable-expenses', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const period = c.req.query('period');
  let query = `
    SELECT v.*, a.name AS account_name
    FROM variable_expenses v
    LEFT JOIN accounts a ON a.id = v.account_id
    WHERE v.user_id = ?
  `;
  const params: unknown[] = [user.id];

  if (period) {
    query += ` AND v.period = ?`;
    params.push(period.trim());
  }

  query += ` ORDER BY v.date DESC, v.created_at DESC`;

  const { results } = await c.env.DB.prepare(query)
    .bind(...params)
    .all<VariableExpenseRow>();

  return c.json({ expenses: results });
});

app.post('/variable-expenses', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const body = await c.req.json<{
    title?: string;
    amount?: number;
    category?: string;
    period?: string;
    date?: string;
    account_id?: string;
    notes?: string;
    deduct_from_balance?: boolean;
  }>();

  const title = body.title?.trim();
  const amount = Number(body.amount);

  if (!title || !Number.isFinite(amount) || amount <= 0) {
    return c.json({ error: 'Título y monto mayor a 0 son obligatorios' }, 400);
  }

  const now = new Date();
  const dateStr = body.date?.trim() || now.toISOString().slice(0, 10);
  const periodStr = body.period?.trim() || dateStr.slice(0, 7);
  const categoryStr = body.category?.trim().toLowerCase() || 'alimentacion';
  const accountId = body.account_id?.trim() || null;
  const notesStr = body.notes?.trim() || null;
  const id = crypto.randomUUID();

  await c.env.DB.prepare(
    `INSERT INTO variable_expenses (id, user_id, account_id, title, amount, category, period, date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, user.id, accountId, title, Math.round(amount), categoryStr, periodStr, dateStr, notesStr)
    .run();

  // Si se solicita descontar del saldo disponible de la cuenta:
  let balanceDeducted = false;
  if (body.deduct_from_balance && accountId) {
    await c.env.DB.prepare(
      `UPDATE accounts
       SET current_balance = current_balance - ?
       WHERE id = ? AND user_id = ?`
    )
      .bind(Math.round(amount), accountId, user.id)
      .run();
    balanceDeducted = true;
  }

  const created = await c.env.DB.prepare(
    `SELECT v.*, a.name AS account_name
     FROM variable_expenses v
     LEFT JOIN accounts a ON a.id = v.account_id
     WHERE v.id = ?`
  )
    .bind(id)
    .first<VariableExpenseRow>();

  return c.json({ expense: created, balance_deducted: balanceDeducted }, 201);
});

app.put('/variable-expenses/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT * FROM variable_expenses WHERE id = ? AND user_id = ?`
  )
    .bind(id, user.id)
    .first<VariableExpenseRow>();

  if (!existing) {
    return c.json({ error: 'Gasto variable no encontrado' }, 404);
  }

  const body = await c.req.json<{
    title?: string;
    amount?: number;
    category?: string;
    period?: string;
    date?: string;
    account_id?: string | null;
    notes?: string | null;
  }>();

  const title = body.title !== undefined ? body.title.trim() : existing.title;
  const amount = body.amount !== undefined ? Number(body.amount) : existing.amount;

  if (!title || !Number.isFinite(amount) || amount <= 0) {
    return c.json({ error: 'Título y monto mayor a 0 son obligatorios' }, 400);
  }

  const dateStr = body.date !== undefined ? (body.date.trim() || existing.date) : existing.date;
  const periodStr = body.period !== undefined ? (body.period.trim() || dateStr.slice(0, 7)) : (dateStr ? dateStr.slice(0, 7) : existing.period);
  const categoryStr = body.category !== undefined ? body.category.trim().toLowerCase() : existing.category;
  const accountId = body.account_id !== undefined ? (body.account_id ? body.account_id.trim() : null) : existing.account_id;
  const notesStr = body.notes !== undefined ? (body.notes ? body.notes.trim() : null) : existing.notes;

  await c.env.DB.prepare(
    `UPDATE variable_expenses
     SET title = ?, amount = ?, category = ?, period = ?, date = ?, account_id = ?, notes = ?
     WHERE id = ? AND user_id = ?`
  )
    .bind(title, Math.round(amount), categoryStr, periodStr, dateStr, accountId, notesStr, id, user.id)
    .run();

  const updated = await c.env.DB.prepare(
    `SELECT v.*, a.name AS account_name
     FROM variable_expenses v
     LEFT JOIN accounts a ON a.id = v.account_id
     WHERE v.id = ?`
  )
    .bind(id)
    .first<VariableExpenseRow>();

  return c.json({ expense: updated });
});

app.delete('/variable-expenses/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT * FROM variable_expenses WHERE id = ? AND user_id = ?`
  )
    .bind(id, user.id)
    .first<VariableExpenseRow>();

  if (!existing) {
    return c.json({ error: 'Gasto variable no encontrado' }, 404);
  }

  await c.env.DB.prepare(`DELETE FROM variable_expenses WHERE id = ?`)
    .bind(id)
    .run();

  return c.json({
    success: true,
    balance_restored: false,
    account_id: existing.account_id,
    restored_amount: existing.amount,
  });
});

// ============================================================================
// SALDOS INICIALES MENSUALES DE CUENTAS CORRIENTES (/wallet/monthly-balances)
// ============================================================================
app.get('/wallet/monthly-balances', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureMonthlyCheckingBalancesTable(c.env.DB);

  const period = c.req.query('period')?.trim();
  let query = `SELECT * FROM monthly_checking_balances WHERE user_id = ?`;
  const params: string[] = [user.id];

  if (period) {
    query += ` AND period = ?`;
    params.push(period);
  }

  query += ` ORDER BY period DESC, updated_at DESC`;

  const { results } = await c.env.DB.prepare(query)
    .bind(...params)
    .all<MonthlyCheckingBalanceRow>();

  return c.json({ balances: results ?? [] });
});

app.put('/wallet/monthly-balances', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureMonthlyCheckingBalancesTable(c.env.DB);

  const body = await c.req.json<{
    account_id?: string;
    period?: string;
    initial_balance?: number;
  }>();

  const accountId = body.account_id?.trim();
  const period = body.period?.trim();
  const initialBalance = Math.round(Number(body.initial_balance ?? 0));

  if (!accountId || !period || !/^\d{4}-\d{2}$/.test(period) || !Number.isFinite(initialBalance)) {
    return c.json(
      { error: 'account_id, period (YYYY-MM) e initial_balance válidos son obligatorios' },
      400
    );
  }

  const account = await c.env.DB.prepare(
    `SELECT id, type FROM accounts WHERE id = ? AND user_id = ?`
  )
    .bind(accountId, user.id)
    .first<{ id: string; type: AccountType }>();

  if (!account || account.type !== 'checking') {
    return c.json({ error: 'Cuenta corriente / vista no encontrada' }, 404);
  }

  await c.env.DB.prepare(
    `INSERT INTO monthly_checking_balances (id, user_id, account_id, period, initial_balance)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, account_id, period) DO UPDATE SET
       initial_balance = excluded.initial_balance,
       updated_at = datetime('now')`
  )
    .bind(crypto.randomUUID(), user.id, accountId, period, initialBalance)
    .run();

  const saved = await c.env.DB.prepare(
    `SELECT * FROM monthly_checking_balances
     WHERE user_id = ? AND account_id = ? AND period = ?`
  )
    .bind(user.id, accountId, period)
    .first<MonthlyCheckingBalanceRow>();

  return c.json({ balance: saved });
});

// ============================================================================
// FUTURAS COMPRAS POSIBLES & MOTOR DE VIABILIDAD (/future-purchases)
// ============================================================================

async function ensureFuturePurchasesTable(db: D1Database): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS future_purchases (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'tecnologia',
        amount INTEGER NOT NULL DEFAULT 0,
        payment_mode TEXT NOT NULL DEFAULT 'one_time_cash' CHECK (payment_mode IN ('one_time_cash', 'installments', 'recurring_subscription')),
        installments_count INTEGER NOT NULL DEFAULT 1,
        target_account_id TEXT,
        priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
        target_period TEXT,
        status TEXT NOT NULL DEFAULT 'evaluating' CHECK (status IN ('evaluating', 'planned', 'purchased')),
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (target_account_id) REFERENCES accounts(id) ON DELETE SET NULL
      )`
    )
    .run();
}

const VALID_PAYMENT_MODES = ['one_time_cash', 'installments', 'recurring_subscription'] as const;
const VALID_PRIORITIES = ['high', 'medium', 'low'] as const;
const VALID_FUTURE_STATUSES = ['evaluating', 'planned', 'purchased'] as const;

app.get('/future-purchases', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureFuturePurchasesTable(c.env.DB);

  const statusFilter = c.req.query('status');
  let query = `
    SELECT fp.*, a.name AS target_account_name
    FROM future_purchases fp
    LEFT JOIN accounts a ON a.id = fp.target_account_id
    WHERE fp.user_id = ?
  `;
  const params: unknown[] = [user.id];

  if (statusFilter) {
    query += ` AND fp.status = ?`;
    params.push(statusFilter.trim());
  }

  query += ` ORDER BY
    CASE fp.priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END ASC,
    fp.created_at DESC`;

  const { results } = await c.env.DB.prepare(query)
    .bind(...params)
    .all<FuturePurchaseRow>();

  return c.json({ items: results });
});

app.post('/future-purchases', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureFuturePurchasesTable(c.env.DB);

  const body = await c.req.json<{
    title?: string;
    category?: string;
    amount?: number;
    payment_mode?: 'one_time_cash' | 'installments' | 'recurring_subscription';
    installments_count?: number;
    target_account_id?: string | null;
    priority?: 'high' | 'medium' | 'low';
    target_period?: string | null;
    status?: 'evaluating' | 'planned' | 'purchased';
    notes?: string | null;
  }>();

  const title = body.title?.trim();
  const amount = Number(body.amount);

  if (!title || !Number.isFinite(amount) || amount <= 0) {
    return c.json({ error: 'Título y monto mayor a 0 son obligatorios' }, 400);
  }

  const category = body.category?.trim().toLowerCase() || 'tecnologia';
  const paymentMode =
    body.payment_mode && VALID_PAYMENT_MODES.includes(body.payment_mode)
      ? body.payment_mode
      : 'one_time_cash';
  const installmentsCount =
    paymentMode === 'installments'
      ? Math.max(1, Math.min(60, Math.round(Number(body.installments_count) || 3)))
      : 1;
  const rawTargetAccountId = body.target_account_id?.trim() || null;
  let targetAccountId: string | null = null;
  if (rawTargetAccountId) {
    const validAccount = await c.env.DB.prepare(
      `SELECT id FROM accounts WHERE id = ? AND user_id = ?`
    )
      .bind(rawTargetAccountId, user.id)
      .first<{ id: string }>();
    targetAccountId = validAccount ? validAccount.id : null;
  }
  const priority =
    body.priority && VALID_PRIORITIES.includes(body.priority)
      ? body.priority
      : 'medium';
  const targetPeriod = body.target_period?.trim() || null;
  const status =
    body.status && VALID_FUTURE_STATUSES.includes(body.status)
      ? body.status
      : 'evaluating';
  const notes = body.notes?.trim() || null;
  const id = crypto.randomUUID();

  await c.env.DB.prepare(
    `INSERT INTO future_purchases (
      id, user_id, title, category, amount, payment_mode, installments_count,
      target_account_id, priority, target_period, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      user.id,
      title,
      category,
      Math.round(amount),
      paymentMode,
      installmentsCount,
      targetAccountId,
      priority,
      targetPeriod,
      status,
      notes
    )
    .run();

  const created = await c.env.DB.prepare(
    `SELECT fp.*, a.name AS target_account_name
     FROM future_purchases fp
     LEFT JOIN accounts a ON a.id = fp.target_account_id
     WHERE fp.id = ?`
  )
    .bind(id)
    .first<FuturePurchaseRow>();

  return c.json({ item: created }, 201);
});

app.put('/future-purchases/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureFuturePurchasesTable(c.env.DB);

  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT * FROM future_purchases WHERE id = ? AND user_id = ?`
  )
    .bind(id, user.id)
    .first<FuturePurchaseRow>();

  if (!existing) {
    return c.json({ error: 'Ítem de compra futura no encontrado' }, 404);
  }

  const body = await c.req.json<{
    title?: string;
    category?: string;
    amount?: number;
    payment_mode?: 'one_time_cash' | 'installments' | 'recurring_subscription';
    installments_count?: number;
    target_account_id?: string | null;
    priority?: 'high' | 'medium' | 'low';
    target_period?: string | null;
    status?: 'evaluating' | 'planned' | 'purchased';
    notes?: string | null;
  }>();

  const title = body.title !== undefined ? body.title.trim() : existing.title;
  const amount = body.amount !== undefined ? Number(body.amount) : existing.amount;

  if (!title || !Number.isFinite(amount) || amount <= 0) {
    return c.json({ error: 'Título y monto mayor a 0 son obligatorios' }, 400);
  }

  const category =
    body.category !== undefined ? body.category.trim().toLowerCase() : existing.category;
  const paymentMode =
    body.payment_mode !== undefined && VALID_PAYMENT_MODES.includes(body.payment_mode)
      ? body.payment_mode
      : existing.payment_mode;
  const installmentsCount =
    paymentMode === 'installments'
      ? Math.max(
          1,
          Math.min(
            60,
            Math.round(
              Number(
                body.installments_count !== undefined
                  ? body.installments_count
                  : existing.installments_count
              ) || 3
            )
          )
        )
      : 1;
  let targetAccountId: string | null = existing.target_account_id;
  if (body.target_account_id !== undefined) {
    const rawTarget = body.target_account_id ? body.target_account_id.trim() : null;
    if (rawTarget) {
      const validAccount = await c.env.DB.prepare(
        `SELECT id FROM accounts WHERE id = ? AND user_id = ?`
      )
        .bind(rawTarget, user.id)
        .first<{ id: string }>();
      targetAccountId = validAccount ? validAccount.id : null;
    } else {
      targetAccountId = null;
    }
  }
  const priority =
    body.priority !== undefined && VALID_PRIORITIES.includes(body.priority)
      ? body.priority
      : existing.priority;
  const targetPeriod =
    body.target_period !== undefined
      ? body.target_period
        ? body.target_period.trim()
        : null
      : existing.target_period;
  const status =
    body.status !== undefined && VALID_FUTURE_STATUSES.includes(body.status)
      ? body.status
      : existing.status;
  const notes =
    body.notes !== undefined
      ? body.notes
        ? body.notes.trim()
        : null
      : existing.notes;

  await c.env.DB.prepare(
    `UPDATE future_purchases
     SET title = ?, category = ?, amount = ?, payment_mode = ?, installments_count = ?,
         target_account_id = ?, priority = ?, target_period = ?, status = ?, notes = ?,
         updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  )
    .bind(
      title,
      category,
      Math.round(amount),
      paymentMode,
      installmentsCount,
      targetAccountId,
      priority,
      targetPeriod,
      status,
      notes,
      id,
      user.id
    )
    .run();

  const updated = await c.env.DB.prepare(
    `SELECT fp.*, a.name AS target_account_name
     FROM future_purchases fp
     LEFT JOIN accounts a ON a.id = fp.target_account_id
     WHERE fp.id = ?`
  )
    .bind(id)
    .first<FuturePurchaseRow>();

  return c.json({ item: updated });
});

app.delete('/future-purchases/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureFuturePurchasesTable(c.env.DB);

  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT id FROM future_purchases WHERE id = ? AND user_id = ?`
  )
    .bind(id, user.id)
    .first();

  if (!existing) {
    return c.json({ error: 'Ítem de compra futura no encontrado' }, 404);
  }

  await c.env.DB.prepare(`DELETE FROM future_purchases WHERE id = ? AND user_id = ?`)
    .bind(id, user.id)
    .run();

  return c.json({ success: true });
});

// ============================================================================
// MÓDULO DE PROYECTOS Y VACACIONES (/projects & /projects/:id/tranches)
// ============================================================================

const VALID_PROJECT_CATEGORIES: ProjectCategory[] = [
  'vacaciones',
  'remodelacion',
  'evento',
  'vehiculo',
  'salud',
  'educacion',
  'otros',
];
const VALID_PROJECT_STATUSES: ProjectStatus[] = ['planning', 'active', 'completed'];
const VALID_PROJECT_INTEREST_MODES: ProjectInterestMode[] = [
  'none',
  'card_reference',
  'savings_yield',
  'custom',
  'bank_quota',
];
const VALID_PROJECT_ACCOUNT_TYPES: ProjectAccountType[] = [
  'checking',
  'credit_card',
  'savings',
];

interface ProjectTranchePayload {
  title?: string;
  account_id?: string | null;
  account_type_snapshot?: ProjectAccountType;
  principal_amount?: number;
  installments_count?: number;
  interest_mode?: ProjectInterestMode;
  monthly_interest_rate?: number;
  include_ite?: boolean | number;
  monthly_installment?: number;
  total_with_interest?: number;
  start_period?: string;
  paid_installments?: number;
  apply_to_finances?: boolean | number;
  deduct_source_balance?: boolean;
  create_repayment_recurring?: boolean;
}

function shiftProjectPeriodYM(period: string, deltaMonths: number): string {
  const [y, m] = period.split('-').map(Number);
  if (!y || !m) return period;
  const totalMonths = y * 12 + (m - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

function mapProjectCategoryToExpenseCategory(category: string): string {
  if (category === 'vacaciones' || category === 'evento') return 'entretenimiento';
  if (category === 'vehiculo') return 'transporte';
  if (category === 'educacion') return 'educacion';
  return 'general';
}

function calculateBackendTrancheMetrics(params: {
  principalAmount: number;
  installmentsCount: number;
  interestMode: ProjectInterestMode;
  monthlyInterestRate: number;
  includeIte: boolean;
  explicitMonthlyInstallment?: number;
}): { monthlyInstallment: number; totalWithInterest: number } {
  const P = Math.max(0, Math.round(params.principalAmount));
  const N = Math.max(1, Math.min(60, Math.round(params.installmentsCount)));
  const iteRate = params.includeIte ? Math.min(0.008, N * 0.00066) : 0;
  const principalWithIte = Math.round(P * (1 + iteRate));

  if (
    params.interestMode === 'bank_quota' &&
    params.explicitMonthlyInstallment &&
    params.explicitMonthlyInstallment > 0
  ) {
    const quota = Math.round(params.explicitMonthlyInstallment);
    return {
      monthlyInstallment: quota,
      totalWithInterest: Math.max(P, quota * N),
    };
  }

  const r =
    params.interestMode === 'none'
      ? 0
      : Math.max(0, Number(params.monthlyInterestRate || 0)) / 100;

  if (r <= 0 || principalWithIte <= 0) {
    const quota = N > 0 ? Math.round(principalWithIte / N) : principalWithIte;
    return {
      monthlyInstallment: quota,
      totalWithInterest: principalWithIte,
    };
  }

  const factor = Math.pow(1 + r, -N);
  const rawQuota = (principalWithIte * r) / (1 - factor);
  const monthlyInstallment = Math.round(rawQuota);
  let remaining = principalWithIte;
  let totalWithInterest = 0;

  for (let k = 1; k <= N; k++) {
    const interestPart = Math.round(remaining * r);
    if (k === N) {
      totalWithInterest += remaining + interestPart;
      remaining = 0;
    } else {
      const principalPart = Math.max(0, Math.min(remaining, monthlyInstallment - interestPart));
      totalWithInterest += principalPart + interestPart;
      remaining = Math.max(0, remaining - principalPart);
    }
  }

  return {
    monthlyInstallment,
    totalWithInterest: Math.max(principalWithIte, totalWithInterest),
  };
}

async function createAndMaybeApplyProjectTranche(
  db: D1Database,
  userId: string,
  projectId: string,
  projectTitle: string,
  projectCategory: string,
  defaultStartPeriod: string,
  payload: ProjectTranchePayload
): Promise<ProjectTrancheRow> {
  const trancheId = crypto.randomUUID();
  const title = payload.title?.trim() || projectTitle;
  const rawAccountId = payload.account_id?.trim() || null;

  let resolvedAccount: {
    id: string;
    name: string;
    type: AccountType;
    current_balance: number;
  } | null = null;

  if (rawAccountId) {
    resolvedAccount = await db
      .prepare(
        `SELECT id, name, type, current_balance
         FROM accounts
         WHERE id = ? AND (user_id = ? OR partner_user_id = ?)`
      )
      .bind(rawAccountId, userId, userId)
      .first<{
        id: string;
        name: string;
        type: AccountType;
        current_balance: number;
      }>();
  }

  let accountTypeSnapshot: ProjectAccountType = 'checking';
  if (
    resolvedAccount &&
    VALID_PROJECT_ACCOUNT_TYPES.includes(resolvedAccount.type as ProjectAccountType)
  ) {
    accountTypeSnapshot = resolvedAccount.type as ProjectAccountType;
  } else if (
    payload.account_type_snapshot &&
    VALID_PROJECT_ACCOUNT_TYPES.includes(payload.account_type_snapshot)
  ) {
    accountTypeSnapshot = payload.account_type_snapshot;
  }

  const principalAmount = Math.max(0, Math.round(Number(payload.principal_amount || 0)));
  const installmentsCount = Math.max(
    1,
    Math.min(60, Math.round(Number(payload.installments_count || 1)))
  );
  const interestMode: ProjectInterestMode =
    payload.interest_mode && VALID_PROJECT_INTEREST_MODES.includes(payload.interest_mode)
      ? payload.interest_mode
      : 'none';
  const monthlyInterestRate =
    interestMode === 'none'
      ? 0
      : Math.max(0, Number(payload.monthly_interest_rate || 0));
  const includeIte = Boolean(payload.include_ite);
  const startPeriod =
    payload.start_period && /^\d{4}-\d{2}$/.test(payload.start_period.trim())
      ? payload.start_period.trim()
      : defaultStartPeriod;

  const computed = calculateBackendTrancheMetrics({
    principalAmount,
    installmentsCount,
    interestMode,
    monthlyInterestRate,
    includeIte,
    explicitMonthlyInstallment: payload.monthly_installment,
  });

  const monthlyInstallment =
    payload.monthly_installment && payload.monthly_installment > 0 && interestMode === 'bank_quota'
      ? Math.round(payload.monthly_installment)
      : computed.monthlyInstallment;
  const totalWithInterest =
    payload.total_with_interest && payload.total_with_interest > 0 && interestMode === 'bank_quota'
      ? Math.round(payload.total_with_interest)
      : computed.totalWithInterest;

  const paidInstallments = Math.max(
    0,
    Math.min(installmentsCount, Math.round(Number(payload.paid_installments || 0)))
  );
  const applyToFinances = Boolean(payload.apply_to_finances) && Boolean(resolvedAccount);
  let linkedRecurringItemId: string | null = null;

  if (applyToFinances && resolvedAccount && principalAmount > 0) {
    const expenseCat = mapProjectCategoryToExpenseCategory(projectCategory);
    const endPeriod =
      installmentsCount <= 1
        ? startPeriod
        : shiftProjectPeriodYM(startPeriod, installmentsCount - 1);

    if (accountTypeSnapshot === 'credit_card') {
      await ensureRecurringInstallmentColumns(db);
      const recId = crypto.randomUUID();
      const recTitle =
        title.toLowerCase() === projectTitle.toLowerCase()
          ? projectTitle
          : `${projectTitle} · ${title}`;
      await db
        .prepare(
          `INSERT INTO recurring_items (
            id, user_id, account_id, title, amount, type, category,
            start_date, end_date, installments_count, total_purchase_amount, is_active
          ) VALUES (?, ?, ?, ?, ?, 'expense', ?, ?, ?, ?, ?, 1)`
        )
        .bind(
          recId,
          userId,
          resolvedAccount.id,
          recTitle,
          monthlyInstallment,
          expenseCat,
          startPeriod,
          endPeriod,
          installmentsCount,
          totalWithInterest
        )
        .run();
      linkedRecurringItemId = recId;
    } else if (accountTypeSnapshot === 'savings') {
      if (payload.deduct_source_balance !== false) {
        await db
          .prepare(
            `UPDATE accounts
             SET current_balance = MAX(0, current_balance - ?),
                 updated_at = datetime('now')
             WHERE id = ? AND (user_id = ? OR partner_user_id = ?)`
          )
          .bind(principalAmount, resolvedAccount.id, userId, userId)
          .run();
      }
      if (payload.create_repayment_recurring) {
        await ensureRecurringInstallmentColumns(db);
        const recId = crypto.randomUUID();
        const recTitle = `Reposición ${projectTitle}${title !== projectTitle ? ` · ${title}` : ''}`;
        await db
          .prepare(
            `INSERT INTO recurring_items (
              id, user_id, account_id, title, amount, type, category,
              start_date, end_date, installments_count, total_purchase_amount, is_active
            ) VALUES (?, ?, ?, ?, ?, 'expense', 'general', ?, ?, ?, ?, 1)`
          )
          .bind(
            recId,
            userId,
            resolvedAccount.id,
            recTitle,
            monthlyInstallment,
            startPeriod,
            endPeriod,
            installmentsCount,
            totalWithInterest
          )
          .run();
        linkedRecurringItemId = recId;
      }
    } else if (accountTypeSnapshot === 'checking') {
      if (payload.deduct_source_balance !== false) {
        const varId = crypto.randomUUID();
        const varTitle = `Proyecto: ${projectTitle}${title !== projectTitle ? ` · ${title}` : ''}`;
        await db
          .prepare(
            `INSERT INTO variable_expenses (id, user_id, account_id, title, amount, category, period, date, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            varId,
            userId,
            resolvedAccount.id,
            varTitle,
            principalAmount,
            expenseCat,
            startPeriod,
            `${startPeriod}-01`,
            `Financiamiento de proyecto dividido en ${installmentsCount} cuota(s)`
          )
          .run();
      }
      if (payload.create_repayment_recurring) {
        await ensureRecurringInstallmentColumns(db);
        const recId = crypto.randomUUID();
        const recTitle = `Cuota Proyecto: ${projectTitle}${title !== projectTitle ? ` · ${title}` : ''}`;
        await db
          .prepare(
            `INSERT INTO recurring_items (
              id, user_id, account_id, title, amount, type, category,
              start_date, end_date, installments_count, total_purchase_amount, is_active
            ) VALUES (?, ?, ?, ?, ?, 'expense', ?, ?, ?, ?, ?, 1)`
          )
          .bind(
            recId,
            userId,
            resolvedAccount.id,
            recTitle,
            monthlyInstallment,
            expenseCat,
            startPeriod,
            endPeriod,
            installmentsCount,
            totalWithInterest
          )
          .run();
        linkedRecurringItemId = recId;
      }
    }
  }

  await db
    .prepare(
      `INSERT INTO project_tranches (
        id, project_id, user_id, title, account_id, account_type_snapshot,
        principal_amount, installments_count, interest_mode, monthly_interest_rate,
        include_ite, monthly_installment, total_with_interest, start_period,
        paid_installments, apply_to_finances, linked_recurring_item_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      trancheId,
      projectId,
      userId,
      title,
      resolvedAccount?.id ?? null,
      accountTypeSnapshot,
      principalAmount,
      installmentsCount,
      interestMode,
      monthlyInterestRate,
      includeIte ? 1 : 0,
      monthlyInstallment,
      totalWithInterest,
      startPeriod,
      paidInstallments,
      applyToFinances ? 1 : 0,
      linkedRecurringItemId
    )
    .run();

  const created = await db
    .prepare(
      `SELECT pt.*, a.name AS account_name
       FROM project_tranches pt
       LEFT JOIN accounts a ON a.id = pt.account_id
       WHERE pt.id = ?`
    )
    .bind(trancheId)
    .first<ProjectTrancheRow>();

  if (!created) {
    throw new Error('No se pudo crear el tramo del proyecto');
  }

  return created;
}

interface BackendScheduleRow {
  installmentNumber: number;
  period: string;
  quota: number;
  principalPart: number;
  interestPart: number;
}

function buildBackendTrancheSchedule(params: {
  principalAmount: number;
  installmentsCount: number;
  interestMode: ProjectInterestMode;
  monthlyInterestRate: number;
  includeIte: boolean;
  startPeriod: string;
  explicitMonthlyInstallment?: number;
}): BackendScheduleRow[] {
  const P = Math.max(0, Math.round(params.principalAmount));
  const N = Math.max(1, Math.min(60, Math.round(params.installmentsCount)));
  const iteRate = params.includeIte ? Math.min(0.008, N * 0.00066) : 0;
  const principalWithIte = Math.round(P * (1 + iteRate));
  const explicitQuota =
    params.interestMode === 'bank_quota' &&
    params.explicitMonthlyInstallment &&
    params.explicitMonthlyInstallment > 0
      ? Math.round(params.explicitMonthlyInstallment)
      : null;

  const r =
    params.interestMode === 'none'
      ? 0
      : Math.max(0, Number(params.monthlyInterestRate || 0)) / 100;

  const rows: BackendScheduleRow[] = [];
  let remaining = principalWithIte;

  if (explicitQuota !== null) {
    for (let k = 1; k <= N; k++) {
      const period = shiftProjectPeriodYM(params.startPeriod, k - 1);
      const interestPart = r > 0 ? Math.round(remaining * r) : 0;
      const principalPart =
        k === N ? remaining : Math.max(0, Math.min(remaining, explicitQuota - interestPart));
      const quota = k === N ? Math.max(principalPart, explicitQuota) : explicitQuota;
      remaining = Math.max(0, remaining - principalPart);
      rows.push({
        installmentNumber: k,
        period,
        quota,
        principalPart,
        interestPart: Math.max(0, quota - principalPart),
      });
    }
    return rows;
  }

  if (r <= 0 || principalWithIte <= 0) {
    const baseQuota = N > 0 ? Math.round(principalWithIte / N) : principalWithIte;
    for (let k = 1; k <= N; k++) {
      const period = shiftProjectPeriodYM(params.startPeriod, k - 1);
      const principalPart = k === N ? remaining : Math.min(remaining, baseQuota);
      remaining = Math.max(0, remaining - principalPart);
      rows.push({
        installmentNumber: k,
        period,
        quota: principalPart,
        principalPart,
        interestPart: 0,
      });
    }
    return rows;
  }

  const factor = Math.pow(1 + r, -N);
  const monthlyInstallment = Math.round((principalWithIte * r) / (1 - factor));

  for (let k = 1; k <= N; k++) {
    const period = shiftProjectPeriodYM(params.startPeriod, k - 1);
    const interestPart = Math.round(remaining * r);
    let principalPart = 0;
    let quota = monthlyInstallment;
    if (k === N) {
      principalPart = remaining;
      quota = principalPart + interestPart;
      remaining = 0;
    } else {
      principalPart = Math.max(0, Math.min(remaining, monthlyInstallment - interestPart));
      quota = principalPart + interestPart;
      remaining = Math.max(0, remaining - principalPart);
    }
    rows.push({
      installmentNumber: k,
      period,
      quota,
      principalPart,
      interestPart,
    });
  }
  return rows;
}

function serializeProjectTranchePayment(row: ProjectTranchePaymentRow) {
  return {
    ...row,
    returned_to_account: Boolean(row.returned_to_account),
  };
}

function serializeProjectTranche(
  row: ProjectTrancheRow,
  paymentRows: ProjectTranchePaymentRow[] = []
) {
  const sortedPayments = [...paymentRows].sort((a, b) => a.period.localeCompare(b.period));
  const paidPeriods = sortedPayments.map((p) => p.period);
  const returnedAmountTotal = sortedPayments.reduce(
    (sum, p) => sum + (p.returned_to_account ? Math.max(0, p.returned_amount || 0) : 0),
    0
  );
  const syncedPaidCount =
    paidPeriods.length > 0
      ? Math.min(row.installments_count, paidPeriods.length)
      : Math.min(row.installments_count, row.paid_installments);

  return {
    ...row,
    paid_installments: syncedPaidCount,
    include_ite: Boolean(row.include_ite),
    apply_to_finances: Boolean(row.apply_to_finances),
    paid_periods: paidPeriods,
    tranche_payments: sortedPayments.map(serializeProjectTranchePayment),
    returned_amount_total: returnedAmountTotal,
  };
}

async function fetchProjectWithTranches(
  db: D1Database,
  projectId: string,
  userId: string
) {
  const project = await db
    .prepare(`SELECT * FROM projects WHERE id = ? AND user_id = ?`)
    .bind(projectId, userId)
    .first<ProjectRow>();
  if (!project) return null;

  const { results: trancheRows } = await db
    .prepare(
      `SELECT pt.*, a.name AS account_name
       FROM project_tranches pt
       LEFT JOIN accounts a ON a.id = pt.account_id
       WHERE pt.project_id = ? AND pt.user_id = ?
       ORDER BY pt.created_at ASC`
    )
    .bind(projectId, userId)
    .all<ProjectTrancheRow>();

  const { results: paymentRows } = await db
    .prepare(
      `SELECT * FROM project_tranche_payments
       WHERE project_id = ? AND user_id = ?
       ORDER BY period ASC`
    )
    .bind(projectId, userId)
    .all<ProjectTranchePaymentRow>();

  const paymentsByTranche = new Map<string, ProjectTranchePaymentRow[]>();
  for (const p of paymentRows ?? []) {
    const arr = paymentsByTranche.get(p.tranche_id) ?? [];
    arr.push(p);
    paymentsByTranche.set(p.tranche_id, arr);
  }

  return {
    ...project,
    tranches: (trancheRows ?? []).map((tr) =>
      serializeProjectTranche(tr, paymentsByTranche.get(tr.id) ?? [])
    ),
  };
}

app.get('/projects', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureProjectsTables(c.env.DB);

  const { results: projectRows } = await c.env.DB.prepare(
    `SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC`
  )
    .bind(user.id)
    .all<ProjectRow>();

  const list = projectRows ?? [];
  if (list.length === 0) {
    return c.json({ projects: [] });
  }

  const { results: trancheRows } = await c.env.DB.prepare(
    `SELECT pt.*, a.name AS account_name
     FROM project_tranches pt
     LEFT JOIN accounts a ON a.id = pt.account_id
     WHERE pt.user_id = ?
     ORDER BY pt.created_at ASC`
  )
    .bind(user.id)
    .all<ProjectTrancheRow>();

  const { results: paymentRows } = await c.env.DB.prepare(
    `SELECT * FROM project_tranche_payments
     WHERE user_id = ?
     ORDER BY period ASC`
  )
    .bind(user.id)
    .all<ProjectTranchePaymentRow>();

  const paymentsByTranche = new Map<string, ProjectTranchePaymentRow[]>();
  for (const p of paymentRows ?? []) {
    const arr = paymentsByTranche.get(p.tranche_id) ?? [];
    arr.push(p);
    paymentsByTranche.set(p.tranche_id, arr);
  }

  const byProject = new Map<string, ReturnType<typeof serializeProjectTranche>[]>();
  for (const row of trancheRows ?? []) {
    const arr = byProject.get(row.project_id) ?? [];
    arr.push(serializeProjectTranche(row, paymentsByTranche.get(row.id) ?? []));
    byProject.set(row.project_id, arr);
  }

  const enriched = list.map((proj) => ({
    ...proj,
    tranches: byProject.get(proj.id) ?? [],
  }));

  return c.json({ projects: enriched });
});

app.post('/projects', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureProjectsTables(c.env.DB);

  const body = await c.req.json<{
    title?: string;
    category?: ProjectCategory;
    total_amount?: number;
    start_period?: string;
    status?: ProjectStatus;
    notes?: string | null;
    tranches?: ProjectTranchePayload[];
  }>();

  const title = body.title?.trim();
  if (!title) {
    return c.json({ error: 'El nombre del proyecto es obligatorio' }, 400);
  }

  const category: ProjectCategory =
    body.category && VALID_PROJECT_CATEGORIES.includes(body.category)
      ? body.category
      : 'vacaciones';
  const startPeriod =
    body.start_period && /^\d{4}-\d{2}$/.test(body.start_period.trim())
      ? body.start_period.trim()
      : new Date().toISOString().slice(0, 7);
  const status: ProjectStatus =
    body.status && VALID_PROJECT_STATUSES.includes(body.status)
      ? body.status
      : 'planning';
  const notes = body.notes?.trim() || null;

  const trancheInputs = Array.isArray(body.tranches) ? body.tranches : [];
  const tranchesSum = trancheInputs.reduce(
    (sum, t) => sum + Math.max(0, Math.round(Number(t.principal_amount || 0))),
    0
  );
  const totalAmount =
    body.total_amount && body.total_amount > 0
      ? Math.round(Number(body.total_amount))
      : tranchesSum;

  if (totalAmount <= 0 && trancheInputs.length === 0) {
    return c.json({ error: 'El monto del proyecto debe ser mayor a 0' }, 400);
  }

  const projectId = crypto.randomUUID();
  await c.env.DB.prepare(
    `INSERT INTO projects (id, user_id, title, category, total_amount, start_period, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(projectId, user.id, title, category, totalAmount, startPeriod, status, notes)
    .run();

  for (const tranche of trancheInputs) {
    if (Number(tranche.principal_amount || 0) <= 0) continue;
    await createAndMaybeApplyProjectTranche(
      c.env.DB,
      user.id,
      projectId,
      title,
      category,
      startPeriod,
      tranche
    );
  }

  const created = await fetchProjectWithTranches(c.env.DB, projectId, user.id);
  return c.json({ project: created }, 201);
});

app.put('/projects/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureProjectsTables(c.env.DB);

  const projectId = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT * FROM projects WHERE id = ? AND user_id = ?`
  )
    .bind(projectId, user.id)
    .first<ProjectRow>();

  if (!existing) {
    return c.json({ error: 'Proyecto no encontrado' }, 404);
  }

  const body = await c.req.json<{
    title?: string;
    category?: ProjectCategory;
    total_amount?: number;
    start_period?: string;
    status?: ProjectStatus;
    notes?: string | null;
  }>();

  const title = body.title !== undefined ? body.title.trim() : existing.title;
  if (!title) {
    return c.json({ error: 'El nombre del proyecto no puede estar vacío' }, 400);
  }

  const category: ProjectCategory =
    body.category && VALID_PROJECT_CATEGORIES.includes(body.category)
      ? body.category
      : existing.category;
  const totalAmount =
    body.total_amount !== undefined
      ? Math.max(0, Math.round(Number(body.total_amount)))
      : existing.total_amount;
  const startPeriod =
    body.start_period && /^\d{4}-\d{2}$/.test(body.start_period.trim())
      ? body.start_period.trim()
      : existing.start_period;
  const status: ProjectStatus =
    body.status && VALID_PROJECT_STATUSES.includes(body.status)
      ? body.status
      : existing.status;
  const notes =
    body.notes !== undefined ? (body.notes ? body.notes.trim() : null) : existing.notes;

  await c.env.DB.prepare(
    `UPDATE projects
     SET title = ?, category = ?, total_amount = ?, start_period = ?, status = ?, notes = ?,
         updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  )
    .bind(title, category, totalAmount, startPeriod, status, notes, projectId, user.id)
    .run();

  const updated = await fetchProjectWithTranches(c.env.DB, projectId, user.id);
  return c.json({ project: updated });
});

app.delete('/projects/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureProjectsTables(c.env.DB);

  const projectId = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT id FROM projects WHERE id = ? AND user_id = ?`
  )
    .bind(projectId, user.id)
    .first();

  if (!existing) {
    return c.json({ error: 'Proyecto no encontrado' }, 404);
  }

  const deleteLinked = c.req.query('delete_linked') === '1';
  if (deleteLinked) {
    const { results: tranches } = await c.env.DB.prepare(
      `SELECT linked_recurring_item_id FROM project_tranches
       WHERE project_id = ? AND user_id = ? AND linked_recurring_item_id IS NOT NULL`
    )
      .bind(projectId, user.id)
      .all<{ linked_recurring_item_id: string }>();

    for (const tr of tranches ?? []) {
      await c.env.DB.prepare(
        `DELETE FROM recurring_items WHERE id = ? AND user_id = ?`
      )
        .bind(tr.linked_recurring_item_id, user.id)
        .run();
    }
  }

  await c.env.DB.prepare(`DELETE FROM projects WHERE id = ? AND user_id = ?`)
    .bind(projectId, user.id)
    .run();

  return c.json({ success: true });
});

app.post('/projects/:id/tranches', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureProjectsTables(c.env.DB);

  const projectId = c.req.param('id');
  const project = await c.env.DB.prepare(
    `SELECT * FROM projects WHERE id = ? AND user_id = ?`
  )
    .bind(projectId, user.id)
    .first<ProjectRow>();

  if (!project) {
    return c.json({ error: 'Proyecto no encontrado' }, 404);
  }

  const body = await c.req.json<ProjectTranchePayload>();
  if (!body.principal_amount || Number(body.principal_amount) <= 0) {
    return c.json({ error: 'El monto del tramo debe ser mayor a 0' }, 400);
  }

  const created = await createAndMaybeApplyProjectTranche(
    c.env.DB,
    user.id,
    projectId,
    project.title,
    project.category,
    project.start_period,
    body
  );

  // Recalcular total del proyecto si los tramos superan el total inicial
  const sumRow = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(principal_amount), 0) AS total FROM project_tranches WHERE project_id = ?`
  )
    .bind(projectId)
    .first<{ total: number }>();
  if (sumRow && sumRow.total > 0) {
    await c.env.DB.prepare(
      `UPDATE projects SET total_amount = ?, updated_at = datetime('now') WHERE id = ?`
    )
      .bind(sumRow.total, projectId)
      .run();
  }

  return c.json({ tranche: serializeProjectTranche(created) }, 201);
});

app.put('/projects/:id/tranches/:trancheId', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureProjectsTables(c.env.DB);

  const projectId = c.req.param('id');
  const trancheId = c.req.param('trancheId');

  const existing = await c.env.DB.prepare(
    `SELECT * FROM project_tranches WHERE id = ? AND project_id = ? AND user_id = ?`
  )
    .bind(trancheId, projectId, user.id)
    .first<ProjectTrancheRow>();

  if (!existing) {
    return c.json({ error: 'Tramo de proyecto no encontrado' }, 404);
  }

  const parentProject = await c.env.DB.prepare(
    `SELECT * FROM projects WHERE id = ? AND user_id = ?`
  )
    .bind(projectId, user.id)
    .first<ProjectRow>();

  const body = await c.req.json<ProjectTranchePayload>();

  const title = body.title !== undefined ? body.title.trim() || existing.title : existing.title;

  let resolvedAccountId: string | null = existing.account_id;
  let accountTypeSnapshot: ProjectAccountType = existing.account_type_snapshot;
  let resolvedAccount: {
    id: string;
    name: string;
    type: AccountType;
    current_balance: number;
  } | null = null;

  if (body.account_id !== undefined) {
    const rawAccId = body.account_id ? body.account_id.trim() : null;
    if (rawAccId) {
      resolvedAccount = await c.env.DB.prepare(
        `SELECT id, name, type, current_balance
         FROM accounts
         WHERE id = ? AND (user_id = ? OR partner_user_id = ?)`
      )
        .bind(rawAccId, user.id, user.id)
        .first<{
          id: string;
          name: string;
          type: AccountType;
          current_balance: number;
        }>();
      if (resolvedAccount) {
        resolvedAccountId = resolvedAccount.id;
        if (VALID_PROJECT_ACCOUNT_TYPES.includes(resolvedAccount.type as ProjectAccountType)) {
          accountTypeSnapshot = resolvedAccount.type as ProjectAccountType;
        }
      }
    } else {
      resolvedAccountId = null;
      if (
        body.account_type_snapshot &&
        VALID_PROJECT_ACCOUNT_TYPES.includes(body.account_type_snapshot)
      ) {
        accountTypeSnapshot = body.account_type_snapshot;
      }
    }
  } else if (
    body.account_type_snapshot &&
    VALID_PROJECT_ACCOUNT_TYPES.includes(body.account_type_snapshot)
  ) {
    accountTypeSnapshot = body.account_type_snapshot;
  }

  const principalAmount =
    body.principal_amount !== undefined
      ? Math.max(0, Math.round(Number(body.principal_amount)))
      : existing.principal_amount;
  const installmentsCount =
    body.installments_count !== undefined
      ? Math.max(1, Math.min(60, Math.round(Number(body.installments_count))))
      : existing.installments_count;
  const interestMode: ProjectInterestMode =
    body.interest_mode && VALID_PROJECT_INTEREST_MODES.includes(body.interest_mode)
      ? body.interest_mode
      : existing.interest_mode;
  const monthlyInterestRate =
    interestMode === 'none'
      ? 0
      : body.monthly_interest_rate !== undefined
        ? Math.max(0, Number(body.monthly_interest_rate))
        : existing.monthly_interest_rate;
  const includeIte =
    body.include_ite !== undefined ? Boolean(body.include_ite) : Boolean(existing.include_ite);
  const startPeriod =
    body.start_period && /^\d{4}-\d{2}$/.test(body.start_period.trim())
      ? body.start_period.trim()
      : existing.start_period;

  const computed = calculateBackendTrancheMetrics({
    principalAmount,
    installmentsCount,
    interestMode,
    monthlyInterestRate,
    includeIte,
    explicitMonthlyInstallment: body.monthly_installment,
  });

  const monthlyInstallment =
    interestMode === 'bank_quota' && body.monthly_installment && body.monthly_installment > 0
      ? Math.round(body.monthly_installment)
      : body.principal_amount !== undefined ||
          body.installments_count !== undefined ||
          body.interest_mode !== undefined ||
          body.monthly_interest_rate !== undefined ||
          body.include_ite !== undefined
        ? computed.monthlyInstallment
        : existing.monthly_installment;

  const totalWithInterest =
    interestMode === 'bank_quota' && body.total_with_interest && body.total_with_interest > 0
      ? Math.round(body.total_with_interest)
      : body.principal_amount !== undefined ||
          body.installments_count !== undefined ||
          body.interest_mode !== undefined ||
          body.monthly_interest_rate !== undefined ||
          body.include_ite !== undefined
        ? computed.totalWithInterest
        : existing.total_with_interest;

  const paidInstallments =
    body.paid_installments !== undefined
      ? Math.max(0, Math.min(installmentsCount, Math.round(Number(body.paid_installments))))
      : Math.min(installmentsCount, existing.paid_installments);

  await c.env.DB.prepare(
    `UPDATE project_tranches
     SET title = ?, account_id = ?, account_type_snapshot = ?, principal_amount = ?,
         installments_count = ?, interest_mode = ?, monthly_interest_rate = ?,
         include_ite = ?, monthly_installment = ?, total_with_interest = ?,
         start_period = ?, paid_installments = ?, updated_at = datetime('now')
     WHERE id = ? AND project_id = ? AND user_id = ?`
  )
    .bind(
      title,
      resolvedAccountId,
      accountTypeSnapshot,
      principalAmount,
      installmentsCount,
      interestMode,
      monthlyInterestRate,
      includeIte ? 1 : 0,
      monthlyInstallment,
      totalWithInterest,
      startPeriod,
      paidInstallments,
      trancheId,
      projectId,
      user.id
    )
    .run();

  // Sincronizar total del proyecto con la suma actual de sus tramos
  const sumRow = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(principal_amount), 0) AS total FROM project_tranches WHERE project_id = ?`
  )
    .bind(projectId)
    .first<{ total: number }>();
  if (sumRow) {
    await c.env.DB.prepare(
      `UPDATE projects SET total_amount = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
    )
      .bind(sumRow.total, projectId, user.id)
      .run();
  }

  // Si el tramo está vinculado a un recurring_item, mantenerlo sincronizado al editar
  if (existing.linked_recurring_item_id) {
    await ensureRecurringInstallmentColumns(c.env.DB);
    const projectTitle = parentProject?.title || title;
    const endPeriod =
      installmentsCount <= 1
        ? startPeriod
        : shiftProjectPeriodYM(startPeriod, installmentsCount - 1);
    const recTitle =
      accountTypeSnapshot === 'savings'
        ? `Reposición ${projectTitle}${title !== projectTitle ? ` · ${title}` : ''}`
        : accountTypeSnapshot === 'checking'
          ? `Cuota Proyecto: ${projectTitle}${title !== projectTitle ? ` · ${title}` : ''}`
          : title.toLowerCase() === projectTitle.toLowerCase()
            ? projectTitle
            : `${projectTitle} · ${title}`;

    await c.env.DB.prepare(
      `UPDATE recurring_items
       SET account_id = COALESCE(?, account_id),
           title = ?,
           amount = ?,
           start_date = ?,
           end_date = ?,
           installments_count = ?,
           total_purchase_amount = ?,
           updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    )
      .bind(
        resolvedAccountId,
        recTitle,
        monthlyInstallment,
        startPeriod,
        endPeriod,
        installmentsCount,
        totalWithInterest,
        existing.linked_recurring_item_id,
        user.id
      )
      .run();
  }

  const updated = await c.env.DB.prepare(
    `SELECT pt.*, a.name AS account_name
     FROM project_tranches pt
     LEFT JOIN accounts a ON a.id = pt.account_id
     WHERE pt.id = ?`
  )
    .bind(trancheId)
    .first<ProjectTrancheRow>();

  const { results: paymentRows } = await c.env.DB.prepare(
    `SELECT * FROM project_tranche_payments WHERE tranche_id = ? ORDER BY period ASC`
  )
    .bind(trancheId)
    .all<ProjectTranchePaymentRow>();

  return c.json({
    tranche: updated ? serializeProjectTranche(updated, paymentRows ?? []) : null,
  });
});

app.post('/projects/:id/tranches/:trancheId/toggle-payment', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureProjectsTables(c.env.DB);

  const projectId = c.req.param('id');
  const trancheId = c.req.param('trancheId');

  const tranche = await c.env.DB.prepare(
    `SELECT * FROM project_tranches WHERE id = ? AND project_id = ? AND user_id = ?`
  )
    .bind(trancheId, projectId, user.id)
    .first<ProjectTrancheRow>();

  if (!tranche) {
    return c.json({ error: 'Tramo de proyecto no encontrado' }, 404);
  }

  const body = await c.req.json<{
    period?: string;
    installment_number?: number;
    amount?: number;
    is_paid?: boolean;
  }>();

  const period = body.period?.trim() || '';
  if (!/^\d{4}-\d{2}$/.test(period)) {
    return c.json({ error: 'El período (YYYY-MM) es obligatorio' }, 400);
  }

  const schedule = buildBackendTrancheSchedule({
    principalAmount: tranche.principal_amount,
    installmentsCount: tranche.installments_count,
    interestMode: tranche.interest_mode,
    monthlyInterestRate: tranche.monthly_interest_rate,
    includeIte: Boolean(tranche.include_ite),
    startPeriod: tranche.start_period,
    explicitMonthlyInstallment:
      tranche.interest_mode === 'bank_quota' ? tranche.monthly_installment : undefined,
  });

  // Migrar contador heredado paid_installments a filas de pago sin devolución retroactiva
  // la primera vez que se interactúa con el calendario mensual de este tramo.
  const existingCountRow = await c.env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM project_tranche_payments WHERE tranche_id = ?`
  )
    .bind(trancheId)
    .first<{ cnt: number }>();
  if ((existingCountRow?.cnt || 0) === 0 && tranche.paid_installments > 0) {
    const legacyRows = schedule.slice(0, tranche.paid_installments);
    for (const lr of legacyRows) {
      await c.env.DB.prepare(
        `INSERT OR IGNORE INTO project_tranche_payments (
          id, tranche_id, project_id, user_id, period, installment_number,
          amount, returned_amount, account_id, account_type, returned_to_account
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 0)`
      )
        .bind(
          crypto.randomUUID(),
          trancheId,
          projectId,
          user.id,
          lr.period,
          lr.installmentNumber,
          lr.quota,
          tranche.account_id,
          tranche.account_type_snapshot
        )
        .run();
    }
  }

  const matchedRow = schedule.find((r) => r.period === period);
  const installmentNumber =
    matchedRow?.installmentNumber ||
    Math.max(1, Math.min(tranche.installments_count, Math.round(Number(body.installment_number || 1))));
  const quotaAmount =
    matchedRow?.quota && matchedRow.quota > 0
      ? matchedRow.quota
      : body.amount && Number(body.amount) > 0
        ? Math.round(Number(body.amount))
        : Math.max(0, tranche.monthly_installment);

  const existingPayment = await c.env.DB.prepare(
    `SELECT * FROM project_tranche_payments WHERE tranche_id = ? AND period = ?`
  )
    .bind(trancheId, period)
    .first<ProjectTranchePaymentRow>();

  const nextPaid = body.is_paid !== undefined ? Boolean(body.is_paid) : !existingPayment;

  let actionReturnedToAccount = false;
  let actionReturnedAmount = 0;
  let actionAccountId: string | null = tranche.account_id;
  let actionAccountName: string | null = null;
  let actionAccountType: ProjectAccountType = tranche.account_type_snapshot;

  if (nextPaid && !existingPayment) {
    // MARCAR MES COMO PAGADO -> DEVOLVER DINERO A LA CUENTA ORIGEN
    const account = tranche.account_id
      ? await c.env.DB.prepare(
          `SELECT id, user_id, partner_user_id, name, type, current_balance, is_shared, partner_initial_balance
           FROM accounts
           WHERE id = ? AND (user_id = ? OR partner_user_id = ?)`
        )
          .bind(tranche.account_id, user.id, user.id)
          .first<{
            id: string;
            user_id: string;
            partner_user_id: string | null;
            name: string;
            type: AccountType;
            current_balance: number;
            is_shared: number;
            partner_initial_balance: number;
          }>()
      : null;

    if (account) {
      actionAccountId = account.id;
      actionAccountName = account.name;
      if (VALID_PROJECT_ACCOUNT_TYPES.includes(account.type as ProjectAccountType)) {
        actionAccountType = account.type as ProjectAccountType;
      }

      if (quotaAmount > 0) {
        if (actionAccountType === 'savings') {
          const isInvitedPartner = Boolean(
            account.is_shared &&
              account.partner_user_id === user.id &&
              account.user_id !== user.id
          );
          if (isInvitedPartner) {
            await c.env.DB.prepare(
              `UPDATE accounts
               SET current_balance = current_balance + ?,
                   partner_initial_balance = partner_initial_balance + ?,
                   updated_at = datetime('now')
               WHERE id = ?`
            )
              .bind(quotaAmount, quotaAmount, account.id)
              .run();
          } else {
            await c.env.DB.prepare(
              `UPDATE accounts
               SET current_balance = current_balance + ?,
                   updated_at = datetime('now')
               WHERE id = ?`
            )
              .bind(quotaAmount, account.id)
              .run();
          }
          actionReturnedToAccount = true;
          actionReturnedAmount = quotaAmount;
        } else if (actionAccountType === 'checking') {
          await c.env.DB.prepare(
            `UPDATE accounts
             SET current_balance = current_balance + ?,
                 updated_at = datetime('now')
             WHERE id = ? AND user_id = ?`
          )
            .bind(quotaAmount, account.id, user.id)
            .run();

          await ensureMonthlyCheckingBalancesTable(c.env.DB);
          await c.env.DB.prepare(
            `INSERT INTO monthly_checking_balances (id, user_id, account_id, period, initial_balance)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(user_id, account_id, period) DO UPDATE SET
               initial_balance = monthly_checking_balances.initial_balance + excluded.initial_balance,
               updated_at = datetime('now')`
          )
            .bind(crypto.randomUUID(), user.id, account.id, period, quotaAmount)
            .run();

          actionReturnedToAccount = true;
          actionReturnedAmount = quotaAmount;
        } else if (actionAccountType === 'credit_card') {
          if (tranche.linked_recurring_item_id) {
            // Al marcar pagada la cuota en monthly_payments, calculateCreditCardMetrics libera el cupo automáticamente
            actionReturnedToAccount = true;
            actionReturnedAmount = quotaAmount;
          } else {
            const currentDebt = Math.max(0, account.current_balance || 0);
            const reduction = Math.min(currentDebt, quotaAmount);
            if (reduction > 0) {
              await c.env.DB.prepare(
                `UPDATE accounts
                 SET current_balance = MAX(0, current_balance - ?),
                     updated_at = datetime('now')
                 WHERE id = ? AND user_id = ?`
              )
                .bind(reduction, account.id, user.id)
                .run();
              actionReturnedToAccount = true;
              actionReturnedAmount = reduction;
            }
          }
        }
      }
    }

    if (tranche.linked_recurring_item_id) {
      await c.env.DB.prepare(
        `INSERT INTO monthly_payments (id, user_id, target_type, target_id, period, is_paid)
         VALUES (?, ?, 'recurring_item', ?, ?, 1)
         ON CONFLICT(user_id, target_type, target_id, period) DO UPDATE SET
           is_paid = 1,
           paid_at = datetime('now')`
      )
        .bind(crypto.randomUUID(), user.id, tranche.linked_recurring_item_id, period)
        .run();
    }

    await c.env.DB.prepare(
      `INSERT INTO project_tranche_payments (
        id, tranche_id, project_id, user_id, period, installment_number,
        amount, returned_amount, account_id, account_type, returned_to_account
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        trancheId,
        projectId,
        user.id,
        period,
        installmentNumber,
        quotaAmount,
        actionReturnedAmount,
        actionAccountId,
        actionAccountType,
        actionReturnedToAccount ? 1 : 0
      )
      .run();
  } else if (!nextPaid && existingPayment) {
    // DESMARCAR MES -> REVERTIR EXACTAMENTE EL MONTO DEVUELTO A LA CUENTA
    actionAccountId = existingPayment.account_id;
    actionAccountType = existingPayment.account_type;
    actionReturnedAmount = existingPayment.returned_amount || 0;
    actionReturnedToAccount = Boolean(existingPayment.returned_to_account);

    await c.env.DB.prepare(`DELETE FROM project_tranche_payments WHERE id = ?`)
      .bind(existingPayment.id)
      .run();

    if (
      existingPayment.returned_to_account &&
      existingPayment.account_id &&
      existingPayment.returned_amount > 0
    ) {
      const account = await c.env.DB.prepare(
        `SELECT id, user_id, partner_user_id, name, type, is_shared
         FROM accounts
         WHERE id = ? AND (user_id = ? OR partner_user_id = ?)`
      )
        .bind(existingPayment.account_id, user.id, user.id)
        .first<{
          id: string;
          user_id: string;
          partner_user_id: string | null;
          name: string;
          type: AccountType;
          is_shared: number;
        }>();

      if (account) {
        actionAccountName = account.name;
        const revAmount = existingPayment.returned_amount;
        if (existingPayment.account_type === 'savings') {
          const isInvitedPartner = Boolean(
            account.is_shared &&
              account.partner_user_id === user.id &&
              account.user_id !== user.id
          );
          if (isInvitedPartner) {
            await c.env.DB.prepare(
              `UPDATE accounts
               SET current_balance = MAX(0, current_balance - ?),
                   partner_initial_balance = MAX(0, partner_initial_balance - ?),
                   updated_at = datetime('now')
               WHERE id = ?`
            )
              .bind(revAmount, revAmount, account.id)
              .run();
          } else {
            await c.env.DB.prepare(
              `UPDATE accounts
               SET current_balance = MAX(0, current_balance - ?),
                   updated_at = datetime('now')
               WHERE id = ?`
            )
              .bind(revAmount, account.id)
              .run();
          }
        } else if (existingPayment.account_type === 'checking') {
          await c.env.DB.prepare(
            `UPDATE accounts
             SET current_balance = MAX(0, current_balance - ?),
                 updated_at = datetime('now')
             WHERE id = ? AND user_id = ?`
          )
            .bind(revAmount, account.id, user.id)
            .run();

          await ensureMonthlyCheckingBalancesTable(c.env.DB);
          await c.env.DB.prepare(
            `UPDATE monthly_checking_balances
             SET initial_balance = MAX(0, initial_balance - ?),
                 updated_at = datetime('now')
             WHERE user_id = ? AND account_id = ? AND period = ?`
          )
            .bind(revAmount, user.id, account.id, period)
            .run();
        } else if (existingPayment.account_type === 'credit_card' && !tranche.linked_recurring_item_id) {
          await c.env.DB.prepare(
            `UPDATE accounts
             SET current_balance = current_balance + ?,
                 updated_at = datetime('now')
             WHERE id = ? AND user_id = ?`
          )
            .bind(revAmount, account.id, user.id)
            .run();
        }
      }
    }

    if (tranche.linked_recurring_item_id) {
      await c.env.DB.prepare(
        `UPDATE monthly_payments
         SET is_paid = 0, paid_at = datetime('now')
         WHERE user_id = ? AND target_type = 'recurring_item' AND target_id = ? AND period = ?`
      )
        .bind(user.id, tranche.linked_recurring_item_id, period)
        .run();
    }
  }

  // Sincronizar paid_installments del tramo y estado global del proyecto
  const paidCountRow = await c.env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM project_tranche_payments WHERE tranche_id = ?`
  )
    .bind(trancheId)
    .first<{ cnt: number }>();
  const nextPaidCount = Math.min(tranche.installments_count, paidCountRow?.cnt || 0);

  await c.env.DB.prepare(
    `UPDATE project_tranches
     SET paid_installments = ?, updated_at = datetime('now')
     WHERE id = ? AND project_id = ? AND user_id = ?`
  )
    .bind(nextPaidCount, trancheId, projectId, user.id)
    .run();

  const { results: allProjectTranches } = await c.env.DB.prepare(
    `SELECT installments_count, paid_installments FROM project_tranches WHERE project_id = ? AND user_id = ?`
  )
    .bind(projectId, user.id)
    .all<{ installments_count: number; paid_installments: number }>();

  const projectRow = await c.env.DB.prepare(
    `SELECT status FROM projects WHERE id = ? AND user_id = ?`
  )
    .bind(projectId, user.id)
    .first<{ status: ProjectStatus }>();

  if (projectRow && allProjectTranches && allProjectTranches.length > 0) {
    const allDone = allProjectTranches.every(
      (t) => t.paid_installments >= t.installments_count
    );
    const anyPaid = allProjectTranches.some((t) => t.paid_installments > 0);
    let nextProjectStatus: ProjectStatus = projectRow.status;

    if (allDone) {
      nextProjectStatus = 'completed';
    } else if (projectRow.status === 'completed' || (anyPaid && projectRow.status === 'planning')) {
      nextProjectStatus = 'active';
    }

    if (nextProjectStatus !== projectRow.status) {
      await c.env.DB.prepare(
        `UPDATE projects SET status = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
      )
        .bind(nextProjectStatus, projectId, user.id)
        .run();
    }
  }

  const updatedProject = await fetchProjectWithTranches(c.env.DB, projectId, user.id);
  const updatedTranche =
    updatedProject?.tranches.find((t) => t.id === trancheId) ?? null;

  return c.json({
    tranche: updatedTranche,
    project: updatedProject,
    payment_action: {
      period,
      is_paid: nextPaid,
      amount: quotaAmount,
      returned_amount: actionReturnedAmount,
      returned_to_account: actionReturnedToAccount,
      account_id: actionAccountId,
      account_name: actionAccountName,
      account_type: actionAccountType,
    },
  });
});

app.delete('/projects/:id/tranches/:trancheId', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureProjectsTables(c.env.DB);

  const projectId = c.req.param('id');
  const trancheId = c.req.param('trancheId');

  const existing = await c.env.DB.prepare(
    `SELECT id, linked_recurring_item_id FROM project_tranches
     WHERE id = ? AND project_id = ? AND user_id = ?`
  )
    .bind(trancheId, projectId, user.id)
    .first<{ id: string; linked_recurring_item_id: string | null }>();

  if (!existing) {
    return c.json({ error: 'Tramo de proyecto no encontrado' }, 404);
  }

  if (c.req.query('delete_linked') === '1' && existing.linked_recurring_item_id) {
    await c.env.DB.prepare(`DELETE FROM recurring_items WHERE id = ? AND user_id = ?`)
      .bind(existing.linked_recurring_item_id, user.id)
      .run();
  }

  await c.env.DB.prepare(
    `DELETE FROM project_tranches WHERE id = ? AND project_id = ? AND user_id = ?`
  )
    .bind(trancheId, projectId, user.id)
    .run();

  const sumRow = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(principal_amount), 0) AS total FROM project_tranches WHERE project_id = ?`
  )
    .bind(projectId)
    .first<{ total: number }>();
  await c.env.DB.prepare(
    `UPDATE projects SET total_amount = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
  )
    .bind(sumRow?.total || 0, projectId, user.id)
    .run();

  return c.json({ success: true });
});

// ============================================================================
// WIDGETS PARA IPHONE, ATAJOS DE APPLE Y AUTOMATIZACIÓN APPLE PAY
// ============================================================================

export interface WidgetTokenRow {
  id: string;
  user_id: string;
  label: string;
  token_hash: string;
  token_hint: string;
  scopes: string;
  default_checking_account_id: string | null;
  default_fixed_account_id: string | null;
  privacy_mask: number;
  last_used_at: string | null;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
  default_checking_account_name?: string | null;
  default_fixed_account_name?: string | null;
}

interface WidgetAuthResult {
  user: AuthUser;
  authType: 'session' | 'widget_token';
  widgetToken: WidgetTokenRow | null;
}

type WidgetScope = 'widgets:read' | 'expenses:write';

const DEFAULT_WIDGET_SCOPES = 'widgets:read,expenses:write';

let widgetTokensTableEnsured = false;

async function ensureWidgetTokensTable(db: D1Database): Promise<void> {
  if (widgetTokensTableEnsured) return;

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS widget_tokens (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        label TEXT NOT NULL DEFAULT 'iPhone Widgets',
        token_hash TEXT NOT NULL UNIQUE,
        token_hint TEXT NOT NULL,
        scopes TEXT NOT NULL DEFAULT 'widgets:read,expenses:write',
        default_checking_account_id TEXT,
        default_fixed_account_id TEXT,
        privacy_mask INTEGER NOT NULL DEFAULT 0,
        last_used_at TEXT,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (default_checking_account_id) REFERENCES accounts(id) ON DELETE SET NULL,
        FOREIGN KEY (default_fixed_account_id) REFERENCES accounts(id) ON DELETE SET NULL
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_widget_tokens_user_id ON widget_tokens(user_id)`
    )
    .run();

  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_widget_tokens_token_hash ON widget_tokens(token_hash)`
    )
    .run();

  widgetTokensTableEnsured = true;
}

function serializeWidgetToken(row: WidgetTokenRow) {
  return {
    id: row.id,
    label: row.label,
    token_hint: row.token_hint,
    scopes: row.scopes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    default_checking_account_id: row.default_checking_account_id,
    default_checking_account_name: row.default_checking_account_name ?? null,
    default_fixed_account_id: row.default_fixed_account_id,
    default_fixed_account_name: row.default_fixed_account_name ?? null,
    privacy_mask: Boolean(row.privacy_mask),
    last_used_at: row.last_used_at,
    expires_at: row.expires_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function readJsonBodySafe<T>(c: Context<{ Bindings: Bindings }>): Promise<T | null> {
  try {
    return (await c.req.json<T>()) ?? null;
  } catch {
    return null;
  }
}

async function getWidgetOrSessionAuth(
  c: Context<{ Bindings: Bindings }>,
  requiredScope: WidgetScope
): Promise<WidgetAuthResult | null> {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }

  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) return null;

  await ensureWidgetTokensTable(c.env.DB);
  const tokenHash = await hashToken(rawToken);

  const widgetRow = await c.env.DB.prepare(
    `SELECT wt.*, u.email AS user_email, u.name AS user_name, u.currency AS user_currency
     FROM widget_tokens wt
     JOIN users u ON u.id = wt.user_id
     WHERE wt.token_hash = ? AND wt.revoked_at IS NULL`
  )
    .bind(tokenHash)
    .first<
      WidgetTokenRow & {
        user_email: string;
        user_name: string;
        user_currency: string;
      }
    >();

  if (widgetRow) {
    if (new Date(widgetRow.expires_at) < new Date()) {
      return null;
    }

    const grantedScopes = widgetRow.scopes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!grantedScopes.includes(requiredScope)) {
      return null;
    }

    const touchLastUsed = c.env.DB.prepare(
      `UPDATE widget_tokens SET last_used_at = datetime('now') WHERE id = ?`
    )
      .bind(widgetRow.id)
      .run();

    try {
      c.executionCtx.waitUntil(touchLastUsed);
    } catch {
      await touchLastUsed;
    }

    return {
      user: {
        id: widgetRow.user_id,
        email: widgetRow.user_email,
        name: widgetRow.user_name,
        currency: widgetRow.user_currency,
      },
      authType: 'widget_token',
      widgetToken: widgetRow,
    };
  }

  // Fallback a sesión normal (para vista previa en vivo dentro de FinanzApp)
  const sessionUser = await getAuthenticatedUser(c);
  if (!sessionUser) return null;

  return {
    user: sessionUser,
    authType: 'session',
    widgetToken: null,
  };
}

function resolveRequestedWidgetPeriod(
  rawPeriod: string | undefined | null,
  currentPeriod: string
): string {
  const trimmed = (rawPeriod || '').trim().toLowerCase();
  if (!trimmed || trimmed === 'current' || trimmed === 'now') {
    return currentPeriod;
  }
  if (trimmed === 'next') return shiftPeriod(currentPeriod, 1);
  if (trimmed === 'prev' || trimmed === 'previous') return shiftPeriod(currentPeriod, -1);

  const offsetMatch = trimmed.match(/^(?:offset:)?([+-]?\d{1,2})$/);
  if (offsetMatch) {
    const delta = Number.parseInt(offsetMatch[1], 10);
    if (Number.isFinite(delta) && delta >= -24 && delta <= 24) {
      return shiftPeriod(currentPeriod, delta);
    }
  }

  const parsed = toYearMonth(trimmed);
  return parsed || currentPeriod;
}

async function loadWidgetSnapshotData(db: D1Database, userId: string) {
  await Promise.all([
    ensureMonthlyCheckingBalancesTable(db),
    ensureRecurringInstallmentColumns(db),
  ]);

  const [accountsRes, recurringRes, paymentsRes, variableRes, balancesRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, user_id, name, type, current_balance, credit_limit, billing_day, card_brand
         FROM accounts
         WHERE user_id = ?
         ORDER BY created_at ASC`
      )
      .bind(userId)
      .all<WidgetAccountInput>(),
    db
      .prepare(
        `SELECT r.id, r.account_id, a.name AS account_name, r.title, r.amount, r.type, r.category,
                r.start_date, r.end_date, r.installments_count, r.total_purchase_amount, r.is_active
         FROM recurring_items r
         JOIN accounts a ON a.id = r.account_id
         WHERE r.user_id = ?
         ORDER BY r.created_at ASC`
      )
      .bind(userId)
      .all<WidgetRecurringItemInput>(),
    db
      .prepare(
        `SELECT id, target_type, target_id, period, is_paid, paid_at
         FROM monthly_payments
         WHERE user_id = ?`
      )
      .bind(userId)
      .all<WidgetMonthlyPaymentInput>(),
    db
      .prepare(
        `SELECT v.id, v.account_id, a.name AS account_name, v.title, v.amount, v.category,
                v.period, v.date, v.notes, v.created_at
         FROM variable_expenses v
         LEFT JOIN accounts a ON a.id = v.account_id
         WHERE v.user_id = ?
         ORDER BY v.date DESC, v.created_at DESC`
      )
      .bind(userId)
      .all<WidgetVariableExpenseInput>(),
    db
      .prepare(
        `SELECT account_id, period, initial_balance
         FROM monthly_checking_balances
         WHERE user_id = ?`
      )
      .bind(userId)
      .all<WidgetMonthlyCheckingBalanceInput>(),
  ]);

  return {
    accounts: accountsRes.results ?? [],
    recurringItems: recurringRes.results ?? [],
    payments: paymentsRes.results ?? [],
    variableExpenses: variableRes.results ?? [],
    monthlyCheckingBalances: balancesRes.results ?? [],
  };
}

async function buildWidgetSummary(
  db: D1Database,
  auth: WidgetAuthResult,
  rawPeriod?: string | null,
  rawTz?: string | null
) {
  const timeCtx = resolveTimeContext(rawTz);
  const period = resolveRequestedWidgetPeriod(rawPeriod, timeCtx.currentPeriod);
  const snapshot = await loadWidgetSnapshotData(db, auth.user.id);

  const wallet = computeWalletWidgetMetrics({
    period,
    timeCtx,
    accounts: snapshot.accounts,
    variableExpenses: snapshot.variableExpenses,
    monthlyCheckingBalances: snapshot.monthlyCheckingBalances,
    defaultCheckingAccountId: auth.widgetToken?.default_checking_account_id ?? null,
  });

  const fixed = computeFixedWidgetMetrics({
    period,
    timeCtx,
    accounts: snapshot.accounts,
    recurringItems: snapshot.recurringItems,
    payments: snapshot.payments,
    defaultFixedAccountId: auth.widgetToken?.default_fixed_account_id ?? null,
  });

  return {
    period,
    period_label: formatPeriodFull(period),
    period_short: formatPeriodShort(period),
    timezone: timeCtx.timeZone,
    generated_at: new Date().toISOString(),
    privacy_mask: Boolean(auth.widgetToken?.privacy_mask),
    user: {
      name: auth.user.name,
      currency: auth.user.currency,
    },
    wallet,
    fixed,
    categories: {
      variable: [...SHARED_VARIABLE_CATEGORIES],
      fixed: [...FIXED_QUICK_CATEGORIES],
    },
  };
}

// ----------------------------------------------------------------------------
// GESTIÓN DE WIDGET TOKENS (Solo sesión de usuario — Perfil en FinanzApp)
// ----------------------------------------------------------------------------

app.get('/widget-tokens', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureWidgetTokensTable(c.env.DB);

  const { results } = await c.env.DB.prepare(
    `SELECT wt.*,
            ac.name AS default_checking_account_name,
            af.name AS default_fixed_account_name
     FROM widget_tokens wt
     LEFT JOIN accounts ac ON ac.id = wt.default_checking_account_id
     LEFT JOIN accounts af ON af.id = wt.default_fixed_account_id
     WHERE wt.user_id = ? AND wt.revoked_at IS NULL
     ORDER BY wt.created_at DESC`
  )
    .bind(user.id)
    .all<WidgetTokenRow>();

  return c.json({
    widget_tokens: (results ?? []).map(serializeWidgetToken),
  });
});

app.post('/widget-tokens', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureWidgetTokensTable(c.env.DB);

  const body = (await readJsonBodySafe<{
    label?: string;
    default_checking_account_id?: string | null;
    default_fixed_account_id?: string | null;
    privacy_mask?: boolean;
    expires_in_days?: number;
  }>(c)) ?? {};

  const label = (body.label?.trim() || 'iPhone Widgets').slice(0, 80);
  const privacyMask = body.privacy_mask ? 1 : 0;
  const rawDays = Number(body.expires_in_days ?? 365);
  const expiresInDays = Number.isFinite(rawDays)
    ? Math.min(730, Math.max(7, Math.round(rawDays)))
    : 365;

  let defaultCheckingId: string | null = null;
  if (body.default_checking_account_id?.trim()) {
    const acc = await c.env.DB.prepare(
      `SELECT id FROM accounts WHERE id = ? AND user_id = ? AND type = 'checking'`
    )
      .bind(body.default_checking_account_id.trim(), user.id)
      .first<{ id: string }>();
    if (!acc) {
      return c.json(
        { error: 'La cuenta corriente por defecto seleccionada no existe o no es tipo checking' },
        400
      );
    }
    defaultCheckingId = acc.id;
  }

  let defaultFixedId: string | null = null;
  if (body.default_fixed_account_id?.trim()) {
    const acc = await c.env.DB.prepare(
      `SELECT id FROM accounts WHERE id = ? AND user_id = ?`
    )
      .bind(body.default_fixed_account_id.trim(), user.id)
      .first<{ id: string }>();
    if (!acc) {
      return c.json(
        { error: 'La cuenta para gastos fijos por defecto no existe' },
        400
      );
    }
    defaultFixedId = acc.id;
  }

  const id = crypto.randomUUID();
  const rawToken = `fz_wgt_${generateSessionToken()}`;
  const tokenHash = await hashToken(rawToken);
  const tokenHint = `fz_wgt_...${rawToken.slice(-6)}`;
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();

  await c.env.DB.prepare(
    `INSERT INTO widget_tokens (
      id, user_id, label, token_hash, token_hint, scopes,
      default_checking_account_id, default_fixed_account_id, privacy_mask, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      user.id,
      label,
      tokenHash,
      tokenHint,
      DEFAULT_WIDGET_SCOPES,
      defaultCheckingId,
      defaultFixedId,
      privacyMask,
      expiresAt
    )
    .run();

  const created = await c.env.DB.prepare(
    `SELECT wt.*,
            ac.name AS default_checking_account_name,
            af.name AS default_fixed_account_name
     FROM widget_tokens wt
     LEFT JOIN accounts ac ON ac.id = wt.default_checking_account_id
     LEFT JOIN accounts af ON af.id = wt.default_fixed_account_id
     WHERE wt.id = ?`
  )
    .bind(id)
    .first<WidgetTokenRow>();

  console.log(
    JSON.stringify({
      event: 'widget_token_created',
      user_id: user.id,
      token_id: id,
      expires_in_days: expiresInDays,
    })
  );

  return c.json(
    {
      token: rawToken,
      widget_token: created ? serializeWidgetToken(created) : null,
    },
    201
  );
});

app.put('/widget-tokens/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureWidgetTokensTable(c.env.DB);
  const id = c.req.param('id');

  const existing = await c.env.DB.prepare(
    `SELECT * FROM widget_tokens WHERE id = ? AND user_id = ? AND revoked_at IS NULL`
  )
    .bind(id, user.id)
    .first<WidgetTokenRow>();

  if (!existing) {
    return c.json({ error: 'Token de widget no encontrado' }, 404);
  }

  const body = (await readJsonBodySafe<{
    label?: string;
    default_checking_account_id?: string | null;
    default_fixed_account_id?: string | null;
    privacy_mask?: boolean;
  }>(c)) ?? {};

  const nextLabel =
    body.label !== undefined ? (body.label.trim() || existing.label).slice(0, 80) : existing.label;

  let nextCheckingId = existing.default_checking_account_id;
  if (body.default_checking_account_id !== undefined) {
    if (!body.default_checking_account_id) {
      nextCheckingId = null;
    } else {
      const acc = await c.env.DB.prepare(
        `SELECT id FROM accounts WHERE id = ? AND user_id = ? AND type = 'checking'`
      )
        .bind(body.default_checking_account_id.trim(), user.id)
        .first<{ id: string }>();
      if (!acc) {
        return c.json({ error: 'Cuenta corriente inválida' }, 400);
      }
      nextCheckingId = acc.id;
    }
  }

  let nextFixedId = existing.default_fixed_account_id;
  if (body.default_fixed_account_id !== undefined) {
    if (!body.default_fixed_account_id) {
      nextFixedId = null;
    } else {
      const acc = await c.env.DB.prepare(
        `SELECT id FROM accounts WHERE id = ? AND user_id = ?`
      )
        .bind(body.default_fixed_account_id.trim(), user.id)
        .first<{ id: string }>();
      if (!acc) {
        return c.json({ error: 'Cuenta para gastos fijos inválida' }, 400);
      }
      nextFixedId = acc.id;
    }
  }

  const nextPrivacyMask =
    body.privacy_mask !== undefined ? (body.privacy_mask ? 1 : 0) : existing.privacy_mask;

  await c.env.DB.prepare(
    `UPDATE widget_tokens
     SET label = ?,
         default_checking_account_id = ?,
         default_fixed_account_id = ?,
         privacy_mask = ?,
         updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  )
    .bind(nextLabel, nextCheckingId, nextFixedId, nextPrivacyMask, id, user.id)
    .run();

  const updated = await c.env.DB.prepare(
    `SELECT wt.*,
            ac.name AS default_checking_account_name,
            af.name AS default_fixed_account_name
     FROM widget_tokens wt
     LEFT JOIN accounts ac ON ac.id = wt.default_checking_account_id
     LEFT JOIN accounts af ON af.id = wt.default_fixed_account_id
     WHERE wt.id = ?`
  )
    .bind(id)
    .first<WidgetTokenRow>();

  return c.json({
    widget_token: updated ? serializeWidgetToken(updated) : null,
  });
});

app.delete('/widget-tokens/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'No autorizado' }, 401);
  }

  await ensureWidgetTokensTable(c.env.DB);
  const id = c.req.param('id');

  const existing = await c.env.DB.prepare(
    `SELECT id FROM widget_tokens WHERE id = ? AND user_id = ? AND revoked_at IS NULL`
  )
    .bind(id, user.id)
    .first<{ id: string }>();

  if (!existing) {
    return c.json({ error: 'Token de widget no encontrado' }, 404);
  }

  await c.env.DB.prepare(
    `UPDATE widget_tokens
     SET revoked_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  )
    .bind(id, user.id)
    .run();

  console.log(
    JSON.stringify({
      event: 'widget_token_revoked',
      user_id: user.id,
      token_id: id,
    })
  );

  return c.json({ success: true });
});

// ----------------------------------------------------------------------------
// ENDPOINTS RUNTIME DE WIDGETS Y ATAJOS (/widgets/*)
// ----------------------------------------------------------------------------

app.get('/widgets/summary', async (c) => {
  const auth = await getWidgetOrSessionAuth(c, 'widgets:read');
  if (!auth) {
    return c.json({ error: 'No autorizado. Verifica tu Widget Token.' }, 401);
  }

  const periodParam = c.req.query('period');
  const tzParam = c.req.query('tz');
  const summary = await buildWidgetSummary(c.env.DB, auth, periodParam, tzParam);

  return c.json(summary);
});

app.post('/widgets/variable-expenses', async (c) => {
  const auth = await getWidgetOrSessionAuth(c, 'expenses:write');
  if (!auth) {
    return c.json({ error: 'No autorizado. Verifica tu Widget Token.' }, 401);
  }

  const body = await readJsonBodySafe<{
    title?: string;
    amount?: number | string;
    category?: string;
    account_id?: string | null;
    account_name?: string | null;
    period?: string;
    date?: string;
    notes?: string;
    tz?: string;
  }>(c);

  if (!body) {
    return c.json({ error: 'Cuerpo JSON inválido' }, 400);
  }

  const title = (body.title || '').trim().slice(0, 120);
  const amount = parseClpAmount(body.amount);

  if (!title || !amount) {
    return c.json({ error: 'Título y monto CLP válido mayor a 0 son obligatorios' }, 400);
  }

  const timeCtx = resolveTimeContext(body.tz || c.req.query('tz'));
  const rawDate = body.date?.trim();
  const validDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const periodStr =
    toYearMonth(body.period) || (validDate ? validDate.slice(0, 7) : timeCtx.currentPeriod);
  const dateStr = validDate || getDefaultDateForPeriod(periodStr, timeCtx);

  const { results: userAccounts } = await c.env.DB.prepare(
    `SELECT id, user_id, name, type, current_balance, credit_limit, billing_day, card_brand
     FROM accounts
     WHERE user_id = ?
     ORDER BY created_at ASC`
  )
    .bind(auth.user.id)
    .all<WidgetAccountInput>();

  const matchedAccount = resolveAccountForWidget(userAccounts ?? [], {
    allowedTypes: ['checking'],
    explicitAccountId: body.account_id,
    accountNameHint: body.account_name,
    defaultAccountId: auth.widgetToken?.default_checking_account_id ?? null,
  });

  const categoryStr =
    normalizeVariableCategory(body.category) || inferCategoryFromMerchant(title);
  const notesStr = body.notes?.trim() ? body.notes.trim().slice(0, 300) : null;
  const id = crypto.randomUUID();

  // Invariante contable de WalletSection: nunca descontar accounts.current_balance directamente
  await c.env.DB.prepare(
    `INSERT INTO variable_expenses (id, user_id, account_id, title, amount, category, period, date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      auth.user.id,
      matchedAccount?.id ?? null,
      title,
      amount,
      categoryStr,
      periodStr,
      dateStr,
      notesStr
    )
    .run();

  const created = await c.env.DB.prepare(
    `SELECT v.*, a.name AS account_name
     FROM variable_expenses v
     LEFT JOIN accounts a ON a.id = v.account_id
     WHERE v.id = ?`
  )
    .bind(id)
    .first<VariableExpenseRow>();

  const refreshed = await buildWidgetSummary(c.env.DB, auth, periodStr, timeCtx.timeZone);
  const masked = refreshed.privacy_mask;

  const notificationTitle = 'FinanzApp · Gasto registrado';
  const notificationBody = masked
    ? `${title} registrado · Consumo del mes: ${refreshed.wallet.spent_ratio}%`
    : `${title} (-${formatClp(amount)}) · Saldo: ${formatClp(
        refreshed.wallet.available_balance
      )} (${formatClp(refreshed.wallet.daily_safe_to_spend)}/día)`;

  console.log(
    JSON.stringify({
      event: 'widget_variable_expense_created',
      user_id: auth.user.id,
      auth_type: auth.authType,
      category: categoryStr,
      period: periodStr,
    })
  );

  return c.json(
    {
      expense: created,
      detected_category: categoryStr,
      wallet: refreshed.wallet,
      notification_title: notificationTitle,
      notification_body: notificationBody,
    },
    201
  );
});

app.post('/widgets/apple-pay', async (c) => {
  const auth = await getWidgetOrSessionAuth(c, 'expenses:write');
  if (!auth) {
    return c.json({ error: 'No autorizado. Verifica tu Widget Token.' }, 401);
  }

  const body = await readJsonBodySafe<{
    amount?: number | string;
    merchant?: string;
    name?: string;
    title?: string;
    card_name?: string;
    card?: string;
    category?: string;
    account_id?: string | null;
    notes?: string;
    date?: string;
    period?: string;
    tz?: string;
  }>(c);

  if (!body) {
    return c.json({ error: 'Cuerpo JSON inválido' }, 400);
  }

  const amount = parseClpAmount(body.amount, { allowNegativeSign: true });
  if (!amount) {
    return c.json({ error: 'Monto de transacción Apple Pay inválido o igual a 0' }, 400);
  }

  const rawMerchant = (body.merchant || body.name || body.title || '').trim();
  const title = (rawMerchant || 'Compra Apple Pay').slice(0, 120);
  const cardHint = (body.card_name || body.card || '').trim();
  const timeCtx = resolveTimeContext(body.tz || c.req.query('tz'));

  const rawDate = body.date?.trim();
  const validDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const periodStr =
    toYearMonth(body.period) || (validDate ? validDate.slice(0, 7) : timeCtx.currentPeriod);
  const dateStr = validDate || getDefaultDateForPeriod(periodStr, timeCtx);

  // Guardia anti-duplicados (60 segundos): evita registros dobles si iOS reintenta la automatización
  const recentDuplicate = await c.env.DB.prepare(
    `SELECT v.*, a.name AS account_name
     FROM variable_expenses v
     LEFT JOIN accounts a ON a.id = v.account_id
     WHERE v.user_id = ?
       AND v.amount = ?
       AND LOWER(v.title) = LOWER(?)
       AND v.date = ?
       AND v.created_at >= datetime('now', '-60 seconds')
     ORDER BY v.created_at DESC
     LIMIT 1`
  )
    .bind(auth.user.id, amount, title, dateStr)
    .first<VariableExpenseRow>();

  if (recentDuplicate) {
    const refreshed = await buildWidgetSummary(c.env.DB, auth, periodStr, timeCtx.timeZone);
    return c.json(
      {
        duplicate: true,
        expense: recentDuplicate,
        detected_category: recentDuplicate.category,
        matched_account_name: recentDuplicate.account_name ?? null,
        wallet: refreshed.wallet,
        notification_title: 'FinanzApp · Transacción ya registrada',
        notification_body: refreshed.privacy_mask
          ? `${title} ya estaba registrado · Consumo: ${refreshed.wallet.spent_ratio}%`
          : `${title} (-${formatClp(amount)}) ya registrado · Saldo: ${formatClp(
              refreshed.wallet.available_balance
            )}`,
      },
      200
    );
  }

  const { results: userAccounts } = await c.env.DB.prepare(
    `SELECT id, user_id, name, type, current_balance, credit_limit, billing_day, card_brand
     FROM accounts
     WHERE user_id = ?
     ORDER BY created_at ASC`
  )
    .bind(auth.user.id)
    .all<WidgetAccountInput>();

  const matchedAccount = resolveAccountForWidget(userAccounts ?? [], {
    allowedTypes: ['checking'],
    explicitAccountId: body.account_id,
    accountNameHint: cardHint,
    defaultAccountId: auth.widgetToken?.default_checking_account_id ?? null,
  });

  const detectedCategory = inferCategoryFromMerchant(title, body.category);
  const autoNotes = body.notes?.trim()
    ? body.notes.trim().slice(0, 300)
    : cardHint
    ? `Apple Pay · ${cardHint}`.slice(0, 300)
    : 'Apple Pay';

  const id = crypto.randomUUID();
  await c.env.DB.prepare(
    `INSERT INTO variable_expenses (id, user_id, account_id, title, amount, category, period, date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      auth.user.id,
      matchedAccount?.id ?? null,
      title,
      amount,
      detectedCategory,
      periodStr,
      dateStr,
      autoNotes
    )
    .run();

  const created = await c.env.DB.prepare(
    `SELECT v.*, a.name AS account_name
     FROM variable_expenses v
     LEFT JOIN accounts a ON a.id = v.account_id
     WHERE v.id = ?`
  )
    .bind(id)
    .first<VariableExpenseRow>();

  const refreshed = await buildWidgetSummary(c.env.DB, auth, periodStr, timeCtx.timeZone);
  const masked = refreshed.privacy_mask;

  const notificationTitle = 'FinanzApp · Apple Pay registrado';
  const notificationBody = masked
    ? `${title} registrado (${detectedCategory}) · Consumo: ${refreshed.wallet.spent_ratio}%`
    : `${title} (-${formatClp(amount)}) · Te quedan ${formatClp(
        refreshed.wallet.available_balance
      )} (${formatClp(refreshed.wallet.daily_safe_to_spend)}/día)`;

  console.log(
    JSON.stringify({
      event: 'widget_apple_pay_logged',
      user_id: auth.user.id,
      category: detectedCategory,
      matched_account: matchedAccount?.id ?? null,
      period: periodStr,
    })
  );

  return c.json(
    {
      duplicate: false,
      expense: created,
      detected_category: detectedCategory,
      matched_account_name: matchedAccount?.name ?? null,
      wallet: refreshed.wallet,
      notification_title: notificationTitle,
      notification_body: notificationBody,
    },
    201
  );
});

app.post('/widgets/fixed-expenses', async (c) => {
  const auth = await getWidgetOrSessionAuth(c, 'expenses:write');
  if (!auth) {
    return c.json({ error: 'No autorizado. Verifica tu Widget Token.' }, 401);
  }

  await ensureRecurringInstallmentColumns(c.env.DB);

  const body = await readJsonBodySafe<{
    title?: string;
    amount?: number | string;
    category?: string;
    type?: RecurringItemType;
    account_id?: string | null;
    account_name?: string | null;
    start_date?: string;
    end_date?: string | null;
    months_count?: number | string | null;
    installments_count?: number | string | null;
    tz?: string;
  }>(c);

  if (!body) {
    return c.json({ error: 'Cuerpo JSON inválido' }, 400);
  }

  const title = (body.title || '').trim().slice(0, 120);
  const amount = parseClpAmount(body.amount);
  const itemType: RecurringItemType = body.type === 'income' ? 'income' : 'expense';

  if (!title || !amount) {
    return c.json({ error: 'Título y monto mensual CLP mayor a 0 son obligatorios' }, 400);
  }

  const { results: userAccounts } = await c.env.DB.prepare(
    `SELECT id, user_id, name, type, current_balance, credit_limit, billing_day, card_brand
     FROM accounts
     WHERE user_id = ?
     ORDER BY created_at ASC`
  )
    .bind(auth.user.id)
    .all<WidgetAccountInput>();

  const accountsList = userAccounts ?? [];
  if (accountsList.length === 0) {
    return c.json(
      { error: 'Primero crea al menos una cuenta o tarjeta en FinanzApp antes de agregar un gasto fijo.' },
      400
    );
  }

  const matchedAccount =
    resolveAccountForWidget(accountsList, {
      explicitAccountId: body.account_id,
      accountNameHint: body.account_name,
      defaultAccountId: auth.widgetToken?.default_fixed_account_id ?? null,
    }) || accountsList[0];

  const timeCtx = resolveTimeContext(body.tz || c.req.query('tz'));
  const startDate = toYearMonth(body.start_date) || timeCtx.currentPeriod;

  const parsedMonthsRaw = body.months_count ?? body.installments_count;
  const parsedMonths =
    parsedMonthsRaw !== undefined && parsedMonthsRaw !== null && String(parsedMonthsRaw).trim() !== ''
      ? Math.round(Number(String(parsedMonthsRaw).replace(/[^\d]/g, '')))
      : null;
  const validMonths =
    parsedMonths !== null && Number.isFinite(parsedMonths) && parsedMonths >= 1 && parsedMonths <= 120
      ? parsedMonths
      : null;

  let endDate = toYearMonth(body.end_date);
  if (!endDate && validMonths) {
    endDate = shiftPeriod(startDate, validMonths - 1);
  }

  const isCreditCard = matchedAccount.type === 'credit_card';
  const explicitInstallments =
    isCreditCard && validMonths !== null ? validMonths : null;
  const totalPurchaseAmount =
    explicitInstallments !== null ? amount * explicitInstallments : null;

  const categoryStr = itemType === 'income' ? 'sueldo' : normalizeFixedCategory(body.category);
  const itemId = crypto.randomUUID();

  await c.env.DB.prepare(
    `INSERT INTO recurring_items (
      id, user_id, account_id, title, amount, type, category, start_date, end_date,
      installments_count, total_purchase_amount, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  )
    .bind(
      itemId,
      auth.user.id,
      matchedAccount.id,
      title,
      amount,
      itemType,
      categoryStr,
      startDate,
      endDate,
      explicitInstallments,
      totalPurchaseAmount
    )
    .run();

  const created = await c.env.DB.prepare(`SELECT * FROM recurring_items WHERE id = ?`)
    .bind(itemId)
    .first<RecurringItemRow>();

  const refreshed = await buildWidgetSummary(c.env.DB, auth, startDate, timeCtx.timeZone);
  const masked = refreshed.privacy_mask;

  const notificationTitle =
    itemType === 'income'
      ? 'FinanzApp · Ingreso fijo agregado'
      : 'FinanzApp · Gasto fijo agregado';
  const notificationBody = masked
    ? `${title} agregado · ${refreshed.fixed.period_short}: ${refreshed.fixed.paid_count}/${refreshed.fixed.total_count} pagados`
    : `${title} (${formatClp(amount)}/mes) · ${refreshed.fixed.period_short}: ${
        refreshed.fixed.paid_count
      }/${refreshed.fixed.total_count} pagados · Pendiente ${formatClp(
        refreshed.fixed.pending_amount
      )}`;

  console.log(
    JSON.stringify({
      event: 'widget_fixed_expense_created',
      user_id: auth.user.id,
      auth_type: auth.authType,
      type: itemType,
      category: categoryStr,
      period: startDate,
    })
  );

  return c.json(
    {
      recurring_item: created
        ? {
            ...created,
            account_name: matchedAccount.name,
            is_active: Boolean(created.is_active),
            sub_items: [],
          }
        : null,
      fixed: refreshed.fixed,
      notification_title: notificationTitle,
      notification_body: notificationBody,
    },
    201
  );
});

app.post('/widgets/toggle-payment', async (c) => {
  const auth = await getWidgetOrSessionAuth(c, 'expenses:write');
  if (!auth) {
    return c.json({ error: 'No autorizado. Verifica tu Widget Token.' }, 401);
  }

  const body = await readJsonBodySafe<{
    target_type?: 'recurring_item' | 'credit_card';
    target_id?: string;
    title?: string;
    period?: string;
    is_paid?: boolean;
    tz?: string;
  }>(c);

  if (!body) {
    return c.json({ error: 'Cuerpo JSON inválido' }, 400);
  }

  const timeCtx = resolveTimeContext(body.tz || c.req.query('tz'));
  const period = resolveRequestedWidgetPeriod(body.period, timeCtx.currentPeriod);

  let targetType: 'recurring_item' | 'credit_card' | null =
    body.target_type === 'recurring_item' || body.target_type === 'credit_card'
      ? body.target_type
      : null;
  let targetId = body.target_id?.trim() || '';
  let resolvedTitle = '';

  if (targetType && targetId) {
    // Verificar pertenencia del recurso al usuario autenticado
    if (targetType === 'recurring_item') {
      const item = await c.env.DB.prepare(
        `SELECT id, title FROM recurring_items WHERE id = ? AND user_id = ?`
      )
        .bind(targetId, auth.user.id)
        .first<{ id: string; title: string }>();
      if (!item) {
        return c.json({ error: 'Compromiso fijo no encontrado' }, 404);
      }
      resolvedTitle = item.title;
    } else {
      const card = await c.env.DB.prepare(
        `SELECT id, name FROM accounts WHERE id = ? AND user_id = ? AND type = 'credit_card'`
      )
        .bind(targetId, auth.user.id)
        .first<{ id: string; name: string }>();
      if (!card) {
        return c.json({ error: 'Tarjeta de crédito no encontrada' }, 404);
      }
      resolvedTitle = `Tarjeta ${card.name}`;
    }
  } else if (body.title?.trim()) {
    // Permitir elegir un ítem por título desde un menú de Apple Shortcuts
    const preSummary = await buildWidgetSummary(c.env.DB, auth, period, timeCtx.timeZone);
    const queryLower = body.title.trim().toLowerCase();
    const matched =
      preSummary.fixed.checklist_items.find((it) => it.title.toLowerCase() === queryLower) ||
      preSummary.fixed.checklist_items.find((it) => it.title.toLowerCase().includes(queryLower));
    if (!matched) {
      return c.json({ error: `No se encontró ningún compromiso "${body.title.trim()}" en ${period}` }, 404);
    }
    targetType = matched.target_type;
    targetId = matched.target_id;
    resolvedTitle = matched.title;
  } else {
    return c.json(
      { error: 'Debes indicar target_type y target_id, o bien title del compromiso' },
      400
    );
  }

  const existing = await c.env.DB.prepare(
    `SELECT * FROM monthly_payments
     WHERE user_id = ? AND target_type = ? AND target_id = ? AND period = ?`
  )
    .bind(auth.user.id, targetType, targetId, period)
    .first<MonthlyPaymentRow>();

  let paymentResult: (Omit<MonthlyPaymentRow, 'is_paid'> & { is_paid: boolean }) | null = null;
  let nextPaidBool = true;

  if (existing) {
    const nextPaid =
      body.is_paid !== undefined ? (body.is_paid ? 1 : 0) : existing.is_paid ? 0 : 1;
    nextPaidBool = Boolean(nextPaid);
    await c.env.DB.prepare(
      `UPDATE monthly_payments
       SET is_paid = ?, paid_at = datetime('now')
       WHERE id = ?`
    )
      .bind(nextPaid, existing.id)
      .run();

    paymentResult = {
      ...existing,
      is_paid: nextPaidBool,
    };
  } else {
    const id = crypto.randomUUID();
    const nextPaid = body.is_paid !== undefined ? (body.is_paid ? 1 : 0) : 1;
    nextPaidBool = Boolean(nextPaid);
    await c.env.DB.prepare(
      `INSERT INTO monthly_payments (id, user_id, target_type, target_id, period, is_paid)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(id, auth.user.id, targetType, targetId, period, nextPaid)
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM monthly_payments WHERE id = ?')
      .bind(id)
      .first<MonthlyPaymentRow>();

    paymentResult = created
      ? {
          ...created,
          is_paid: Boolean(created.is_paid),
        }
      : null;
  }

  const refreshed = await buildWidgetSummary(c.env.DB, auth, period, timeCtx.timeZone);
  const statusLabel = nextPaidBool ? 'PAGADO' : 'PENDIENTE';
  const notificationTitle = 'FinanzApp · Checklist actualizado';
  const notificationBody = refreshed.privacy_mask
    ? `${resolvedTitle} marcado ${statusLabel} · ${refreshed.fixed.paid_count}/${refreshed.fixed.total_count} (${refreshed.fixed.paid_percent}%)`
    : `${resolvedTitle} marcado ${statusLabel} · ${refreshed.fixed.paid_count}/${
        refreshed.fixed.total_count
      } (${refreshed.fixed.paid_percent}%) · Pendiente ${formatClp(
        refreshed.fixed.pending_amount
      )}`;

  console.log(
    JSON.stringify({
      event: 'widget_payment_toggled',
      user_id: auth.user.id,
      target_type: targetType,
      is_paid: nextPaidBool,
      period,
    })
  );

  return c.json({
    payment: paymentResult,
    item_title: resolvedTitle,
    fixed: refreshed.fixed,
    notification_title: notificationTitle,
    notification_body: notificationBody,
  });
});

export default app;
