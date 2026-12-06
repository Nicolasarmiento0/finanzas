# Plan de Trabajo (Vía A · $0) — Widgets para iPhone + Automatización Apple Pay en FinanzApp

> **Modalidad:** Vía A — Inversión $0 (100% compatible con la PWA en iPhone, usando **Scriptable** para los 2 widgets en Home Screen + **Atajos de Apple** para ingreso rápido y automatización gratuita con **Apple Pay**).  
> **Fecha:** Diciembre 2026  
> **Estado:** Completado y desplegado en producción (Fases 1–4)  
> **Stack:** Cloudflare Workers (Hono) + Cloudflare D1 + Expo SDK 52 (PWA) + Scriptable + Apple Shortcuts

---

## 1. Arquitectura General

- **Capa 1 — Backend Widget API (`backend/`):**
  - Tabla `widget_tokens` en Cloudflare D1 con tokens dedicados hasheados en SHA-256, expiración larga (365 días), revocación inmediata desde Perfil, cuentas por defecto y flag de Modo Privacidad.
  - Módulo `backend/src/widgetMetrics.ts` con paridad matemática exacta frente a `WalletSection.tsx`, `FixedItemsSection.tsx` y `src/lib/finance.ts` (incluyendo zona horaria `America/Santiago`, cuotas de tarjetas v4.5 y `monthly_checking_balances`).
  - Endpoints:
    - Gestión con sesión normal: `GET /widget-tokens`, `POST /widget-tokens`, `PUT /widget-tokens/:id`, `DELETE /widget-tokens/:id`
    - Consumo de widgets/atajos (Bearer `widget_token` o sesión):
      - `GET /widgets/summary?period=YYYY-MM&tz=America/Santiago`
      - `POST /widgets/variable-expenses` *(siempre con `deduct_from_balance: false`)*
      - `POST /widgets/apple-pay` *(parser CLP chileno + auto-categorización + matching de cuenta + anti-duplicados 60s)*
      - `POST /widgets/fixed-expenses`
      - `POST /widgets/toggle-payment`
- **Capa 2 — Deep Links PWA y Panel "Widgets para iPhone" (`src/`):**
  - Query params `?tab=wallet&action=new-variable` y `?tab=fixed&action=new-fixed` en `dashboard.tsx`.
  - Tarjeta en `profile.tsx` para generar/revocar tokens, configurar cuentas por defecto, activar Modo Privacidad y ver la vista previa en vivo de ambos widgets.
- **Capa 3 — Widgets iPhone y Atajos (`ios-widgets/`):**
  - **Widget 1 (`FinanzApp-Variables.js`):** Vista previa del saldo disponible actual, Safe-to-Spend diario, barra de consumo, último gasto y botón `+ Agregar gasto` con actualización inmediata.
  - **Widget 2 (`FinanzApp-Fijos.js`):** Balance general del checklist mensual y compromisos recurrentes `[mes-año]`, progreso `pagados/total`, monto pendiente, remanente libre, lista de pendientes (tamaño grande) y botón `+ Gasto fijo`.
  - **Atajos de Apple y Automatización Apple Pay (`ios-widgets/README.md`):** Recetas paso a paso para `FinanzApp Gasto Variable`, `FinanzApp Gasto Fijo`, `Marcar Pagado` y la automatización gratuita de Apple Pay (disparador `Transacción` en iOS 17+).

---

## 2. Fases de Ejecución

1. **Fase 1:** Backend Widget API, tabla `widget_tokens`, `widgetMetrics.ts`, endpoint Apple Pay, observabilidad en `backend/wrangler.toml`, typecheck y pruebas locales contra D1.
2. **Fase 2:** Deep links en `dashboard.tsx` + sección "Widgets para iPhone & Apple Pay" en `profile.tsx` + cliente en `src/lib/api.ts`.
3. **Fase 3:** Scripts Scriptable (`FinanzApp-Variables.js`, `FinanzApp-Fijos.js`) y guía de configuración de Apple Shortcuts + Apple Pay (`ios-widgets/README.md`).
4. **Fase 4:** Migración D1 remota, despliegue a Cloudflare Workers y validación en iPhone real.
