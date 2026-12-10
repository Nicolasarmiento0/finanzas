import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  PieChart,
  TrendingUp,
} from 'lucide-react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  AmbientHeroCard,
  FintechCheckIcon,
  FintechExportIcon,
  FintechGoalsIcon,
  FintechWalletIcon,
} from '@/components/ui/AmbientHeroCard';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import {
  Account,
  RecurringItem,
  VariableExpense,
} from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import {
  exportForecastReportToCsv,
  exportMonthlyReportToCsv,
} from '@/lib/exportCsv';
import {
  formatPeriodFull,
  getCategoryColor,
  getCategoryLabel,
  getCurrentPeriod,
  getEffectiveRecurringMonthlyAmount,
  isItemActiveInMonth,
  shiftPeriod,
} from '@/lib/finance';
import { AppTheme } from '@/theme/tokens';

interface ExecutiveSummarySectionProps {
  period: string;
  onChangePeriod: (newPeriod: string) => void;
  accounts: Account[];
  recurringItems: RecurringItem[];
  paidItemIdsInPeriod: Set<string>;
  variableExpenses?: VariableExpense[];
  onNavigateTab: (tab: 'wallet' | 'fixed' | 'cards' | 'savings') => void;
}

export function ExecutiveSummarySection({
  period,
  onChangePeriod,
  accounts,
  recurringItems,
  paidItemIdsInPeriod,
  variableExpenses,
  onNavigateTab,
}: ExecutiveSummarySectionProps) {
  const { isMobile } = useResponsive();
  usePrivacy();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportingMonth, setExportingMonth] = useState(false);
  const [exportingForecast, setExportingForecast] = useState(false);
  const [forecastExportMonths, setForecastExportMonths] = useState<number>(12);

  const activeItems = useMemo(
    () => recurringItems.filter((item) => isItemActiveInMonth(item, period)),
    [recurringItems, period]
  );

  const activeIncomes = useMemo(
    () => activeItems.filter((item) => item.type === 'income'),
    [activeItems]
  );
  const activeExpenses = useMemo(
    () => activeItems.filter((item) => item.type === 'expense'),
    [activeItems]
  );

  const creditCardIdSet = useMemo(
    () => new Set(accounts.filter((a) => a.type === 'credit_card').map((a) => a.id)),
    [accounts]
  );

  const monthlyIncome = useMemo(
    () => activeIncomes.reduce((sum, i) => sum + i.amount, 0),
    [activeIncomes]
  );
  const monthlyExpense = useMemo(
    () =>
      activeExpenses.reduce(
        (sum, e) =>
          sum +
          getEffectiveRecurringMonthlyAmount(e, {
            isCreditCard: Boolean(e.account_id && creditCardIdSet.has(e.account_id)),
          }),
        0
      ),
    [activeExpenses, creditCardIdSet]
  );
  const monthlyFreeCash = monthlyIncome - monthlyExpense;
  const expenseRatioPercent =
    monthlyIncome > 0
      ? Math.min(100, Math.round((monthlyExpense / monthlyIncome) * 100))
      : 0;
  const savingsCapacityPercent =
    monthlyIncome > 0 && monthlyFreeCash > 0
      ? Math.round((monthlyFreeCash / monthlyIncome) * 100)
      : 0;

  const paidExpensesCount = useMemo(
    () => activeExpenses.filter((e) => paidItemIdsInPeriod.has(e.id)).length,
    [activeExpenses, paidItemIdsInPeriod]
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; amount: number; count: number; items: string[] }
    >();

    for (const exp of activeExpenses) {
      const rawKey = (exp.category || 'general').trim().toLowerCase();
      const current = map.get(rawKey) ?? {
        key: rawKey,
        label: getCategoryLabel(rawKey),
        amount: 0,
        count: 0,
        items: [],
      };
      current.amount += getEffectiveRecurringMonthlyAmount(exp, {
        isCreditCard: Boolean(exp.account_id && creditCardIdSet.has(exp.account_id)),
      });
      current.count += 1;
      current.items.push(exp.title);
      map.set(rawKey, current);
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    return sorted.map((cat, idx) => ({
      ...cat,
      percent:
        monthlyExpense > 0
          ? Number(((cat.amount / monthlyExpense) * 100).toFixed(1))
          : 0,
      color: getCategoryColor(cat.key, idx),
    }));
  }, [activeExpenses, monthlyExpense, creditCardIdSet]);

  const handleExportMonth = async () => {
    setExportingMonth(true);
    setExportStatus(null);
    try {
      const filename = await exportMonthlyReportToCsv({
        period,
        accounts,
        recurringItems,
        paidItemIdsInPeriod,
        variableExpenses,
      });
      setExportStatus(`Reporte mensual exportado: ${filename}`);
    } finally {
      setExportingMonth(false);
    }
  };

  const handleExportForecast = async () => {
    setExportingForecast(true);
    setExportStatus(null);
    try {
      const filename = await exportForecastReportToCsv({
        period,
        monthsAhead: forecastExportMonths,
        accounts,
        recurringItems,
      });
      setExportStatus(`Pronóstico a ${forecastExportMonths} meses exportado: ${filename}`);
    } finally {
      setExportingForecast(false);
    }
  };

  return (
    <View style={styles.container}>
      <AmbientHeroCard
        capsuleLabel={`Operativa · ${formatPeriodFull(period)}`}
        capsuleIcon={
          <PieChart
            size={12}
            color={theme.colors.textPrimary}
            strokeWidth={theme.icons.strokeWidth}
          />
        }
        onPressCapsule={() => onChangePeriod(getCurrentPeriod())}
        onPrevPeriod={() => onChangePeriod(shiftPeriod(period, -1))}
        onNextPeriod={() => onChangePeriod(shiftPeriod(period, 1))}
        flameCount={`${paidExpensesCount}/${activeExpenses.length}`}
        flameAlert={paidExpensesCount < activeExpenses.length}
        onPressFlame={() => onNavigateTab('fixed')}
        ringPercent={savingsCapacityPercent}
        ringAlert={monthlyFreeCash < 0}
        eyebrowLabel="Flujo de caja libre estimado"
        badgeText={`${savingsCapacityPercent}% disponible`}
        badgeArrow={monthlyFreeCash >= 0 ? '↑' : '↓'}
        badgeNegative={monthlyFreeCash < 0}
        heroValue={formatCLP(monthlyFreeCash)}
        subtitle={`Ingresos fijos ${formatCLP(monthlyIncome)} · Gastos fijos ${formatCLP(monthlyExpense)}`}
        actions={[
          {
            id: 'fixed',
            label: 'Checklist',
            icon: <FintechCheckIcon />,
            onPress: () => onNavigateTab('fixed'),
          },
          {
            id: 'wallet',
            label: 'Billetera',
            icon: <FintechWalletIcon />,
            onPress: () => onNavigateTab('wallet'),
          },
          {
            id: 'savings',
            label: 'Metas',
            icon: <FintechGoalsIcon />,
            onPress: () => onNavigateTab('savings'),
          },
          {
            id: 'export',
            label: exportingMonth ? 'CSV...' : 'Reporte',
            icon: <FintechExportIcon />,
            onPress: handleExportMonth,
            disabled: exportingMonth,
          },
        ]}
      />

      <View style={[styles.bentoPairRow, isMobile && styles.bentoPairColMobile]}>
        <View style={styles.bentoLeftWidget}>
          <View style={styles.bentoWidgetTopRow}>
            <Text style={styles.bentoWidgetTitle}>Ingresos Fijos</Text>
            <ArrowUpRight
              size={18}
              color={theme.colors.success}
              strokeWidth={theme.icons.strokeWidth}
            />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.bentoWidgetBigValue}
          >
            {formatCLP(monthlyIncome)}
          </Text>
          <View style={styles.bentoTrendBlock}>
            <Text style={[styles.bentoTrendBadgeText, styles.bentoTrendGood]}>
              ↑ {activeIncomes.length} fuente(s) activas
            </Text>
            <Text style={styles.bentoTrendSubtext}>
              Período {formatPeriodFull(period)}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => onNavigateTab('fixed')}
          style={({ pressed }) => [
            styles.bentoRightWidget,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.bentoWidgetTopRow}>
            <Text style={styles.bentoWidgetTitle}>Gastos Comprometidos</Text>
            <ArrowDownRight
              size={18}
              color={theme.colors.textSecondary}
              strokeWidth={theme.icons.strokeWidth}
            />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.bentoWidgetBigValue}
          >
            -{formatCLP(monthlyExpense)}
          </Text>
          <View style={styles.bentoTrendBlock}>
            <Text
              style={[
                styles.bentoTrendBadgeText,
                expenseRatioPercent > 75
                  ? styles.bentoTrendWarn
                  : styles.bentoTrendGood,
              ]}
            >
              {expenseRatioPercent}% del ingreso · Ver checklist →
            </Text>
            <Text style={styles.bentoTrendSubtext}>
              {paidExpensesCount} de {activeExpenses.length} pagados este mes
            </Text>
          </View>
        </Pressable>
      </View>

      <GlassCard>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWrap}>
            <Text style={styles.sectionEyebrow}>RATIO DE COMPROMISO ({period})</Text>
            <Text style={styles.sectionTitle}>Capacidad Libre vs. Gastos Fijos</Text>
          </View>
          <Pressable
            onPress={() => onNavigateTab('fixed')}
            style={styles.linkPillBtn}
          >
            <Text style={styles.linkPillBtnText}>Ir a Checklist Fijos</Text>
          </Pressable>
        </View>

        <View style={styles.ratioBarSection}>
          <View style={styles.ratioBarLabels}>
            <Text style={styles.ratioBarLabelText}>
              Comprometido en Gastos Fijos: {expenseRatioPercent}%
            </Text>
            <Text style={styles.ratioBarLabelText}>
              Disponible Libre: {Math.max(0, 100 - expenseRatioPercent)}%
            </Text>
          </View>
          <View style={styles.ratioTrack}>
            <View
              style={[
                styles.ratioFillExpense,
                {
                  width: `${Math.min(100, expenseRatioPercent)}%`,
                  backgroundColor:
                    expenseRatioPercent > 80
                      ? theme.colors.danger
                      : theme.colors.accent,
                },
              ]}
            />
          </View>
        </View>
      </GlassCard>

      <GlassCard>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWrap}>
            <Text style={styles.sectionEyebrow}>ANÁLISIS DE COMPOSICIÓN</Text>
            <Text style={styles.sectionTitle}>
              Distribución de Gastos por Categoría
            </Text>
          </View>
          <View style={styles.totalExpenseBadge}>
            <PieChart
              size={14}
              color={theme.colors.textSecondary}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.totalExpenseBadgeText}>
              Total: {formatCLP(monthlyExpense)}
            </Text>
          </View>
        </View>

        {categoryBreakdown.length === 0 ? (
          <View style={styles.emptyCategoryBox}>
            <Text style={styles.emptyCategoryText}>
              No hay gastos fijos activos registrados para {formatPeriodFull(period)}.
            </Text>
          </View>
        ) : (
          <View style={styles.categorySectionBody}>
            <View style={styles.stackedCategoryBar}>
              {categoryBreakdown.map((cat) => (
                <View
                  key={cat.key}
                  style={[
                    styles.stackedCategorySegment,
                    {
                      flex: Math.max(cat.percent, 2),
                      backgroundColor: cat.color,
                    },
                  ]}
                />
              ))}
            </View>

            <View style={styles.categoryList}>
              {categoryBreakdown.map((cat) => (
                <View
                  key={cat.key}
                  style={[
                    styles.categoryItemCard,
                    { borderColor: `${cat.color}33` },
                  ]}
                >
                  <View style={styles.categoryItemHeader}>
                    <View style={styles.categoryNameRow}>
                      <View
                        style={[
                          styles.categoryDot,
                          { backgroundColor: cat.color },
                        ]}
                      />
                      <View style={styles.categoryTitleCol}>
                        <Text style={styles.categoryNameText}>{cat.label}</Text>
                        <Text style={styles.categoryItemsPreview} numberOfLines={1}>
                          {cat.count} ítem(s): {cat.items.join(', ')}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.categoryNumbersCol}>
                      <Text style={styles.categoryAmountText}>
                        {formatCLP(cat.amount)}
                      </Text>
                      <View
                        style={[
                          styles.categoryPercentPill,
                          {
                            backgroundColor: `${cat.color}1C`,
                            borderColor: `${cat.color}48`,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.categoryPercentText,
                            { color: cat.color },
                          ]}
                        >
                          {cat.percent}%
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.categoryProgressTrack}>
                    <View
                      style={[
                        styles.categoryProgressFill,
                        {
                          width: `${Math.max(cat.percent, 2)}%`,
                          backgroundColor: cat.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </GlassCard>

      <GlassCard>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWrap}>
            <Text style={styles.sectionEyebrow}>REPORTERÍA Y RESPALDO DE DATOS</Text>
            <Text style={styles.sectionTitle}>Exportar a Excel / CSV</Text>
          </View>
          <View style={styles.csvFormatBadge}>
            <FileSpreadsheet
              size={14}
              color={theme.colors.success}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.csvFormatBadgeText}>UTF-8 Excel (.CSV)</Text>
          </View>
        </View>

        <Text style={styles.exportDescription}>
          Descarga tus hojas de control listas para abrir en Microsoft Excel, Google Sheets o Numbers con columnas separadas y formato en Pesos Chilenos (CLP).
        </Text>

        <View style={[styles.exportCardsGrid, isMobile && styles.exportCardsGridMobile]}>
          <View style={[styles.exportOptionCard, isMobile && styles.exportOptionCardMobile]}>
            <View style={styles.exportOptionHeader}>
              <Download
                size={18}
                color={theme.colors.textPrimary}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.exportOptionTitle}>
                Reporte Mensual ({formatPeriodFull(period)})
              </Text>
            </View>
            <Text style={styles.exportOptionDesc}>
              Incluye Patrimonio Neto, listado de cuentas, distribución por categoría y estado de pago (Pagado / Pendiente) de cada ítem y sub-ítem del mes.
            </Text>
            <TeslaButton
              title="Exportar Mes a Excel / CSV"
              onPress={handleExportMonth}
              loading={exportingMonth}
            />
          </View>

          <View style={[styles.exportOptionCard, isMobile && styles.exportOptionCardMobile]}>
            <View style={styles.exportOptionHeader}>
              <TrendingUp
                size={18}
                color={theme.colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.exportOptionTitle}>
                Pronóstico de Ahorro e Interés Compuesto
              </Text>
            </View>
            <Text style={styles.exportOptionDesc}>
              Exporta la proyección mes a mes de tus cuentas de ahorro considerando aportes fijos, superávit por término de créditos e interés compuesto.
            </Text>

            <View style={styles.horizonChipsRow}>
              {[12, 24, 36, 60].map((m) => {
                const active = forecastExportMonths === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setForecastExportMonths(m)}
                    style={[
                      styles.horizonChip,
                      active && styles.horizonChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.horizonChipText,
                        active && styles.horizonChipTextActive,
                      ]}
                    >
                      {m} Meses
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TeslaButton
              title={`Exportar Pronóstico (${forecastExportMonths}m) a CSV`}
              variant="secondary"
              onPress={handleExportForecast}
              loading={exportingForecast}
            />
          </View>
        </View>

        {exportStatus ? (
          <View style={styles.exportSuccessBanner}>
            <Text style={styles.exportSuccessText}>{exportStatus}</Text>
          </View>
        ) : null}
      </GlassCard>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    width: '100%' as const,
    alignSelf: 'stretch' as const,
    gap: theme.spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.md,
    marginBottom: 18,
  },
  sectionTitleWrap: {
    gap: theme.spacing.xs,
    flexShrink: 1,
    minWidth: 0,
  },
  sectionEyebrow: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    ...theme.typography.screenTitle,
  },
  linkPillBtn: {
    flexShrink: 0,
    maxWidth: '100%' as const,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  linkPillBtnText: {
    color: theme.colors.accentLink,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  ratioBarSection: {
    gap: theme.spacing.sm,
  },
  ratioBarLabels: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  ratioBarLabelText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodyMedium,
    ...theme.typography.tabular,
  },
  ratioTrack: {
    height: 10,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceTonal,
    overflow: 'hidden' as const,
  },
  ratioFillExpense: {
    height: '100%' as const,
    borderRadius: theme.radius.pill,
  },
  totalExpenseBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    flexShrink: 0,
    maxWidth: '100%' as const,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  totalExpenseBadgeText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  emptyCategoryBox: {
    paddingVertical: theme.spacing.xl,
    alignItems: 'center' as const,
  },
  emptyCategoryText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.body,
  },
  categorySectionBody: {
    gap: 18,
  },
  stackedCategoryBar: {
    flexDirection: 'row' as const,
    height: 14,
    borderRadius: theme.radius.pill,
    overflow: 'hidden' as const,
    gap: 2,
    backgroundColor: theme.colors.surfaceTonal,
  },
  stackedCategorySegment: {
    height: '100%' as const,
  },
  categoryList: {
    gap: theme.spacing.md,
  },
  categoryItemCard: {
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.sm,
  },
  categoryItemHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
  },
  categoryNameRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  categoryDot: {
    width: 10,
    height: 10,
    flexShrink: 0,
    borderRadius: 999,
  },
  categoryTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  categoryNameText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.bodyBold,
    flexShrink: 1,
  },
  categoryItemsPreview: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.caption,
    flexShrink: 1,
  },
  categoryNumbersCol: {
    alignItems: 'flex-end' as const,
    flexShrink: 0,
    gap: 4,
  },
  categoryAmountText: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.kpi,
  },
  categoryPercentPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  categoryPercentText: {
    fontSize: 11,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  categoryProgressTrack: {
    height: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    overflow: 'hidden' as const,
  },
  categoryProgressFill: {
    height: '100%' as const,
    borderRadius: theme.radius.pill,
  },
  csvFormatBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    flexShrink: 0,
    maxWidth: '100%' as const,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  csvFormatBadgeText: {
    color: theme.colors.success,
    fontSize: 11,
    ...theme.typography.bodyBold,
  },
  exportDescription: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    ...theme.typography.body,
    marginBottom: theme.spacing.base,
  },
  exportCardsGrid: {
    flexDirection: 'row' as const,
    gap: 14,
  },
  exportCardsGridMobile: {
    flexDirection: 'column' as const,
  },
  exportOptionCard: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.md,
    justifyContent: 'space-between' as const,
  },
  exportOptionCardMobile: {
    flex: 0,
    width: '100%' as const,
    minHeight: 'auto' as const,
    justifyContent: 'flex-start' as const,
    gap: 14,
  },
  exportOptionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  exportOptionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.cardTitle,
    flexShrink: 1,
  },
  exportOptionDesc: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    ...theme.typography.body,
  },
  horizonChipsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  horizonChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  horizonChipActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  horizonChipText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  horizonChipTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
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
    opacity: 0.82,
  },
  exportSuccessBanner: {
    marginTop: 14,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  exportSuccessText: {
    color: theme.colors.success,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    textAlign: 'center' as const,
  },
});
