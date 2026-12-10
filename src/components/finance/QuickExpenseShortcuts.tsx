import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import {
  Bus,
  Car,
  Check,
  CheckCircle2,
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Pencil,
  Pill,
  RotateCcw,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Tag,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react-native';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { Account, CreateVariableExpenseInput } from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import { getDefaultDateForPeriod } from '@/lib/finance';
import { getStoredItem, saveStoredItem } from '@/lib/storage';
import { AppTheme } from '@/theme/tokens';

export interface QuickShortcutItem {
  id: string;
  label: string;
  defaultAmount: number;
  category: string;
  iconName:
    | 'Croissant'
    | 'CupSoda'
    | 'Cookie'
    | 'Coffee'
    | 'Bus'
    | 'UtensilsCrossed'
    | 'ShoppingCart'
    | 'Pill'
    | 'Car';
  color: string;
  isCustom?: boolean;
}

export const DEFAULT_QUICK_SHORTCUTS: QuickShortcutItem[] = [
  { id: 'pan', label: 'Pan Diario', defaultAmount: 2000, category: 'alimentacion', iconName: 'Croissant', color: '#3FB984' },
  { id: 'bebida', label: 'Bebida / Jugo', defaultAmount: 1500, category: 'bebidas', iconName: 'CupSoda', color: '#D4A054' },
  { id: 'snack', label: 'Snack / Kiosko', defaultAmount: 1200, category: 'alimentacion', iconName: 'Cookie', color: '#FA6B6B' },
  { id: 'cafe', label: 'Café / Desayuno', defaultAmount: 2500, category: 'bebidas', iconName: 'Coffee', color: '#D4A054' },
  { id: 'metro', label: 'Metro / Bip!', defaultAmount: 840, category: 'transporte', iconName: 'Bus', color: '#60A5FA' },
  { id: 'almuerzo', label: 'Almuerzo Menú', defaultAmount: 6500, category: 'alimentacion', iconName: 'UtensilsCrossed', color: '#3FB984' },
  { id: 'super', label: 'Supermercado Exprés', defaultAmount: 15000, category: 'alimentacion', iconName: 'ShoppingCart', color: '#3FB984' },
  { id: 'farmacia', label: 'Farmacia / Salud', defaultAmount: 8000, category: 'general', iconName: 'Pill', color: '#FA6B6B' },
  { id: 'auto', label: 'Estacionamiento / Peaje', defaultAmount: 2500, category: 'transporte', iconName: 'Car', color: '#949AA6' },
];

const STORAGE_KEY = '@finanzapp_quick_shortcuts_v1';

interface QuickExpenseShortcutsProps {
  accounts: Account[];
  checkingAccounts: Account[];
  period: string;
  onQuickLog: (input: CreateVariableExpenseInput) => Promise<void>;
  isMobile: boolean;
}

export function QuickExpenseShortcuts({
  checkingAccounts,
  period,
  onQuickLog,
  isMobile,
}: QuickExpenseShortcutsProps) {
  usePrivacy();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [shortcuts, setShortcuts] = useState<QuickShortcutItem[]>(DEFAULT_QUICK_SHORTCUTS);
  const [, setLoadedStorage] = useState(false);

  const [activeItem, setActiveItem] = useState<QuickShortcutItem | null>(null);
  const [amountInput, setAmountInput] = useState<string>('0');
  const [dateInput, setDateInput] = useState<string>('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [rememberAsDefault, setRememberAsDefault] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [showConfigModal, setShowConfigModal] = useState(false);
  const [editingShortcutId, setEditingShortcutId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editAmount, setEditAmount] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const stored = await getStoredItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as QuickShortcutItem[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setShortcuts(parsed);
          }
        }
      } catch {
        // Fallback a los valores predeterminados
      } finally {
        setLoadedStorage(true);
      }
    })();
  }, []);

  const persistShortcuts = async (updated: QuickShortcutItem[]) => {
    setShortcuts(updated);
    try {
      await saveStoredItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignorar error de guardado local
    }
  };

  const handleOpenQuickLog = (item: QuickShortcutItem) => {
    const defaultDate = getDefaultDateForPeriod(period);
    setActiveItem(item);
    setAmountInput(String(item.defaultAmount));
    setDateInput(defaultDate);
    setSelectedAccountId(checkingAccounts[0]?.id || '');
    setRememberAsDefault(false);
  };

  const handleCloseQuickLog = () => {
    setActiveItem(null);
    setIsSubmitting(false);
  };

  const handleAdjustAmount = (delta: number) => {
    const current = Number(amountInput.replace(/\D/g, '') || 0);
    const next = Math.max(0, current + delta);
    setAmountInput(String(next));
  };

  const handleConfirmQuickLog = async () => {
    if (!activeItem) return;
    const finalAmount = Math.round(Number(amountInput.replace(/\D/g, '') || 0));
    if (finalAmount <= 0) return;

    setIsSubmitting(true);
    try {
      await onQuickLog({
        title: activeItem.label,
        amount: finalAmount,
        category: activeItem.category,
        date: dateInput || undefined,
        period: dateInput ? dateInput.slice(0, 7) : period,
        account_id: selectedAccountId || checkingAccounts[0]?.id || undefined,
        deduct_from_balance: false,
      });

      if (rememberAsDefault && finalAmount !== activeItem.defaultAmount) {
        const updated = shortcuts.map((s) =>
          s.id === activeItem.id ? { ...s, defaultAmount: finalAmount } : s
        );
        await persistShortcuts(updated);
      }

      setFeedbackMessage(`${activeItem.label} (-${formatCLP(finalAmount)}) registrado`);
      setTimeout(() => setFeedbackMessage(null), 3500);
      handleCloseQuickLog();
    } catch {
      // Error manejado en componente superior
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderIcon = (name: QuickShortcutItem['iconName'], size: number, color: string) => {
    const sw = theme.icons.strokeWidth;
    switch (name) {
      case 'Croissant':
        return <Croissant size={size} color={color} strokeWidth={sw} />;
      case 'CupSoda':
        return <CupSoda size={size} color={color} strokeWidth={sw} />;
      case 'Cookie':
        return <Cookie size={size} color={color} strokeWidth={sw} />;
      case 'Coffee':
        return <Coffee size={size} color={color} strokeWidth={sw} />;
      case 'Bus':
        return <Bus size={size} color={color} strokeWidth={sw} />;
      case 'UtensilsCrossed':
        return <UtensilsCrossed size={size} color={color} strokeWidth={sw} />;
      case 'ShoppingCart':
        return <ShoppingCart size={size} color={color} strokeWidth={sw} />;
      case 'Pill':
        return <Pill size={size} color={color} strokeWidth={sw} />;
      case 'Car':
        return <Car size={size} color={color} strokeWidth={sw} />;
      default:
        return <Tag size={size} color={color} strokeWidth={sw} />;
    }
  };

  const handleSaveShortcutConfig = async (id: string) => {
    const amountNum = Math.round(Number(editAmount.replace(/\D/g, '') || 0));
    if (!editLabel.trim() || amountNum <= 0) return;

    const updated = shortcuts.map((s) =>
      s.id === id ? { ...s, label: editLabel.trim(), defaultAmount: amountNum } : s
    );
    await persistShortcuts(updated);
    setEditingShortcutId(null);
  };

  const handleResetToDefaults = async () => {
    await persistShortcuts(DEFAULT_QUICK_SHORTCUTS);
    setEditingShortcutId(null);
  };

  const webInputReset =
    Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null;

  return (
    <View style={styles.container}>
      {/* Cabecera de la Barra de Atajos Rápidos */}
      <View style={styles.headerRow}>
        <View style={styles.headerTitleWrap}>
          <View style={styles.badgeRow}>
            <Sparkles
              size={13}
              color={theme.colors.accentLink}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.badgeText}>MICRO-GASTOS CHILENOS</Text>
          </View>
          <Text style={styles.sectionTitle}>Acciones Rápidas (1 Toque + Edición)</Text>
          <Text style={styles.sectionSubtitle}>
            Toca un botón para registrar al instante o ajustar el precio en saltos de $100 pesos.
          </Text>
        </View>

        <Pressable
          onPress={() => setShowConfigModal(true)}
          style={styles.configBtn}
        >
          <SlidersHorizontal
            size={14}
            color={theme.colors.textSecondary}
            strokeWidth={theme.icons.strokeWidth}
          />
          <Text style={styles.configBtnText}>Configurar Atajos</Text>
        </Pressable>
      </View>

      {feedbackMessage ? (
        <View style={styles.toastBox}>
          <CheckCircle2
            size={14}
            color={theme.colors.success}
            strokeWidth={theme.icons.strokeWidth}
          />
          <Text style={styles.toastText}>{feedbackMessage}</Text>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {shortcuts.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => handleOpenQuickLog(item)}
            style={({ pressed }) => [
              styles.shortcutCard,
              pressed && styles.shortcutCardPressed,
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: `${item.color}1C` }]}>
              {renderIcon(item.iconName, 18, item.color)}
            </View>

            <View style={styles.cardInfoCol}>
              <Text style={styles.cardLabel} numberOfLines={1}>
                {item.label}
              </Text>
              <Text style={styles.cardAmount}>
                {formatCLP(item.defaultAmount)}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {activeItem ? (
        <Modal
          visible={Boolean(activeItem)}
          transparent
          animationType="fade"
          onRequestClose={handleCloseQuickLog}
        >
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalBox, isMobile && styles.modalBoxMobile]}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <View style={[styles.modalIconWrap, { backgroundColor: `${activeItem.color}20` }]}>
                    {renderIcon(activeItem.iconName, 18, activeItem.color)}
                  </View>
                  <View style={styles.modalHeaderTextCol}>
                    <Text numberOfLines={1} ellipsizeMode="tail" style={styles.modalTitle}>
                      {activeItem.label}
                    </Text>
                    <Text numberOfLines={1} ellipsizeMode="tail" style={styles.modalSub}>
                      Categoría: {activeItem.category.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Pressable onPress={handleCloseQuickLog} style={styles.closeBtn}>
                  <X
                    size={16}
                    color={theme.colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                </Pressable>
              </View>

              <View style={styles.amountDisplayBox}>
                <Text style={styles.amountLabel}>MONTO A REGISTRAR (CLP)</Text>
                <View style={styles.amountInputRow}>
                  <Text style={styles.amountCurrencyPrefix}>$</Text>
                  <TextInput
                    value={amountInput}
                    onChangeText={setAmountInput}
                    keyboardType="numeric"
                    style={[styles.amountTextInput, webInputReset]}
                    selectTextOnFocus
                    autoFocus
                  />
                </View>
                <Text style={styles.amountFormattedHint}>
                  {formatCLP(Number(amountInput.replace(/\D/g, '') || 0))}
                </Text>
              </View>

              <View style={styles.stepsSection}>
                <Text style={styles.stepsSectionLabel}>AJUSTAR MONTO AL VUELO</Text>
                <View style={styles.stepsRow}>
                  <Pressable
                    onPress={() => handleAdjustAmount(-500)}
                    style={styles.stepBtn}
                  >
                    <Text style={styles.stepBtnText}>-$500</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleAdjustAmount(-100)}
                    style={[styles.stepBtn, styles.stepBtnEmphasis]}
                  >
                    <Text style={[styles.stepBtnText, styles.stepBtnTextEmphasis]}>-$100</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleAdjustAmount(100)}
                    style={[styles.stepBtn, styles.stepBtnEmphasis]}
                  >
                    <Text style={[styles.stepBtnText, styles.stepBtnTextEmphasis]}>+$100</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleAdjustAmount(500)}
                    style={styles.stepBtn}
                  >
                    <Text style={styles.stepBtnText}>+$500</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleAdjustAmount(1000)}
                    style={styles.stepBtn}
                  >
                    <Text style={styles.stepBtnText}>+$1.000</Text>
                  </Pressable>
                </View>
              </View>

              {checkingAccounts.length > 0 ? (
                <View style={styles.accountSection}>
                  <Text style={styles.stepsSectionLabel}>DESCONTAR DE CUENTA</Text>
                  <View style={styles.accountsChipsRow}>
                    {checkingAccounts.map((acc) => {
                      const isSelected = (selectedAccountId || checkingAccounts[0]?.id) === acc.id;
                      return (
                        <Pressable
                          key={acc.id}
                          onPress={() => setSelectedAccountId(acc.id)}
                          style={[styles.accountChip, isSelected && styles.accountChipSelected]}
                        >
                          <Wallet
                            size={12}
                            color={
                              isSelected ? theme.colors.voltText : theme.colors.textSecondary
                            }
                            strokeWidth={theme.icons.strokeWidth}
                          />
                          <Text
                            style={[
                              styles.accountChipText,
                              isSelected && styles.accountChipTextSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {acc.name} ({formatCLP(acc.current_balance)})
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <Pressable
                onPress={() => setRememberAsDefault(!rememberAsDefault)}
                style={styles.rememberRow}
              >
                <View style={[styles.checkbox, rememberAsDefault && styles.checkboxActive]}>
                  {rememberAsDefault ? (
                    <Check size={11} color={theme.colors.accentText} strokeWidth={3} />
                  ) : null}
                </View>
                <Text style={styles.rememberText}>
                  Recordar este monto como mi nuevo valor base para {activeItem.label}
                </Text>
              </Pressable>

              <View style={styles.modalActions}>
                <TeslaButton
                  title="Cancelar"
                  variant="secondary"
                  onPress={handleCloseQuickLog}
                  style={styles.modalActionBtn}
                />
                <TeslaButton
                  title={`Registrar ${formatCLP(Number(amountInput.replace(/\D/g, '') || 0))}`}
                  variant="accent"
                  onPress={handleConfirmQuickLog}
                  loading={isSubmitting}
                  style={styles.modalActionBtn}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {showConfigModal ? (
        <Modal
          visible={showConfigModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowConfigModal(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={[styles.configModalBox, isMobile && styles.modalBoxMobile]}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <SlidersHorizontal
                    size={18}
                    color={theme.colors.accentLink}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <View style={styles.modalHeaderTextCol}>
                    <Text numberOfLines={1} ellipsizeMode="tail" style={styles.modalTitle}>
                      Configurar Atajos Rápidos
                    </Text>
                    <Text style={styles.modalSub}>
                      Edita el nombre y monto predeterminado de cada botón
                    </Text>
                  </View>
                </View>
                <Pressable onPress={() => setShowConfigModal(false)} style={styles.closeBtn}>
                  <X
                    size={16}
                    color={theme.colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                </Pressable>
              </View>

              <ScrollView style={styles.configList} showsVerticalScrollIndicator={false}>
                {shortcuts.map((s) => {
                  const isEditingThis = editingShortcutId === s.id;
                  return (
                    <View key={s.id} style={styles.configItemRow}>
                      <View style={[styles.modalIconWrap, { backgroundColor: `${s.color}20` }]}>
                        {renderIcon(s.iconName, 15, s.color)}
                      </View>

                      {isEditingThis ? (
                        <View style={styles.configEditForm}>
                          <TextInput
                            value={editLabel}
                            onChangeText={setEditLabel}
                            placeholder="Nombre del atajo"
                            placeholderTextColor={theme.colors.textMuted}
                            style={[styles.configEditInput, webInputReset]}
                          />
                          <TextInput
                            value={editAmount}
                            onChangeText={setEditAmount}
                            placeholder="Monto CLP"
                            placeholderTextColor={theme.colors.textMuted}
                            keyboardType="numeric"
                            style={[styles.configEditInput, webInputReset]}
                          />
                          <View style={styles.configActionMiniRow}>
                            <Pressable
                              onPress={() => setEditingShortcutId(null)}
                              style={styles.configMiniBtnCancel}
                            >
                              <Text style={styles.configMiniBtnText}>Cancelar</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => handleSaveShortcutConfig(s.id)}
                              style={styles.configMiniBtnSave}
                            >
                              <Text style={styles.configMiniBtnSaveText}>Guardar</Text>
                            </Pressable>
                          </View>
                        </View>
                      ) : (
                        <View style={styles.configItemInfoRow}>
                          <View style={styles.configItemTexts}>
                            <Text style={styles.configItemLabel}>{s.label}</Text>
                            <Text style={styles.configItemAmount}>
                              Predeterminado: {formatCLP(s.defaultAmount)}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => {
                              setEditingShortcutId(s.id);
                              setEditLabel(s.label);
                              setEditAmount(String(s.defaultAmount));
                            }}
                            style={styles.configEditIconBtn}
                          >
                            <Pencil
                              size={14}
                              color={theme.colors.textSecondary}
                              strokeWidth={theme.icons.strokeWidth}
                            />
                          </Pressable>
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>

              <View style={styles.configFooterRow}>
                <Pressable onPress={handleResetToDefaults} style={styles.resetBtn}>
                  <RotateCcw
                    size={13}
                    color={theme.colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.resetBtnText}>Restablecer Valores de Fábrica</Text>
                </Pressable>
                <TeslaButton
                  title="Listo"
                  onPress={() => setShowConfigModal(false)}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    width: '100%' as const,
    gap: theme.spacing.md,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 160,
    gap: 3,
  },
  badgeRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  badgeText: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    ...theme.typography.cardTitle,
  },
  sectionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    ...theme.typography.caption,
  },
  configBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  configBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  toastBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  toastText: {
    color: theme.colors.success,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  scrollContent: {
    gap: 10,
    paddingVertical: theme.spacing.xs,
  },
  shortcutCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    minWidth: 136,
  },
  shortcutCardPressed: {
    opacity: 0.78,
    backgroundColor: theme.colors.pillHover,
  },
  iconWrap: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    borderRadius: theme.icons.badgeRadius,
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  cardInfoCol: {
    flexDirection: 'column' as const,
    minWidth: 0,
    gap: 2,
  },
  cardLabel: {
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    ...theme.typography.bodySemiBold,
  },
  cardAmount: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  modalBackdrop: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
    backgroundColor: theme.colors.overlayBackdrop,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    padding: theme.spacing.base,
    ...(Platform.OS === 'web'
      ? ({
          paddingTop: 'max(20px, env(safe-area-inset-top, 0px))',
          paddingBottom: 'max(20px, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
        } as unknown as ViewStyle)
      : {}),
  },
  modalBox: {
    width: '100%' as const,
    maxWidth: 480,
    maxHeight: '90%' as const,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    gap: theme.spacing.base,
    overflow: 'hidden' as const,
    ...theme.shadows.modal,
  },
  modalBoxMobile: {
    maxWidth: '100%' as const,
    padding: theme.spacing.base,
  },
  configModalBox: {
    width: '100%' as const,
    maxWidth: 520,
    maxHeight: '85%' as const,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    gap: theme.spacing.base,
    overflow: 'hidden' as const,
    ...theme.shadows.modal,
  },
  modalHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
  },
  modalHeaderLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  modalHeaderTextCol: {
    flex: 1,
    minWidth: 0,
  },
  modalIconWrap: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    borderRadius: theme.icons.badgeRadius,
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  modalTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    ...theme.typography.cardTitle,
  },
  modalSub: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
    ...theme.typography.caption,
  },
  closeBtn: {
    padding: 6,
    flexShrink: 0,
  },
  amountDisplayBox: {
    paddingHorizontal: theme.spacing.base,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.inputBg,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
  },
  amountLabel: {
    color: theme.colors.accentLink,
    ...theme.typography.eyebrow,
  },
  amountInputRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    width: '100%' as const,
    minWidth: 0,
  },
  amountCurrencyPrefix: {
    color: theme.colors.textPrimary,
    fontSize: 26,
    ...theme.typography.kpi,
    marginRight: theme.spacing.xs,
  },
  amountTextInput: {
    color: theme.colors.textPrimary,
    fontSize: 32,
    ...theme.typography.kpi,
    textAlign: 'center' as const,
    minWidth: 0,
    width: 150,
    maxWidth: '85%' as const,
    flexShrink: 1,
    padding: 0,
  },
  amountFormattedHint: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  stepsSection: {
    gap: theme.spacing.sm,
  },
  stepsSectionLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  stepsRow: {
    flexDirection: 'row' as const,
    gap: 6,
    justifyContent: 'space-between' as const,
  },
  stepBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: theme.spacing.xs,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stepBtnEmphasis: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  stepBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  stepBtnTextEmphasis: {
    color: theme.colors.accentLink,
  },
  accountSection: {
    gap: theme.spacing.sm,
  },
  accountsChipsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  accountChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  accountChipSelected: {
    borderColor: theme.colors.voltBg,
    backgroundColor: theme.colors.voltBg,
  },
  accountChipText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  accountChipTextSelected: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  rememberRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 9,
    paddingVertical: theme.spacing.xs,
  },
  checkbox: {
    width: 18,
    height: 18,
    flexShrink: 0,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  checkboxActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accent,
  },
  rememberText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.caption,
    flex: 1,
    minWidth: 0,
  },
  modalActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
    marginTop: theme.spacing.xs,
  },
  modalActionBtn: {
    flex: 1,
    minWidth: 132,
  },
  configList: {
    maxHeight: 380,
  },
  configItemRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  configItemInfoRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  configItemTexts: {
    flex: 1,
    minWidth: 0,
  },
  configItemLabel: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodyBold,
  },
  configItemAmount: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
    ...theme.typography.caption,
    ...theme.typography.tabular,
  },
  configEditIconBtn: {
    padding: theme.spacing.sm,
    flexShrink: 0,
  },
  configEditForm: {
    flex: 1,
    minWidth: 0,
    gap: theme.spacing.sm,
  },
  configEditInput: {
    width: '100%' as const,
    minWidth: 0,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
    color: theme.colors.textPrimary,
    fontSize: Platform.OS === 'web' ? 16 : 12,
    ...theme.typography.body,
  },
  configActionMiniRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing.sm,
    justifyContent: 'flex-end' as const,
  },
  configMiniBtnCancel: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: theme.radius.xs,
  },
  configMiniBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodyMedium,
  },
  configMiniBtnSave: {
    paddingVertical: 5,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.xs,
    backgroundColor: theme.colors.voltBg,
  },
  configMiniBtnSaveText: {
    color: theme.colors.voltText,
    fontSize: 11,
    ...theme.typography.bodyBold,
  },
  configFooterRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: 10,
    flexWrap: 'wrap' as const,
  },
  resetBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    padding: 6,
  },
  resetBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
  },
});
