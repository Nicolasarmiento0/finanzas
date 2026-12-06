// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-green; icon-glyph: wallet;
// ============================================================================
// FinanzApp — Widget 1: Cuentas Variables (Saldo Actual + Agregar Gasto Rápido)
// En "Editar widget" en iPhone:
//   - Al interactuar (When Interacting): Ejecutar script (Run Script)
//   - Parámetro (Parameter): déjalo VACÍO (recomendado), o pon "shortcut" / "pwa"
// ============================================================================

const CONFIG = {
  fallbackScriptName: 'FinanzApp-Variables',
  apiBaseUrl: 'https://finanzapp-api.nsarmiento.workers.dev',
  pwaBaseUrl: 'https://finanzapp.nsarmiento.workers.dev',
  embeddedToken: '',
  timeZone: 'America/Santiago',
  keychainTokenKey: 'finanzapp_widget_token',
  cacheFileName: 'finanzapp_widget_summary_cache.json',
  shortcutName: 'FinanzApp Gasto Variable',
};

const VARIABLE_CATEGORIES = [
  { id: 'alimentacion', label: 'Almuerzo / Comida' },
  { id: 'bebidas', label: 'Bebida / Café' },
  { id: 'transporte', label: 'Transporte / Uber' },
  { id: 'entretenimiento', label: 'Ocio / Salidas' },
  { id: 'prestamo', label: 'Préstamo / Deuda' },
  { id: 'general', label: 'Compras / Varios' },
];

const QUICK_MICRO_EXPENSES = [
  { title: 'Café', amount: 2500, category: 'bebidas' },
  { title: 'Almuerzo', amount: 6500, category: 'alimentacion' },
  { title: 'Metro', amount: 840, category: 'transporte' },
];

const COLORS = {
  bgTop: Color.dynamic(new Color('#FFFFFF'), new Color('#14161A')),
  bgBottom: Color.dynamic(new Color('#F2F3F7'), new Color('#0A0B0D')),
  surface: Color.dynamic(new Color('#ECEEF3'), new Color('#1C1F25')),
  textPrimary: Color.dynamic(new Color('#111318'), new Color('#F5F7FA')),
  textSecondary: Color.dynamic(new Color('#616773'), new Color('#949AA6')),
  textMuted: Color.dynamic(new Color('#8A909C'), new Color('#666D7A')),
  accent: new Color('#FA6B6B'),
  accentText: new Color('#FFFFFF'),
  success: Color.dynamic(new Color('#15803D'), new Color('#3FB984')),
  warning: Color.dynamic(new Color('#B45309'), new Color('#D4A054')),
  danger: Color.dynamic(new Color('#DF4F4F'), new Color('#FA6B6B')),
  trackBg: Color.dynamic(new Color('#DDE1EA'), new Color('#262A33')),
};

function getActiveScriptName() {
  try {
    if (typeof Script !== 'undefined' && typeof Script.name === 'function') {
      const n = Script.name();
      if (n && String(n).trim()) return String(n).trim();
    }
  } catch (e) {}
  return CONFIG.fallbackScriptName;
}

function parseWidgetParameter(rawParam) {
  const result = { mode: 'native', shortcutName: CONFIG.shortcutName, period: '' };
  const raw = String(rawParam || '').trim();
  if (!raw) return result;

  raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .forEach((part) => {
      const lower = part.toLowerCase();
      if (lower === 'pwa' || lower === 'web') {
        result.mode = 'pwa';
      } else if (lower === 'shortcut' || lower === 'atajo') {
        result.mode = 'shortcut';
      } else if (lower.startsWith('shortcut:') || lower.startsWith('atajo:')) {
        result.mode = 'shortcut';
        const customName = part.slice(part.indexOf(':') + 1).trim();
        if (customName) result.shortcutName = customName;
      } else if (
        lower === 'next' ||
        lower === 'prev' ||
        /^[+-]?\d{1,2}$/.test(lower) ||
        /^\d{4}-\d{2}$/.test(lower)
      ) {
        result.period = part;
      }
    });

  return result;
}

function formatCLP(value) {
  const num = Math.round(Number(value || 0));
  const neg = num < 0;
  const digits = String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-$' : '$') + digits;
}

function formatHourNow() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return hh + ':' + mm;
}

function getCachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.documentsDirectory(), CONFIG.cacheFileName);
}

function saveCache(data) {
  try {
    const fm = FileManager.local();
    fm.writeString(
      getCachePath(),
      JSON.stringify({ savedAt: new Date().toISOString(), data })
    );
  } catch (e) {}
}

function loadCache() {
  try {
    const fm = FileManager.local();
    const p = getCachePath();
    if (!fm.fileExists(p)) return null;
    return JSON.parse(fm.readString(p));
  } catch (e) {
    return null;
  }
}

function getStoredToken() {
  if (CONFIG.embeddedToken && CONFIG.embeddedToken.startsWith('fz_wgt_')) {
    try {
      Keychain.set(CONFIG.keychainTokenKey, CONFIG.embeddedToken);
    } catch (e) {}
    return CONFIG.embeddedToken;
  }
  try {
    if (Keychain.contains(CONFIG.keychainTokenKey)) {
      const val = Keychain.get(CONFIG.keychainTokenKey);
      if (val && val.trim()) return val.trim();
    }
  } catch (e) {}
  return null;
}

async function promptForToken() {
  const alert = new Alert();
  alert.title = 'Vincular FinanzApp';
  alert.message =
    'Pega el Widget Token (fz_wgt_...) o el Config JSON generado en FinanzApp → Perfil → Widgets para iPhone.';
  alert.addTextField('fz_wgt_... o JSON', '');
  alert.addAction('Guardar Token');
  alert.addCancelAction('Cancelar');
  const res = await alert.presentAlert();
  if (res === -1) return null;

  const raw = (alert.textFieldValue(0) || '').trim();
  if (!raw) return null;

  let token = raw;
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.widgetToken) token = String(parsed.widgetToken).trim();
    } catch (e) {}
  }

  Keychain.set(CONFIG.keychainTokenKey, token);
  return token;
}

async function fetchSummary(token, periodParam) {
  const qs =
    '?tz=' +
    encodeURIComponent(CONFIG.timeZone) +
    (periodParam ? '&period=' + encodeURIComponent(periodParam) : '');
  const req = new Request(CONFIG.apiBaseUrl + '/widgets/summary' + qs);
  req.method = 'GET';
  req.timeoutInterval = 12;
  req.headers = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/json',
  };
  const data = await req.loadJSON();
  const status = req.response ? req.response.statusCode : 200;
  if (status >= 400 || data.error) {
    throw new Error(data.error || 'Error HTTP ' + status);
  }
  saveCache(data);
  return data;
}

async function postVariableExpense(token, payload) {
  const req = new Request(CONFIG.apiBaseUrl + '/widgets/variable-expenses');
  req.method = 'POST';
  req.timeoutInterval = 15;
  req.headers = {
    Authorization: 'Bearer ' + token,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  req.body = JSON.stringify({
    ...payload,
    tz: CONFIG.timeZone,
  });
  const data = await req.loadJSON();
  const status = req.response ? req.response.statusCode : 200;
  if (status >= 400 || data.error) {
    throw new Error(data.error || 'Error HTTP ' + status);
  }
  const cached = loadCache();
  if (cached && cached.data && data.wallet) {
    cached.data.wallet = data.wallet;
    cached.data.generated_at = new Date().toISOString();
    saveCache(cached.data);
  }
  return data;
}

function drawProgressBar(percent, width, height, fillColor) {
  const ctx = new DrawContext();
  ctx.size = new Size(width, height);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const bgPath = new Path();
  bgPath.addRoundedRect(new Rect(0, 0, width, height), height / 2, height / 2);
  ctx.addPath(bgPath);
  ctx.setFillColor(COLORS.trackBg);
  ctx.fillPath();

  const clamped = Math.max(0, Math.min(100, Number(percent || 0)));
  if (clamped > 0) {
    const fillW = Math.max(height, Math.round((width * clamped) / 100));
    const fgPath = new Path();
    fgPath.addRoundedRect(new Rect(0, 0, fillW, height), height / 2, height / 2);
    ctx.addPath(fgPath);
    ctx.setFillColor(fillColor);
    ctx.fillPath();
  }
  return ctx.getImage();
}

function getStatusColor(wallet) {
  if (!wallet) return COLORS.success;
  if (wallet.status === 'depleted' || wallet.status === 'danger') return COLORS.danger;
  if (wallet.status === 'warning') return COLORS.warning;
  return COLORS.success;
}

function buildRunUrl(params) {
  const scriptName = getActiveScriptName();
  const parts = ['openEditor=false'];
  Object.keys(params || {}).forEach((k) => {
    if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(params[k])));
    }
  });
  return 'scriptable:///run/' + encodeURIComponent(scriptName) + '?' + parts.join('&');
}

function buildAddActionUrl(parsedParam) {
  if (parsedParam.mode === 'shortcut') {
    return (
      'shortcuts://run-shortcut?name=' +
      encodeURIComponent(parsedParam.shortcutName || CONFIG.shortcutName)
    );
  }
  if (parsedParam.mode === 'pwa') {
    return CONFIG.pwaBaseUrl + '/dashboard?tab=wallet&action=new-variable';
  }
  return buildRunUrl({ action: 'add', period: parsedParam.period });
}

function buildSetupWidget(message) {
  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.locations = [0, 1];
  grad.colors = [COLORS.bgTop, COLORS.bgBottom];
  w.backgroundGradient = grad;
  w.setPadding(14, 16, 14, 16);
  w.url = buildRunUrl({ action: 'setup' });

  const title = w.addText('FinanzApp · Variables');
  title.font = Font.boldSystemFont(14);
  title.textColor = COLORS.textPrimary;
  w.addSpacer(6);

  const sub = w.addText(message || 'Toca aquí para pegar tu Widget Token de FinanzApp.');
  sub.font = Font.regularSystemFont(12);
  sub.textColor = COLORS.textSecondary;
  return w;
}

function buildWidget(summary, isOffline, familyOverride, parsedParam) {
  const family = familyOverride || config.widgetFamily || 'medium';
  const opts = parsedParam || { mode: 'native', shortcutName: CONFIG.shortcutName, period: '' };
  const wallet = summary.wallet;
  const masked = Boolean(summary.privacy_mask);
  const accentColor = getStatusColor(wallet);
  const addUrl = buildAddActionUrl(opts);
  const pwaUrl = CONFIG.pwaBaseUrl + '/dashboard?tab=wallet';

  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.locations = [0, 1];
  grad.colors = [COLORS.bgTop, COLORS.bgBottom];
  w.backgroundGradient = grad;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  // Tocar en cualquier parte del widget va directo a agregar gasto rápido
  w.url = addUrl;

  if (family === 'small') {
    w.setPadding(12, 13, 12, 13);

    const top = w.addStack();
    top.centerAlignContent();
    const sym = SFSymbol.named('wallet.pass.fill');
    if (sym) {
      const icon = top.addImage(sym.image);
      icon.imageSize = new Size(12, 12);
      icon.tintColor = accentColor;
      top.addSpacer(5);
    }
    const ey = top.addText('VARIABLES · ' + (summary.period_short || '').toUpperCase());
    ey.font = Font.semiboldSystemFont(9);
    ey.textColor = COLORS.textSecondary;
    ey.lineLimit = 1;

    w.addSpacer(8);
    const lbl = w.addText('Saldo actual');
    lbl.font = Font.regularSystemFont(10);
    lbl.textColor = COLORS.textMuted;

    const kpi = w.addText(masked ? '$•••••' : formatCLP(wallet.available_balance));
    kpi.font = Font.boldSystemFont(21);
    kpi.textColor = wallet.available_balance < 0 ? COLORS.danger : COLORS.textPrimary;
    kpi.minimumScaleFactor = 0.65;
    kpi.lineLimit = 1;

    w.addSpacer(6);
    const barImg = w.addImage(drawProgressBar(wallet.spent_ratio, 126, 6, accentColor));
    barImg.imageSize = new Size(126, 6);

    w.addSpacer(6);
    const foot = w.addText(
      masked ? wallet.spent_ratio + '% consumido' : formatCLP(wallet.daily_safe_to_spend) + '/día'
    );
    foot.font = Font.semiboldSystemFont(11);
    foot.textColor = accentColor;
    foot.lineLimit = 1;

    w.addSpacer();
    const hint = w.addText('+ Agregar gasto');
    hint.font = Font.boldSystemFont(10.5);
    hint.textColor = COLORS.accent;
    return w;
  }

  // Medium (4x2) y Large (4x4)
  w.setPadding(14, 16, 14, 16);

  // Cabecera: Título (abre PWA) + Botón destacado "+ Agregar gasto"
  const header = w.addStack();
  header.layoutHorizontally();
  header.centerAlignContent();

  const titleWrap = header.addStack();
  titleWrap.layoutHorizontally();
  titleWrap.centerAlignContent();
  titleWrap.url = pwaUrl;

  const sym = SFSymbol.named('wallet.pass.fill');
  if (sym) {
    const icon = titleWrap.addImage(sym.image);
    icon.imageSize = new Size(13, 13);
    icon.tintColor = accentColor;
    titleWrap.addSpacer(6);
  }
  const ey = titleWrap.addText(
    'VARIABLES · ' + (summary.period_short || '').toUpperCase()
  );
  ey.font = Font.semiboldSystemFont(10);
  ey.textColor = COLORS.textSecondary;
  ey.lineLimit = 1;

  header.addSpacer();

  const addBtn = header.addStack();
  addBtn.layoutHorizontally();
  addBtn.centerAlignContent();
  addBtn.backgroundColor = COLORS.accent;
  addBtn.cornerRadius = 13;
  addBtn.setPadding(6, 12, 6, 12);
  addBtn.url = addUrl;

  const plusSym = SFSymbol.named('plus');
  if (plusSym) {
    const pIcon = addBtn.addImage(plusSym.image);
    pIcon.imageSize = new Size(11, 11);
    pIcon.tintColor = COLORS.accentText;
    addBtn.addSpacer(4);
  }
  const addTxt = addBtn.addText('Agregar gasto');
  addTxt.font = Font.boldSystemFont(11.5);
  addTxt.textColor = COLORS.accentText;

  w.addSpacer(8);

  // Fila KPI principal + Safe-to-Spend
  const midRow = w.addStack();
  midRow.layoutHorizontally();
  midRow.bottomAlignContent();
  midRow.url = addUrl;

  const kpiCol = midRow.addStack();
  kpiCol.layoutVertically();
  const subLbl = kpiCol.addText('Saldo disponible actual');
  subLbl.font = Font.regularSystemFont(10);
  subLbl.textColor = COLORS.textMuted;

  const kpi = kpiCol.addText(masked ? '$•••••' : formatCLP(wallet.available_balance));
  kpi.font = Font.boldSystemFont(26);
  kpi.textColor = wallet.available_balance < 0 ? COLORS.danger : COLORS.textPrimary;
  kpi.minimumScaleFactor = 0.65;
  kpi.lineLimit = 1;

  midRow.addSpacer();

  const rightMeta = midRow.addStack();
  rightMeta.layoutVertically();
  const dailyVal = rightMeta.addText(
    masked
      ? wallet.spent_ratio + '% usado'
      : formatCLP(wallet.daily_safe_to_spend) + '/día'
  );
  dailyVal.font = Font.boldSystemFont(13);
  dailyVal.textColor = accentColor;
  dailyVal.rightAlignText();

  const spentVal = rightMeta.addText(
    masked
      ? wallet.remaining_days + ' días rest.'
      : 'Gastado ' + formatCLP(wallet.spent_variables)
  );
  spentVal.font = Font.regularSystemFont(10);
  spentVal.textColor = COLORS.textSecondary;
  spentVal.rightAlignText();

  w.addSpacer(8);

  const barWidth = 296;
  const barImg = w.addImage(drawProgressBar(wallet.spent_ratio, barWidth, 6, accentColor));
  barImg.imageSize = new Size(barWidth, 6);

  w.addSpacer(8);

  const footer = w.addStack();
  footer.layoutHorizontally();
  footer.centerAlignContent();

  const lastText = wallet.last_expense
    ? masked
      ? 'Último: ' + wallet.last_expense.title
      : 'Último: ' + wallet.last_expense.title + ' (-' + formatCLP(wallet.last_expense.amount) + ')'
    : 'Sin gastos variables este mes';
  const fLeft = footer.addText(lastText);
  fLeft.font = Font.mediumSystemFont(11);
  fLeft.textColor = COLORS.textSecondary;
  fLeft.lineLimit = 1;

  footer.addSpacer();

  const fRight = footer.addText((isOffline ? 'Caché · ' : '') + formatHourNow());
  fRight.font = Font.regularSystemFont(10);
  fRight.textColor = COLORS.textMuted;

  if (family === 'large') {
    w.addSpacer(12);

    const accHeader = w.addText('CUENTAS DISPONIBLES');
    accHeader.font = Font.semiboldSystemFont(9.5);
    accHeader.textColor = COLORS.textMuted;
    w.addSpacer(6);

    const accounts = (wallet.checking_accounts || []).slice(0, 3);
    if (accounts.length === 0) {
      const empty = w.addText('Sin cuentas corrientes configuradas.');
      empty.font = Font.regularSystemFont(11);
      empty.textColor = COLORS.textSecondary;
    } else {
      accounts.forEach((acc) => {
        const row = w.addStack();
        row.layoutHorizontally();
        row.centerAlignContent();
        row.backgroundColor = COLORS.surface;
        row.cornerRadius = 10;
        row.setPadding(7, 10, 7, 10);

        const nm = row.addText(acc.name);
        nm.font = Font.semiboldSystemFont(11.5);
        nm.textColor = COLORS.textPrimary;
        nm.lineLimit = 1;
        row.addSpacer();

        const bal = row.addText(masked ? '$••••' : formatCLP(acc.available_balance));
        bal.font = Font.boldSystemFont(12);
        bal.textColor = acc.available_balance < 0 ? COLORS.danger : COLORS.textPrimary;
        w.addSpacer(5);
      });
    }

    w.addSpacer(8);
    const qHeader = w.addText('MICRO-GASTOS EN 1 TOQUE');
    qHeader.font = Font.semiboldSystemFont(9.5);
    qHeader.textColor = COLORS.textMuted;
    w.addSpacer(6);

    const qRow = w.addStack();
    qRow.layoutHorizontally();
    qRow.spacing = 6;

    QUICK_MICRO_EXPENSES.forEach((preset) => {
      const chip = qRow.addStack();
      chip.layoutVertically();
      chip.backgroundColor = COLORS.surface;
      chip.cornerRadius = 10;
      chip.setPadding(7, 8, 7, 8);
      chip.url = buildRunUrl({
        action: 'quick',
        title: preset.title,
        amount: preset.amount,
        category: preset.category,
      });

      const t = chip.addText(preset.title);
      t.font = Font.semiboldSystemFont(11);
      t.textColor = COLORS.textPrimary;
      t.lineLimit = 1;

      const a = chip.addText(formatCLP(preset.amount));
      a.font = Font.boldSystemFont(10.5);
      a.textColor = COLORS.accent;
      a.lineLimit = 1;
    });
  }

  return w;
}

async function openOptionsMenu(token, summary, isOffline, parsedParam) {
  const menu = new Alert();
  menu.title = 'Opciones · FinanzApp Variables';
  menu.addAction('Abrir FinanzApp (PWA)');
  menu.addAction('Vista Previa Mediana (4×2)');
  menu.addAction('Vista Previa Grande (4×4)');
  menu.addAction('Cambiar Widget Token');
  menu.addCancelAction('Cerrar');

  const pick = await menu.presentSheet();
  if (pick === 0) {
    Safari.open(CONFIG.pwaBaseUrl + '/dashboard?tab=wallet&action=new-variable');
  } else if (pick === 1) {
    const w = buildWidget(summary, isOffline, 'medium', parsedParam);
    await w.presentMedium();
  } else if (pick === 2) {
    const w = buildWidget(summary, isOffline, 'large', parsedParam);
    await w.presentLarge();
  } else if (pick === 3) {
    await promptForToken();
  }
}

async function runQuickAddExpense(token, summary, isOffline, parsedParam, prefill) {
  const wallet = summary && summary.wallet ? summary.wallet : null;
  const checkingAccounts = wallet && wallet.checking_accounts ? wallet.checking_accounts : [];

  // Ingreso en 1 solo paso (Monto primero con teclado numérico + Descripción)
  const form = new Alert();
  form.title = 'Agregar Gasto Variable';
  form.message = wallet
    ? 'Saldo actual: ' +
      formatCLP(wallet.available_balance) +
      ' · ' +
      formatCLP(wallet.daily_safe_to_spend) +
      '/día'
    : 'Ingresa monto en CLP y descripción';

  const amountField = form.addTextField(
    'Monto CLP (ej. 6500)',
    prefill && prefill.amount ? String(prefill.amount) : ''
  );
  if (amountField && typeof amountField.setNumberPadKeyboard === 'function') {
    amountField.setNumberPadKeyboard();
  }
  form.addTextField(
    'Descripción (ej. Almuerzo, Café, Metro)',
    prefill && prefill.title ? prefill.title : ''
  );

  form.addAction('Guardar gasto');
  form.addAction('Elegir categoría / cuenta...');
  form.addAction('Más opciones / Abrir PWA');
  form.addCancelAction('Cancelar');

  const formRes = await form.presentAlert();
  if (formRes === -1) return null;
  if (formRes === 2) {
    await openOptionsMenu(token, summary, isOffline, parsedParam);
    return null;
  }

  const amountRaw = (form.textFieldValue(0) || '').trim();
  const title = (form.textFieldValue(1) || '').trim() || 'Gasto diario';

  if (!amountRaw) {
    const err = new Alert();
    err.title = 'Falta el monto';
    err.message = 'Ingresa un monto CLP mayor a 0 para registrar el gasto.';
    err.addAction('Entendido');
    await err.presentAlert();
    return null;
  }

  let category = prefill && prefill.category ? prefill.category : undefined;
  let accountId = wallet ? wallet.default_checking_account_id : null;

  // Solo pedir categoría/cuenta si el usuario eligió "Elegir categoría / cuenta..."
  if (formRes === 1) {
    const catSheet = new Alert();
    catSheet.title = 'Categoría del gasto';
    VARIABLE_CATEGORIES.forEach((c) => catSheet.addAction(c.label));
    catSheet.addCancelAction('Auto-detectar por descripción');
    const catIdx = await catSheet.presentSheet();
    if (catIdx >= 0 && VARIABLE_CATEGORIES[catIdx]) {
      category = VARIABLE_CATEGORIES[catIdx].id;
    }

    if (checkingAccounts.length > 1) {
      const accSheet = new Alert();
      accSheet.title = '¿De qué cuenta descontar?';
      checkingAccounts.forEach((acc) => {
        accSheet.addAction(acc.name + ' (' + formatCLP(acc.available_balance) + ')');
      });
      accSheet.addCancelAction('Usar cuenta por defecto');
      const accIdx = await accSheet.presentSheet();
      if (accIdx >= 0 && checkingAccounts[accIdx]) {
        accountId = checkingAccounts[accIdx].id;
      }
    }
  }

  const res = await postVariableExpense(token, {
    title,
    amount: amountRaw,
    category,
    account_id: accountId,
  });

  // Refrescar el widget inmediatamente con el nuevo saldo
  try {
    const fresh = await fetchSummary(token, parsedParam.period);
    Script.setWidget(buildWidget(fresh, false, null, parsedParam));
  } catch (e) {}

  const ok = new Alert();
  ok.title = res.notification_title || 'Gasto registrado';
  ok.message = res.notification_body || 'Saldo actualizado correctamente.';
  ok.addAction('Listo');
  await ok.presentAlert();
  return res;
}

async function main() {
  const query = (args && args.queryParameters) || {};
  const action = (query.action || '').toLowerCase();
  const parsedParam = parseWidgetParameter(args && args.widgetParameter);
  const effectivePeriod = query.period || parsedParam.period || '';

  let token = getStoredToken();

  if (!token) {
    if (config.runsInWidget) {
      Script.setWidget(buildSetupWidget('Toca para configurar tu Widget Token de FinanzApp.'));
      Script.complete();
      return;
    }
    token = await promptForToken();
    if (!token) {
      Script.complete();
      return;
    }
  }

  let summary = null;
  let isOffline = false;
  try {
    summary = await fetchSummary(token, effectivePeriod);
  } catch (err) {
    const cached = loadCache();
    if (cached && cached.data) {
      summary = cached.data;
      isOffline = true;
    } else if (config.runsInWidget) {
      Script.setWidget(buildSetupWidget('Sin conexión: ' + err.message));
      Script.complete();
      return;
    } else {
      const errAlert = new Alert();
      errAlert.title = 'Error de conexión';
      errAlert.message = String(err.message || err);
      errAlert.addAction('Reconfigurar Token');
      errAlert.addCancelAction('Cerrar');
      const choice = await errAlert.presentAlert();
      if (choice === 0) {
        await promptForToken();
      }
      Script.complete();
      return;
    }
  }

  if (config.runsInWidget) {
    Script.setWidget(buildWidget(summary, isOffline, null, parsedParam));
    Script.complete();
    return;
  }

  // En cualquier ejecución interactiva (tocar el widget o "+ Agregar gasto"):
  // abrir DIRECTAMENTE el formulario rápido sin menús intermedios
  if (action === 'setup') {
    await promptForToken();
  } else if (action === 'quick') {
    await runQuickAddExpense(token, summary, isOffline, parsedParam, {
      title: query.title || 'Gasto rápido',
      amount: query.amount || '',
      category: query.category || '',
    });
  } else {
    if (parsedParam.mode === 'pwa' && action !== 'add') {
      Safari.open(CONFIG.pwaBaseUrl + '/dashboard?tab=wallet&action=new-variable');
    } else if (parsedParam.mode === 'shortcut' && action !== 'add') {
      Safari.open(
        'shortcuts://run-shortcut?name=' +
          encodeURIComponent(parsedParam.shortcutName || CONFIG.shortcutName)
      );
    } else {
      await runQuickAddExpense(token, summary, isOffline, parsedParam, null);
    }
  }

  Script.complete();
}

await main();
