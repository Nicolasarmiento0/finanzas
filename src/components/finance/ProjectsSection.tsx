import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  AlertTriangle,
  Briefcase,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  CreditCard,
  GraduationCap,
  Hammer,
  HeartPulse,
  Landmark,
  Layers,
  PartyPopper,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wallet,
  Wrench,
  X,
} from 'lucide-react-native';
import {
  AccordionToggle,
  triggerAccordionAnimation,
} from '@/components/ui/AccordionToggle';
import {
  AmbientHeroCard,
  FintechAddIcon,
  FintechCheckIcon,
  FintechGoalsIcon,
} from '@/components/ui/AmbientHeroCard';
import { GlassCard } from '@/components/ui/GlassCard';
import { GlassInput } from '@/components/ui/GlassInput';
import { TeslaButton } from '@/components/ui/TeslaButton';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import {
  Account,
  CreateProjectInput,
  CreateProjectTrancheInput,
  MonthlyCheckingBalance,
  MonthlyPayment,
  Project,
  ProjectAccountType,
  ProjectCategory,
  ProjectInterestMode,
  ProjectStatus,
  ProjectTranche,
  RecurringItem,
  ToggleProjectTranchePaymentInput,
  ToggleProjectTranchePaymentResult,
  UpdateProjectInput,
  UpdateProjectTrancheInput,
  VariableExpense,
} from '@/lib/api';
import { formatCLP } from '@/lib/currency';
import {
  calculateProjectInstallmentPlan,
  CHILE_CREDIT_CARD_INTEREST_PRESETS,
  evaluateProjectTrancheAccountImpact,
  formatPeriodFull,
  formatPeriodShort,
  ProjectAmortizationRow,
  ProjectInstallmentPlan,
} from '@/lib/finance';
import { AppTheme } from '@/theme/tokens';

interface ProjectsSectionProps {
  period: string;
  accounts: Account[];
  recurringItems: RecurringItem[];
  variableExpenses: VariableExpense[];
  payments: MonthlyPayment[];
  monthlyCheckingBalances: MonthlyCheckingBalance[];
  projects: Project[];
  onCreateProject: (input: CreateProjectInput) => Promise<void>;
  onUpdateProject: (id: string, input: UpdateProjectInput) => Promise<void>;
  onDeleteProject: (
    id: string,
    options?: { deleteLinked?: boolean }
  ) => Promise<void>;
  onCreateProjectTranche: (
    projectId: string,
    input: CreateProjectTrancheInput
  ) => Promise<void>;
  onUpdateProjectTranche: (
    projectId: string,
    trancheId: string,
    input: UpdateProjectTrancheInput
  ) => Promise<void>;
  onDeleteProjectTranche: (
    projectId: string,
    trancheId: string,
    options?: { deleteLinked?: boolean }
  ) => Promise<void>;
  onToggleProjectTranchePayment: (
    projectId: string,
    trancheId: string,
    input: ToggleProjectTranchePaymentInput
  ) => Promise<ToggleProjectTranchePaymentResult>;
}

interface ProjectCategoryMeta {
  key: ProjectCategory;
  label: string;
  shortLabel: string;
  defaultTitle: string;
  defaultAmount: string;
  defaultInstallments: number;
  color: string;
}

const PROJECT_CATEGORIES: ProjectCategoryMeta[] = [
  {
    key: 'vacaciones',
    label: 'Vacaciones & Viajes',
    shortLabel: 'Vacaciones',
    defaultTitle: 'Vacaciones / Escapada',
    defaultAmount: '1500000',
    defaultInstallments: 6,
    color: '#5DA0A8',
  },
  {
    key: 'remodelacion',
    label: 'Remodelación Hogar',
    shortLabel: 'Remodelación',
    defaultTitle: 'Remodelación / Muebles',
    defaultAmount: '2000000',
    defaultInstallments: 12,
    color: '#D4A054',
  },
  {
    key: 'evento',
    label: 'Evento / Celebración',
    shortLabel: 'Evento',
    defaultTitle: 'Celebración / Evento',
    defaultAmount: '800000',
    defaultInstallments: 6,
    color: '#C77D98',
  },
  {
    key: 'vehiculo',
    label: 'Vehículo / Mantención',
    shortLabel: 'Vehículo',
    defaultTitle: 'Mantención Mayor / Repuestos',
    defaultAmount: '600000',
    defaultInstallments: 6,
    color: '#3FB984',
  },
  {
    key: 'salud',
    label: 'Salud / Dental',
    shortLabel: 'Salud',
    defaultTitle: 'Tratamiento / Salud',
    defaultAmount: '750000',
    defaultInstallments: 6,
    color: '#FA6B6B',
  },
  {
    key: 'educacion',
    label: 'Educación / Curso',
    shortLabel: 'Educación',
    defaultTitle: 'Diplomado / Curso',
    defaultAmount: '900000',
    defaultInstallments: 6,
    color: '#7C93B0',
  },
  {
    key: 'otros',
    label: 'Otro Proyecto',
    shortLabel: 'Otros',
    defaultTitle: 'Proyecto Especial',
    defaultAmount: '500000',
    defaultInstallments: 3,
    color: '#949AA6',
  },
];

const INSTALLMENT_PRESETS = [1, 3, 6, 10, 12, 18, 24];

interface TrancheDraft {
  localId: string;
  title: string;
  accountId: string;
  amount: string;
  installmentsCount: number;
  customInstallments: string;
  interestMode: ProjectInterestMode;
  monthlyRateStr: string;
  bankQuotaStr: string;
  includeIte: boolean;
  startPeriod: string;
  applyToFinances: boolean;
  deductSourceBalance: boolean;
  createRepaymentRecurring: boolean;
  showSchedule: boolean;
}

function getCategoryMeta(key: string): ProjectCategoryMeta {
  return (
    PROJECT_CATEGORIES.find((c) => c.key === key) ||
    PROJECT_CATEGORIES[PROJECT_CATEGORIES.length - 1]
  );
}

function renderProjectCategoryIcon(
  key: string,
  size = 15,
  color = '#F5F7FA',
  strokeWidth = 1.75
) {
  switch (key) {
    case 'vacaciones':
      return <Plane size={size} color={color} strokeWidth={strokeWidth} />;
    case 'remodelacion':
      return <Hammer size={size} color={color} strokeWidth={strokeWidth} />;
    case 'evento':
      return <PartyPopper size={size} color={color} strokeWidth={strokeWidth} />;
    case 'vehiculo':
      return <Wrench size={size} color={color} strokeWidth={strokeWidth} />;
    case 'salud':
      return <HeartPulse size={size} color={color} strokeWidth={strokeWidth} />;
    case 'educacion':
      return <GraduationCap size={size} color={color} strokeWidth={strokeWidth} />;
    case 'otros':
    default:
      return <Briefcase size={size} color={color} strokeWidth={strokeWidth} />;
  }
}

function renderAccountTypeIcon(
  type: ProjectAccountType | string,
  size = 14,
  color = '#F5F7FA',
  strokeWidth = 1.75
) {
  if (type === 'credit_card') {
    return <CreditCard size={size} color={color} strokeWidth={strokeWidth} />;
  }
  if (type === 'savings') {
    return <PiggyBank size={size} color={color} strokeWidth={strokeWidth} />;
  }
  return <Landmark size={size} color={color} strokeWidth={strokeWidth} />;
}

function getAccountTypeLabel(type: ProjectAccountType | string): string {
  if (type === 'credit_card') return 'Tarjeta de Crédito';
  if (type === 'savings') return 'Cuenta de Ahorro';
  return 'Vista / Corriente';
}

function getStatusMeta(status: ProjectStatus, theme: AppTheme) {
  if (status === 'completed') {
    return {
      label: 'Completado',
      color: theme.colors.success,
      bg: theme.colors.successSoft,
      border: theme.colors.successBorder,
    };
  }
  if (status === 'active') {
    return {
      label: 'En Curso',
      color: theme.colors.accentLink,
      bg: theme.colors.accentSoft,
      border: theme.colors.accentBorder,
    };
  }
  return {
    label: 'Planificando',
    color: theme.colors.warning,
    bg: theme.colors.warningSoft,
    border: theme.colors.warningBorder,
  };
}

function makeDefaultTrancheDraft(
  accounts: Account[],
  period: string,
  overrides?: Partial<TrancheDraft>
): TrancheDraft {
  const firstUsable =
    accounts.find((a) => a.type === 'credit_card') ||
    accounts.find((a) => a.type === 'savings') ||
    accounts.find((a) => a.type === 'checking');

  return {
    localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: '',
    accountId: firstUsable?.id || '',
    amount: '1500000',
    installmentsCount: 6,
    customInstallments: '6',
    interestMode: 'none',
    monthlyRateStr: firstUsable?.type === 'credit_card' ? '2.1' : '0',
    bankQuotaStr: '',
    includeIte: false,
    startPeriod: period,
    applyToFinances: false,
    deductSourceBalance: true,
    createRepaymentRecurring: false,
    showSchedule: false,
    ...overrides,
  };
}

export function ProjectsSection({
  period,
  accounts,
  recurringItems,
  variableExpenses,
  payments,
  monthlyCheckingBalances,
  projects,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onCreateProjectTranche,
  onUpdateProjectTranche,
  onDeleteProjectTranche,
  onToggleProjectTranchePayment,
}: ProjectsSectionProps) {
  const { isDesktop } = useResponsive();
  usePrivacy();
  const { theme, colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const usableAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.type === 'checking' ||
          a.type === 'credit_card' ||
          a.type === 'savings'
      ),
    [accounts]
  );

  const checkingBalanceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of monthlyCheckingBalances) {
      if (row.period === period) {
        map.set(row.account_id, row.initial_balance || 0);
      }
    }
    return map;
  }, [monthlyCheckingBalances, period]);

  const recurringById = useMemo(() => {
    const map = new Map<string, RecurringItem>();
    for (const item of recurringItems) {
      map.set(item.id, item);
    }
    return map;
  }, [recurringItems]);

  // Estado filtros y formulario
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [projectCategory, setProjectCategory] =
    useState<ProjectCategory>('vacaciones');
  const [projectTitle, setProjectTitle] = useState('');
  const [projectStartPeriod, setProjectStartPeriod] = useState(period);
  const [projectStatus, setProjectStatus] = useState<ProjectStatus>('active');
  const [projectNotes, setProjectNotes] = useState('');
  const [trancheDrafts, setTrancheDrafts] = useState<TrancheDraft[]>(() => [
    makeDefaultTrancheDraft(usableAccounts, period),
  ]);
  const [submittingProject, setSubmittingProject] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Acordeones de tablas de amortización y agregar tramo a proyecto existente
  const [expandedTrancheSchedules, setExpandedTrancheSchedules] = useState<
    Record<string, boolean>
  >({});
  const [addingTrancheToProjectId, setAddingTrancheToProjectId] = useState<
    string | null
  >(null);
  const [extraTrancheDraft, setExtraTrancheDraft] = useState<TrancheDraft>(() =>
    makeDefaultTrancheDraft(usableAccounts, period, { amount: '350000' })
  );
  const [submittingExtraTranche, setSubmittingExtraTranche] = useState(false);
  const [extraTrancheError, setExtraTrancheError] = useState<string | null>(
    null
  );
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<
    string | null
  >(null);

  // Estado edición inline de proyecto y tramo
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editProjectCategory, setEditProjectCategory] =
    useState<ProjectCategory>('vacaciones');
  const [editProjectTitle, setEditProjectTitle] = useState('');
  const [editProjectStartPeriod, setEditProjectStartPeriod] = useState(period);
  const [editProjectStatus, setEditProjectStatus] =
    useState<ProjectStatus>('active');
  const [editProjectNotes, setEditProjectNotes] = useState('');
  const [editProjectSingleTrancheDraft, setEditProjectSingleTrancheDraft] =
    useState<TrancheDraft | null>(null);
  const [submittingEditProject, setSubmittingEditProject] = useState(false);
  const [editProjectError, setEditProjectError] = useState<string | null>(null);

  const [editingTrancheTarget, setEditingTrancheTarget] = useState<{
    projectId: string;
    trancheId: string;
  } | null>(null);
  const [editTrancheDraft, setEditTrancheDraft] = useState<TrancheDraft>(() =>
    makeDefaultTrancheDraft(usableAccounts, period)
  );
  const [submittingEditTranche, setSubmittingEditTranche] = useState(false);
  const [editTrancheError, setEditTrancheError] = useState<string | null>(null);

  // Estado interactivo de checks mensuales y feedback de devolución a cuenta
  const [togglingMonthKey, setTogglingMonthKey] = useState<string | null>(null);
  const [trancheFeedbackMap, setTrancheFeedbackMap] = useState<
    Record<string, { tone: 'success' | 'neutral' | 'error'; message: string }>
  >({});

  const resetCreateForm = (catOverride?: ProjectCategoryMeta) => {
    const meta = catOverride || getCategoryMeta('vacaciones');
    setProjectCategory(meta.key);
    setProjectTitle('');
    setProjectStartPeriod(period);
    setProjectStatus('active');
    setProjectNotes('');
    setFormError(null);
    setTrancheDrafts([
      makeDefaultTrancheDraft(usableAccounts, period, {
        amount: meta.defaultAmount,
        installmentsCount: meta.defaultInstallments,
        customInstallments: String(meta.defaultInstallments),
      }),
    ]);
  };

  const applyTemplate = (meta: ProjectCategoryMeta) => {
    setProjectCategory(meta.key);
    setProjectTitle(meta.defaultTitle);
    setProjectStartPeriod(period);
    setShowCreateForm(true);
    setFormError(null);
    setTrancheDrafts((prev) => {
      const first =
        prev[0] || makeDefaultTrancheDraft(usableAccounts, period);
      return [
        {
          ...first,
          amount: meta.defaultAmount,
          installmentsCount: meta.defaultInstallments,
          customInstallments: String(meta.defaultInstallments),
          startPeriod: period,
        },
        ...prev.slice(1),
      ];
    });
  };

  const parseRatePercent = (rateStr: string): number => {
    const normalized = rateStr.replace(',', '.').replace(/[^0-9.]/g, '');
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };

  const computePlanForDraft = (draft: TrancheDraft): ProjectInstallmentPlan => {
    const principal = Math.round(Number(draft.amount.replace(/\D/g, '') || 0));
    const bankQuota = Math.round(
      Number(draft.bankQuotaStr.replace(/\D/g, '') || 0)
    );
    return calculateProjectInstallmentPlan({
      principalAmount: principal,
      installmentsCount: draft.installmentsCount,
      interestMode: draft.interestMode,
      monthlyInterestRatePercent: parseRatePercent(draft.monthlyRateStr),
      startPeriod: draft.startPeriod || projectStartPeriod || period,
      includeIte: draft.includeIte,
      explicitBankQuota: bankQuota,
    });
  };

  const updateDraftAt = (index: number, patch: Partial<TrancheDraft>) => {
    setTrancheDrafts((prev) =>
      prev.map((d, i) => (i === index ? { ...d, ...patch } : d))
    );
  };

  const handleSelectAccountForDraft = (
    draft: TrancheDraft,
    acc: Account,
    applyPatch: (patch: Partial<TrancheDraft>) => void
  ) => {
    let nextMode: ProjectInterestMode = draft.interestMode;
    let nextRate = draft.monthlyRateStr;

    if (acc.type === 'credit_card') {
      if (draft.interestMode === 'savings_yield') {
        nextMode = 'card_reference';
        nextRate = '2.1';
      } else if (draft.interestMode !== 'none' && parseRatePercent(draft.monthlyRateStr) === 0) {
        nextRate = '2.1';
      }
    } else if (acc.type === 'savings') {
      const accMonthly = Number(((acc.interest_rate_annual || 0) / 12).toFixed(2));
      if (draft.interestMode === 'card_reference' || draft.interestMode === 'bank_quota') {
        nextMode = accMonthly > 0 ? 'savings_yield' : 'none';
        nextRate = String(accMonthly);
      } else if (draft.interestMode === 'savings_yield') {
        nextRate = String(accMonthly);
      }
    } else {
      if (draft.interestMode === 'card_reference' || draft.interestMode === 'savings_yield' || draft.interestMode === 'bank_quota') {
        nextMode = 'none';
        nextRate = '0';
      }
    }

    applyPatch({
      accountId: acc.id,
      interestMode: nextMode,
      monthlyRateStr: nextRate,
      includeIte: acc.type === 'credit_card' ? draft.includeIte : false,
    });
  };

  const buildTranchePayload = (
    draft: TrancheDraft,
    fallbackTitle: string
  ): CreateProjectTrancheInput => {
    const plan = computePlanForDraft(draft);
    const acc = usableAccounts.find((a) => a.id === draft.accountId);
    const accType: ProjectAccountType =
      acc &&
      (acc.type === 'checking' ||
        acc.type === 'credit_card' ||
        acc.type === 'savings')
        ? acc.type
        : 'checking';

    return {
      title: draft.title.trim() || fallbackTitle,
      account_id: acc?.id || null,
      account_type_snapshot: accType,
      principal_amount: plan.principalAmount,
      installments_count: plan.installmentsCount,
      interest_mode: draft.interestMode,
      monthly_interest_rate: plan.monthlyInterestRatePercent,
      include_ite: draft.includeIte,
      monthly_installment: plan.monthlyInstallment,
      total_with_interest: plan.totalWithInterest,
      start_period: plan.startPeriod,
      paid_installments: 0,
      apply_to_finances: draft.applyToFinances && Boolean(acc),
      deduct_source_balance: draft.deductSourceBalance,
      create_repayment_recurring: draft.createRepaymentRecurring,
    };
  };

  const handleCreateProjectSubmit = async () => {
    setFormError(null);
    const cleanTitle = projectTitle.trim();
    if (!cleanTitle) {
      setFormError('Ingresa un nombre para tu proyecto o vacaciones.');
      return;
    }

    const validDrafts = trancheDrafts.filter(
      (d) => Math.round(Number(d.amount.replace(/\D/g, '') || 0)) > 0
    );
    if (validDrafts.length === 0) {
      setFormError('Ingresa un monto mayor a $0 en al menos un tramo.');
      return;
    }

    const cleanStart = /^\d{4}-\d{2}$/.test(projectStartPeriod.trim())
      ? projectStartPeriod.trim()
      : period;

    setSubmittingProject(true);
    try {
      const tranchePayloads = validDrafts.map((d, idx) =>
        buildTranchePayload(
          d,
          validDrafts.length === 1 ? cleanTitle : `Tramo ${idx + 1}`
        )
      );
      const totalPrincipal = tranchePayloads.reduce(
        (s, t) => s + t.principal_amount,
        0
      );

      await onCreateProject({
        title: cleanTitle,
        category: projectCategory,
        total_amount: totalPrincipal,
        start_period: cleanStart,
        status: projectStatus,
        notes: projectNotes.trim() || null,
        tranches: tranchePayloads,
      });

      resetCreateForm();
      setShowCreateForm(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Error al guardar el proyecto'
      );
    } finally {
      setSubmittingProject(false);
    }
  };

  const handleSaveExtraTranche = async (project: Project) => {
    setExtraTrancheError(null);
    const principal = Math.round(
      Number(extraTrancheDraft.amount.replace(/\D/g, '') || 0)
    );
    if (principal <= 0) {
      setExtraTrancheError('Ingresa un monto mayor a $0 para el tramo.');
      return;
    }
    setSubmittingExtraTranche(true);
    try {
      const payload = buildTranchePayload(
        extraTrancheDraft,
        extraTrancheDraft.title.trim() || 'Tramo Adicional'
      );
      await onCreateProjectTranche(project.id, payload);
      setAddingTrancheToProjectId(null);
      setExtraTrancheDraft(
        makeDefaultTrancheDraft(usableAccounts, period, { amount: '250000' })
      );
    } catch (err) {
      setExtraTrancheError(
        err instanceof Error ? err.message : 'Error al agregar el tramo'
      );
    } finally {
      setSubmittingExtraTranche(false);
    }
  };

  const trancheToDraft = (tranche: ProjectTranche): TrancheDraft => ({
    localId: `edit-${tranche.id}`,
    title: tranche.title,
    accountId: tranche.account_id || '',
    amount: String(tranche.principal_amount || 0),
    installmentsCount: tranche.installments_count || 1,
    customInstallments: String(tranche.installments_count || 1),
    interestMode: tranche.interest_mode || 'none',
    monthlyRateStr: String(tranche.monthly_interest_rate || 0),
    bankQuotaStr:
      tranche.interest_mode === 'bank_quota'
        ? String(tranche.monthly_installment || 0)
        : '',
    includeIte: Boolean(tranche.include_ite),
    startPeriod: tranche.start_period || period,
    applyToFinances: Boolean(tranche.apply_to_finances),
    deductSourceBalance: false,
    createRepaymentRecurring: Boolean(tranche.linked_recurring_item_id),
    showSchedule: false,
  });

  const openEditProject = (project: Project) => {
    if (editingProjectId === project.id) {
      setEditingProjectId(null);
      setEditProjectSingleTrancheDraft(null);
      setEditProjectError(null);
      return;
    }
    setAddingTrancheToProjectId(null);
    setEditingTrancheTarget(null);
    setConfirmDeleteProjectId(null);
    setEditingProjectId(project.id);
    setEditProjectCategory(project.category);
    setEditProjectTitle(project.title);
    setEditProjectStartPeriod(project.start_period || period);
    setEditProjectStatus(project.status);
    setEditProjectNotes(project.notes || '');
    setEditProjectError(null);
    setEditProjectSingleTrancheDraft(
      project.tranches.length === 1 ? trancheToDraft(project.tranches[0]) : null
    );
  };

  const handleSaveEditProject = async (project: Project) => {
    setEditProjectError(null);
    const cleanTitle = editProjectTitle.trim();
    if (!cleanTitle) {
      setEditProjectError('El nombre del proyecto no puede estar vacío.');
      return;
    }
    if (project.tranches.length === 1 && editProjectSingleTrancheDraft) {
      const principalCheck = Math.round(
        Number(editProjectSingleTrancheDraft.amount.replace(/\D/g, '') || 0)
      );
      if (principalCheck <= 0) {
        setEditProjectError('El monto del tramo debe ser mayor a $0.');
        return;
      }
    }
    const cleanStart = /^\d{4}-\d{2}$/.test(editProjectStartPeriod.trim())
      ? editProjectStartPeriod.trim()
      : project.start_period || period;

    setSubmittingEditProject(true);
    try {
      await onUpdateProject(project.id, {
        title: cleanTitle,
        category: editProjectCategory,
        start_period: cleanStart,
        status: editProjectStatus,
        notes: editProjectNotes.trim() || null,
      });

      if (project.tranches.length === 1 && editProjectSingleTrancheDraft) {
        const existingTranche = project.tranches[0];
        const plan = computePlanForDraft(editProjectSingleTrancheDraft);
        const acc = usableAccounts.find(
          (a) => a.id === editProjectSingleTrancheDraft.accountId
        );
        const accType: ProjectAccountType =
          acc &&
          (acc.type === 'checking' ||
            acc.type === 'credit_card' ||
            acc.type === 'savings')
            ? acc.type
            : existingTranche.account_type_snapshot;

        await onUpdateProjectTranche(project.id, existingTranche.id, {
          title:
            editProjectSingleTrancheDraft.title.trim() &&
            editProjectSingleTrancheDraft.title.trim() !== project.title
              ? editProjectSingleTrancheDraft.title.trim()
              : cleanTitle,
          account_id: acc?.id || null,
          account_type_snapshot: accType,
          principal_amount: plan.principalAmount,
          installments_count: plan.installmentsCount,
          interest_mode: editProjectSingleTrancheDraft.interestMode,
          monthly_interest_rate: plan.monthlyInterestRatePercent,
          include_ite: editProjectSingleTrancheDraft.includeIte,
          monthly_installment: plan.monthlyInstallment,
          total_with_interest: plan.totalWithInterest,
          start_period: plan.startPeriod,
        });
      }

      setEditingProjectId(null);
      setEditProjectSingleTrancheDraft(null);
    } catch (err) {
      setEditProjectError(
        err instanceof Error ? err.message : 'Error al actualizar el proyecto'
      );
    } finally {
      setSubmittingEditProject(false);
    }
  };

  const openEditTranche = (project: Project, tranche: ProjectTranche) => {
    if (
      editingTrancheTarget?.projectId === project.id &&
      editingTrancheTarget?.trancheId === tranche.id
    ) {
      setEditingTrancheTarget(null);
      setEditTrancheError(null);
      return;
    }
    setEditingProjectId(null);
    setEditProjectSingleTrancheDraft(null);
    setAddingTrancheToProjectId(null);
    setEditingTrancheTarget({ projectId: project.id, trancheId: tranche.id });
    setEditTrancheDraft(trancheToDraft(tranche));
    setEditTrancheError(null);
  };

  const handleSaveEditTranche = async (
    project: Project,
    tranche: ProjectTranche
  ) => {
    setEditTrancheError(null);
    const principal = Math.round(
      Number(editTrancheDraft.amount.replace(/\D/g, '') || 0)
    );
    if (principal <= 0) {
      setEditTrancheError('Ingresa un monto mayor a $0 para el tramo.');
      return;
    }
    setSubmittingEditTranche(true);
    try {
      const plan = computePlanForDraft(editTrancheDraft);
      const acc = usableAccounts.find(
        (a) => a.id === editTrancheDraft.accountId
      );
      const accType: ProjectAccountType =
        acc &&
        (acc.type === 'checking' ||
          acc.type === 'credit_card' ||
          acc.type === 'savings')
          ? acc.type
          : tranche.account_type_snapshot;

      await onUpdateProjectTranche(project.id, tranche.id, {
        title: editTrancheDraft.title.trim() || tranche.title,
        account_id: acc?.id || null,
        account_type_snapshot: accType,
        principal_amount: plan.principalAmount,
        installments_count: plan.installmentsCount,
        interest_mode: editTrancheDraft.interestMode,
        monthly_interest_rate: plan.monthlyInterestRatePercent,
        include_ite: editTrancheDraft.includeIte,
        monthly_installment: plan.monthlyInstallment,
        total_with_interest: plan.totalWithInterest,
        start_period: plan.startPeriod,
      });

      setEditingTrancheTarget(null);
    } catch (err) {
      setEditTrancheError(
        err instanceof Error ? err.message : 'Error al actualizar el tramo'
      );
    } finally {
      setSubmittingEditTranche(false);
    }
  };

  const getPlanForTranche = (tranche: ProjectTranche): ProjectInstallmentPlan =>
    calculateProjectInstallmentPlan({
      principalAmount: tranche.principal_amount,
      installmentsCount: tranche.installments_count,
      interestMode: tranche.interest_mode,
      monthlyInterestRatePercent: tranche.monthly_interest_rate,
      startPeriod: tranche.start_period,
      includeIte: tranche.include_ite,
      explicitBankQuota:
        tranche.interest_mode === 'bank_quota'
          ? tranche.monthly_installment
          : undefined,
    });

  const getPaidPeriodSetForTranche = (
    tranche: ProjectTranche,
    schedule: ProjectAmortizationRow[]
  ): Set<string> => {
    const paid = new Set<string>();
    if (Array.isArray(tranche.paid_periods) && tranche.paid_periods.length > 0) {
      for (const p of tranche.paid_periods) {
        paid.add(p);
      }
    } else if (tranche.paid_installments > 0) {
      for (
        let i = 0;
        i < Math.min(tranche.paid_installments, schedule.length);
        i++
      ) {
        paid.add(schedule[i].period);
      }
    }

    if (tranche.linked_recurring_item_id) {
      const validPeriods = new Set(schedule.map((r) => r.period));
      for (const p of payments) {
        if (!p.is_paid) continue;
        const ym = p.period.slice(0, 7);
        if (!validPeriods.has(ym)) continue;
        if (
          (p.target_type === 'recurring_item' &&
            p.target_id === tranche.linked_recurring_item_id) ||
          (tranche.account_type_snapshot === 'credit_card' &&
            tranche.account_id &&
            p.target_type === 'credit_card' &&
            p.target_id === tranche.account_id)
        ) {
          paid.add(ym);
        }
      }
    }
    return paid;
  };

  const handleToggleMonthCheck = async (
    project: Project,
    tranche: ProjectTranche,
    row: ProjectAmortizationRow,
    nextPaid: boolean
  ) => {
    const key = `${tranche.id}:${row.period}`;
    if (togglingMonthKey === key) return;

    setTogglingMonthKey(key);
    try {
      const result = await onToggleProjectTranchePayment(
        project.id,
        tranche.id,
        {
          period: row.period,
          installment_number: row.installmentNumber,
          amount: row.quota,
          is_paid: nextPaid,
        }
      );

      const action = result.payment_action;
      const accName =
        action.account_name ||
        tranche.account_name ||
        accounts.find((a) => a.id === tranche.account_id)?.name ||
        getAccountTypeLabel(action.account_type);

      if (action.is_paid) {
        if (action.returned_to_account && action.returned_amount > 0) {
          const msg =
            action.account_type === 'credit_card'
              ? `${row.periodLabel} marcado · Se liberaron ${formatCLP(action.returned_amount)} de cupo en ${accName}.`
              : `${row.periodLabel} marcado · Se devolvieron ${formatCLP(action.returned_amount)} a ${accName}.`;
          setTrancheFeedbackMap((prev) => ({
            ...prev,
            [tranche.id]: { tone: 'success', message: msg },
          }));
        } else {
          setTrancheFeedbackMap((prev) => ({
            ...prev,
            [tranche.id]: {
              tone: 'neutral',
              message: tranche.account_id
                ? `${row.periodLabel} marcado como pagado.`
                : `${row.periodLabel} marcado. Edita el tramo para asignar una cuenta y devolver dinero automáticamente.`,
            },
          }));
        }
      } else {
        if (action.returned_to_account && action.returned_amount > 0) {
          const msg =
            action.account_type === 'credit_card'
              ? `${row.periodLabel} desmarcado · Se revirtieron ${formatCLP(action.returned_amount)} en ${accName}.`
              : `${row.periodLabel} desmarcado · Se revirtieron ${formatCLP(action.returned_amount)} de ${accName}.`;
          setTrancheFeedbackMap((prev) => ({
            ...prev,
            [tranche.id]: { tone: 'neutral', message: msg },
          }));
        } else {
          setTrancheFeedbackMap((prev) => ({
            ...prev,
            [tranche.id]: {
              tone: 'neutral',
              message: `${row.periodLabel} desmarcado.`,
            },
          }));
        }
      }
    } catch (err) {
      setTrancheFeedbackMap((prev) => ({
        ...prev,
        [tranche.id]: {
          tone: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Error al actualizar el pago del mes',
        },
      }));
    } finally {
      setTogglingMonthKey(null);
    }
  };

  // Estadísticas consolidadas de proyectos
  const getEffectivePaidSummary = (tranche: ProjectTranche) => {
    const plan = getPlanForTranche(tranche);
    const paidSet = getPaidPeriodSetForTranche(tranche, plan.schedule);
    let paidAmount = 0;
    let paidCount = 0;
    for (const row of plan.schedule) {
      if (paidSet.has(row.period)) {
        paidAmount += row.quota;
        paidCount += 1;
      }
    }
    return {
      plan,
      paidSet,
      paidCount: Math.min(tranche.installments_count, paidCount),
      paidAmount: Math.min(tranche.total_with_interest, paidAmount),
    };
  };

  const portfolioStats = useMemo(() => {
    let totalPrincipal = 0;
    let totalWithInterest = 0;
    let totalInterest = 0;
    let totalMonthlyQuota = 0;
    let totalRemaining = 0;
    let totalPaidAmount = 0;

    for (const proj of projects) {
      if (proj.status === 'completed') continue;
      for (const tr of proj.tranches) {
        const { paidCount, paidAmount } = getEffectivePaidSummary(tr);
        const remainingCount = Math.max(0, tr.installments_count - paidCount);
        const remVal = Math.max(0, tr.total_with_interest - paidAmount);

        totalPrincipal += tr.principal_amount;
        totalWithInterest += tr.total_with_interest;
        totalInterest += Math.max(0, tr.total_with_interest - tr.principal_amount);
        if (remainingCount > 0) {
          totalMonthlyQuota += tr.monthly_installment;
        }
        totalPaidAmount += paidAmount;
        totalRemaining += remVal;
      }
    }

    const amortizedPercent =
      totalWithInterest > 0
        ? Math.min(100, Math.round((totalPaidAmount / totalWithInterest) * 100))
        : 0;

    return {
      activeCount: projects.filter((p) => p.status !== 'completed').length,
      completedCount: projects.filter((p) => p.status === 'completed').length,
      totalPrincipal,
      totalWithInterest,
      totalInterest,
      totalMonthlyQuota,
      totalRemaining,
      amortizedPercent,
    };
  }, [projects, recurringById, period, payments]);

  const filteredProjects = useMemo(() => {
    if (statusFilter === 'all') return projects;
    return projects.filter((p) => p.status === statusFilter);
  }, [projects, statusFilter]);

  const draftCombinedSummary = useMemo(() => {
    let totalPrincipal = 0;
    let totalWithInterest = 0;
    let totalMonthlyQuota = 0;
    for (const d of trancheDrafts) {
      const plan = computePlanForDraft(d);
      totalPrincipal += plan.principalAmount;
      totalWithInterest += plan.totalWithInterest;
      totalMonthlyQuota += plan.monthlyInstallment;
    }
    return {
      totalPrincipal,
      totalWithInterest,
      totalInterest: Math.max(0, totalWithInterest - totalPrincipal),
      totalMonthlyQuota,
    };
  }, [trancheDrafts, projectStartPeriod, period]);

  const renderTrancheEditor = (
    draft: TrancheDraft,
    onPatch: (patch: Partial<TrancheDraft>) => void,
    options?: {
      showTitleInput?: boolean;
      indexLabel?: string;
      onRemove?: () => void;
      isEditingExisting?: boolean;
    }
  ) => {
    const selectedAcc = usableAccounts.find((a) => a.id === draft.accountId) || null;
    const plan = computePlanForDraft(draft);
    const impact = selectedAcc
      ? evaluateProjectTrancheAccountImpact({
          account: selectedAcc,
          principalAmount: plan.principalAmount,
          totalWithInterest: plan.totalWithInterest,
          period: draft.startPeriod || projectStartPeriod || period,
          recurringItems,
          payments,
          variableExpenses,
          monthlyCheckingBalance:
            selectedAcc.type === 'checking'
              ? (checkingBalanceMap.get(selectedAcc.id) ?? 0)
              : undefined,
        })
      : null;

    const isCard = selectedAcc?.type === 'credit_card';
    const isSavings = selectedAcc?.type === 'savings';
    const isChecking = !selectedAcc || selectedAcc.type === 'checking';
    const rateVal = parseRatePercent(draft.monthlyRateStr);
    const isAboveTmcRef = isCard && draft.interestMode !== 'none' && rateVal > 3.9;

    return (
      <View key={draft.localId} style={styles.trancheEditorCard}>
        <View style={styles.trancheEditorHeader}>
          <View style={styles.trancheEditorTitleRow}>
            <Layers
              size={14}
              color={colors.accentLink}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.trancheEditorHeaderText}>
              {options?.indexLabel || 'FINANCIAMIENTO Y CUOTAS'}
            </Text>
          </View>
          {options?.onRemove ? (
            <Pressable onPress={options.onRemove} style={styles.removeDraftBtn}>
              <X size={13} color={colors.danger} strokeWidth={theme.icons.strokeWidth} />
              <Text style={styles.removeDraftBtnText}>Quitar</Text>
            </Pressable>
          ) : null}
        </View>

        {options?.showTitleInput ? (
          <GlassInput
            label="Concepto de este tramo (ej. Pasajes, Alojamiento, Materiales)"
            placeholder="Ej. Pasajes aéreos"
            value={draft.title}
            onChangeText={(val) => onPatch({ title: val })}
          />
        ) : null}

        {/* Selector de Cuenta Origen */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldEyebrow}>CUENTA ORIGEN DEL DINERO</Text>
          {usableAccounts.length === 0 ? (
            <Text style={styles.helperWarningText}>
              No tienes cuentas registradas aún. Puedes simular el monto igual o crear tus cuentas en Billetera, Tarjetas o Ahorro.
            </Text>
          ) : (
            <View style={styles.accountsChipsGrid}>
              {usableAccounts.map((acc) => {
                const selected = acc.id === draft.accountId;
                const accImpact = evaluateProjectTrancheAccountImpact({
                  account: acc,
                  principalAmount: 0,
                  totalWithInterest: 0,
                  period: draft.startPeriod || period,
                  recurringItems,
                  payments,
                  variableExpenses,
                  monthlyCheckingBalance:
                    acc.type === 'checking'
                      ? (checkingBalanceMap.get(acc.id) ?? 0)
                      : undefined,
                });

                return (
                  <Pressable
                    key={acc.id}
                    onPress={() =>
                      handleSelectAccountForDraft(draft, acc, onPatch)
                    }
                    style={[
                      styles.accountPickerChip,
                      selected && styles.accountPickerChipSelected,
                    ]}
                  >
                    <View style={styles.accountPickerTop}>
                      {renderAccountTypeIcon(
                        acc.type,
                        13,
                        selected ? colors.voltText : colors.accentLink,
                        theme.icons.strokeWidth
                      )}
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.accountPickerName,
                          selected && styles.accountPickerNameSelected,
                        ]}
                      >
                        {acc.name}
                      </Text>
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.accountPickerMeta,
                        selected && styles.accountPickerMetaSelected,
                      ]}
                    >
                      {acc.type === 'credit_card'
                        ? `Cupo libre: ${formatCLP(accImpact.currentAvailable)}`
                        : acc.type === 'savings'
                          ? `Ahorro: ${formatCLP(accImpact.currentAvailable)}${
                              acc.interest_rate_annual > 0
                                ? ` (${acc.interest_rate_annual}% anual)`
                                : ''
                            }`
                          : `Vista ${formatPeriodShort(draft.startPeriod || period)}: ${formatCLP(accImpact.currentAvailable)}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Monto y Cuotas */}
        <View style={[styles.twoCol, !isDesktop && styles.twoColMobile]}>
          <View style={styles.col}>
            <GlassInput
              label="Monto Utilizado (CLP)"
              placeholder="Ej. 1500000"
              keyboardType="numeric"
              value={draft.amount}
              onChangeText={(val) => onPatch({ amount: val })}
            />
          </View>
          <View style={styles.col}>
            <GlassInput
              label="Mes Primera Cuota (YYYY-MM)"
              placeholder={period}
              value={draft.startPeriod}
              onChangeText={(val) => onPatch({ startPeriod: val })}
            />
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldEyebrow}>DIVIDIR EN CUOTAS</Text>
          <View style={styles.chipsWrap}>
            {INSTALLMENT_PRESETS.map((n) => {
              const active = draft.installmentsCount === n;
              return (
                <Pressable
                  key={`q-${n}`}
                  onPress={() =>
                    onPatch({
                      installmentsCount: n,
                      customInstallments: String(n),
                    })
                  }
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {n} {n === 1 ? 'cuota' : 'cuotas'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={[styles.twoCol, !isDesktop && styles.twoColMobile, { marginTop: 6 }]}>
            <View style={styles.col}>
              <GlassInput
                label="N° Cuotas Personalizado (1–60)"
                placeholder="Ej. 10"
                keyboardType="numeric"
                value={draft.customInstallments}
                onChangeText={(val) => {
                  const parsed = Number.parseInt(val.replace(/\D/g, ''), 10);
                  onPatch({
                    customInstallments: val,
                    installmentsCount:
                      Number.isFinite(parsed) && parsed >= 1
                        ? Math.min(60, parsed)
                        : draft.installmentsCount,
                  });
                }}
              />
            </View>
            <View style={styles.col} />
          </View>
        </View>

        {/* Selector de Interés (Sin Interés vs Con Interés según tipo de cuenta) */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldEyebrow}>
            {isCard
              ? 'INTERÉS EN TARJETA DE CRÉDITO (CHILE · REFERENCIAL EDITABLE)'
              : isSavings
                ? 'INTERÉS / REPOSICIÓN DE CUENTA DE AHORRO'
                : 'INTERÉS / PRORRATEO CUENTA VISTA'}
          </Text>

          <View style={styles.segmentRow}>
            <Pressable
              onPress={() =>
                onPatch({
                  interestMode: 'none',
                  monthlyRateStr: '0',
                })
              }
              style={[
                styles.segmentOption,
                draft.interestMode === 'none' && styles.segmentOptionActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentOptionText,
                  draft.interestMode === 'none' &&
                    styles.segmentOptionTextActive,
                ]}
              >
                Sin Interés (0%)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (isCard) {
                  onPatch({
                    interestMode: 'card_reference',
                    monthlyRateStr:
                      parseRatePercent(draft.monthlyRateStr) > 0
                        ? draft.monthlyRateStr
                        : '2.1',
                  });
                } else if (isSavings) {
                  const accMonthly = Number(
                    ((selectedAcc?.interest_rate_annual || 4) / 12).toFixed(2)
                  );
                  onPatch({
                    interestMode: 'savings_yield',
                    monthlyRateStr: String(accMonthly),
                  });
                } else {
                  onPatch({
                    interestMode: 'custom',
                    monthlyRateStr:
                      parseRatePercent(draft.monthlyRateStr) > 0
                        ? draft.monthlyRateStr
                        : '1.5',
                  });
                }
              }}
              style={[
                styles.segmentOption,
                draft.interestMode !== 'none' && styles.segmentOptionActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentOptionText,
                  draft.interestMode !== 'none' &&
                    styles.segmentOptionTextActive,
                ]}
              >
                Con Interés
              </Text>
            </Pressable>
          </View>

          {draft.interestMode !== 'none' ? (
            <View style={styles.interestBox}>
              {isCard ? (
                <>
                  <View style={styles.chipsWrap}>
                    {CHILE_CREDIT_CARD_INTEREST_PRESETS.filter(
                      (p) => p.id !== 'none'
                    ).map((preset) => {
                      const active =
                        draft.interestMode === 'card_reference' &&
                        Math.abs(rateVal - preset.monthlyRatePercent) < 0.05;
                      return (
                        <Pressable
                          key={preset.id}
                          onPress={() =>
                            onPatch({
                              interestMode: 'card_reference',
                              monthlyRateStr: String(preset.monthlyRatePercent),
                            })
                          }
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active && styles.chipTextActive,
                            ]}
                          >
                            {preset.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      onPress={() =>
                        onPatch({
                          interestMode: 'bank_quota',
                          bankQuotaStr:
                            draft.bankQuotaStr || String(plan.monthlyInstallment),
                        })
                      }
                      style={[
                        styles.chip,
                        draft.interestMode === 'bank_quota' && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          draft.interestMode === 'bank_quota' &&
                            styles.chipTextActive,
                        ]}
                      >
                        Ingresar Cuota Banco ($)
                      </Text>
                    </Pressable>
                  </View>

                  <Text style={styles.interestHintText}>
                    Referencia CMF Chile (Nov 2026): tasas promedio en tarjetas ~1,5%–2,5%/mes; Tope TMC ≥90d hasta 50 UF: 41,12% anual (&lt;90d: 46,89% anual). Ajusta con la tasa exacta de tu estado de cuenta.
                  </Text>
                </>
              ) : isSavings ? (
                <View style={styles.chipsWrap}>
                  <Pressable
                    onPress={() => {
                      const annual = selectedAcc?.interest_rate_annual || 0;
                      const monthly = Number((annual / 12).toFixed(2));
                      onPatch({
                        interestMode: 'savings_yield',
                        monthlyRateStr: String(monthly),
                      });
                    }}
                    style={[
                      styles.chip,
                      draft.interestMode === 'savings_yield' && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        draft.interestMode === 'savings_yield' &&
                          styles.chipTextActive,
                      ]}
                    >
                      Rentabilidad Cuenta (
                      {selectedAcc?.interest_rate_annual || 0}% anual)
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      onPatch({
                        interestMode: 'custom',
                      })
                    }
                    style={[
                      styles.chip,
                      draft.interestMode === 'custom' && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        draft.interestMode === 'custom' && styles.chipTextActive,
                      ]}
                    >
                      Tasa Personalizada
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              <View
                style={[
                  styles.twoCol,
                  !isDesktop && styles.twoColMobile,
                  { marginTop: 4 },
                ]}
              >
                {draft.interestMode === 'bank_quota' ? (
                  <View style={styles.col}>
                    <GlassInput
                      label="Cuota Mensual Cotizada en el Banco (CLP)"
                      placeholder="Ej. 270000"
                      keyboardType="numeric"
                      value={draft.bankQuotaStr}
                      onChangeText={(val) =>
                        onPatch({
                          interestMode: 'bank_quota',
                          bankQuotaStr: val,
                        })
                      }
                    />
                  </View>
                ) : (
                  <View style={styles.col}>
                    <GlassInput
                      label="Tasa de Interés Mensual (%)"
                      placeholder="Ej. 2.1"
                      keyboardType="decimal-pad"
                      value={draft.monthlyRateStr}
                      onChangeText={(val) =>
                        onPatch({
                          interestMode: isCard
                            ? 'card_reference'
                            : isSavings
                              ? 'savings_yield'
                              : 'custom',
                          monthlyRateStr: val,
                        })
                      }
                    />
                  </View>
                )}

                {isCard ? (
                  <View style={styles.col}>
                    <Pressable
                      onPress={() => onPatch({ includeIte: !draft.includeIte })}
                      style={styles.checkboxRowCompact}
                    >
                      <View
                        style={[
                          styles.checkboxSquare,
                          draft.includeIte && styles.checkboxSquareChecked,
                        ]}
                      >
                        {draft.includeIte ? (
                          <Check
                            size={12}
                            color={colors.voltText}
                            strokeWidth={3}
                          />
                        ) : null}
                      </View>
                      <Text style={styles.checkboxLabelCompact}>
                        Incluir Impuesto Timbres aprox. (ITE 0,066%/mes, máx 0,8%)
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.col} />
                )}
              </View>

              {isAboveTmcRef ? (
                <View style={styles.tmcWarningBanner}>
                  <AlertTriangle
                    size={13}
                    color={colors.warning}
                    strokeWidth={theme.icons.strokeWidth}
                  />
                  <Text style={styles.tmcWarningText}>
                    La tasa ingresada ({rateVal}% mensual) supera el rango típico de la Tasa Máxima Convencional en Chile. Verifica tu simulador bancario.
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Comparativa Sin Interés vs Con Interés + Impacto Cuenta */}
        {plan.principalAmount > 0 ? (
          <View style={styles.previewCard}>
            <View style={styles.previewTopRow}>
              <View style={styles.previewMetricCol}>
                <Text style={styles.previewEyebrow}>CUOTA MENSUAL ESTIMADA</Text>
                <Text style={styles.previewMainAmount}>
                  {formatCLP(plan.monthlyInstallment)}
                  <Text style={styles.previewPerMonth}> / mes</Text>
                </Text>
                <Text style={styles.previewSubText}>
                  {plan.installmentsCount}{' '}
                  {plan.installmentsCount === 1 ? 'cuota' : 'cuotas'} ·{' '}
                  {formatPeriodShort(plan.startPeriod)} →{' '}
                  {formatPeriodShort(plan.endPeriod)}
                </Text>
              </View>

              <View style={styles.previewComparisonBox}>
                <Text style={styles.previewComparisonTitle}>
                  {plan.totalInterestPaid > 0 || plan.iteTaxAmount > 0
                    ? `Total a pagar (CTC): ${formatCLP(plan.totalWithInterest)}`
                    : `Sin interés · Total exacto: ${formatCLP(plan.totalWithInterest)}`}
                </Text>
                {plan.extraTotalVsNoInterest > 0 ? (
                  <Text style={styles.previewComparisonDiff}>
                    +{formatCLP(plan.extraMonthlyVsNoInterest)}/mes vs 0% · Interés/costos: +
                    {formatCLP(plan.extraTotalVsNoInterest)} (CAE ~
                    {plan.caeEquivalentPercent}%)
                  </Text>
                ) : (
                  <Text style={styles.previewComparisonZero}>
                    Ahorras intereses pagando en cuotas precio contado (0%)
                  </Text>
                )}
              </View>
            </View>

            {impact ? (
              <View
                style={[
                  styles.impactBanner,
                  !impact.fitsLimit
                    ? styles.impactBannerDanger
                    : !impact.fitsComfortably
                      ? styles.impactBannerWarn
                      : styles.impactBannerOk,
                ]}
              >
                <Text
                  style={[
                    styles.impactBannerText,
                    !impact.fitsLimit
                      ? { color: colors.danger }
                      : !impact.fitsComfortably
                        ? { color: colors.warning }
                        : { color: colors.success },
                  ]}
                >
                  {impact.statusMessage}
                </Text>
              </View>
            ) : null}

            {/* Tabla de Amortización Desplegable */}
            <Pressable
              onPress={() => {
                triggerAccordionAnimation();
                onPatch({ showSchedule: !draft.showSchedule });
              }}
              style={styles.scheduleToggleRow}
            >
              <Text style={styles.scheduleToggleText}>
                Tabla de amortización mes a mes ({plan.schedule.length} cuotas)
              </Text>
              <AccordionToggle
                expanded={draft.showSchedule}
                label={draft.showSchedule ? 'Ocultar' : 'Ver detalle'}
                onPress={() => {
                  triggerAccordionAnimation();
                  onPatch({ showSchedule: !draft.showSchedule });
                }}
              />
            </Pressable>

            {draft.showSchedule ? (
              <View style={styles.scheduleTable}>
                <View style={styles.scheduleHeaderRow}>
                  <Text style={[styles.scheduleCell, styles.scheduleColSmall]}>
                    #
                  </Text>
                  <Text style={[styles.scheduleCell, styles.scheduleColMes]}>
                    Mes
                  </Text>
                  <Text style={[styles.scheduleCell, styles.scheduleColMoney]}>
                    Cuota
                  </Text>
                  <Text style={[styles.scheduleCell, styles.scheduleColMoney]}>
                    Interés
                  </Text>
                  <Text style={[styles.scheduleCell, styles.scheduleColMoney]}>
                    Saldo
                  </Text>
                </View>
                {plan.schedule.map((row) => (
                  <View key={row.installmentNumber} style={styles.scheduleRow}>
                    <Text style={[styles.scheduleVal, styles.scheduleColSmall]}>
                      {row.installmentNumber}
                    </Text>
                    <Text style={[styles.scheduleVal, styles.scheduleColMes]}>
                      {row.periodLabel}
                    </Text>
                    <Text style={[styles.scheduleVal, styles.scheduleColMoney]}>
                      {formatCLP(row.quota)}
                    </Text>
                    <Text
                      style={[
                        styles.scheduleVal,
                        styles.scheduleColMoney,
                        row.interestPart > 0 && { color: colors.warning },
                      ]}
                    >
                      {formatCLP(row.interestPart)}
                    </Text>
                    <Text style={[styles.scheduleVal, styles.scheduleColMoney]}>
                      {formatCLP(row.remainingBalance)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Integración opcional con cuentas / checklist */}
        {selectedAcc && !options?.isEditingExisting ? (
          <View style={styles.applyOptionsBox}>
            <Pressable
              onPress={() =>
                onPatch({ applyToFinances: !draft.applyToFinances })
              }
              style={styles.checkboxRowCompact}
            >
              <View
                style={[
                  styles.checkboxSquare,
                  draft.applyToFinances && styles.checkboxSquareChecked,
                ]}
              >
                {draft.applyToFinances ? (
                  <Check size={12} color={colors.voltText} strokeWidth={3} />
                ) : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.applyOptionTitle}>
                  {isCard
                    ? `Aplicar a ${selectedAcc.name} y Gastos Fijos`
                    : isSavings
                      ? `Aplicar retiro desde ${selectedAcc.name}`
                      : `Aplicar desembolso desde ${selectedAcc.name}`}
                </Text>
                <Text style={styles.applyOptionSub}>
                  {isCard
                    ? 'Si lo activas, registrará esta compra en cuotas dentro de la tarjeta (descontando el cupo) y aparecerá en tu checklist mensual.'
                    : isSavings
                      ? 'Desactivado = solo planificación/simulación en Proyectos sin tocar tu saldo de ahorro actual.'
                      : 'Desactivado = solo planificación/simulación en Proyectos sin descontar de Billetera.'}
                </Text>
              </View>
            </Pressable>

            {draft.applyToFinances && (isSavings || isChecking) ? (
              <View style={styles.subApplyToggles}>
                <Pressable
                  onPress={() =>
                    onPatch({
                      deductSourceBalance: !draft.deductSourceBalance,
                    })
                  }
                  style={styles.checkboxRowCompact}
                >
                  <View
                    style={[
                      styles.checkboxSquare,
                      draft.deductSourceBalance && styles.checkboxSquareChecked,
                    ]}
                  >
                    {draft.deductSourceBalance ? (
                      <Check
                        size={12}
                        color={colors.voltText}
                        strokeWidth={3}
                      />
                    ) : null}
                  </View>
                  <Text style={styles.checkboxLabelCompact}>
                    {isSavings
                      ? `Descontar ${formatCLP(plan.principalAmount)} del saldo actual de ${selectedAcc.name}`
                      : `Registrar gasto de ${formatCLP(plan.principalAmount)} en Variables (${formatPeriodShort(plan.startPeriod)})`}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    onPatch({
                      createRepaymentRecurring: !draft.createRepaymentRecurring,
                    })
                  }
                  style={styles.checkboxRowCompact}
                >
                  <View
                    style={[
                      styles.checkboxSquare,
                      draft.createRepaymentRecurring &&
                        styles.checkboxSquareChecked,
                    ]}
                  >
                    {draft.createRepaymentRecurring ? (
                      <Check
                        size={12}
                        color={colors.voltText}
                        strokeWidth={3}
                      />
                    ) : null}
                  </View>
                  <Text style={styles.checkboxLabelCompact}>
                    Agregar cuota de reposición ({formatCLP(plan.monthlyInstallment)}/mes) al checklist de Gastos Fijos
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : options?.isEditingExisting ? (
          <View style={styles.editTrancheHintBox}>
            <Text style={styles.editTrancheHintText}>
              Al guardar se recalculan las cuotas y el total del proyecto sin volver a descontar tu saldo inicial. Cada mes que marques con check (✓) devolverá su cuota a{' '}
              {selectedAcc ? selectedAcc.name : 'la cuenta seleccionada'}.
            </Text>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <AmbientHeroCard
        capsuleLabel={`Proyectos & Vacaciones · ${formatPeriodFull(period)}`}
        capsuleIcon={
          <Compass
            size={12}
            color="#F5F7FA"
            strokeWidth={theme.icons.strokeWidth}
          />
        }
        flameCount={portfolioStats.activeCount}
        ringPercent={portfolioStats.amortizedPercent}
        eyebrowLabel="Saldo pendiente en proyectos"
        badgeText={
          portfolioStats.totalMonthlyQuota > 0
            ? `Cuota ${formatCLP(portfolioStats.totalMonthlyQuota)}/mes`
            : `${projects.length} proyecto(s)`
        }
        badgeArrow={portfolioStats.amortizedPercent > 0 ? '↑' : '•'}
        heroValue={formatCLP(portfolioStats.totalRemaining)}
        subtitle={`Capital proyectos ${formatCLP(portfolioStats.totalPrincipal)} · Interés est. ${formatCLP(portfolioStats.totalInterest)} · ${portfolioStats.amortizedPercent}% amortizado`}
        actions={[
          {
            id: 'new-project',
            label: showCreateForm ? 'Cerrar' : 'Nuevo',
            icon: <FintechAddIcon active={showCreateForm} />,
            onPress: () => {
              if (!showCreateForm) {
                resetCreateForm();
              }
              setShowCreateForm((prev) => !prev);
            },
            active: showCreateForm,
          },
          {
            id: 'filter-all',
            label: 'Todos',
            icon: <FintechGoalsIcon active={statusFilter === 'all'} />,
            onPress: () => setStatusFilter('all'),
            active: statusFilter === 'all',
          },
          {
            id: 'filter-active',
            label: 'En Curso',
            icon: <FintechCheckIcon active={statusFilter === 'active'} />,
            onPress: () => setStatusFilter('active'),
            active: statusFilter === 'active',
          },
        ]}
      />

      {/* KPIs Bento Resumen */}
      <View style={[styles.kpiGrid, isDesktop && styles.kpiGridDesktop]}>
        <View style={styles.kpiCard}>
          <View style={styles.kpiHeaderRow}>
            <View style={[styles.kpiIconBadge, styles.kpiBadgeNeutral]}>
              <Wallet
                size={15}
                color={colors.textPrimary}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <Text style={styles.kpiEyebrow}>CAPITAL PROYECTOS ACTIVOS</Text>
          </View>
          <Text style={styles.kpiValue}>
            {formatCLP(portfolioStats.totalPrincipal)}
          </Text>
          <Text style={styles.kpiSub}>
            {portfolioStats.activeCount} activo(s) · {portfolioStats.completedCount} completado(s)
          </Text>
        </View>

        <View style={styles.kpiCard}>
          <View style={styles.kpiHeaderRow}>
            <View style={[styles.kpiIconBadge, styles.kpiBadgeCoral]}>
              <Calendar
                size={15}
                color={colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <Text style={styles.kpiEyebrow}>CUOTA MENSUAL COMBINADA</Text>
          </View>
          <Text style={[styles.kpiValue, { color: colors.accentLink }]}>
            {formatCLP(portfolioStats.totalMonthlyQuota)}
          </Text>
          <Text style={styles.kpiSub}>
            Suma de cuotas vigentes de tus proyectos
          </Text>
        </View>

        <View style={styles.kpiCard}>
          <View style={styles.kpiHeaderRow}>
            <View style={[styles.kpiIconBadge, styles.kpiBadgeWarn]}>
              <Calculator
                size={15}
                color={colors.warning}
                strokeWidth={theme.icons.strokeWidth}
              />
            </View>
            <Text style={styles.kpiEyebrow}>COSTO FINANCIERO / INTERÉS</Text>
          </View>
          <Text
            style={[
              styles.kpiValue,
              {
                color:
                  portfolioStats.totalInterest > 0
                    ? colors.warning
                    : colors.success,
              },
            ]}
          >
            {formatCLP(portfolioStats.totalInterest)}
          </Text>
          <Text style={styles.kpiSub}>
            {portfolioStats.totalInterest === 0
              ? '100% financiado sin interés'
              : `Total c/interés: ${formatCLP(portfolioStats.totalWithInterest)}`}
          </Text>
        </View>
      </View>

      {/* Plantillas Rápidas de 1 Toque */}
      <GlassCard>
        <View style={styles.templatesHeaderRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.sectionEyebrow}>PLANTILLAS RÁPIDAS</Text>
            <Text style={styles.sectionTitle}>
              Planifica Vacaciones, Remodelaciones o Proyectos en Cuotas
            </Text>
          </View>
          <Pressable
            onPress={() => {
              if (!showCreateForm) resetCreateForm();
              setShowCreateForm((prev) => !prev);
            }}
            style={styles.addBtnPill}
          >
            <Plus
              size={14}
              color={colors.voltText}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.addBtnPillText}>
              {showCreateForm ? 'Cerrar' : 'Nuevo Proyecto'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.templatesWrap}>
          {PROJECT_CATEGORIES.map((meta) => (
            <Pressable
              key={meta.key}
              onPress={() => applyTemplate(meta)}
              style={({ pressed }) => [
                styles.templatePill,
                pressed && styles.pressed,
              ]}
            >
              {renderProjectCategoryIcon(
                meta.key,
                14,
                meta.color,
                theme.icons.strokeWidth
              )}
              <Text style={styles.templatePillText}>{meta.shortLabel}</Text>
            </Pressable>
          ))}
        </View>
      </GlassCard>

      {/* Formulario / Simulador de Nuevo Proyecto */}
      {showCreateForm ? (
        <GlassCard style={styles.formGlassCard}>
          <View style={styles.formTopHeader}>
            <View style={styles.formTopTitleRow}>
              <Sparkles
                size={16}
                color={colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.formTitle}>
                Nuevo Proyecto & Simulador de Cuotas
              </Text>
            </View>
            <Pressable
              onPress={() => setShowCreateForm(false)}
              style={styles.iconBtn}
            >
              <X
                size={16}
                color={colors.textSecondary}
                strokeWidth={theme.icons.strokeWidth}
              />
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldEyebrow}>TIPO DE PROYECTO</Text>
            <View style={styles.chipsWrap}>
              {PROJECT_CATEGORIES.map((cat) => {
                const selected = projectCategory === cat.key;
                return (
                  <Pressable
                    key={cat.key}
                    onPress={() => setProjectCategory(cat.key)}
                    style={[
                      styles.chip,
                      selected && {
                        borderColor: cat.color,
                        backgroundColor: `${cat.color}22`,
                      },
                    ]}
                  >
                    {renderProjectCategoryIcon(
                      cat.key,
                      13,
                      selected ? cat.color : colors.textSecondary,
                      theme.icons.strokeWidth
                    )}
                    <Text
                      style={[
                        styles.chipText,
                        selected && { color: cat.color, ...theme.typography.bodyBold },
                      ]}
                    >
                      {cat.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.twoCol, !isDesktop && styles.twoColMobile]}>
            <View style={styles.col}>
              <GlassInput
                label="Nombre del Proyecto / Vacaciones"
                placeholder="Ej. Vacaciones Brasil 2027, Remodelación Cocina"
                value={projectTitle}
                onChangeText={setProjectTitle}
              />
            </View>
            <View style={styles.col}>
              <GlassInput
                label="Notas opcionales"
                placeholder="Ej. Incluye vuelos, hotel y arriendos"
                value={projectNotes}
                onChangeText={setProjectNotes}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldEyebrow}>ESTADO INICIAL</Text>
            <View style={styles.chipsWrap}>
              {(['planning', 'active'] as ProjectStatus[]).map((st) => {
                const active = projectStatus === st;
                return (
                  <Pressable
                    key={st}
                    onPress={() => setProjectStatus(st)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {st === 'active'
                        ? 'En Curso (Ejecutando cuotas)'
                        : 'En Planificación'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Tramos de Financiamiento */}
          <View style={styles.tranchesEditorStack}>
            {trancheDrafts.map((draft, idx) =>
              renderTrancheEditor(
                draft,
                (patch) => updateDraftAt(idx, patch),
                {
                  showTitleInput: trancheDrafts.length > 1,
                  indexLabel:
                    trancheDrafts.length > 1
                      ? `TRAMO ${idx + 1} · CUENTA Y CUOTAS`
                      : 'CUENTA ORIGEN, CUOTAS E INTERÉS',
                  onRemove:
                    trancheDrafts.length > 1
                      ? () =>
                          setTrancheDrafts((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                      : undefined,
                }
              )
            )}

            <Pressable
              onPress={() =>
                setTrancheDrafts((prev) => [
                  ...prev,
                  makeDefaultTrancheDraft(usableAccounts, period, {
                    title: `Tramo ${prev.length + 1}`,
                    amount: '300000',
                  }),
                ])
              }
              style={styles.addTrancheOutlineBtn}
            >
              <Plus
                size={14}
                color={colors.accentLink}
                strokeWidth={theme.icons.strokeWidth}
              />
              <Text style={styles.addTrancheOutlineBtnText}>
                Dividir en otra cuenta (Agregar Tramo Mixto)
              </Text>
            </Pressable>
          </View>

          {/* Resumen Combinado si hay múltiples tramos */}
          {trancheDrafts.length > 1 ? (
            <View style={styles.combinedSummaryBanner}>
              <Text style={styles.combinedSummaryTitle}>
                RESUMEN COMBINADO ({trancheDrafts.length} TRAMOS)
              </Text>
              <Text style={styles.combinedSummaryValues}>
                Capital: {formatCLP(draftCombinedSummary.totalPrincipal)} · Cuota mensual inicial:{' '}
                {formatCLP(draftCombinedSummary.totalMonthlyQuota)} · Total c/interés:{' '}
                {formatCLP(draftCombinedSummary.totalWithInterest)}
              </Text>
            </View>
          ) : null}

          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

          <View style={[styles.twoCol, !isDesktop && styles.twoColMobile]}>
            <View style={styles.col}>
              <TeslaButton
                title="Guardar Proyecto"
                variant="accent"
                onPress={handleCreateProjectSubmit}
                loading={submittingProject}
              />
            </View>
            <View style={styles.col}>
              <TeslaButton
                title="Cancelar"
                variant="secondary"
                onPress={() => setShowCreateForm(false)}
              />
            </View>
          </View>
        </GlassCard>
      ) : null}

      {/* Filtros de estado */}
      {projects.length > 0 ? (
        <View style={styles.filterPillsRow}>
          {(
            [
              { id: 'all', label: `Todos (${projects.length})` },
              {
                id: 'active',
                label: `En Curso (${projects.filter((p) => p.status === 'active').length})`,
              },
              {
                id: 'planning',
                label: `Planificando (${projects.filter((p) => p.status === 'planning').length})`,
              },
              {
                id: 'completed',
                label: `Completados (${projects.filter((p) => p.status === 'completed').length})`,
              },
            ] as const
          ).map((f) => {
            const selected = statusFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setStatusFilter(f.id)}
                style={[styles.filterPill, selected && styles.filterPillSelected]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    selected && styles.filterPillTextSelected,
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Listado de Proyectos */}
      {filteredProjects.length === 0 ? (
        <GlassCard>
          <View style={styles.emptyBox}>
            <Compass
              size={28}
              color={colors.accentLink}
              strokeWidth={theme.icons.strokeWidth}
            />
            <Text style={styles.emptyTitle}>
              {projects.length === 0
                ? 'Aún no tienes proyectos o vacaciones registrados'
                : 'No hay proyectos en esta categoría de estado'}
            </Text>
            <Text style={styles.emptySub}>
              Crea un proyecto como Vacaciones o Remodelación, elige si usarás tu Cuenta Vista, Tarjeta de Crédito (con o sin interés) o Cuenta de Ahorro, y divide el monto en cuotas.
            </Text>
          </View>
        </GlassCard>
      ) : (
        <View style={styles.projectsStack}>
          {filteredProjects.map((project) => {
            const catMeta = getCategoryMeta(project.category);
            const statusMeta = getStatusMeta(project.status, theme);

            const projTotals = project.tranches.reduce(
              (acc, tr) => {
                const { paidCount, paidAmount } = getEffectivePaidSummary(tr);
                const remainingCount = Math.max(
                  0,
                  tr.installments_count - paidCount
                );
                acc.principal += tr.principal_amount;
                acc.totalWithInterest += tr.total_with_interest;
                acc.paidAmount += paidAmount;
                if (remainingCount > 0) {
                  acc.monthlyQuota += tr.monthly_installment;
                }
                acc.paidInstallments += paidCount;
                acc.totalInstallments += tr.installments_count;
                acc.returnedTotal += tr.returned_amount_total || 0;
                return acc;
              },
              {
                principal: 0,
                totalWithInterest: 0,
                paidAmount: 0,
                monthlyQuota: 0,
                paidInstallments: 0,
                totalInstallments: 0,
                returnedTotal: 0,
              }
            );

            const progressPct =
              projTotals.totalWithInterest > 0
                ? Math.min(
                    100,
                    Math.round(
                      (projTotals.paidAmount / projTotals.totalWithInterest) * 100
                    )
                  )
                : 0;
            const totalInterest = Math.max(
              0,
              projTotals.totalWithInterest - projTotals.principal
            );
            const hasLinkedItems = project.tranches.some((t) =>
              Boolean(t.linked_recurring_item_id)
            );
            const isEditingThisProject = editingProjectId === project.id;

            return (
              <GlassCard key={project.id} style={styles.projectCard}>
                {/* Cabecera del Proyecto */}
                <View style={styles.projectHeaderRow}>
                  <View style={styles.projectIdentityCol}>
                    <View style={styles.projectBadgesRow}>
                      <View
                        style={[
                          styles.catPill,
                          {
                            borderColor: `${catMeta.color}55`,
                            backgroundColor: `${catMeta.color}20`,
                          },
                        ]}
                      >
                        {renderProjectCategoryIcon(
                          project.category,
                          12,
                          catMeta.color,
                          theme.icons.strokeWidth
                        )}
                        <Text
                          style={[styles.catPillText, { color: catMeta.color }]}
                        >
                          {catMeta.shortLabel}
                        </Text>
                      </View>

                      <Pressable
                        onPress={() => {
                          const nextStatus: ProjectStatus =
                            project.status === 'planning'
                              ? 'active'
                              : project.status === 'active'
                                ? 'completed'
                                : 'planning';
                          onUpdateProject(project.id, { status: nextStatus });
                        }}
                        style={[
                          styles.statusPill,
                          {
                            borderColor: statusMeta.border,
                            backgroundColor: statusMeta.bg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: statusMeta.color },
                          ]}
                        >
                          {statusMeta.label}
                        </Text>
                      </Pressable>
                    </View>

                    <Text style={styles.projectTitle}>{project.title}</Text>
                    <Text style={styles.projectSubMeta}>
                      Inicio: {formatPeriodFull(project.start_period)} ·{' '}
                      {project.tranches.length}{' '}
                      {project.tranches.length === 1 ? 'tramo' : 'tramos'}
                      {project.notes ? ` · ${project.notes}` : ''}
                    </Text>
                  </View>

                  <View style={styles.projectActionsRight}>
                    <Pressable
                      onPress={() => openEditProject(project)}
                      style={[
                        styles.smallGhostBtn,
                        isEditingThisProject && styles.smallGhostBtnActive,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar proyecto ${project.title}`}
                    >
                      <Pencil
                        size={12}
                        color={
                          isEditingThisProject
                            ? colors.voltText
                            : colors.textPrimary
                        }
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text
                        style={[
                          styles.smallGhostBtnText,
                          isEditingThisProject &&
                            styles.smallGhostBtnTextActive,
                        ]}
                      >
                        {isEditingThisProject ? 'Cerrar' : 'Editar'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        if (addingTrancheToProjectId === project.id) {
                          setAddingTrancheToProjectId(null);
                        } else {
                          setEditingProjectId(null);
                          setEditProjectSingleTrancheDraft(null);
                          setEditingTrancheTarget(null);
                          setAddingTrancheToProjectId(project.id);
                          setExtraTrancheDraft(
                            makeDefaultTrancheDraft(usableAccounts, period, {
                              title: 'Tramo adicional',
                              amount: '300000',
                            })
                          );
                          setExtraTrancheError(null);
                        }
                      }}
                      style={styles.smallGhostBtn}
                    >
                      <Plus
                        size={13}
                        color={colors.textPrimary}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                      <Text style={styles.smallGhostBtnText}>Tramo</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        if (hasLinkedItems) {
                          setConfirmDeleteProjectId((prev) =>
                            prev === project.id ? null : project.id
                          );
                        } else {
                          onDeleteProject(project.id);
                        }
                      }}
                      style={styles.iconDeleteBtn}
                    >
                      <Trash2
                        size={14}
                        color={colors.danger}
                        strokeWidth={theme.icons.strokeWidth}
                      />
                    </Pressable>
                  </View>
                </View>

                {/* Formulario inline para editar el Proyecto (y su tramo si es proyecto de 1 tramo) */}
                {isEditingThisProject ? (
                  <View style={styles.inlineProjectEditBox}>
                    <View style={styles.inlineEditHeader}>
                      <View style={styles.trancheEditorTitleRow}>
                        <Pencil
                          size={13}
                          color={colors.accentLink}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                        <Text style={styles.trancheEditorHeaderText}>
                          EDITAR PROYECTO
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => {
                          setEditingProjectId(null);
                          setEditProjectSingleTrancheDraft(null);
                          setEditProjectError(null);
                        }}
                        style={styles.iconBtn}
                      >
                        <X
                          size={15}
                          color={colors.textSecondary}
                          strokeWidth={theme.icons.strokeWidth}
                        />
                      </Pressable>
                    </View>

                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldEyebrow}>TIPO DE PROYECTO</Text>
                      <View style={styles.chipsWrap}>
                        {PROJECT_CATEGORIES.map((cat) => {
                          const selected = editProjectCategory === cat.key;
                          return (
                            <Pressable
                              key={cat.key}
                              onPress={() => setEditProjectCategory(cat.key)}
                              style={[
                                styles.chip,
                                selected && {
                                  borderColor: cat.color,
                                  backgroundColor: `${cat.color}22`,
                                },
                              ]}
                            >
                              {renderProjectCategoryIcon(
                                cat.key,
                                13,
                                selected ? cat.color : colors.textSecondary,
                                theme.icons.strokeWidth
                              )}
                              <Text
                                style={[
                                  styles.chipText,
                                  selected && {
                                    color: cat.color,
                                    ...theme.typography.bodyBold,
                                  },
                                ]}
                              >
                                {cat.shortLabel}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <View
                      style={[styles.twoCol, !isDesktop && styles.twoColMobile]}
                    >
                      <View style={styles.col}>
                        <GlassInput
                          label="Nombre del Proyecto"
                          placeholder="Ej. Vacaciones Brasil 2027"
                          value={editProjectTitle}
                          onChangeText={setEditProjectTitle}
                        />
                      </View>
                      <View style={styles.col}>
                        <GlassInput
                          label="Mes de Inicio (YYYY-MM)"
                          placeholder={period}
                          value={editProjectStartPeriod}
                          onChangeText={setEditProjectStartPeriod}
                        />
                      </View>
                    </View>

                    <GlassInput
                      label="Notas opcionales"
                      placeholder="Ej. Incluye vuelos, hotel y arriendos"
                      value={editProjectNotes}
                      onChangeText={setEditProjectNotes}
                    />

                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldEyebrow}>ESTADO</Text>
                      <View style={styles.chipsWrap}>
                        {(
                          [
                            { key: 'planning', label: 'Planificando' },
                            { key: 'active', label: 'En Curso' },
                            { key: 'completed', label: 'Completado' },
                          ] as { key: ProjectStatus; label: string }[]
                        ).map((st) => {
                          const active = editProjectStatus === st.key;
                          return (
                            <Pressable
                              key={st.key}
                              onPress={() => setEditProjectStatus(st.key)}
                              style={[styles.chip, active && styles.chipActive]}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  active && styles.chipTextActive,
                                ]}
                              >
                                {st.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    {project.tranches.length === 1 &&
                    editProjectSingleTrancheDraft
                      ? renderTrancheEditor(
                          editProjectSingleTrancheDraft,
                          (patch) =>
                            setEditProjectSingleTrancheDraft((prev) =>
                              prev ? { ...prev, ...patch } : prev
                            ),
                          {
                            showTitleInput: false,
                            indexLabel: 'CUENTA ORIGEN, MONTO Y CUOTAS',
                            isEditingExisting: true,
                          }
                        )
                      : null}

                    {editProjectError ? (
                      <Text style={styles.errorText}>{editProjectError}</Text>
                    ) : null}

                    <View
                      style={[
                        styles.twoCol,
                        !isDesktop && styles.twoColMobile,
                      ]}
                    >
                      <View style={styles.col}>
                        <TeslaButton
                          title="Guardar Cambios"
                          variant="accent"
                          onPress={() => handleSaveEditProject(project)}
                          loading={submittingEditProject}
                        />
                      </View>
                      <View style={styles.col}>
                        <TeslaButton
                          title="Cancelar"
                          variant="secondary"
                          onPress={() => {
                            setEditingProjectId(null);
                            setEditProjectSingleTrancheDraft(null);
                            setEditProjectError(null);
                          }}
                        />
                      </View>
                    </View>
                  </View>
                ) : null}

                {confirmDeleteProjectId === project.id ? (
                  <View style={styles.deleteConfirmBanner}>
                    <Text style={styles.deleteConfirmText}>
                      Este proyecto tiene cuotas vinculadas a tus tarjetas o gastos fijos. ¿Cómo deseas eliminarlo?
                    </Text>
                    <View style={styles.deleteConfirmActions}>
                      <Pressable
                        onPress={() => {
                          setConfirmDeleteProjectId(null);
                          onDeleteProject(project.id, { deleteLinked: false });
                        }}
                        style={styles.deleteConfirmSecondaryBtn}
                      >
                        <Text style={styles.deleteConfirmSecondaryText}>
                          Solo Proyecto (conservar cuotas en tarjeta)
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setConfirmDeleteProjectId(null);
                          onDeleteProject(project.id, { deleteLinked: true });
                        }}
                        style={styles.deleteConfirmDangerBtn}
                      >
                        <Text style={styles.deleteConfirmDangerText}>
                          Eliminar Proyecto y Cuotas Vinculadas
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {/* Métricas globales del proyecto */}
                <View style={styles.projectMetricsStrip}>
                  <View style={styles.projectMetricBox}>
                    <Text style={styles.projectMetricLabel}>MONTO BASE</Text>
                    <Text style={styles.projectMetricValue}>
                      {formatCLP(projTotals.principal)}
                    </Text>
                  </View>
                  <View style={styles.projectMetricBox}>
                    <Text style={styles.projectMetricLabel}>CUOTA MENSUAL</Text>
                    <Text
                      style={[
                        styles.projectMetricValue,
                        { color: colors.accentLink },
                      ]}
                    >
                      {formatCLP(projTotals.monthlyQuota)}
                    </Text>
                  </View>
                  <View style={styles.projectMetricBox}>
                    <Text style={styles.projectMetricLabel}>INTERÉS EST.</Text>
                    <Text
                      style={[
                        styles.projectMetricValue,
                        {
                          color:
                            totalInterest > 0 ? colors.warning : colors.success,
                        },
                      ]}
                    >
                      {totalInterest > 0 ? `+${formatCLP(totalInterest)}` : '$0 (0%)'}
                    </Text>
                  </View>
                  <View style={styles.projectMetricBox}>
                    <Text style={styles.projectMetricLabel}>PROGRESO</Text>
                    <Text style={styles.projectMetricValue}>
                      {projTotals.paidInstallments}/{projTotals.totalInstallments} ({progressPct}%)
                    </Text>
                  </View>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${progressPct}%`,
                        backgroundColor:
                          progressPct === 100 ? colors.success : colors.accent,
                      },
                    ]}
                  />
                </View>

                {/* Formulario inline para agregar un nuevo tramo al proyecto */}
                {addingTrancheToProjectId === project.id ? (
                  <View style={styles.inlineTrancheAddBox}>
                    {renderTrancheEditor(
                      extraTrancheDraft,
                      (patch) =>
                        setExtraTrancheDraft((prev) => ({ ...prev, ...patch })),
                      {
                        showTitleInput: true,
                        indexLabel: `AGREGAR TRAMO A "${project.title.toUpperCase()}"`,
                      }
                    )}
                    {extraTrancheError ? (
                      <Text style={styles.errorText}>{extraTrancheError}</Text>
                    ) : null}
                    <View
                      style={[
                        styles.twoCol,
                        !isDesktop && styles.twoColMobile,
                        { marginTop: 6 },
                      ]}
                    >
                      <View style={styles.col}>
                        <TeslaButton
                          title="Agregar Tramo"
                          variant="accent"
                          onPress={() => handleSaveExtraTranche(project)}
                          loading={submittingExtraTranche}
                        />
                      </View>
                      <View style={styles.col}>
                        <TeslaButton
                          title="Cancelar"
                          variant="secondary"
                          onPress={() => setAddingTrancheToProjectId(null)}
                        />
                      </View>
                    </View>
                  </View>
                ) : null}

                {/* Desglose de Tramos */}
                <View style={styles.tranchesList}>
                  {project.tranches.map((tranche) => {
                    const {
                      plan: tranchePlan,
                      paidSet,
                      paidCount: effectivePaid,
                    } = getEffectivePaidSummary(tranche);
                    const isExpanded = Boolean(
                      expandedTrancheSchedules[tranche.id]
                    );
                    const linkedItem = tranche.linked_recurring_item_id
                      ? recurringById.get(tranche.linked_recurring_item_id)
                      : undefined;
                    const resolvedAccount = tranche.account_id
                      ? accounts.find((a) => a.id === tranche.account_id)
                      : undefined;
                    const accDisplayName =
                      tranche.account_name ||
                      resolvedAccount?.name ||
                      getAccountTypeLabel(tranche.account_type_snapshot);
                    const effectiveAccType =
                      resolvedAccount &&
                      (resolvedAccount.type === 'checking' ||
                        resolvedAccount.type === 'credit_card' ||
                        resolvedAccount.type === 'savings')
                        ? resolvedAccount.type
                        : tranche.account_type_snapshot;
                    const returnedTotal = tranche.returned_amount_total || 0;
                    const isEditingThisTranche =
                      editingTrancheTarget?.projectId === project.id &&
                      editingTrancheTarget?.trancheId === tranche.id;
                    const feedback = trancheFeedbackMap[tranche.id];
                    const visibleQuickMonths = isExpanded
                      ? tranchePlan.schedule
                      : tranchePlan.schedule.slice(0, 12);
                    const hiddenMonthsCount = Math.max(
                      0,
                      tranchePlan.schedule.length - visibleQuickMonths.length
                    );

                    return (
                      <View key={tranche.id} style={styles.trancheRowCard}>
                        <View style={styles.trancheRowTop}>
                          <View style={styles.trancheInfoCol}>
                            <View style={styles.trancheTitleRow}>
                              <Text style={styles.trancheTitle}>
                                {tranche.title}
                              </Text>
                              <View style={styles.accountBadge}>
                                {renderAccountTypeIcon(
                                  effectiveAccType,
                                  11,
                                  colors.textSecondary,
                                  theme.icons.strokeWidth
                                )}
                                <Text style={styles.accountBadgeText}>
                                  {accDisplayName}
                                </Text>
                              </View>
                              {linkedItem ? (
                                <View style={styles.syncedPill}>
                                  <CheckCircle2
                                    size={11}
                                    color={colors.success}
                                    strokeWidth={theme.icons.strokeWidth}
                                  />
                                  <Text style={styles.syncedPillText}>
                                    Sincronizado en Fijos/Tarjeta
                                  </Text>
                                </View>
                              ) : null}
                              {returnedTotal > 0 ? (
                                <View style={styles.returnedPill}>
                                  <RotateCcw
                                    size={10}
                                    color={colors.success}
                                    strokeWidth={2.2}
                                  />
                                  <Text style={styles.returnedPillText}>
                                    +{formatCLP(returnedTotal)}{' '}
                                    {effectiveAccType === 'credit_card'
                                      ? 'cupo liberado'
                                      : 'devuelto'}
                                  </Text>
                                </View>
                              ) : null}
                            </View>

                            <Text style={styles.trancheMetaText}>
                              Capital: {formatCLP(tranche.principal_amount)} ·{' '}
                              {tranche.installments_count} cuotas ·{' '}
                              {tranche.monthly_interest_rate > 0
                                ? `${tranche.monthly_interest_rate}%/mes (Total ${formatCLP(tranche.total_with_interest)})`
                                : 'Sin interés (0%)'}{' '}
                              · {formatPeriodShort(tranche.start_period)} →{' '}
                              {formatPeriodShort(tranchePlan.endPeriod)}
                            </Text>
                          </View>

                          <View style={styles.trancheRightCol}>
                            <Text style={styles.trancheQuotaValue}>
                              {formatCLP(tranche.monthly_installment)}
                              <Text style={styles.trancheQuotaSuffix}>/mes</Text>
                            </Text>
                            <View style={styles.trancheProgressControls}>
                              <Text style={styles.stepQuotaLabel}>
                                {effectivePaid}/{tranche.installments_count}{' '}
                                {effectivePaid === 1 ? 'mes' : 'meses'}
                              </Text>

                              <Pressable
                                onPress={() =>
                                  openEditTranche(project, tranche)
                                }
                                style={[
                                  styles.trancheEditBtn,
                                  isEditingThisTranche &&
                                    styles.trancheEditBtnActive,
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel={`Editar tramo ${tranche.title}`}
                              >
                                <Pencil
                                  size={12}
                                  color={
                                    isEditingThisTranche
                                      ? colors.voltText
                                      : colors.textSecondary
                                  }
                                  strokeWidth={theme.icons.strokeWidth}
                                />
                              </Pressable>

                              {project.tranches.length > 1 ? (
                                <Pressable
                                  onPress={() =>
                                    onDeleteProjectTranche(
                                      project.id,
                                      tranche.id,
                                      { deleteLinked: Boolean(linkedItem) }
                                    )
                                  }
                                  style={styles.trancheTrashBtn}
                                >
                                  <Trash2
                                    size={12}
                                    color={colors.textMuted}
                                    strokeWidth={theme.icons.strokeWidth}
                                  />
                                </Pressable>
                              ) : null}
                            </View>
                          </View>
                        </View>

                        {/* Editor inline del tramo */}
                        {isEditingThisTranche ? (
                          <View style={styles.inlineTrancheEditBox}>
                            {renderTrancheEditor(
                              editTrancheDraft,
                              (patch) =>
                                setEditTrancheDraft((prev) => ({
                                  ...prev,
                                  ...patch,
                                })),
                              {
                                showTitleInput: true,
                                indexLabel: `EDITAR TRAMO · ${tranche.title.toUpperCase()}`,
                                isEditingExisting: true,
                              }
                            )}
                            {editTrancheError ? (
                              <Text style={styles.errorText}>
                                {editTrancheError}
                              </Text>
                            ) : null}
                            <View
                              style={[
                                styles.twoCol,
                                !isDesktop && styles.twoColMobile,
                              ]}
                            >
                              <View style={styles.col}>
                                <TeslaButton
                                  title="Guardar Tramo"
                                  variant="accent"
                                  onPress={() =>
                                    handleSaveEditTranche(project, tranche)
                                  }
                                  loading={submittingEditTranche}
                                />
                              </View>
                              <View style={styles.col}>
                                <TeslaButton
                                  title="Cancelar"
                                  variant="secondary"
                                  onPress={() => setEditingTrancheTarget(null)}
                                />
                              </View>
                            </View>
                          </View>
                        ) : null}

                        {/* Checklist mensual interactivo: marcar mes devuelve dinero a la cuenta */}
                        <View style={styles.monthChecklistSection}>
                          <Text style={styles.monthChecklistHelper}>
                            {tranche.account_id
                              ? effectiveAccType === 'credit_card'
                                ? `Marca cada mes (✓) para pagar la cuota y liberar cupo en ${accDisplayName}`
                                : `Marca cada mes (✓) para devolver ${formatCLP(tranche.monthly_installment)} a ${accDisplayName}`
                              : 'Marca cada mes pagado (✓) · Edita el tramo para asignar una cuenta y devolver el dinero'}
                          </Text>

                          <View style={styles.monthChecksWrap}>
                            {visibleQuickMonths.map((row) => {
                              const isRowPaid = paidSet.has(row.period);
                              const rowToggleKey = `${tranche.id}:${row.period}`;
                              const isToggling =
                                togglingMonthKey === rowToggleKey;

                              return (
                                <Pressable
                                  key={row.period}
                                  disabled={isToggling}
                                  onPress={() =>
                                    handleToggleMonthCheck(
                                      project,
                                      tranche,
                                      row,
                                      !isRowPaid
                                    )
                                  }
                                  accessibilityRole="checkbox"
                                  accessibilityState={{ checked: isRowPaid }}
                                  accessibilityLabel={`Cuota ${row.installmentNumber} ${row.periodLabel} ${formatCLP(row.quota)}`}
                                  style={({ pressed }) => [
                                    styles.monthCheckPill,
                                    isRowPaid && styles.monthCheckPillChecked,
                                    isToggling && styles.monthCheckPillBusy,
                                    pressed && styles.pressed,
                                  ]}
                                >
                                  <View
                                    style={[
                                      styles.monthCheckCircle,
                                      isRowPaid &&
                                        styles.monthCheckCircleChecked,
                                    ]}
                                  >
                                    {isRowPaid ? (
                                      <Check
                                        size={10}
                                        color="#FFFFFF"
                                        strokeWidth={3}
                                      />
                                    ) : null}
                                  </View>
                                  <View style={styles.monthCheckTextCol}>
                                    <Text
                                      style={[
                                        styles.monthCheckLabel,
                                        isRowPaid &&
                                          styles.monthCheckLabelChecked,
                                      ]}
                                    >
                                      {row.periodLabel}
                                    </Text>
                                    <Text
                                      style={[
                                        styles.monthCheckAmount,
                                        isRowPaid &&
                                          styles.monthCheckAmountChecked,
                                      ]}
                                    >
                                      {formatCLP(row.quota)}
                                    </Text>
                                  </View>
                                </Pressable>
                              );
                            })}

                            {hiddenMonthsCount > 0 ? (
                              <Pressable
                                onPress={() => {
                                  triggerAccordionAnimation();
                                  setExpandedTrancheSchedules((prev) => ({
                                    ...prev,
                                    [tranche.id]: true,
                                  }));
                                }}
                                style={styles.monthMorePill}
                              >
                                <Text style={styles.monthMorePillText}>
                                  +{hiddenMonthsCount} meses
                                </Text>
                              </Pressable>
                            ) : null}
                          </View>

                          {feedback ? (
                            <View
                              style={[
                                styles.refundFeedbackBanner,
                                feedback.tone === 'success'
                                  ? styles.refundFeedbackSuccess
                                  : feedback.tone === 'error'
                                    ? styles.refundFeedbackError
                                    : styles.refundFeedbackNeutral,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.refundFeedbackText,
                                  feedback.tone === 'success'
                                    ? { color: colors.success }
                                    : feedback.tone === 'error'
                                      ? { color: colors.danger }
                                      : { color: colors.textSecondary },
                                ]}
                              >
                                {feedback.message}
                              </Text>
                              <Pressable
                                onPress={() =>
                                  setTrancheFeedbackMap((prev) => {
                                    const next = { ...prev };
                                    delete next[tranche.id];
                                    return next;
                                  })
                                }
                                hitSlop={6}
                              >
                                <X
                                  size={12}
                                  color={colors.textMuted}
                                  strokeWidth={theme.icons.strokeWidth}
                                />
                              </Pressable>
                            </View>
                          ) : null}
                        </View>

                        <Pressable
                          onPress={() => {
                            triggerAccordionAnimation();
                            setExpandedTrancheSchedules((prev) => ({
                              ...prev,
                              [tranche.id]: !prev[tranche.id],
                            }));
                          }}
                          style={styles.trancheScheduleLink}
                        >
                          <Text style={styles.trancheScheduleLinkText}>
                            {isExpanded
                              ? 'Ocultar tabla de amortización'
                              : `Ver tabla de amortización (${tranche.installments_count} cuotas)`}
                          </Text>
                        </Pressable>

                        {isExpanded ? (
                          <View style={styles.scheduleTable}>
                            <View style={styles.scheduleHeaderRow}>
                              <Text
                                style={[
                                  styles.scheduleCell,
                                  styles.scheduleColCheck,
                                ]}
                              >
                                ✓
                              </Text>
                              <Text
                                style={[
                                  styles.scheduleCell,
                                  styles.scheduleColSmall,
                                ]}
                              >
                                #
                              </Text>
                              <Text
                                style={[styles.scheduleCell, styles.scheduleColMes]}
                              >
                                Mes
                              </Text>
                              <Text
                                style={[
                                  styles.scheduleCell,
                                  styles.scheduleColMoney,
                                ]}
                              >
                                Cuota
                              </Text>
                              <Text
                                style={[
                                  styles.scheduleCell,
                                  styles.scheduleColMoney,
                                ]}
                              >
                                Interés
                              </Text>
                              <Text
                                style={[
                                  styles.scheduleCell,
                                  styles.scheduleColMoney,
                                ]}
                              >
                                Saldo
                              </Text>
                            </View>
                            {tranchePlan.schedule.map((row) => {
                              const isRowPaid = paidSet.has(row.period);
                              const rowToggleKey = `${tranche.id}:${row.period}`;
                              const isToggling =
                                togglingMonthKey === rowToggleKey;

                              return (
                                <Pressable
                                  key={row.installmentNumber}
                                  disabled={isToggling}
                                  onPress={() =>
                                    handleToggleMonthCheck(
                                      project,
                                      tranche,
                                      row,
                                      !isRowPaid
                                    )
                                  }
                                  style={({ pressed }) => [
                                    styles.scheduleRow,
                                    isRowPaid && styles.scheduleRowPaid,
                                    isToggling && styles.monthCheckPillBusy,
                                    pressed && styles.pressed,
                                  ]}
                                >
                                  <View style={styles.scheduleColCheck}>
                                    <View
                                      style={[
                                        styles.scheduleCheckBox,
                                        isRowPaid &&
                                          styles.scheduleCheckBoxChecked,
                                      ]}
                                    >
                                      {isRowPaid ? (
                                        <Check
                                          size={10}
                                          color="#FFFFFF"
                                          strokeWidth={3}
                                        />
                                      ) : null}
                                    </View>
                                  </View>
                                  <Text
                                    style={[
                                      styles.scheduleVal,
                                      styles.scheduleColSmall,
                                    ]}
                                  >
                                    {row.installmentNumber}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.scheduleVal,
                                      styles.scheduleColMes,
                                      isRowPaid && { color: colors.success },
                                    ]}
                                  >
                                    {row.periodLabel}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.scheduleVal,
                                      styles.scheduleColMoney,
                                    ]}
                                  >
                                    {formatCLP(row.quota)}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.scheduleVal,
                                      styles.scheduleColMoney,
                                    ]}
                                  >
                                    {formatCLP(row.interestPart)}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.scheduleVal,
                                      styles.scheduleColMoney,
                                    ]}
                                  >
                                    {formatCLP(row.remainingBalance)}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              </GlassCard>
            );
          })}
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    width: '100%' as const,
    gap: 14,
  },
  kpiGrid: {
    flexDirection: 'column' as const,
    gap: 10,
  },
  kpiGridDesktop: {
    flexDirection: 'row' as const,
  },
  kpiCard: {
    flex: 1,
    padding: 16,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    gap: 6,
  },
  kpiHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  kpiIconBadge: {
    width: 30,
    height: 30,
    borderRadius: theme.radius.xs,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
  },
  kpiBadgeNeutral: {
    backgroundColor: theme.colors.pillBg,
    borderColor: theme.colors.glassBorder,
  },
  kpiBadgeCoral: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentBorder,
  },
  kpiBadgeWarn: {
    backgroundColor: theme.colors.warningSoft,
    borderColor: theme.colors.warningBorder,
  },
  kpiEyebrow: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
    flexShrink: 1,
  },
  kpiValue: {
    color: theme.colors.textPrimary,
    fontSize: 22,
    ...theme.typography.kpi,
  },
  kpiSub: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.caption,
  },
  templatesHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
    flexWrap: 'wrap' as const,
  },
  sectionEyebrow: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    ...theme.typography.sectionTitle,
  },
  addBtnPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.voltBg,
  },
  addBtnPillText: {
    color: theme.colors.voltText,
    fontSize: 12,
    ...theme.typography.bodyBold,
  },
  templatesWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    marginTop: 12,
  },
  templatePill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.surfaceTonal,
  },
  templatePillText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  formGlassCard: {
    gap: 14,
  },
  formTopHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  formTopTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  formTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    ...theme.typography.cardTitle,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldEyebrow: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  twoCol: {
    flexDirection: 'row' as const,
    gap: 12,
  },
  twoColMobile: {
    flexDirection: 'column' as const,
    gap: 10,
  },
  col: {
    flex: 1,
  },
  chipsWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 7,
  },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  chipActive: {
    borderColor: theme.colors.voltBg,
    backgroundColor: theme.colors.voltBg,
  },
  chipText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  chipTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  tranchesEditorStack: {
    gap: 12,
  },
  trancheEditorCard: {
    padding: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.surfaceTonal,
    gap: 12,
  },
  trancheEditorHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  trancheEditorTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  trancheEditorHeaderText: {
    color: theme.colors.textPrimary,
    ...theme.typography.eyebrow,
  },
  removeDraftBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.dangerSoft,
  },
  removeDraftBtnText: {
    color: theme.colors.danger,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  accountsChipsGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  accountPickerChip: {
    minWidth: 132,
    maxWidth: '100%' as const,
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    gap: 3,
  },
  accountPickerChipSelected: {
    borderColor: theme.colors.voltBg,
    backgroundColor: theme.colors.voltBg,
  },
  accountPickerTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  accountPickerName: {
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    ...theme.typography.bodySemiBold,
    flexShrink: 1,
  },
  accountPickerNameSelected: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  accountPickerMeta: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.caption,
    ...theme.typography.tabular,
  },
  accountPickerMetaSelected: {
    color: theme.colors.voltText,
    opacity: 0.85,
  },
  helperWarningText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.body,
  },
  segmentRow: {
    flexDirection: 'row' as const,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.inputBg,
    padding: 3,
    gap: 4,
  },
  segmentOption: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
    alignItems: 'center' as const,
  },
  segmentOptionActive: {
    backgroundColor: theme.colors.voltBg,
  },
  segmentOptionText: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    ...theme.typography.bodySemiBold,
  },
  segmentOptionTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  interestBox: {
    marginTop: 6,
    padding: 12,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    gap: 10,
  },
  interestHintText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    ...theme.typography.caption,
  },
  checkboxRowCompact: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 8,
    paddingVertical: 4,
  },
  checkboxSquare: {
    width: 18,
    height: 18,
    flexShrink: 0,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginTop: 1,
  },
  checkboxSquareChecked: {
    borderColor: theme.colors.voltBg,
    backgroundColor: theme.colors.voltBg,
  },
  checkboxLabelCompact: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    ...theme.typography.body,
  },
  tmcWarningBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    padding: 10,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.warningSoft,
    borderWidth: 1,
    borderColor: theme.colors.warningBorder,
  },
  tmcWarningText: {
    flex: 1,
    color: theme.colors.warning,
    fontSize: 11.5,
    ...theme.typography.bodyMedium,
  },
  previewCard: {
    padding: 12,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.card,
    gap: 10,
  },
  previewTopRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  previewMetricCol: {
    gap: 2,
  },
  previewEyebrow: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  previewMainAmount: {
    color: theme.colors.textPrimary,
    fontSize: 22,
    ...theme.typography.kpi,
  },
  previewPerMonth: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    ...theme.typography.bodyMedium,
  },
  previewSubText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    ...theme.typography.caption,
  },
  previewComparisonBox: {
    justifyContent: 'center' as const,
    gap: 3,
    flexShrink: 1,
  },
  previewComparisonTitle: {
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  previewComparisonDiff: {
    color: theme.colors.warning,
    fontSize: 11.5,
    ...theme.typography.bodyMedium,
    ...theme.typography.tabular,
  },
  previewComparisonZero: {
    color: theme.colors.success,
    fontSize: 11.5,
    ...theme.typography.bodyMedium,
  },
  impactBanner: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
  },
  impactBannerOk: {
    backgroundColor: theme.colors.successSoft,
    borderColor: theme.colors.successBorder,
  },
  impactBannerWarn: {
    backgroundColor: theme.colors.warningSoft,
    borderColor: theme.colors.warningBorder,
  },
  impactBannerDanger: {
    backgroundColor: theme.colors.dangerSoft,
    borderColor: theme.colors.dangerBorder,
  },
  impactBannerText: {
    fontSize: 11.5,
    ...theme.typography.bodyMedium,
  },
  scheduleToggleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  scheduleToggleText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  scheduleTable: {
    borderRadius: theme.radius.xs,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.inputBg,
    overflow: 'hidden' as const,
  },
  scheduleHeaderRow: {
    flexDirection: 'row' as const,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: theme.colors.pillBg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  scheduleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  scheduleRowPaid: {
    backgroundColor: theme.colors.successSoft,
  },
  scheduleCell: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  scheduleVal: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    ...theme.typography.body,
    ...theme.typography.tabular,
  },
  scheduleColCheck: {
    width: 24,
    alignItems: 'flex-start' as const,
    justifyContent: 'center' as const,
  },
  scheduleCheckBox: {
    width: 16,
    height: 16,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.card,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  scheduleCheckBoxChecked: {
    borderColor: theme.colors.success,
    backgroundColor: theme.colors.success,
  },
  scheduleColSmall: {
    width: 26,
  },
  scheduleColMes: {
    flex: 1.1,
  },
  scheduleColMoney: {
    flex: 1,
    textAlign: 'right' as const,
  },
  applyOptionsBox: {
    padding: 10,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.card,
    gap: 8,
  },
  applyOptionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    ...theme.typography.bodySemiBold,
  },
  applyOptionSub: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    ...theme.typography.caption,
  },
  subApplyToggles: {
    paddingLeft: 24,
    gap: 6,
  },
  addTrancheOutlineBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    paddingVertical: 10,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed' as const,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  addTrancheOutlineBtnText: {
    color: theme.colors.accentLink,
    fontSize: 12.5,
    ...theme.typography.bodySemiBold,
  },
  combinedSummaryBanner: {
    padding: 12,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    gap: 4,
  },
  combinedSummaryTitle: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  combinedSummaryValues: {
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  filterPillsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  filterPillSelected: {
    borderColor: theme.colors.voltBg,
    backgroundColor: theme.colors.voltBg,
  },
  filterPillText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.bodySemiBold,
  },
  filterPillTextSelected: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  emptyBox: {
    alignItems: 'center' as const,
    paddingVertical: 20,
    gap: 8,
  },
  emptyTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    textAlign: 'center' as const,
    ...theme.typography.cardTitle,
  },
  emptySub: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    textAlign: 'center' as const,
    lineHeight: 18,
    maxWidth: 480,
    ...theme.typography.body,
  },
  projectsStack: {
    gap: 14,
  },
  projectCard: {
    gap: 12,
  },
  projectHeaderRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    gap: 10,
  },
  projectIdentityCol: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  projectBadgesRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  catPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 11,
    ...theme.typography.bodyBold,
  },
  projectTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    ...theme.typography.cardTitle,
  },
  projectSubMeta: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    ...theme.typography.caption,
  },
  projectActionsRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  smallGhostBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  smallGhostBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
  },
  iconDeleteBtn: {
    width: 30,
    height: 30,
    flexShrink: 0,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.dangerSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  deleteConfirmBanner: {
    padding: 12,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.dangerSoft,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder,
    gap: 8,
  },
  deleteConfirmText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    ...theme.typography.bodyMedium,
  },
  deleteConfirmActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  deleteConfirmSecondaryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
  },
  deleteConfirmSecondaryText: {
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
  },
  deleteConfirmDangerBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.danger,
  },
  deleteConfirmDangerText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    ...theme.typography.bodyBold,
  },
  projectMetricsStrip: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  projectMetricBox: {
    flex: 1,
    minWidth: 120,
    maxWidth: '100%' as const,
    padding: 10,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceTonal,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    gap: 2,
  },
  projectMetricLabel: {
    color: theme.colors.textSecondary,
    ...theme.typography.eyebrow,
  },
  projectMetricValue: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    ...theme.typography.kpi,
  },
  progressTrack: {
    height: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    overflow: 'hidden' as const,
  },
  progressFill: {
    height: '100%' as const,
    borderRadius: theme.radius.pill,
  },
  inlineTrancheAddBox: {
    gap: 8,
  },
  tranchesList: {
    gap: 10,
  },
  trancheRowCard: {
    padding: 12,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: 8,
  },
  trancheRowTop: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    flexWrap: 'wrap' as const,
    gap: 10,
  },
  trancheInfoCol: {
    flex: 1,
    minWidth: 150,
    maxWidth: '100%' as const,
    gap: 4,
  },
  trancheTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  trancheTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    ...theme.typography.bodySemiBold,
  },
  accountBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.pillBg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  accountBadgeText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.bodyMedium,
  },
  syncedPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.successSoft,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
  },
  syncedPillText: {
    color: theme.colors.success,
    fontSize: 10.5,
    ...theme.typography.bodySemiBold,
  },
  trancheMetaText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    ...theme.typography.caption,
    ...theme.typography.tabular,
  },
  trancheRightCol: {
    alignItems: 'flex-end' as const,
    gap: 6,
  },
  trancheQuotaValue: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    ...theme.typography.kpi,
  },
  trancheQuotaSuffix: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    ...theme.typography.body,
  },
  trancheProgressControls: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  stepQuotaLabel: {
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  trancheTrashBtn: {
    width: 24,
    height: 24,
    borderRadius: theme.radius.pill,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  trancheScheduleLink: {
    alignSelf: 'flex-start' as const,
    paddingTop: 2,
  },
  trancheScheduleLinkText: {
    color: theme.colors.accentLink,
    fontSize: 11.5,
    ...theme.typography.bodySemiBold,
  },
  smallGhostBtnActive: {
    borderColor: theme.colors.voltBg,
    backgroundColor: theme.colors.voltBg,
  },
  smallGhostBtnTextActive: {
    color: theme.colors.voltText,
    ...theme.typography.bodyBold,
  },
  inlineProjectEditBox: {
    padding: 12,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.surfaceTonal,
    gap: 10,
  },
  inlineEditHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  inlineTrancheEditBox: {
    gap: 8,
    paddingTop: 4,
  },
  editTrancheHintBox: {
    padding: 10,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    backgroundColor: theme.colors.pillBg,
  },
  editTrancheHintText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    ...theme.typography.caption,
  },
  returnedPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.successSoft,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
  },
  returnedPillText: {
    color: theme.colors.success,
    fontSize: 10.5,
    ...theme.typography.bodySemiBold,
    ...theme.typography.tabular,
  },
  trancheEditBtn: {
    width: 26,
    height: 26,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.card,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  trancheEditBtnActive: {
    borderColor: theme.colors.voltBg,
    backgroundColor: theme.colors.voltBg,
  },
  monthChecklistSection: {
    gap: 7,
    paddingTop: 2,
  },
  monthChecklistHelper: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    ...theme.typography.caption,
  },
  monthChecksWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  monthCheckPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.card,
  },
  monthCheckPillChecked: {
    borderColor: theme.colors.successBorder,
    backgroundColor: theme.colors.successSoft,
  },
  monthCheckPillBusy: {
    opacity: 0.55,
  },
  monthCheckCircle: {
    width: 16,
    height: 16,
    borderRadius: theme.radius.pill,
    borderWidth: 1.5,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.inputBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  monthCheckCircleChecked: {
    borderColor: theme.colors.success,
    backgroundColor: theme.colors.success,
  },
  monthCheckTextCol: {
    gap: 1,
  },
  monthCheckLabel: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  monthCheckLabelChecked: {
    color: theme.colors.success,
    ...theme.typography.bodyBold,
  },
  monthCheckAmount: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    ...theme.typography.caption,
    ...theme.typography.tabular,
  },
  monthCheckAmountChecked: {
    color: theme.colors.success,
  },
  monthMorePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed' as const,
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  monthMorePillText: {
    color: theme.colors.accentLink,
    fontSize: 11,
    ...theme.typography.bodySemiBold,
  },
  refundFeedbackBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: theme.radius.xs,
    borderWidth: 1,
  },
  refundFeedbackSuccess: {
    backgroundColor: theme.colors.successSoft,
    borderColor: theme.colors.successBorder,
  },
  refundFeedbackError: {
    backgroundColor: theme.colors.dangerSoft,
    borderColor: theme.colors.dangerBorder,
  },
  refundFeedbackNeutral: {
    backgroundColor: theme.colors.pillBg,
    borderColor: theme.colors.glassBorder,
  },
  refundFeedbackText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    ...theme.typography.bodyMedium,
  },
  pressed: {
    opacity: 0.85,
  },
});
