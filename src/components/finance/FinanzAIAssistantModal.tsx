import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react-native';
import { AccordionToggle } from '@/components/ui/AccordionToggle';
import { ChatMessage, useFinanzAI } from '@/context/FinanzAIContext';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import type { ProposedChatAction, QueryEngineResult } from '@/lib/queryEngine';
import { AppTheme } from '@/theme/tokens';

function maskSensitiveText(text: string, isPrivacyEnabled: boolean): string {
  if (!isPrivacyEnabled || !text) return text;
  return text.replace(/\$\s?\d+(?:[.,]\d+)*/g, '$ ••••••');
}

function formatMessageTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const QUICK_PILLS = [
  {
    id: 'wishlist_today',
    label: '🛍️ ¿Qué de mis futuras compras puedo comprar hoy?',
    query: '¿Qué de mis futuras compras puedo comprar hoy?',
  },
  {
    id: 'wishlist_plan',
    label: '📅 ¿Cuál es mi plan óptimo para comprar mi lista de deseos?',
    query: '¿Cuál es mi plan óptimo para comprar mi lista de deseos?',
  },
  {
    id: 'future_save_april',
    label: '📅 ¿Cuánto podré ahorrar en abril?',
    query: '¿Cuánto podré ahorrar en abril?',
  },
  {
    id: 'safe_save',
    label: '💰 ¿Cuánto puedo ahorrar hoy?',
    query: '¿Cuánto puedo ahorrar hoy de mi saldo?',
  },
  {
    id: 'income_cashflow',
    label: '💵 ¿Cuál es mi sueldo y flujo libre?',
    query: '¿Cuál es mi sueldo y cuánto me queda libre?',
  },
  {
    id: 'spend_50k',
    label: '🛍️ ¿Puedo gastar $50.000?',
    query: '¿Puedo gastar $50.000 hoy?',
  },
  {
    id: 'best_invest',
    label: '📈 ¿Dónde me conviene invertir?',
    query: '¿En qué cuenta me recomiendas invertir?',
  },
  {
    id: 'card_vs_save',
    label: '💳 ¿Pagar tarjeta o ahorrar?',
    query: '¿Me conviene pagar la tarjeta o ahorrar?',
  },
  {
    id: 'card_limits',
    label: '💳 ¿Cuál es el cupo de mis tarjetas?',
    query: '¿Cuál es el cupo de mis tarjetas de crédito?',
  },
  {
    id: 'survival',
    label: '🛡️ ¿Cómo van mis finanzas?',
    query: '¿Cómo va mi salud financiera y fondo de emergencia?',
  },
  {
    id: 'subscriptions',
    label: '📱 ¿Cuánto gasto en suscripciones?',
    query: '¿Cuánto gasto en suscripciones mensuales?',
  },
  {
    id: 'pending_bills',
    label: '📅 ¿Qué cuentas debo este mes?',
    query: '¿Qué cuentas me faltan pagar este mes?',
  },
  {
    id: 'category_audit',
    label: '📉 ¿Dónde se fue más plata?',
    query: '¿En qué categoría se fue más dinero este mes?',
  },
];

export function FinanzAIAssistantModal() {
  const {
    isOpen,
    closeFinanzAI,
    executeFinanzAIQuery,
    messages,
    clearConversation,
    loadingData,
    isSending,
    executeProposedAction,
    requestDashboardTab,
  } = useFinanzAI();
  const { isPrivacyEnabled } = usePrivacy();
  const { isDesktop } = useResponsive();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();

  const chatScrollRef = useRef<ScrollView>(null);
  const [inputText, setInputText] = useState('');
  const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);
  const [executingActionKey, setExecutingActionKey] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const [expandedBreakdowns, setExpandedBreakdowns] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        chatScrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen, messages.length, loadingData, isSending]);

  if (!isOpen) return null;

  const mask = (text: string) => maskSensitiveText(text, isPrivacyEnabled);

  const handleSend = () => {
    const text = inputText.trim();
    if (!text) return;
    executeFinanzAIQuery(text);
    setInputText('');
  };

  const handlePillPress = (query: string) => {
    setInputText('');
    executeFinanzAIQuery(query);
  };

  const handleClearChat = () => {
    setPendingActionKey(null);
    setExecutingActionKey(null);
    setActionFeedback({});
    setExpandedBreakdowns({});
    clearConversation();
  };

  const handleLegacyAction = (result: QueryEngineResult) => {
    if (result.actionType === 'view_cards') {
      requestDashboardTab('cards');
    } else if (result.actionType === 'view_fixed') {
      requestDashboardTab('fixed');
    }
    closeFinanzAI();

    if (result.actionType === 'view_cards' || result.actionType === 'view_fixed') {
      router.push('/(main)/dashboard');
    }
  };

  const handleProposedActionPress = async (msgId: string, action: ProposedChatAction) => {
    if (action.type === 'navigate_tab') {
      if (action.payload.tab) {
        requestDashboardTab(action.payload.tab);
      }
      closeFinanzAI();
      router.push('/(main)/dashboard');
      return;
    }

    const actionKey = `${msgId}:${action.id}`;
    if (pendingActionKey !== actionKey) {
      setPendingActionKey(actionKey);
      return;
    }

    setExecutingActionKey(actionKey);
    const res = await executeProposedAction(action);
    setExecutingActionKey(null);
    setPendingActionKey(null);
    setActionFeedback((prev) => ({
      ...prev,
      [actionKey]: res,
    }));
  };

  const toggleBreakdown = (msgId: string) => {
    setExpandedBreakdowns((prev) => ({
      ...prev,
      [msgId]: !prev[msgId],
    }));
  };

  const getVerdictStyle = (tone?: string) => {
    switch (tone) {
      case 'emerald':
        return {
          bg: theme.colors.successSoft,
          border: theme.colors.successBorder,
          text: theme.colors.success,
          icon: CheckCircle2,
        };
      case 'amber':
        return {
          bg: theme.colors.warningSoft,
          border: theme.colors.warningBorder,
          text: theme.colors.warning,
          icon: AlertTriangle,
        };
      case 'coral':
        return {
          bg: theme.colors.dangerSoft,
          border: theme.colors.dangerBorder,
          text: theme.colors.danger,
          icon: AlertTriangle,
        };
      case 'blue':
      default:
        return {
          bg: theme.colors.accentSoft,
          border: theme.colors.accentBorder,
          text: theme.colors.accentLink,
          icon: Sparkles,
        };
    }
  };

  const lastAssistantMsgId = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  })();

  const renderAssistantBubble = (msg: ChatMessage) => {
    const res = msg.structuredResult;
    const isLatestAssistant = msg.id === lastAssistantMsgId;
    const timeLabel = formatMessageTime(msg.createdAt);

    if (!res) {
      return (
        <View key={msg.id} style={styles.assistantRow}>
          <View style={styles.assistantBubble}>
            <Text style={styles.recommendationText}>{mask(msg.text)}</Text>
            <View style={styles.assistantFooterRow}>
              <View
                style={[
                  styles.sourceBadge,
                  msg.source === 'workers_ai' && styles.sourceBadgeAI,
                ]}
              >
                <Text
                  style={[
                    styles.sourceBadgeText,
                    msg.source === 'workers_ai' && styles.sourceBadgeTextAI,
                  ]}
                >
                  {msg.source === 'workers_ai' ? '✨ Workers AI' : '⚡ Motor Local'}
                </Text>
              </View>
              {timeLabel ? <Text style={styles.msgTimestamp}>{timeLabel}</Text> : null}
            </View>
          </View>
        </View>
      );
    }

    const verdictTheme = getVerdictStyle(res.verdictTone);
    const VerdictIcon = verdictTheme.icon;
    const isBreakdownOpen = Boolean(expandedBreakdowns[msg.id]);

    return (
      <View key={msg.id} style={styles.assistantRow}>
        <View style={styles.assistantBubble}>
          <View
            style={[
              styles.verdictBadge,
              {
                backgroundColor: verdictTheme.bg,
                borderColor: verdictTheme.border,
              },
            ]}
          >
            <VerdictIcon
              size={15}
              color={verdictTheme.text}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text
              style={[styles.verdictText, { color: verdictTheme.text }]}
              numberOfLines={2}
            >
              {mask(res.verdict)}
            </Text>
          </View>

          <Text style={styles.recommendationText}>{mask(res.recommendation)}</Text>

          {res.extractedEntities &&
          (res.extractedEntities.category ||
            res.extractedEntities.installmentsCount ||
            res.extractedEntities.matchedCardName ||
            res.extractedEntities.matchedFuturePurchase) ? (
            <View style={styles.entityChipsRow}>
              {res.extractedEntities.matchedFuturePurchase ? (
                <View style={styles.entityChip}>
                  <Text style={styles.entityChipText}>
                    🛍️ {res.extractedEntities.matchedFuturePurchase.title}
                  </Text>
                </View>
              ) : null}
              {res.extractedEntities.category ? (
                <View style={styles.entityChip}>
                  <Text style={styles.entityChipText}>
                    🏷️ {res.extractedEntities.category}
                  </Text>
                </View>
              ) : null}
              {res.extractedEntities.paymentMode === 'installments' ? (
                <View style={styles.entityChip}>
                  <Text style={styles.entityChipText}>
                    💳 {res.extractedEntities.installmentsCount || 3} cuotas
                  </Text>
                </View>
              ) : res.extractedEntities.paymentMode === 'cash' ? (
                <View style={styles.entityChip}>
                  <Text style={styles.entityChipText}>💵 Al contado</Text>
                </View>
              ) : null}
              {res.extractedEntities.matchedCardName ? (
                <View style={styles.entityChip}>
                  <Text style={styles.entityChipText}>
                    💳 {res.extractedEntities.matchedCardName}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {res.metrics && res.metrics.length > 0 ? (
            <View style={styles.metricsRow}>
              {res.metrics.map((metric, idx) => (
                <View key={idx} style={styles.metricCard}>
                  <Text style={styles.metricLabel}>{metric.label}</Text>
                  <Text style={styles.metricValue}>{mask(metric.value)}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {res.detailedBreakdown.length > 0 ? (
            <View style={styles.breakdownBox}>
              <View style={styles.breakdownHeaderRow}>
                <Text style={styles.breakdownEyebrow}>
                  DESGLOSE MATEMÁTICO TRANSPARENTE
                </Text>
                <AccordionToggle
                  expanded={isBreakdownOpen}
                  onPress={() => toggleBreakdown(msg.id)}
                  count={res.detailedBreakdown.length}
                  accessibilityLabel="Alternar desglose matemático"
                />
              </View>
              {isBreakdownOpen ? (
                <View style={styles.breakdownBody}>
                  {res.detailedBreakdown.map((line, idx) => (
                    <Text key={idx} style={styles.breakdownLine}>
                      {mask(line)}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {res.proposedActions && res.proposedActions.length > 0 ? (
            <View style={styles.actionCardsSection}>
              <Text style={styles.followUpsLabel}>ACCIONES SUGERIDAS</Text>
              {res.proposedActions.map((action) => {
                const actionKey = `${msg.id}:${action.id}`;
                const feedback = actionFeedback[actionKey];
                const isConfirming = pendingActionKey === actionKey;
                const isExecuting = executingActionKey === actionKey;
                const isDone = Boolean(feedback?.ok);

                if (action.type === 'navigate_tab') {
                  return (
                    <Pressable
                      key={action.id}
                      onPress={() => handleProposedActionPress(msg.id, action)}
                      style={({ pressed }) => [
                        styles.actionButton,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <Text style={styles.actionButtonText}>{mask(action.label)}</Text>
                      <ArrowRight
                        size={15}
                        color={theme.colors.voltText}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    </Pressable>
                  );
                }

                return (
                  <View
                    key={action.id}
                    style={[
                      styles.actionCardBox,
                      isDone && styles.actionCardDone,
                    ]}
                  >
                    <View style={styles.actionCardHeader}>
                      <Text style={styles.actionCardTitle}>{mask(action.label)}</Text>
                      {action.description ? (
                        <Text style={styles.actionCardDesc}>{mask(action.description)}</Text>
                      ) : null}
                    </View>

                    {feedback ? (
                      <View
                        style={[
                          styles.actionFeedbackPill,
                          feedback.ok
                            ? styles.actionFeedbackOk
                            : styles.actionFeedbackErr,
                        ]}
                      >
                        <Check
                          size={13}
                          color={feedback.ok ? theme.colors.success : theme.colors.danger}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <Text
                          style={[
                            styles.actionFeedbackText,
                            {
                              color: feedback.ok
                                ? theme.colors.success
                                : theme.colors.danger,
                            },
                          ]}
                        >
                          {mask(feedback.message)}
                        </Text>
                      </View>
                    ) : isConfirming ? (
                      <View style={styles.actionConfirmRow}>
                        <Pressable
                          onPress={() => setPendingActionKey(null)}
                          disabled={isExecuting}
                          style={({ pressed }) => [
                            styles.actionCancelBtn,
                            pressed && styles.buttonPressed,
                          ]}
                        >
                          <Text style={styles.actionCancelText}>Cancelar</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleProposedActionPress(msg.id, action)}
                          disabled={isExecuting}
                          style={({ pressed }) => [
                            styles.actionConfirmBtn,
                            pressed && styles.buttonPressed,
                          ]}
                        >
                          {isExecuting ? (
                            <ActivityIndicator size="small" color={theme.colors.accentText} />
                          ) : (
                            <>
                              <Check
                                size={14}
                                color={theme.colors.accentText}
                                strokeWidth={theme.icons.strokeWidth}
                              />
                              <Text style={styles.actionConfirmText}>
                                {action.confirmLabel || 'Confirmar'}
                              </Text>
                            </>
                          )}
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => handleProposedActionPress(msg.id, action)}
                        style={({ pressed }) => [
                          styles.actionTriggerBtn,
                          pressed && styles.buttonPressed,
                        ]}
                      >
                        <Text style={styles.actionTriggerText}>Ejecutar acción</Text>
                        <ArrowRight
                          size={14}
                          color={theme.colors.accentLink}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
          ) : res.actionLabel ? (
            <Pressable
              onPress={() => handleLegacyAction(res)}
              style={({ pressed }) => [
                styles.actionButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.actionButtonText}>{mask(res.actionLabel)}</Text>
              <ArrowRight
                size={15}
                color={theme.colors.voltText}
                strokeWidth={theme.icons.strokeWidth}
              />
            </Pressable>
          ) : null}

          {isLatestAssistant &&
          res.suggestedFollowUps &&
          res.suggestedFollowUps.length > 0 ? (
            <View style={styles.followUpsContainer}>
              <Text style={styles.followUpsLabel}>
                PREGUNTAS SUGERIDAS RELACIONADAS
              </Text>
              <View style={styles.followUpsList}>
                {res.suggestedFollowUps.map((q, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => handlePillPress(q)}
                    style={({ pressed }) => [
                      styles.followUpItem,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <Sparkles
                      size={13}
                      color={theme.colors.accentLink}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                    <Text style={styles.followUpText}>{mask(q)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.assistantFooterRow}>
            <View
              style={[
                styles.sourceBadge,
                msg.source === 'workers_ai' && styles.sourceBadgeAI,
              ]}
            >
              <Text
                style={[
                  styles.sourceBadgeText,
                  msg.source === 'workers_ai' && styles.sourceBadgeTextAI,
                ]}
              >
                {msg.source === 'workers_ai' ? '✨ Workers AI' : '⚡ Motor Local'}
              </Text>
            </View>
            {timeLabel ? <Text style={styles.msgTimestamp}>{timeLabel}</Text> : null}
          </View>
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={closeFinanzAI}
    >
      <View style={styles.modalOverlay}>
        <Pressable style={styles.backdropPressable} onPress={closeFinanzAI} />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalContentWrapper, isDesktop && styles.modalContentWrapperDesktop]}
        >
          <View style={styles.glassContainer}>
            {/* Cabecera del Asistente */}
            <View style={styles.headerRow}>
              <View style={styles.headerLeft}>
                <View style={styles.sparkleIconBox}>
                  <Sparkles
                    size={theme.icons.size}
                    color={theme.colors.accentLink}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                </View>
                <View>
                  <Text style={styles.headerTitle}>FinanzAI · Chat Financiero</Text>
                  <Text style={styles.headerSubtitle}>
                    Workers AI · Motor Determinista Activo
                  </Text>
                </View>
              </View>

              <View style={styles.headerActions}>
                <Pressable
                  onPress={handleClearChat}
                  accessibilityLabel="Nueva conversación"
                  style={({ pressed }) => [
                    styles.resetChatButton,
                    pressed && styles.buttonPressed,
                  ]}
                  hitSlop={8}
                >
                  <RotateCcw
                    size={14}
                    color={theme.colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.resetChatText}>Nueva</Text>
                </Pressable>

                <Pressable
                  onPress={closeFinanzAI}
                  style={({ pressed }) => [
                    styles.closeButton,
                    pressed && styles.buttonPressed,
                  ]}
                  hitSlop={10}
                >
                  <X
                    size={18}
                    color={theme.colors.textSecondary}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                </Pressable>
              </View>
            </View>

            {/* Píldoras de 1 Toque */}
            <View style={styles.pillsSection}>
              <Text style={styles.pillsSectionLabel}>CONSULTAS RÁPIDAS (1 TOQUE)</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillsScrollContainer}
              >
                {QUICK_PILLS.map((pill) => (
                  <Pressable
                    key={pill.id}
                    onPress={() => handlePillPress(pill.query)}
                    style={({ pressed }) => [
                      styles.pillButton,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <Text style={styles.pillText}>{pill.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Hilo de Conversación */}
            <ScrollView
              ref={chatScrollRef}
              style={styles.resultScrollView}
              contentContainerStyle={styles.chatThreadContent}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() =>
                chatScrollRef.current?.scrollToEnd({ animated: true })
              }
            >
              {messages.map((msg) => {
                if (msg.role === 'user') {
                  const t = formatMessageTime(msg.createdAt);
                  return (
                    <View key={msg.id} style={styles.userRow}>
                      <View style={styles.userBubble}>
                        <Text style={styles.userBubbleText}>{mask(msg.text)}</Text>
                        {t ? <Text style={styles.userTimestamp}>{t}</Text> : null}
                      </View>
                    </View>
                  );
                }
                return renderAssistantBubble(msg);
              })}

              {loadingData || isSending ? (
                <View style={styles.assistantRow}>
                  <View style={styles.loadingBubble}>
                    <ActivityIndicator size="small" color={theme.colors.accent} />
                    <Text style={styles.loadingBubbleText}>
                      {isSending
                        ? 'Consultando tus cuentas con IA...'
                        : 'Analizando tus cuentas...'}
                    </Text>
                  </View>
                </View>
              ) : null}
            </ScrollView>

            {/* Composer Inferior */}
            <View style={styles.inputContainer}>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[
                    styles.textInput,
                    Platform.OS === 'web' &&
                      ({ outlineStyle: 'none', outlineWidth: 0 } as any),
                  ]}
                  placeholder="Escribe aquí... ej: ¿Y en 6 cuotas? o ¿Puedo gastar 45 lucas?"
                  placeholderTextColor={theme.colors.textMuted}
                  selectionColor={theme.colors.accent}
                  value={inputText}
                  onChangeText={setInputText}
                  onSubmitEditing={handleSend}
                  returnKeyType="send"
                  autoFocus={isDesktop}
                />
                {inputText.length > 0 ? (
                  <Pressable
                    onPress={() => setInputText('')}
                    style={styles.inputClearButton}
                  >
                    <X
                      size={15}
                      color={theme.colors.textMuted}
                      strokeWidth={theme.icons.strokeWidth}
                    />
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                onPress={handleSend}
                disabled={!inputText.trim()}
                style={({ pressed }) => [
                  styles.sendButton,
                  !inputText.trim() && styles.sendButtonDisabled,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Send
                  size={16}
                  color={
                    inputText.trim()
                      ? theme.colors.accentText
                      : theme.colors.textMuted
                  }
                  strokeWidth={theme.icons.strokeWidth}
                />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => ({
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlayBackdrop,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    padding: theme.spacing.base,
  },
  backdropPressable: {
    ...StyleSheet.absoluteFillObject,
  },
  modalContentWrapper: {
    width: '100%' as const,
    maxWidth: 680,
    maxHeight: '90%' as const,
    zIndex: 10,
  },
  modalContentWrapperDesktop: {
    maxWidth: 680,
  },
  glassContainer: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    overflow: 'hidden' as const,
    display: 'flex' as const,
    flexDirection: 'column' as const,
    maxHeight: '100%' as const,
    ...theme.shadows.modal,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  headerLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
  },
  sparkleIconBox: {
    width: theme.icons.badgeSize,
    height: theme.icons.badgeSize,
    borderRadius: theme.icons.badgeRadius,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    ...theme.typography.cardTitle,
  },
  headerSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  resetChatButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  resetChatText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  buttonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }],
  },
  inputContainer: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    backgroundColor: theme.colors.shell,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    paddingHorizontal: 14,
    height: 44,
  },
  textInput: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodyMedium,
    paddingVertical: 0,
  },
  inputClearButton: {
    padding: 4,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accent,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  sendButtonDisabled: {
    backgroundColor: theme.colors.pillBg,
  },
  pillsSection: {
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  pillsSectionLabel: {
    color: theme.colors.textMuted,
    ...theme.typography.eyebrow,
    paddingHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  pillsScrollContainer: {
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  pillButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  pillText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  resultScrollView: {
    flexGrow: 1,
    maxHeight: 460,
  },
  chatThreadContent: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
  },
  userRow: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
  },
  userBubble: {
    maxWidth: '82%' as const,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: theme.spacing.xs,
  },
  userBubbleText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    lineHeight: 19,
    ...theme.typography.bodySemiBold,
  },
  userTimestamp: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.caption,
    textAlign: 'right' as const,
  },
  assistantRow: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-start' as const,
  },
  assistantBubble: {
    width: '94%' as const,
    backgroundColor: theme.colors.surfaceTonal,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: theme.radius.lg,
    borderTopLeftRadius: 4,
    padding: 14,
  },
  loadingBubble: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    backgroundColor: theme.colors.surfaceTonal,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 18,
    borderTopLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  loadingBubbleText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  assistantFooterRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginTop: 10,
  },
  sourceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  sourceBadgeAI: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentBorder,
  },
  sourceBadgeText: {
    color: theme.colors.textMuted,
    fontSize: 10,
    ...theme.typography.bodySemiBold,
  },
  sourceBadgeTextAI: {
    color: theme.colors.accentLink,
  },
  msgTimestamp: {
    color: theme.colors.textMuted,
    fontSize: 10,
    ...theme.typography.caption,
    textAlign: 'right' as const,
  },
  verdictBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    marginBottom: 14,
  },
  verdictText: {
    flex: 1,
    fontSize: 14,
    ...theme.typography.bodyBold,
  },
  recommendationText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    lineHeight: 21,
    ...theme.typography.bodyMedium,
    marginBottom: theme.spacing.base,
  },
  metricsRow: {
    flexDirection: 'row' as const,
    gap: 10,
    marginBottom: theme.spacing.base,
  },
  metricCard: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: theme.spacing.md,
  },
  metricLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    marginBottom: theme.spacing.xs,
  },
  metricValue: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.kpi,
  },
  breakdownBox: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    marginBottom: 14,
  },
  breakdownHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  breakdownEyebrow: {
    flex: 1,
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  breakdownBody: {
    marginTop: 10,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  breakdownLine: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    ...theme.typography.body,
    marginBottom: 4,
  },
  actionButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.voltBg,
    borderRadius: theme.radius.md,
    paddingVertical: 11,
    marginBottom: theme.spacing.base,
  },
  actionButtonText: {
    color: theme.colors.voltText,
    fontSize: 13,
    ...theme.typography.bodyBold,
  },
  followUpsContainer: {
    marginTop: 4,
  },
  followUpsLabel: {
    color: theme.colors.textMuted,
    ...theme.typography.eyebrow,
    marginBottom: theme.spacing.sm,
  },
  followUpsList: {
    gap: 6,
  },
  followUpItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  followUpText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  entityChipsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
    marginBottom: 14,
  },
  entityChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
  },
  entityChipText: {
    color: theme.colors.accentLink,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  actionCardsSection: {
    gap: 10,
    marginBottom: theme.spacing.base,
  },
  actionCardBox: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    padding: theme.spacing.md,
    gap: 10,
  },
  actionCardDone: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  actionCardHeader: {
    gap: 3,
  },
  actionCardTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    ...theme.typography.bodyBold,
  },
  actionCardDesc: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    ...theme.typography.body,
  },
  actionTriggerBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    paddingVertical: 9,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
  },
  actionTriggerText: {
    color: theme.colors.accentLink,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  actionConfirmRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing.sm,
  },
  actionCancelBtn: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 9,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  actionCancelText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  actionConfirmBtn: {
    flex: 2,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    paddingVertical: 9,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accent,
  },
  actionConfirmText: {
    color: theme.colors.accentText,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  actionFeedbackPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: theme.radius.md,
  },
  actionFeedbackOk: {
    backgroundColor: theme.colors.successSoft,
  },
  actionFeedbackErr: {
    backgroundColor: theme.colors.dangerSoft,
  },
  actionFeedbackText: {
    flex: 1,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
});
