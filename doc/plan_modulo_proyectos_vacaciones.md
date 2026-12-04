# ✈️ Plan de Trabajo — Módulo de Proyectos & Vacaciones (Financiamiento en Cuotas Con/Sin Interés)

> **Planificador y Gestor de Compras Mayores Multi-Cuenta (Vacaciones, Remodelaciones, Eventos y Proyectos)**  
> **Fecha:** 30 de noviembre de 2026  
> **Estado:** Implementado (Fases 1–4)  
> **Stack:** Expo 52 + React Native + Cloudflare Workers (Hono) + Cloudflare D1 · Sistema Visual *Titanium Monochrome + Coral Red*

---

## 1. Objetivo y Diferenciación Respecto a Módulos Existentes

Actualmente FinanzApp cuenta con **Compras Futuras** (`src/components/finance/FuturePurchasesSection.tsx`), enfocado en evaluar *antes de comprar* la viabilidad de ítems individuales o suscripciones. Sin embargo, para gastos mayores como **vacaciones, remodelación del hogar, celebraciones o reparaciones grandes**, este módulo dedicado permite:

1. **Financiar un proyecto usando el dinero desde cualquiera de tus cuentas** (o combinando más de una):
   - **Cuenta Vista / Corriente (`checking`)**
   - **Tarjeta de Crédito (`credit_card`)** — verificando el **cupo disponible real** y permitiendo elegir entre **Sin Interés (`0%`)** o **Con Interés aproximado de Tarjeta de Crédito en Chile** (editable).
   - **Cuenta de Ahorro (`savings`)** — permitiendo usar saldo acumulado y dividirlo en cuotas de **reposición ("auto-préstamo")** con `0%` o compensando la rentabilidad anual de la cuenta.
2. **Dividir el monto utilizado en $N$ cuotas mensuales** con cálculo transparente de cuota fija, total de intereses, **CTC (Costo Total del Crédito)**, **CAE referencial** y comparación directa **Sin Interés vs. Con Interés**.
3. **Controlar el impacto real o simulado** en cuentas, tarjetas de crédito y checklist mensual sin duplicar deuda ni romper métricas existentes.

---

## 2. Auditoría Previa de Dependencias (`FEATURES.md` / Regla 3.1)

| ID en `FEATURES.md` | Archivos Clave | Detalle de Impacto |
| :--- | :--- | :--- |
| `[feat-dashboard-console]` | `src/app/(main)/dashboard.tsx` | Nueva 7.ª pestaña `projects` (`Proyectos & Vacaciones`) y adaptación del grid móvil (`3 + 3 + 1`). |
| `[feat-cards-quota-and-billing-alerts]` & `[feat-cards-charges-and-installments]` | `src/lib/finance.ts`, `src/components/finance/CreditCardsSection.tsx` | Tramos en cuotas con/sin interés en tarjeta vinculables a `recurring_items` usando `total_purchase_amount = total_with_interest`. |
| `[feat-wallet-checking-accounts]` | `src/app/(main)/dashboard.tsx`, `backend/src/index.ts` | Descuento opcional del gasto del proyecto como `variable_expenses` en el mes de inicio. |
| `[feat-savings-accounts-and-strategies]` & `[feat-savings-shared-partner-sync]` | `src/components/finance/SavingsForecastSection.tsx` | Descuento opcional de `accounts.current_balance` con advertencia para cuentas compartidas en pareja. |
| `[feat-fixed-monthly-checklist]` | `src/components/finance/FixedItemsSection.tsx` | Sincronización opcional de cuotas de tarjeta o reposición al checklist mensual (`monthly_payments`). |
| `[feat-ui-ambient-hero-card]` & `[feat-privacy-camouflage-mode]` | `src/components/ui/AmbientHeroCard.tsx`, `src/lib/currency.ts` | Reutilización del hero ambiental y enmascaramiento de montos CLP. |

---

## 3. Fases de Implementación

| Fase | Alcance | Archivos Principales | Estado |
| :--- | :--- | :--- | :--- |
| **Fase 1: Base de Datos y API** | Tablas `projects` y `project_tranches` en D1, helpers y endpoints REST CRUD en Hono, y cliente con respaldo local (`finanzapp_projects_v1`). | `backend/src/db/schema.sql`, `backend/src/index.ts`, `src/lib/api.ts` | Completada |
| **Fase 2: Motor Matemático de Cuotas e Interés** | Amortización francesa, CAE/CTC, tasa implícita desde cuota bancaria, ITE opcional, presets CMF Chile (Nov 2026) y evaluación de cupo/saldo. | `src/lib/finance.ts` | Completada |
| **Fase 3: UI `ProjectsSection` y Dashboard** | Componente Liquid Glass con plantillas rápidas, selector multicuenta, tabla de amortización y pestaña 7 en Dashboard. | `src/components/finance/ProjectsSection.tsx`, `src/app/(main)/dashboard.tsx` | Completada |
| **Fase 4: Documentación y Despliegue** | Registro en `FEATURES.md`, copia en `doc/`, validaciones TypeScript/matemáticas, migración D1 y despliegue en Cloudflare. | `FEATURES.md`, `doc/plan_modulo_proyectos_vacaciones.md` | Completada |
