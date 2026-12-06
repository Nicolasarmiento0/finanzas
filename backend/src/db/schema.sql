-- Esquema para Cloudflare D1 (FinanzApp - Fase 1: Usuarios, Sesiones, Cuentas y Recurrentes)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CLP',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

-- Tabla de cuentas financieras (checking, credit_card, savings, loan)
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('checking', 'credit_card', 'savings', 'loan')),
  current_balance INTEGER NOT NULL DEFAULT 0,
  credit_limit INTEGER NOT NULL DEFAULT 0,
  interest_rate_annual REAL NOT NULL DEFAULT 0,
  billing_day INTEGER,
  card_brand TEXT CHECK (card_brand IN ('santander', 'falabella', 'mercadopago', 'other') OR card_brand IS NULL),
  savings_mode TEXT CHECK (savings_mode IN ('fixed', 'surplus') OR savings_mode IS NULL),
  fixed_contribution INTEGER NOT NULL DEFAULT 0,
  is_shared INTEGER NOT NULL DEFAULT 0,
  partner_name TEXT,
  partner_initial_balance INTEGER NOT NULL DEFAULT 0,
  partner_monthly_contribution INTEGER NOT NULL DEFAULT 0,
  target_amount INTEGER NOT NULL DEFAULT 0,
  partner_user_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (partner_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_accounts_partner_user_id ON accounts(partner_user_id);

-- Tabla de movimientos recurrentes (ingresos fijos y gastos fijos)
CREATE TABLE IF NOT EXISTS recurring_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  title TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category TEXT NOT NULL DEFAULT 'general',
  start_date TEXT NOT NULL,
  end_date TEXT,
  installments_count INTEGER,
  total_purchase_amount INTEGER,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_recurring_items_user_id ON recurring_items(user_id);
CREATE INDEX IF NOT EXISTS idx_recurring_items_account_id ON recurring_items(account_id);

-- Tabla de desglose para suscripciones/gastos anidados (ej: Apple + YouTube + SmartFit)
CREATE TABLE IF NOT EXISTS recurring_sub_items (
  id TEXT PRIMARY KEY,
  recurring_item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (recurring_item_id) REFERENCES recurring_items(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_recurring_sub_items_parent ON recurring_sub_items(recurring_item_id);

-- Tabla de registro de pagos mensuales y cuotas de préstamos (Fase 2: Checklist mensual y Amortización)
CREATE TABLE IF NOT EXISTS monthly_payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('recurring_item', 'loan_installment', 'credit_card')),
  target_id TEXT NOT NULL,
  period TEXT NOT NULL,
  is_paid INTEGER NOT NULL DEFAULT 1,
  paid_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(user_id, target_type, target_id, period)
);

CREATE INDEX IF NOT EXISTS idx_monthly_payments_user_period ON monthly_payments(user_id, period);
CREATE INDEX IF NOT EXISTS idx_monthly_payments_target ON monthly_payments(user_id, target_type, target_id);

-- Tabla de gastos variables diarios (almuerzos, bebidas, café, compras cotidianas)
CREATE TABLE IF NOT EXISTS variable_expenses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  account_id TEXT,
  title TEXT NOT NULL,
  amount INTEGER NOT NULL,
  category TEXT NOT NULL DEFAULT 'alimentacion',
  period TEXT NOT NULL,
  date TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_variable_expenses_user_period ON variable_expenses(user_id, period);
CREATE INDEX IF NOT EXISTS idx_variable_expenses_date ON variable_expenses(user_id, date);

-- Tabla de futuras compras posibles, proyectos de compra y nuevas suscripciones en evaluación
CREATE TABLE IF NOT EXISTS future_purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'tecnologia', -- 'ropa', 'accesorios', 'tecnologia', 'suscripcion', 'hogar', 'experiencias', 'otros'
  amount INTEGER NOT NULL DEFAULT 0,           -- Precio total (o costo mensual si es suscripción)
  payment_mode TEXT NOT NULL DEFAULT 'one_time_cash' CHECK (payment_mode IN ('one_time_cash', 'installments', 'recurring_subscription')),
  installments_count INTEGER NOT NULL DEFAULT 1,
  target_account_id TEXT,                      -- Cuenta vista o tarjeta de crédito preferida
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  target_period TEXT,                          -- Mes objetivo opcional (YYYY-MM)
  status TEXT NOT NULL DEFAULT 'evaluating' CHECK (status IN ('evaluating', 'planned', 'purchased')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (target_account_id) REFERENCES accounts(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_future_purchases_user_id ON future_purchases(user_id);
CREATE INDEX IF NOT EXISTS idx_future_purchases_status ON future_purchases(user_id, status);

-- Tabla de saldos iniciales mensuales por cuenta corriente/vista (Cuentas & Variables)
CREATE TABLE IF NOT EXISTS monthly_checking_balances (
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
);

CREATE INDEX IF NOT EXISTS idx_monthly_checking_balances_user_period
  ON monthly_checking_balances(user_id, period);

-- Tabla de Proyectos y Vacaciones (financiamiento en cuotas con o sin interés por cuenta origen)
CREATE TABLE IF NOT EXISTS projects (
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
);

CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);

CREATE TABLE IF NOT EXISTS project_tranches (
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
);

CREATE INDEX IF NOT EXISTS idx_project_tranches_project_id ON project_tranches(project_id);
CREATE INDEX IF NOT EXISTS idx_project_tranches_user_id ON project_tranches(user_id);

-- Tabla de pagos mensuales marcados (check) por tramo de proyecto, con registro exacto del dinero devuelto a la cuenta origen
CREATE TABLE IF NOT EXISTS project_tranche_payments (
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
);

CREATE INDEX IF NOT EXISTS idx_project_tranche_payments_tranche ON project_tranche_payments(tranche_id);
CREATE INDEX IF NOT EXISTS idx_project_tranche_payments_user ON project_tranche_payments(user_id, project_id);

-- Tabla de tokens dedicados para Widgets de iPhone, Atajos de Apple y automatización Apple Pay
CREATE TABLE IF NOT EXISTS widget_tokens (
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
);

CREATE INDEX IF NOT EXISTS idx_widget_tokens_user_id ON widget_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_widget_tokens_token_hash ON widget_tokens(token_hash);




