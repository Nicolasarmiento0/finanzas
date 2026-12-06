# Widgets de FinanzApp para iPhone ($0 · PWA + Scriptable + Atajos + Apple Pay)

Esta guía te permite instalar los **2 widgets de FinanzApp** en la pantalla de inicio de tu iPhone **sin pagar cuenta Apple Developer**, **sin Xcode** y **sin caducidad cada 7 días**, manteniendo sincronización en tiempo real con tu PWA.

- **Widget 1 (`FinanzApp-Variables`):** Vista previa de tu **saldo disponible actual** en Cuentas Variables, presupuesto diario seguro (Safe-to-Spend), barra de consumo, último gasto y botón **`+ Agregar gasto`** que descuenta y actualiza el saldo al instante. En tamaño **Grande (4×4)** suma desglose por cuenta corriente y **3 micro-gastos de 1 toque** (Café, Almuerzo, Metro).
- **Widget 2 (`FinanzApp-Fijos`):** Balance general del **checklist mensual y compromisos recurrentes `[mes-año]`** (ingresos fijos, total compromisos + cuotas facturadas de tarjetas, monto pendiente, remanente libre y barra `pagados/total`), botón **`+ Gasto fijo`** y marcado rápido de pagos (en tamaño **Grande**, toca cualquier compromiso pendiente para marcarlo Pagado).

---

## Parte 1 — Generar tu Widget Token en FinanzApp (1 minuto)

1. Abre **FinanzApp** en tu iPhone (PWA) y entra a **Perfil**.
2. Busca la tarjeta **Widgets para iPhone & Apple Pay**.
3. Configura (opcional):
   - **Nombre del dispositivo:** ej. `iPhone de Nicolás`
   - **Cuenta corriente por defecto** (para Widget 1 y Apple Pay)
   - **Cuenta / tarjeta por defecto** (para Widget 2 · Gastos Fijos)
   - **Modo Privacidad** (si prefieres ocultar montos exactos como `$•••••` en la pantalla de inicio)
4. Toca **Generar Widget Token**.
5. Verás tu token (`fz_wgt_...`) **una sola vez** junto a botones para copiar:
   - **Copiar Script Widget 1 (Variables)** *(ya incluye tu token listo para pegar)*
   - **Copiar Script Widget 2 (Fijos)** *(ya incluye tu token listo para pegar)*
   - **Copiar Token** *(útil para Apple Pay y Atajos de Apple)*

> **Seguridad:** Este token dura 365 días, solo tiene permisos acotados para `/widgets/*` (no puede cambiar tu contraseña ni borrar cuentas) y puedes revocarlo en 1 toque desde Perfil cuando quieras.

---

## Parte 2 — Instalar los 2 Widgets con Scriptable (2 minutos · Gratis)

1. Descarga **Scriptable** (gratis en el App Store).
2. **Crear Widget 1 (`FinanzApp-Variables`):**
   - Abre Scriptable → toca **`+`** arriba a la derecha.
   - Pega el código copiado con **Copiar Script Widget 1 (Variables)** desde Perfil *(o copia el contenido de `ios-widgets/scriptable/FinanzApp-Variables.js`)*.
   - Toca el título arriba y renómbralo **exactamente** como `FinanzApp-Variables` *(importante para que el botón `+ Agregar gasto` funcione sin configuración extra)*.
   - Toca el botón **Play (▶)** una vez para guardar tu token en el Keychain de iOS y comprobar la vista previa.
3. **Crear Widget 2 (`FinanzApp-Fijos`):**
   - Repite el proceso: toca **`+`**, pega el código de **Copiar Script Widget 2 (Fijos)** *(o `ios-widgets/scriptable/FinanzApp-Fijos.js`)*.
   - Renómbralo **exactamente** como `FinanzApp-Fijos`.
   - Toca **Play (▶)** una vez para verificar el balance del mes actual.
4. **Agregar ambos widgets a tu pantalla de inicio:**
   - Mantén presionado el fondo de tu iPhone → **`+` (Editar → Agregar widget)** → busca **Scriptable**.
   - Elige tamaño **Mediano (4×2)** *(recomendado)* o **Grande (4×4)** y toca **Agregar widget**.
   - Mantén presionado el widget recién agregado → **Editar widget**:
     - **Script:** `FinanzApp-Variables`
     - **Al interactuar (When Interacting):** **`Ejecutar script` (`Run Script`)** *(muy importante: si queda en `Abrir app`, solo abrirá Scriptable sin lanzar el formulario)*
     - **Parámetro (Parameter):** **déjalo VACÍO** (recomendado: muestra el mes actual y al tocar el widget o `+ Agregar gasto` abre directo el formulario rápido en 1 paso).
       - Opciones avanzadas de **Parámetro** (si quieres cambiar el comportamiento sin editar código):
         - `shortcut` → al tocar `+ Agregar gasto` lanza tu Atajo de Apple (`FinanzApp Gasto Variable`) sin abrir Scriptable.
         - `pwa` → al tocar `+ Agregar gasto` abre directamente la web de FinanzApp en el formulario de nuevo gasto variable.
         - `+1` o `2027-01` → consulta otro mes (combinable con coma, ej. `shortcut,+1`).
   - Repite para agregar el segundo widget seleccionando **Script:** `FinanzApp-Fijos`, **Al interactuar:** `Ejecutar script` y **Parámetro:** vacío (o `+1` / `shortcut` / `pwa`).

> **Tip Smart Stack (Pila Inteligente):** Si agregas ambos widgets en tamaño **Mediano (4×2)**, arrastra uno encima del otro para apilarlos en una sola Pila Inteligente y deslizar arriba/abajo entre *Saldo Variable* y *Checklist Fijos [Mes-Año]*.

### Cómo usar los botones en vivo
- **Tocar `+ Agregar gasto` (Widget 1):** Abre el formulario nativo (Descripción, Monto CLP, Categoría, Cuenta), guarda el gasto en FinanzApp sin alterar tu saldo base, muestra el **nuevo saldo disponible** y actualiza el widget.
- **Tocar `+ Gasto fijo` (Widget 2):** Pide Título, Monto mensual CLP, Categoría, Cuenta/Tarjeta y Vigencia (Permanente o N meses), actualiza el checklist del mes y muestra el nuevo balance general.
- **Tocar el badge `X/Y · Z%` o un pendiente (Widget 2):** Permite marcar o desmarcar compromisos como **Pagado** directamente.
- **Tocar la cabecera de cualquiera de los widgets:** Abre tu PWA de FinanzApp directo en la pestaña correspondiente.

---

## Parte 3 — Automatización Gratuita con Apple Pay (2 minutos · $0)

Cada vez que pagues con **Apple Pay en tu iPhone**, iOS enviará automáticamente el monto y comercio a FinanzApp, inferirá la categoría (Alimentación, Bebidas, Transporte, Ocio, Varios), emparejará tu cuenta corriente y te mostrará una notificación inmediata con tu nuevo saldo.

1. Abre la app **Atajos (Shortcuts)** de Apple (ya viene instalada en tu iPhone).
2. Ve a la pestaña inferior **Automatización** → toca **`+`** arriba a la derecha.
3. Selecciona **Transacción** *(Wallet / Apple Pay)*.
4. Configura el disparador:
   - **Tarjetas:** Selecciona **solo tus tarjetas de débito / cuenta corriente** *(así tus compras en tarjeta de crédito no se mezclan con tus gastos variables diarios)*.
   - Selecciona **Ejecutar inmediatamente** *(sin pedir confirmación)* y activa **Notificar al ejecutarse** si quieres ver el aviso del sistema.
   - Toca **Siguiente** → **Nueva automatización en blanco**.
5. Agrega estas **3 acciones**:

   **Acción 1 — `Obtener contenido de URL` (`Get Contents of URL`):**
   - **URL:** `https://finanzapp-api.nsarmiento.workers.dev/widgets/apple-pay`
   - **Método:** `POST`
   - **Encabezados (Headers):**
     - `Authorization` = `Bearer fz_wgt_TU_TOKEN_AQUI`
     - `Content-Type` = `application/json`
   - **Cuerpo de la solicitud (Request Body):** `JSON` con estos 3 campos:
     - `amount` *(Texto)* = variable mágica **Entrada de atajo → Monto**
     - `merchant` *(Texto)* = variable mágica **Entrada de atajo → Comercio** *(o Nombre)*
     - `card_name` *(Texto)* = variable mágica **Entrada de atajo → Tarjeta o pase**

   **Acción 2 — `Obtener valor del diccionario` (`Get Dictionary Value`):**
   - **Obtener:** `Valor` para la clave `notification_body` en **Contenido de URL**.

   **Acción 3 — `Mostrar notificación` (`Show Notification`):**
   - **Título:** `FinanzApp · Apple Pay`
   - **Cuerpo:** variable mágica **Valor del diccionario**.

   **Acción 4 (Recomendada) — `Scriptable → Actualizar todos los widgets` (`Refresh All Widgets`):**
   - Fuerza el redibujo inmediato del Widget 1 en tu pantalla de inicio con el nuevo saldo.

6. Toca **Listo**. ¡Listo! La próxima vez que pagues con Apple Pay en tu iPhone se descontará solo (con protección anti-duplicados de 60 segundos).

---

## Parte 4 — Opcional: Atajo de Apple para Botón de Acción, Back Tap o Siri

Si quieres registrar gastos en efectivo o transferencia usando el **Botón de Acción** (iPhone 15 Pro / 16+), **Doble Toque Trasero** (*Configuración → Accesibilidad → Tocar → Tocar atrás*) o diciendo *"Oye Siri, FinanzApp Gasto Variable"*:

1. En **Atajos → `+`**, crea un atajo llamado **`FinanzApp Gasto Variable`**.
2. Agrega:
   - **Pedir entrada** (Tipo: `Número`, Mensaje: `¿Cuánto gastaste en CLP?`)
   - **Pedir entrada** (Tipo: `Texto`, Mensaje: `¿En qué gastaste?`)
   - **Obtener contenido de URL**:
     - **URL:** `https://finanzapp-api.nsarmiento.workers.dev/widgets/variable-expenses`
     - **Método:** `POST`
     - **Headers:** `Authorization: Bearer fz_wgt_TU_TOKEN_AQUI` y `Content-Type: application/json`
     - **Body JSON:** `amount` = primera entrada, `title` = segunda entrada *(la categoría se infiere automáticamente según el texto, o puedes añadir un paso `Elegir de una lista`)*.
   - **Obtener valor del diccionario** para `notification_body` → **Mostrar notificación**.
   - **Scriptable → Actualizar todos los widgets** *(para que tu saldo en el Home Screen se actualice al instante)*.
3. *(Opcional)* Si quieres que el botón **`+ Agregar gasto`** del Widget 1 llame a este Atajo en vez del formulario interno de Scriptable, solo escribe `shortcut` en el campo **Parámetro** al editar el widget en tu iPhone.
