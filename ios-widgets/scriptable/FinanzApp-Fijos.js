// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: orange; icon-glyph: check-square;
// ============================================================================
// FinanzApp — Widget 2: Gastos Fijos y Balance Checklist Mensual [Mes-Año]
// En "Editar widget" en iPhone:
//   - Al interactuar (When Interacting): Ejecutar script (Run Script)
//   - Parámetro (Parameter): vacío (mes actual), "+1", "2027-01", "shortcut" o "pwa"
// ============================================================================

const CONFIG = {
  fallbackScriptName: 'FinanzApp-Fijos',
  apiBaseUrl: 'https://finanzapp-api.nsarmiento.workers.dev',
  pwaBaseUrl: 'https://finanzapp.nsarmiento.workers.dev',
  embeddedToken: '',
  timeZone: 'America/Santiago',
  keychainTokenKey: 'finanzapp_widget_token',
  cacheFileName: 'finanzapp_widget_summary_cache.json',
  shortcutName: 'FinanzApp Gasto Fijo',
};

const FIXED_CATEGORIES = [
  { id: 'fijo', label: 'Fijo General' },
  { id: 'vivienda', label: 'Vivienda / Arriendo' },
  { id: 'servicios', label: 'Servicios Básicos' },
  { id: 'suscripciones', label: 'Suscripciones' },
  { id: 'transporte', label: 'Transporte / Auto' },
  { id: 'educacion', label: 'Educación' },
  { id: 'prestamo', label: 'Préstamo / Crédito' },
];

const VALIDITY_PRESETS = [
  { label: 'Permanente (sin término)', months: null },
  { label: 'Solo este mes (1 mes)', months: 1 },
  { label: '3 meses', months: 3 },
  { label: '6 meses', months: 6 },
  { label: '12 meses (1 año)', months: 12 },
  { label: '24 meses (2 años)', months: 24 },
];

const COLORS = {
  bgTop: Color.dynamic(new Color('#FFFFFF'), new Color('#14161A')),
  bgBottom: Color.dynamic(new Color('#F2F3F7'), new Color('#0A0B0D')),
  surface: Color.dynamic(new Color('#ECEEF3'), new Color('#1C1F25')),
  textPrimary: Color.dynamic(new Color('#111318'), new Color('#F5F7FA')),
  textSecondary: Color.dynamic(new Color('#616773'), new Color('#949AA6')),
  textMuted: Color.dynamic(new Color('#8A909C'), new Color('#666D7A')),
  btnBg: Color.dynamic(new Color('#111318'), new Color('#F5F7FA')),
  btnText: Color.dynamic(new Color('#FFFFFF'), new Color('#0A0B0D')),
  accent: new Color('#FA6B6B'),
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

async function postFixedExpense(token, payload) {
  const req = new Request(CONFIG.apiBaseUrl + '/widgets/fixed-expenses');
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
  if (cached && cached.data && data.fixed) {
    cached.data.fixed = data.fixed;
    cached.data.generated_at = new Date().toISOString();
    saveCache(cached.data);
  }
  return data;
}

async function postTogglePayment(token, payload) {
  const req = new Request(CONFIG.apiBaseUrl + '/widgets/toggle-payment');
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
  if (cached && cached.data && data.fixed) {
    cached.data.fixed = data.fixed;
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

function getFixedStatusColor(fixed) {
  if (!fixed) return COLORS.warning;
  if (fixed.is_all_paid) return COLORS.success;
  if (fixed.has_urgent_card) return COLORS.danger;
  return COLORS.warning;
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

function buildAddActionUrl(period, parsedParam) {
  if (parsedParam.mode === 'shortcut') {
    return (
      'shortcuts://run-shortcut?name=' +
      encodeURIComponent(parsedParam.shortcutName || CONFIG.shortcutName)
    );
  }
  if (parsedParam.mode === 'pwa') {
    return (
      CONFIG.pwaBaseUrl +
      '/dashboard?tab=fixed&action=new-fixed&period=' +
      encodeURIComponent(period || '')
    );
  }
  return buildRunUrl({ action: 'add', period });
}

function buildSetupWidget(message) {
  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.locations = [0, 1];
  grad.colors = [COLORS.bgTop, COLORS.bgBottom];
  w.backgroundGradient = grad;
  w.setPadding(14, 16, 14, 16);
  w.url = buildRunUrl({ action: 'setup' });

  const title = w.addText('FinanzApp · Gastos Fijos');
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
  const fixed = summary.fixed;
  const masked = Boolean(summary.privacy_mask);
  const statusColor = getFixedStatusColor(fixed);
  const addUrl = buildAddActionUrl(fixed.period, opts);
  const pwaUrl =
    CONFIG.pwaBaseUrl + '/dashboard?tab=fixed&period=' + encodeURIComponent(fixed.period);

  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.locations = [0, 1];
  grad.colors = [COLORS.bgTop, COLORS.bgBottom];
  w.backgroundGradient = grad;
  w.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);
  w.url = addUrl;

  if (family === 'small') {
    w.setPadding(12, 13, 12, 13);

    const top = w.addStack();
    top.centerAlignContent();
    const sym = SFSymbol.named('checkmark.circle.fill');
    if (sym) {
      const icon = top.addImage(sym.image);
      icon.imageSize = new Size(12, 12);
      icon.tintColor = statusColor;
      top.addSpacer(5);
    }
    const ey = top.addText('FIJOS · ' + (fixed.period_short || '').toUpperCase());
    ey.font = Font.semiboldSystemFont(9);
    ey.textColor = COLORS.textSecondary;
    ey.lineLimit = 1;

    w.addSpacer(8);
    const lbl = w.addText('Pendiente');
    lbl.font = Font.regularSystemFont(10);
    lbl.textColor = COLORS.textMuted;

    const kpi = w.addText(masked ? '$•••••' : formatCLP(fixed.pending_amount));
    kpi.font = Font.boldSystemFont(20);
    kpi.textColor = COLORS.textPrimary;
    kpi.minimumScaleFactor = 0.65;
    kpi.lineLimit = 1;

    w.addSpacer(6);
    const barImg = w.addImage(drawProgressBar(fixed.paid_percent, 126, 6, statusColor));
    barImg.imageSize = new Size(126, 6);

    w.addSpacer(6);
    const prog = w.addText(
      fixed.paid_count + '/' + fixed.total_count + ' pagados (' + fixed.paid_percent + '%)'
    );
    prog.font = Font.semiboldSystemFont(10.5);
    prog.textColor = statusColor;
    prog.lineLimit = 1;

    w.addSpacer();
    const hint = w.addText('+ Gasto fijo');
    hint.font = Font.boldSystemFont(10.5);
    hint.textColor = COLORS.accent;
    return w;
  }

  // Medium (4x2) y Large (4x4)
  w.setPadding(14, 16, 14, 16);

  const header = w.addStack();
  header.layoutHorizontally();
  header.centerAlignContent();

  const titleWrap = header.addStack();
  titleWrap.layoutHorizontally();
  titleWrap.centerAlignContent();
  titleWrap.url = pwaUrl;

  const sym = SFSymbol.named(fixed.is_all_paid ? 'checkmark.seal.fill' : 'checklist');
  if (sym) {
    const icon = titleWrap.addImage(sym.image);
    icon.imageSize = new Size(13, 13);
    icon.tintColor = statusColor;
    titleWrap.addSpacer(6);
  }
  const ey = titleWrap.addText(
    'FIJOS · ' + (fixed.period_label || fixed.period).toUpperCase()
  );
  ey.font = Font.semiboldSystemFont(9.5);
  ey.textColor = COLORS.textSecondary;
  ey.lineLimit = 1;

  header.addSpacer();

  const addBtn = header.addStack();
  addBtn.layoutHorizontally();
  addBtn.centerAlignContent();
  addBtn.backgroundColor = COLORS.btnBg;
  addBtn.cornerRadius = 13;
  addBtn.setPadding(6, 11, 6, 11);
  addBtn.url = addUrl;

  const plusSym = SFSymbol.named('plus');
  if (plusSym) {
    const pIcon = addBtn.addImage(plusSym.image);
    pIcon.imageSize = new Size(11, 11);
    pIcon.tintColor = COLORS.btnText;
    addBtn.addSpacer(4);
  }
  const addTxt = addBtn.addText('Gasto fijo');
  addTxt.font = Font.boldSystemFont(11);
  addTxt.textColor = COLORS.btnText;

  w.addSpacer(8);

  const midRow = w.addStack();
  midRow.layoutHorizontally();
  midRow.bottomAlignContent();

  const kpiCol = midRow.addStack();
  kpiCol.layoutVertically();
  const subLbl = kpiCol.addText(
    fixed.is_all_paid ? 'Checklist completado' : 'Pendiente por pagar'
  );
  subLbl.font = Font.regularSystemFont(10);
  subLbl.textColor = COLORS.textMuted;

  const kpi = kpiCol.addText(
    masked
      ? '$•••••'
      : fixed.is_all_paid
      ? 'Todo al día'
      : formatCLP(fixed.pending_amount)
  );
  kpi.font = Font.boldSystemFont(24);
  kpi.textColor = fixed.is_all_paid ? COLORS.success : COLORS.textPrimary;
  kpi.minimumScaleFactor = 0.65;
  kpi.lineLimit = 1;

  midRow.addSpacer();

  const badgeCol = midRow.addStack();
  badgeCol.layoutVertically();
  const badgePill = badgeCol.addStack();
  badgePill.backgroundColor = COLORS.surface;
  badgePill.cornerRadius = 10;
  badgePill.setPadding(5, 9, 5, 9);
  badgePill.url = buildRunUrl({ action: 'toggle_menu', period: fixed.period });

  const badgeTxt = badgePill.addText(
    fixed.paid_count + '/' + fixed.total_count + ' · ' + fixed.paid_percent + '%'
  );
  badgeTxt.font = Font.boldSystemFont(11.5);
  badgeTxt.textColor = statusColor;

  w.addSpacer(8);

  const barWidth = 296;
  const barImg = w.addImage(drawProgressBar(fixed.paid_percent, barWidth, 6, statusColor));
  barImg.imageSize = new Size(barWidth, 6);

  w.addSpacer(9);

  const grid = w.addStack();
  grid.layoutHorizontally();

  function addMetricCol(label, valStr, color) {
    const col = grid.addStack();
    col.layoutVertically();
    const l = col.addText(label);
    l.font = Font.regularSystemFont(9.5);
    l.textColor = COLORS.textMuted;
    const v = col.addText(valStr);
    v.font = Font.boldSystemFont(12);
    v.textColor = color || COLORS.textPrimary;
    v.minimumScaleFactor = 0.75;
    v.lineLimit = 1;
  }

  addMetricCol('Ingresos', masked ? '$•••' : formatCLP(fixed.total_income), COLORS.textPrimary);
  grid.addSpacer();
  addMetricCol(
    'Compromisos',
    masked ? '$•••' : formatCLP(fixed.total_commitments),
    COLORS.textPrimary
  );
  grid.addSpacer();
  addMetricCol(
    'Remanente libre',
    masked ? '$•••' : formatCLP(fixed.monthly_surplus),
    fixed.monthly_surplus >= 0 ? COLORS.success : COLORS.danger
  );

  if (family === 'large') {
    w.addSpacer(12);

    const listHeader = w.addStack();
    listHeader.layoutHorizontally();
    listHeader.centerAlignContent();
    const lhText = listHeader.addText('PENDIENTES DEL CHECKLIST (TOCA PARA PAGAR)');
    lhText.font = Font.semiboldSystemFont(9.5);
    lhText.textColor = COLORS.textMuted;
    listHeader.addSpacer();
    if (isOffline) {
      const off = listHeader.addText('Caché');
      off.font = Font.regularSystemFont(9.5);
      off.textColor = COLORS.textMuted;
    }

    w.addSpacer(6);

    const pending = (fixed.pending_items || []).slice(0, 4);
    if (pending.length === 0) {
      const doneBox = w.addStack();
      doneBox.backgroundColor = COLORS.surface;
      doneBox.cornerRadius = 10;
      doneBox.setPadding(10, 12, 10, 12);
      const doneTxt = doneBox.addText(
        '¡Excelente! Todos los compromisos de ' + fixed.period_label + ' están pagados.'
      );
      doneTxt.font = Font.mediumSystemFont(11.5);
      doneTxt.textColor = COLORS.success;
    } else {
      pending.forEach((item) => {
        const row = w.addStack();
        row.layoutHorizontally();
        row.centerAlignContent();
        row.backgroundColor = COLORS.surface;
        row.cornerRadius = 10;
        row.setPadding(8, 10, 8, 10);
        row.url = buildRunUrl({
          action: 'toggle',
          period: fixed.period,
          targetType: item.target_type,
          targetId: item.target_id,
          title: item.title,
        });

        const iconName = item.target_type === 'credit_card' ? 'creditcard.fill' : 'circle';
        const rowSym = SFSymbol.named(iconName);
        if (rowSym) {
          const ic = row.addImage(rowSym.image);
          ic.imageSize = new Size(12, 12);
          ic.tintColor = item.is_urgent ? COLORS.danger : COLORS.textSecondary;
          row.addSpacer(7);
        }

        const nameTxt = row.addText(item.title);
        nameTxt.font = Font.semiboldSystemFont(11.5);
        nameTxt.textColor = COLORS.textPrimary;
        nameTxt.lineLimit = 1;

        row.addSpacer();

        const amtTxt = row.addText(masked ? '$••••' : formatCLP(item.amount));
        amtTxt.font = Font.boldSystemFont(11.5);
        amtTxt.textColor = item.is_urgent ? COLORS.danger : COLORS.textPrimary;
        w.addSpacer(5);
      });
    }
  }

  return w;
}

async function runInteractiveToggleMenu(token, summary, parsedParam) {
  const items = summary && summary.fixed ? summary.fixed.checklist_items || [] : [];
  if (items.length === 0) {
    const empty = new Alert();
    empty.title = 'Checklist vacío';
    empty.message = 'No hay compromisos fijos activos en ' + summary.fixed.period_label + '.';
    empty.addAction('Entendido');
    await empty.presentAlert();
    return;
  }

  const sheet = new Alert();
  sheet.title = 'Checklist · ' + summary.fixed.period_label;
  sheet.message = 'Toca un compromiso para alternar entre Pagado y Pendiente.';
  items.forEach((item) => {
    const mark = item.is_paid ? '[PAGADO] ' : '[PEND.] ';
    sheet.addAction(mark + item.title + ' · ' + formatCLP(item.amount));
  });
  sheet.addCancelAction('Cerrar');

  const idx = await sheet.presentSheet();
  if (idx === -1 || !items[idx]) return;

  const chosen = items[idx];
  const res = await postTogglePayment(token, {
    target_type: chosen.target_type,
    target_id: chosen.target_id,
    period: summary.fixed.period,
    is_paid: !chosen.is_paid,
  });

  try {
    const fresh = await fetchSummary(token, summary.fixed.period);
    Script.setWidget(buildWidget(fresh, false, null, parsedParam));
  } catch (e) {}

  const done = new Alert();
  done.title = res.notification_title || 'Checklist actualizado';
  done.message = res.notification_body || 'Estado actualizado.';
  done.addAction('Listo');
  await done.presentAlert();
}

async function openFixedOptionsMenu(token, summary, isOffline, parsedParam) {
  const menu = new Alert();
  menu.title = 'Opciones · Fijos (' + summary.fixed.period_label + ')';
  menu.addAction('Marcar / Desmarcar Checklist');
  menu.addAction('Abrir FinanzApp (PWA)');
  menu.addAction('Vista Previa Mediana (4×2)');
  menu.addAction('Vista Previa Grande (4×4)');
  menu.addAction('Cambiar Widget Token');
  menu.addCancelAction('Cerrar');

  const pick = await menu.presentSheet();
  if (pick === 0) {
    await runInteractiveToggleMenu(token, summary, parsedParam);
  } else if (pick === 1) {
    Safari.open(CONFIG.pwaBaseUrl + '/dashboard?tab=fixed&action=new-fixed');
  } else if (pick === 2) {
    const w = buildWidget(summary, isOffline, 'medium', parsedParam);
    await w.presentMedium();
  } else if (pick === 3) {
    const w = buildWidget(summary, isOffline, 'large', parsedParam);
    await w.presentLarge();
  } else if (pick === 4) {
    await promptForToken();
  }
}

async function runQuickAddFixed(token, summary, isOffline, parsedParam, targetPeriod) {
  const fixed = summary && summary.fixed ? summary.fixed : null;
  const availableAccounts =
    fixed && fixed.available_accounts ? fixed.available_accounts : [];

  const form = new Alert();
  form.title = 'Nuevo Gasto Fijo (' + (fixed ? fixed.period_short : targetPeriod) + ')';
  form.message = fixed
    ? fixed.paid_count +
      '/' +
      fixed.total_count +
      ' pagados · Pendiente ' +
      formatCLP(fixed.pending_amount)
    : 'Ingresa monto mensual y título del compromiso';

  const amountField = form.addTextField('Monto mensual CLP (ej. 35000)', '');
  if (amountField && typeof amountField.setNumberPadKeyboard === 'function') {
    amountField.setNumberPadKeyboard();
  }
  form.addTextField('Título (ej. Arriendo, Internet, Seguro)', '');

  form.addAction('Guardar (Permanente)');
  form.addAction('Elegir categoría / cuenta / plazo...');
  form.addAction('Marcar Checklist / Opciones');
  form.addCancelAction('Cancelar');

  const formRes = await form.presentAlert();
  if (formRes === -1) return null;
  if (formRes === 2) {
    await openFixedOptionsMenu(token, summary, isOffline, parsedParam);
    return null;
  }

  const amountRaw = (form.textFieldValue(0) || '').trim();
  const title = (form.textFieldValue(1) || '').trim();
  if (!title || !amountRaw) {
    const err = new Alert();
    err.title = 'Datos incompletos';
    err.message = 'Debes ingresar monto mensual y título del compromiso.';
    err.addAction('Entendido');
    await err.presentAlert();
    return null;
  }

  let category = 'fijo';
  let accountId = fixed ? fixed.default_fixed_account_id : null;
  let monthsCount = null;

  if (formRes === 1) {
    const catSheet = new Alert();
    catSheet.title = 'Categoría del gasto fijo';
    FIXED_CATEGORIES.forEach((c) => catSheet.addAction(c.label));
    catSheet.addCancelAction('Fijo General');
    const catIdx = await catSheet.presentSheet();
    if (catIdx >= 0 && FIXED_CATEGORIES[catIdx]) {
      category = FIXED_CATEGORIES[catIdx].id;
    }

    if (availableAccounts.length > 0) {
      const accSheet = new Alert();
      accSheet.title = 'Cuenta o tarjeta asociada';
      availableAccounts.forEach((acc) => {
        const typeTag = acc.type === 'credit_card' ? ' · Tarjeta' : '';
        accSheet.addAction(acc.name + typeTag);
      });
      accSheet.addCancelAction('Usar cuenta por defecto');
      const accIdx = await accSheet.presentSheet();
      if (accIdx >= 0 && availableAccounts[accIdx]) {
        accountId = availableAccounts[accIdx].id;
      }
    }

    const valSheet = new Alert();
    valSheet.title = 'Vigencia del compromiso';
    VALIDITY_PRESETS.forEach((p) => valSheet.addAction(p.label));
    valSheet.addCancelAction('Permanente');
    const valIdx = await valSheet.presentSheet();
    if (valIdx >= 0 && VALIDITY_PRESETS[valIdx]) {
      monthsCount = VALIDITY_PRESETS[valIdx].months;
    }
  }

  const res = await postFixedExpense(token, {
    title,
    amount: amountRaw,
    category,
    account_id: accountId,
    start_date: targetPeriod || (fixed ? fixed.period : undefined),
    months_count: monthsCount,
  });

  try {
    const fresh = await fetchSummary(token, targetPeriod || (fixed ? fixed.period : ''));
    Script.setWidget(buildWidget(fresh, false, null, parsedParam));
  } catch (e) {}

  const ok = new Alert();
  ok.title = res.notification_title || 'Gasto fijo agregado';
  ok.message = res.notification_body || 'Checklist mensual actualizado.';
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

  if (action === 'setup') {
    await promptForToken();
  } else if (action === 'toggle' && query.targetType && query.targetId) {
    const confirm = new Alert();
    confirm.title = 'Marcar como Pagado';
    confirm.message =
      '¿Marcar "' +
      (query.title || 'compromiso') +
      '" como pagado en ' +
      summary.fixed.period_label +
      '?';
    confirm.addAction('Sí, marcar Pagado');
    confirm.addCancelAction('Cancelar');
    const cRes = await confirm.presentAlert();
    if (cRes === 0) {
      const res = await postTogglePayment(token, {
        target_type: query.targetType,
        target_id: query.targetId,
        period: summary.fixed.period,
        is_paid: true,
      });
      try {
        const fresh = await fetchSummary(token, effectivePeriod);
        Script.setWidget(buildWidget(fresh, false, null, parsedParam));
      } catch (e) {}
      const ok = new Alert();
      ok.title = res.notification_title || 'Checklist actualizado';
      ok.message = res.notification_body || 'Pago registrado.';
      ok.addAction('Listo');
      await ok.presentAlert();
    }
  } else if (action === 'toggle_menu') {
    await runInteractiveToggleMenu(token, summary, parsedParam);
  } else {
    if (parsedParam.mode === 'pwa' && action !== 'add') {
      Safari.open(CONFIG.pwaBaseUrl + '/dashboard?tab=fixed&action=new-fixed');
    } else if (parsedParam.mode === 'shortcut' && action !== 'add') {
      Safari.open(
        'shortcuts://run-shortcut?name=' +
          encodeURIComponent(parsedParam.shortcutName || CONFIG.shortcutName)
      );
    } else {
      await runQuickAddFixed(token, summary, isOffline, parsedParam, summary.fixed.period);
    }
  }

  Script.complete();
}

await main();
