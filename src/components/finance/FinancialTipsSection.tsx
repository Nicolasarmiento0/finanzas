import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  CreditCard,
  Info,
  Lightbulb,
  PiggyBank,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  AmbientHeroCard,
  FintechAddIcon,
  FintechAnalyticsIcon,
} from '@/components/ui/AmbientHeroCard';
import { GlassInput } from '@/components/ui/GlassInput';
import { PrivacyToggleButton } from '@/components/ui/PrivacyToggleButton';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { Account, RecurringItem, VariableExpense } from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import { formatPeriodFull, getCurrentPeriod, shiftPeriod } from '@/lib/finance';
import {
  FinancialIntelligenceReport,
  generateFinancialIntelligence,
  InsightCategory,
} from '@/lib/intelligence';
import { getStoredItem, saveStoredItem } from '@/lib/storage';
import { AppTheme } from '@/theme/tokens';

export type TipCategory =
  | 'all'
  | 'ahorro'
  | 'tarjetas'
  | 'presupuesto'
  | 'emergencia'
  | 'habitos';

export interface FinancialTip {
  id: string;
  category: Exclude<TipCategory, 'all'>;
  title: string;
  impact: string;
  description: string;
  actionStep: string;
  isCustom?: boolean;
}

const CUSTOM_TIPS_STORAGE_KEY = 'finanzapp_custom_tips_v1';
const APPLIED_TIPS_STORAGE_KEY = 'finanzapp_applied_tips_v1';

const BUILTIN_TIPS: FinancialTip[] = [
  {
    id: 'tip-1',
    category: 'ahorro',
    title: 'Págate a ti mismo primero el día de pago',
    impact: 'Alto Impacto',
    description:
      'No ahorres lo que sobra a fin de mes. Transfiere tu aporte fijo o porcentaje de superávit apenas recibas tu sueldo hacia una cuenta separada de tu cuenta corriente diaria.',
    actionStep:
      'Configura una transferencia automática el día 1 de cada mes hacia tu cuenta de ahorro rentable.',
  },
  {
    id: 'tip-2',
    category: 'ahorro',
    title: 'Separa el Fondo de Liquidez (0%) del Ahorro Rentable (4%+)',
    impact: 'Estrategia Dual',
    description:
      'El dinero para metas de muy corto plazo o gastos inmediatos puede estar a la vista, pero todo capital que no usarás en más de 30 días debería estar generando interés compuesto mensual.',
    actionStep:
      'Compara en la pestaña Ahorro cuánto interés dejas de ganar por mantener saldos altos al 0% anual.',
  },
  {
    id: 'tip-3',
    category: 'tarjetas',
    title: 'Regla del 30% de Utilización de Cupo en Tarjetas',
    impact: 'Salud Crediticia',
    description:
      'Utilizar más del 30% del cupo total de tus tarjetas de crédito eleva tu riesgo financiero y reduce tu margen de maniobra ante imprevistos.',
    actionStep:
      'Mantén la suma de tu deuda facturada y suscripciones cargadas por debajo del 30% del límite de cada plástico.',
  },
  {
    id: 'tip-4',
    category: 'tarjetas',
    title: 'Paga el Total Facturado antes del Corte (Cero Interés Rotativo)',
    impact: 'Esencial',
    description:
      'Las tarjetas de crédito en Chile tienen tasas rotativas que superan el 25%-35% anual. Pagar siempre el monto facturado completo antes de la fecha de vencimiento evita intereses.',
    actionStep:
      'Revisa la alerta de Día de Facturación en el módulo Tarjetas y agenda el pago total 2 días antes.',
  },
  {
    id: 'tip-5',
    category: 'presupuesto',
    title: 'Efecto Bola de Nieve al Terminar un Compromiso con Fecha Límite',
    impact: 'Acelerador de Riqueza',
    description:
      'Cuando un crédito vehicular, arancel o préstamo llega a su mes de término (end_date), tu estilo de vida ya estaba acostumbrado a vivir sin ese dinero.',
    actionStep:
      'Usa el modo Superávit Mensual en tu cuenta de ahorro para absorber automáticamente el 100% de las cuotas que expiran.',
  },
  {
    id: 'tip-6',
    category: 'presupuesto',
    title: 'Regla 50 / 30 / 20 adaptada a Gastos Fijos',
    impact: 'Control Mensual',
    description:
      'Idealmente, tus gastos fijos obligatorios no deben superar el 50%-60% de tu ingreso líquido mensual, dejando al menos un 20% libre para ahorro e inversión.',
    actionStep:
      'Verifica en el Resumen Ejecutivo que tu barra de Comprometido en Gastos Fijos se mantenga bajo el 60%.',
  },
  {
    id: 'tip-7',
    category: 'emergencia',
    title: 'Construye un Escudo de 3 a 6 Meses de Gastos Fijos',
    impact: 'Seguridad Total',
    description:
      'Un fondo de emergencia equivale a multiplicar tus gastos fijos mensuales por 3 (mínimo) o 6 (óptimo). Esto te protege ante cambios laborales o emergencias médicas sin endeudarte.',
    actionStep:
      'Mira tu total de Gastos Fijos del mes y multiplica por 3: esa es la meta número uno de tu fondo de liquidez.',
  },
  {
    id: 'tip-8',
    category: 'habitos',
    title: 'Auditoría Trimestral de Suscripciones Anidadas',
    impact: 'Ahorro Inmediato',
    description:
      'Pequeños cargos recurrentes (streaming, apps, gimnasios) pasan desapercibidos en la tarjeta de crédito pero sumados a 12 meses representan cientos de miles de pesos.',
    actionStep:
      'Revisa tus sub-ítems anidados cada 3 meses y pausa cualquier servicio que no hayas usado en los últimos 30 días.',
  },
];

const INSIGHT_CATEGORY_FILTERS: Array<{ key: 'all' | InsightCategory; label: string }> = [
  { key: 'all', label: 'Todos los Diagnósticos' },
  { key: 'alimentacion', label: 'Alimentación & Delivery' },
  { key: 'tarjetas', label: 'Tarjetas & Cuotas' },
  { key: 'emergencia', label: 'Fondo de Emergencia' },
  { key: 'ahorro', label: 'Ahorro & Rentabilidad' },
  { key: 'presupuesto', label: 'Presupuesto & Ratios' },
  { key: 'habitos', label: 'Suscripciones & Ocio' },
  { key: 'movilidad', label: 'Movilidad & Traslados' },
  { key: 'deudas', label: 'Bola de Nieve' },
];

const TIP_LIBRARY_FILTERS: Array<{ key: TipCategory; label: string }> = [
  { key: 'all', label: 'Todos' },
  { key: 'ahorro', label: 'Ahorro e Inversión' },
  { key: 'tarjetas', label: 'Tarjetas y Deudas' },
  { key: 'presupuesto', label: 'Presupuesto' },
  { key: 'emergencia', label: 'Fondo Emergencia' },
  { key: 'habitos', label: 'Suscripciones y Hábitos' },
];

interface FinancialTipsSectionProps {
  period: string;
  onChangePeriod?: (newPeriod: string) => void;
  accounts: Account[];
  recurringItems: RecurringItem[];
  variableExpenses?: VariableExpense[];
}

export function FinancialTipsSection({
  period,
  onChangePeriod,
  accounts,
  recurringItems,
  variableExpenses = [],
}: FinancialTipsSectionProps) {
  const { isMobile } = useResponsive();
  const { isPrivacyEnabled } = usePrivacy();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [selectedInsightCategory, setSelectedInsightCategory] =
    useState<'all' | InsightCategory>('all');
  const [selectedTipCategory, setSelectedTipCategory] = useState<TipCategory>('all');
  const [customTips, setCustomTips] = useState<FinancialTip[]>([]);
  const [appliedTipIds, setAppliedTipIds] = useState<string[]>([]);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] =
    useState<Exclude<TipCategory, 'all'>>('ahorro');
  const [newImpact, setNewImpact] = useState('Regla Personal');
  const [newDescription, setNewDescription] = useState('');
  const [newActionStep, setNewActionStep] = useState('');

  useEffect(() => {
    getStoredItem(CUSTOM_TIPS_STORAGE_KEY)
      .then((raw: string | null) => {
        if (raw) {
          setCustomTips(JSON.parse(raw) as FinancialTip[]);
        }
      })
      .catch(() => {});

    getStoredItem(APPLIED_TIPS_STORAGE_KEY)
      .then((raw: string | null) => {
        if (raw) {
          setAppliedTipIds(JSON.parse(raw) as string[]);
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleApplied = async (tipId: string) => {
    const next = appliedTipIds.includes(tipId)
      ? appliedTipIds.filter((id) => id !== tipId)
      : [...appliedTipIds, tipId];
    setAppliedTipIds(next);
    try {
      await saveStoredItem(APPLIED_TIPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignorar errores de almacenamiento local
    }
  };

  const handleCreateCustomTip = async () => {
    if (!newTitle.trim() || !newDescription.trim()) return;

    const created: FinancialTip = {
      id: `custom-${Date.now()}`,
      category: newCategory,
      title: newTitle.trim(),
      impact: newImpact.trim() || 'Regla Personal',
      description: newDescription.trim(),
      actionStep:
        newActionStep.trim() || 'Aplicar de forma constante en mi revisión mensual.',
      isCustom: true,
    };

    const updated = [created, ...customTips];
    setCustomTips(updated);
    setNewTitle('');
    setNewDescription('');
    setNewActionStep('');
    setShowAddForm(false);

    try {
      await saveStoredItem(CUSTOM_TIPS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignorar errores de almacenamiento local
    }
  };

  const handleDeleteCustomTip = async (tipId: string) => {
    const updated = customTips.filter((t) => t.id !== tipId);
    setCustomTips(updated);
    try {
      await saveStoredItem(CUSTOM_TIPS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignorar errores de almacenamiento local
    }
  };

  const report: FinancialIntelligenceReport = useMemo(() => {
    return generateFinancialIntelligence({
      period,
      accounts,
      recurringItems,
      variableExpenses,
    });
  }, [period, accounts, recurringItems, variableExpenses, isPrivacyEnabled]);

  const filteredInsights = useMemo(() => {
    if (selectedInsightCategory === 'all') return report.insights;
    return report.insights.filter((i) => i.category === selectedInsightCategory);
  }, [report.insights, selectedInsightCategory]);

  const allTips = useMemo(
    () => [...customTips, ...BUILTIN_TIPS],
    [customTips]
  );

  const filteredTips = useMemo(() => {
    if (selectedTipCategory === 'all') return allTips;
    return allTips.filter((t) => t.category === selectedTipCategory);
  }, [allTips, selectedTipCategory]);

  return (
    <View style={styles.container}>
      <AmbientHeroCard
        capsuleLabel={`Diagnóstico Financiero · ${formatPeriodFull(period)}`}
        capsuleIcon={
          <Sparkles
            size={12}
            color={theme.colors.textPrimary}
            strokeWidth={theme.icons.strokeWidth}
          />
        }
        onPressCapsule={
          onChangePeriod ? () => onChangePeriod(getCurrentPeriod()) : undefined
        }
        onPrevPeriod={
          onChangePeriod
            ? () => onChangePeriod(shiftPeriod(period, -1))
            : undefined
        }
        onNextPeriod={
          onChangePeriod
            ? () => onChangePeriod(shiftPeriod(period, 1))
            : undefined
        }
        flameCount={report.insights.length}
        flameAlert={report.overallScore < 65}
        ringPercent={report.overallScore}
        ringAlert={report.overallScore < 50}
        eyebrowLabel="Ahorro potencial identificado"
        badgeText={`Score ${report.overallScore}/100 · ${report.healthStatus}`}
        badgeArrow={report.overallScore >= 65 ? '↑' : '↓'}
        badgeNegative={report.overallScore < 50}
        heroValue={`${formatCLP(report.totalPotentialSavingsMonthlyCLP)}/mes`}
        subtitle={`Equivale a ${formatCLP(report.totalPotentialSavingsAnnualCLP)} al año canalizables a ahorro o inversión`}
        actions={[
          {
            id: 'new-rule',
            label: 'Regla',
            icon: <FintechAddIcon active={showAddForm} />,
            onPress: () => setShowAddForm((prev) => !prev),
            active: showAddForm,
          },
          {
            id: 'all-insights',
            label: 'Análisis',
            icon: <FintechAnalyticsIcon active={selectedTipCategory === 'all'} />,
            onPress: () => setSelectedTipCategory('all'),
            active: selectedTipCategory === 'all',
          },
        ]}
        footerContent={
          <View style={styles.heroFooterRow}>
            <PrivacyToggleButton />
          </View>
        }
      />

      <GlassCard>
        <View style={styles.headerRow}>
          <View style={styles.headerTextCol}>
            <View style={styles.badgeRow}>
              <View style={styles.sparkleBadge}>
                <Sparkles
                  size={12}
                  color={theme.colors.accentLink}
                  strokeWidth={theme.icons.strokeWidth}
                />
                <Text style={styles.sparkleBadgeText}>MOTOR DE ANÁLISIS FINANZAPP</Text>
              </View>
            </View>
            <Text style={styles.title}>Diagnóstico Cuantitativo Personalizado</Text>
            <Text style={styles.subtitle}>
              Algoritmo profesional que analiza el 100% de tus transacciones (ingresos, gastos fijos, tarjetas en cuotas y consumo diario) para detectar fugas de dinero y acelerar tu patrimonio en CLP.
            </Text>
          </View>

          <View style={styles.headerActionsCol}>
            <Pressable
              onPress={() => setShowAddForm((prev) => !prev)}
              style={styles.addTipButton}
            >
              <Plus
                size={14}
                color={theme.colors.voltText}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.addTipButtonText}>
                {showAddForm ? 'Cerrar Formulario' : 'Agregar Regla Personal'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={[styles.ratiosGrid, isMobile && styles.ratiosGridMobile]}>
          <View style={styles.ratioItem}>
            <Text style={styles.ratioLabel}>RIGIDEZ FIJA</Text>
            <Text
              style={[
                styles.ratioValue,
                report.keyRatios.fixedCostRatio > 65
                  ? styles.ratioValueAlert
                  : styles.ratioValueGood,
              ]}
            >
              {report.keyRatios.fixedCostRatio}%
            </Text>
            <Text style={styles.ratioSub}>
              {report.keyRatios.fixedCostRatio > 65
                ? 'Alta (>65% de ingresos)'
                : 'Saludable (<60%)'}
            </Text>
          </View>

          <View style={styles.ratioItem}>
            <Text style={styles.ratioLabel}>FONDO EMERGENCIA</Text>
            <Text
              style={[
                styles.ratioValue,
                report.keyRatios.emergencyMonths < 3
                  ? styles.ratioValueAlert
                  : styles.ratioValueGood,
              ]}
            >
              {report.keyRatios.emergencyMonths} m
            </Text>
            <Text style={styles.ratioSub}>
              {report.keyRatios.emergencyMonths >= 3
                ? 'Meta base cumplida'
                : 'Objetivo: 3 a 6 meses'}
            </Text>
          </View>

          <View style={styles.ratioItem}>
            <Text style={styles.ratioLabel}>RATIO DELIVERY / COMIDA</Text>
            <Text
              style={[
                styles.ratioValue,
                report.keyRatios.deliveryRatio >= 35
                  ? styles.ratioValueAlert
                  : styles.ratioValueGood,
              ]}
            >
              {report.keyRatios.deliveryRatio}%
            </Text>
            <Text style={styles.ratioSub}>
              {report.keyRatios.deliveryRatio >= 35
                ? 'Fuga en comida rápida'
                : 'Gasto eficiente en super'}
            </Text>
          </View>

          <View style={styles.ratioItem}>
            <Text style={styles.ratioLabel}>USO CUPO TARJETAS</Text>
            <Text
              style={[
                styles.ratioValue,
                report.keyRatios.cardUtilizationAverage > 35
                  ? styles.ratioValueAlert
                  : styles.ratioValueGood,
              ]}
            >
              {report.keyRatios.cardUtilizationAverage}%
            </Text>
            <Text style={styles.ratioSub}>
              {report.keyRatios.cardUtilizationAverage > 35
                ? 'Tensión en cupo (>30%)'
                : 'Score crediticio óptimo'}
            </Text>
          </View>
        </View>

        {showAddForm ? (
          <View style={styles.formContainer}>
            <Text style={styles.formTitle}>
              Agregar Nueva Regla o Hábito Financiero Personal
            </Text>

            <View style={[styles.formRow, isMobile && styles.formRowMobile]}>
              <View style={styles.formCol}>
                <GlassInput
                  label="Título de la Regla"
                  placeholder="Ej: Transferir 15% del sueldo el día 1"
                  value={newTitle}
                  onChangeText={setNewTitle}
                />
              </View>
              <View style={styles.formCol}>
                <GlassInput
                  label="Etiqueta de Impacto"
                  placeholder="Ej: Alto Impacto / Regla Personal"
                  value={newImpact}
                  onChangeText={setNewImpact}
                />
              </View>
            </View>

            <View style={styles.categoryPickerWrap}>
              <Text style={styles.fieldLabel}>Categoría</Text>
              <View style={styles.categoryChipsRow}>
                {TIP_LIBRARY_FILTERS.filter((c) => c.key !== 'all').map((cat) => {
                  const active = newCategory === cat.key;
                  return (
                    <Pressable
                      key={cat.key}
                      onPress={() =>
                        setNewCategory(cat.key as Exclude<TipCategory, 'all'>)
                      }
                      style={[
                        styles.categoryChip,
                        active && styles.categoryChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.categoryChipText,
                          active && styles.categoryChipTextActive,
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <GlassInput
              label="Explicación / Motivo"
              placeholder="Describe por qué esta regla te ayuda a mejorar tus finanzas..."
              value={newDescription}
              onChangeText={setNewDescription}
            />

            <GlassInput
              label="Paso a Paso Concreto"
              placeholder="Ej: Revisar todos los viernes el cupo disponible en la tarjeta."
              value={newActionStep}
              onChangeText={setNewActionStep}
            />

            <View style={styles.formActions}>
              <TeslaButton
                title="Cancelar"
                variant="secondary"
                onPress={() => setShowAddForm(false)}
              />
              <TeslaButton
                title="Guardar Regla"
                variant="accent"
                onPress={handleCreateCustomTip}
              />
            </View>
          </View>
        ) : null}
      </GlassCard>

      <GlassCard>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeaderLeft}>
            <Zap
              size={18}
              color={theme.colors.accentLink}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.sectionTitle}>
              Hallazgos del Algoritmo en tus Gastos ({filteredInsights.length})
            </Text>
          </View>
        </View>

        <View style={styles.categoryChipsRow}>
          {INSIGHT_CATEGORY_FILTERS.map((cat) => {
            const active = selectedInsightCategory === cat.key;
            return (
              <Pressable
                key={cat.key}
                onPress={() => setSelectedInsightCategory(cat.key)}
                style={[
                  styles.categoryChip,
                  active && styles.categoryChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    active && styles.categoryChipTextActive,
                  ]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {filteredInsights.length === 0 ? (
          <View style={styles.emptyInsightsBox}>
            <CheckCircle2
              size={32}
              color={theme.colors.success}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.emptyInsightsTitle}>
              Sin anomalías financieras detectadas
            </Text>
            <Text style={styles.emptyInsightsSub}>
              Tus finanzas en esta categoría se encuentran bajo los parámetros recomendados para {formatPeriodFull(period)}.
            </Text>
          </View>
        ) : (
          <View style={styles.insightsStack}>
            {filteredInsights.map((insight) => {
              const isCritical = insight.tone === 'critical';
              const isWarning = insight.tone === 'warning';
              const isEmerald = insight.tone === 'emerald';

              const toneColor = isCritical
                ? theme.colors.danger
                : isWarning
                ? theme.colors.warning
                : isEmerald
                ? theme.colors.success
                : theme.colors.accentLink;

              const toneBg = isCritical
                ? theme.colors.dangerSoft
                : isWarning
                ? theme.colors.warningSoft
                : isEmerald
                ? theme.colors.successSoft
                : theme.colors.accentSoft;

              const toneBorder = isCritical
                ? theme.colors.dangerBorder
                : isWarning
                ? theme.colors.warningBorder
                : isEmerald
                ? theme.colors.successBorder
                : theme.colors.accentBorder;

              return (
                <View
                  key={insight.id}
                  style={[
                    styles.insightCard,
                    isCritical && styles.insightCardCritical,
                    isWarning && styles.insightCardWarning,
                    isEmerald && styles.insightCardEmerald,
                  ]}
                >
                  <View style={styles.insightHeaderRow}>
                    <View style={styles.insightTitleBlock}>
                      <View style={styles.insightSeverityRow}>
                        <View
                          style={[
                            styles.severityPill,
                            { borderColor: toneBorder, backgroundColor: toneBg },
                          ]}
                        >
                          {isCritical ? (
                            <ShieldAlert
                              size={12}
                              color={toneColor}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                          ) : isWarning ? (
                            <AlertTriangle
                              size={12}
                              color={toneColor}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                          ) : isEmerald ? (
                            <ShieldCheck
                              size={12}
                              color={toneColor}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                          ) : (
                            <Info
                              size={12}
                              color={toneColor}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                          )}
                          <Text
                            style={[
                              styles.severityPillText,
                              { color: toneColor },
                            ]}
                          >
                            {isCritical
                              ? 'ALERTA CRÍTICA'
                              : isWarning
                              ? 'OPORTUNIDAD DE MEJORA'
                              : isEmerald
                              ? 'FORTALEZA DETECTADA'
                              : 'INFORMATIVO'}
                          </Text>
                        </View>

                        <View style={styles.badgePill}>
                          <Text style={styles.badgePillText}>
                            {insight.badge}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.insightTitle}>{insight.title}</Text>
                      <Text style={styles.insightSummary}>
                        {insight.summary}
                      </Text>
                    </View>

                    {insight.potentialSavingsCLP ? (
                      <View style={styles.savingsBadgeCol}>
                        <Text style={styles.savingsBadgeLabel}>
                          AHORRO MENSUAL
                        </Text>
                        <Text style={styles.savingsBadgeValue}>
                          +{formatCLP(insight.potentialSavingsCLP)}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.insightDetailText}>
                    {insight.detail}
                  </Text>

                  {insight.metrics && insight.metrics.length > 0 ? (
                    <View style={styles.metricsRow}>
                      {insight.metrics.map((m, idx) => (
                        <View key={idx} style={styles.metricItemBox}>
                          <Text style={styles.metricItemLabel}>{m.label}</Text>
                          <Text style={styles.metricItemValue}>{m.value}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <View style={styles.actionBox}>
                    <Target
                      size={15}
                      color={theme.colors.accentLink}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <View style={styles.actionContentCol}>
                      <Text style={styles.actionHeader}>
                        PASO DE ACCIÓN RECOMENDADO
                      </Text>
                      <Text style={styles.actionText}>
                        {insight.actionStep}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </GlassCard>

      <GlassCard>
        <View style={styles.filterHeader}>
          <Text style={styles.sectionTitle}>
            Biblioteca de Reglas & Hábitos ({filteredTips.length})
          </Text>
          <Text style={styles.appliedCounterText}>
            {appliedTipIds.length} marcado(s) como aplicados
          </Text>
        </View>

        <View style={styles.categoryChipsRow}>
          {TIP_LIBRARY_FILTERS.map((cat) => {
            const active = selectedTipCategory === cat.key;
            return (
              <Pressable
                key={cat.key}
                onPress={() => setSelectedTipCategory(cat.key)}
                style={[
                  styles.categoryChip,
                  active && styles.categoryChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    active && styles.categoryChipTextActive,
                  ]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.tipsList}>
          {filteredTips.map((tip) => {
            const isApplied = appliedTipIds.includes(tip.id);

            return (
              <View
                key={tip.id}
                style={[styles.tipCard, isApplied && styles.tipCardApplied]}
              >
                <View style={styles.tipHeaderRow}>
                  <View style={styles.tipTitleRow}>
                    <View style={styles.tipIconBadge}>
                      {tip.category === 'ahorro' ? (
                        <PiggyBank
                          size={16}
                          color={theme.colors.accentLink}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      ) : tip.category === 'tarjetas' ? (
                        <CreditCard
                          size={16}
                          color={theme.colors.textPrimary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      ) : tip.category === 'emergencia' ? (
                        <ShieldAlert
                          size={16}
                          color={theme.colors.accentLink}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      ) : tip.category === 'presupuesto' ? (
                        <TrendingUp
                          size={16}
                          color={theme.colors.textPrimary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      ) : (
                        <Lightbulb
                          size={16}
                          color={theme.colors.textPrimary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      )}
                    </View>
                    <View style={styles.tipTitleCol}>
                      <Text style={styles.tipTitle}>{tip.title}</Text>
                      <View style={styles.tipMetaRow}>
                        <View style={styles.impactPill}>
                          <Text style={styles.impactPillText}>{tip.impact}</Text>
                        </View>
                        {tip.isCustom ? (
                          <View style={styles.customPill}>
                            <Text style={styles.customPillText}>Personalizado</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  <View style={styles.tipActionsCol}>
                    <Pressable
                      onPress={() => handleToggleApplied(tip.id)}
                      style={[
                        styles.applyButton,
                        isApplied && styles.applyButtonActive,
                      ]}
                    >
                      {isApplied ? (
                        <BookmarkCheck
                          size={14}
                          color={theme.colors.success}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      ) : (
                        <CheckCircle2
                          size={14}
                          color={theme.colors.textSecondary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      )}
                      <Text
                        style={[
                          styles.applyButtonText,
                          isApplied && styles.applyButtonTextActive,
                        ]}
                      >
                        {isApplied ? 'Aplicado' : 'Marcar'}
                      </Text>
                    </Pressable>

                    {tip.isCustom ? (
                      <Pressable
                        onPress={() => handleDeleteCustomTip(tip.id)}
                        style={styles.deleteCustomBtn}
                      >
                        <Trash2
                          size={14}
                          color={theme.colors.textMuted}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <Text style={styles.tipDescription}>{tip.description}</Text>

                <View style={styles.actionStepBox}>
                  <Target
                    size={14}
                    color={theme.colors.accentLink}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.actionStepText}>
                    <Text style={styles.actionStepBold}>Acción recomendada: </Text>
                    {tip.actionStep}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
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
  headerRow: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    flexWrap: 'wrap' as const,
    gap: 14,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 160,
    maxWidth: '100%' as const,
    gap: theme.spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  sparkleBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
  },
  sparkleBadgeText: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  headerActionsCol: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  heroFooterRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 21,
    ...theme.typography.screenTitle,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    ...theme.typography.body,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: 14,
  },
  ratiosGrid: {
    marginTop: 6,
    flexDirection: 'row' as const,
    gap: 10,
    flexWrap: 'wrap' as const,
  },
  ratiosGridMobile: {
    flexDirection: 'column' as const,
  },
  ratioItem: {
    flex: 1,
    minWidth: 132,
    maxWidth: '100%' as const,
    paddingHorizontal: 14,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceTonal,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    gap: theme.spacing.xs,
  },
  ratioLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  ratioValue: {
    fontSize: 20,
    ...theme.typography.kpi,
  },
  ratioValueGood: {
    color: theme.colors.success,
  },
  ratioValueAlert: {
    color: theme.colors.warning,
  },
  ratioSub: {
    color: theme.colors.textMuted,
    fontSize: 11,
    ...theme.typography.caption,
  },
  addTipButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.voltBg,
  },
  addTipButtonText: {
    color: theme.colors.voltText,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  formContainer: {
    marginTop: 18,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: 14,
  },
  formTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.cardTitle,
  },
  formRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing.md,
  },
  formRowMobile: {
    flexDirection: 'column' as const,
  },
  formCol: {
    flex: 1,
    minWidth: 0,
  },
  categoryPickerWrap: {
    gap: theme.spacing.sm,
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  categoryChipsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    marginVertical: 10,
  },
  categoryChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  categoryChipActive: {
    backgroundColor: theme.colors.voltBg,
    borderColor: theme.colors.voltBg,
  },
  categoryChipText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
  },
  categoryChipTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  formActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'flex-end' as const,
    gap: 10,
  },
  sectionHeader: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: 6,
  },
  sectionHeaderLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    flexShrink: 1,
    minWidth: 0,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    ...theme.typography.cardTitle,
    flexShrink: 1,
  },
  emptyInsightsBox: {
    padding: 32,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.sm,
  },
  emptyInsightsTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.cardTitle,
  },
  emptyInsightsSub: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    ...theme.typography.body,
    textAlign: 'center' as const,
  },
  insightsStack: {
    gap: theme.spacing.md,
    marginTop: 6,
  },
  insightCard: {
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.md,
  },
  insightCardCritical: {
    borderColor: theme.colors.dangerBorder,
    backgroundColor: theme.colors.dangerSoft,
  },
  insightCardWarning: {
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningSoft,
  },
  insightCardEmerald: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  insightHeaderRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing.md,
    flexWrap: 'wrap' as const,
  },
  insightTitleBlock: {
    flex: 1,
    minWidth: 160,
    maxWidth: '100%' as const,
    gap: 6,
  },
  insightSeverityRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  severityPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  severityPillText: {
    ...theme.typography.eyebrow,
  },
  badgePill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  badgePillText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.bodySemiBold,
  },
  insightTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    ...theme.typography.cardTitle,
    lineHeight: 22,
    flexShrink: 1,
  },
  insightSummary: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodySemiBold,
    lineHeight: 18,
    opacity: 0.9,
  },
  savingsBadgeCol: {
    alignItems: 'flex-end' as const,
    gap: 2,
    padding: theme.spacing.sm,
    borderRadius: theme.radius.xs,
    backgroundColor: theme.colors.successSoft,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
  },
  savingsBadgeLabel: {
    color: theme.colors.success,
    ...theme.typography.eyebrow,
  },
  savingsBadgeValue: {
    color: theme.colors.success,
    fontSize: 14,
    ...theme.typography.kpi,
  },
  insightDetailText: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 19,
    ...theme.typography.body,
  },
  metricsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  metricItemBox: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.cardElevated,
    gap: 2,
  },
  metricItemLabel: {
    color: theme.colors.textMuted,
    ...theme.typography.eyebrow,
  },
  metricItemValue: {
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    ...theme.typography.kpi,
  },
  actionBox: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 10,
    padding: theme.spacing.md,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
  },
  actionContentCol: {
    flex: 1,
    gap: 2,
  },
  actionHeader: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  actionText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    lineHeight: 18,
    ...theme.typography.body,
  },
  filterHeader: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    marginBottom: 6,
  },
  appliedCounterText: {
    color: theme.colors.success,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  tipsList: {
    width: '100%' as const,
    marginTop: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  tipCard: {
    width: '100%' as const,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: theme.spacing.md,
  },
  tipCardApplied: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  tipHeaderRow: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    gap: 10,
  },
  tipTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 10,
    flex: 1,
  },
  tipIconBadge: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    borderRadius: theme.icons.badgeRadius,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  tipTitleCol: {
    flex: 1,
    gap: 6,
  },
  tipTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14.5,
    ...theme.typography.cardTitle,
    lineHeight: 20,
    flexShrink: 1,
  },
  tipMetaRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  impactPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  impactPillText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.bodySemiBold,
  },
  customPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accentSoft,
  },
  customPillText: {
    color: theme.colors.accentLink,
    fontSize: 10,
    ...theme.typography.bodyBold,
  },
  tipActionsCol: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  applyButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  applyButtonActive: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  applyButtonText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  applyButtonTextActive: {
    color: theme.colors.success,
    ...theme.typography.bodyBold,
  },
  deleteCustomBtn: {
    padding: 6,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  tipDescription: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    ...theme.typography.body,
  },
  actionStepBox: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  actionStepText: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 12,
    lineHeight: 18,
    ...theme.typography.body,
  },
  actionStepBold: {
    ...theme.typography.bodyBold,
    color: theme.colors.accentLink,
  },
});
