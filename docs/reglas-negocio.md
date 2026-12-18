# Reglas de negocio y decisiones — Backend StrongerApp (R1)

Decisiones que afectan el comportamiento del negocio, agrupadas por módulo.
Una regla que cruza módulos va en el primero donde aparece, o en **General**.
Las reglas RN1–RN9 vienen del plan del proyecto (`../StrongerApp-Plan-de-Proyecto.md`).

Estado: ✅ implementada · 🕒 decidida, se implementa en la etapa indicada.

---

## General

| # | Regla | Estado |
|---|---|---|
| G1 | Montos en pesos chilenos (CLP), enteros, sin IVA ni boleta (RN9). | 🕒 Etapas de planes y pagos |
| G2 | Fechas y horas se guardan en UTC (`timestamptz`); las fechas de negocio (día de agenda, vencimientos, "una vez al día") se calculan en `America/Santiago` (`APP_TZ`). | ✅ config · 🕒 uso en agenda |
| G3 | Todas las rutas van bajo `/v1`. | ✅ |
| G4 | Toda entrada se valida con Zod; los campos desconocidos se rechazan (400) y los mensajes de error van en español. | ✅ |
| G5 | Errores: 400 datos inválidos, 401 sin sesión, 403 sin permiso, 404 no existe, 409 conflicto con el estado (duplicado, restricción), 429 demasiados intentos. | ✅ |
| G6 | El esquema de la base cambia solo con migraciones versionadas; nunca `synchronize`. | ✅ |
| G7 | Todas las tablas tienen RLS activado sin políticas, para que la Data API de Supabase no las exponga. La API de NestJS no se ve afectada. | ✅ |
| G8 | Los permisos se validan en el servidor; la app no decide qué puede ver o hacer cada usuario. Toda ruta nueva queda cerrada (403) hasta que declare quién puede usarla. | ✅ |
| G9 | Swagger (`/docs`) se publica solo fuera de producción. | ✅ |
| G10 | `GET /v1` es público y responde 200: sirve para comprobar que la API está arriba. | ✅ |

## Role

| # | Regla | Estado |
|---|---|---|
| R1 | Roles de sistema: `admin` (entrenador) y `student` (alumno). Se crean con la migración. | ✅ |
| R2 | Los roles de sistema no se pueden renombrar ni eliminar (409). Su descripción sí se puede cambiar. | ✅ |
| R3 | El nombre de un rol es único, en minúsculas, con letras, números y `_` (2 a 50 caracteres). | ✅ |
| R4 | Un rol con usuarios asignados no se puede eliminar (409). | ✅ |
| R5 | Solo el admin gestiona roles. | ✅ |

## User

| # | Regla | Estado |
|---|---|---|
| U1 | El correo es obligatorio, único y se guarda en minúsculas: es el usuario de login. | ✅ |
| U2 | Contraseña de 8 a 128 caracteres, sin otras exigencias. Se guarda solo su hash (scrypt) y nunca se devuelve. | ✅ |
| U3 | El teléfono es opcional; se guarda sin espacios ni guiones (formato para WhatsApp, ej. `+56912345678`). | ✅ |
| U4 | Eliminar un usuario lo **desactiva** (`active = false`): se conservan sus pagos, reservas y ficha. Se reactiva con `active: true`. | ✅ |
| U5 | Un usuario desactivado no puede iniciar sesión ni renovar tokens, y si tenía sesión abierta deja de funcionar en la siguiente petición. | ✅ |
| U6 | Cada alumno tiene una sola ficha (datos iniciales del perfil de carga). Guardarla (`PUT`) reemplaza la ficha completa: lo omitido queda vacío. | ✅ |
| U7 | Rangos de la ficha: talla 100–250 cm (entero), peso inicial 20–400 kg, % grasa 1–80, días por semana 1–7, nivel `beginner` / `intermediate` / `advanced`, objetivo hasta 120 caracteres. | ✅ |
| U8 | Solo el admin gestiona usuarios y fichas. | ✅ |
| U9 | No se puede desactivar ni quitar el rol de admin al **último admin activo** (409). Vale también para dos cambios simultáneos. | ✅ |
| U10 | Cuando el admin cambia la contraseña de un usuario o lo desactiva, se cierran todas las sesiones de ese usuario. | ✅ |
| U11 | El primer admin se crea con `pnpm seed:admin` (variables `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`); si el correo ya existe no cambia nada. | ✅ |

## Auth

| # | Regla | Estado |
|---|---|---|
| A1 | Login con correo y contraseña. Correo inexistente y contraseña errónea responden igual (mismo mensaje y mismo tiempo), para no revelar qué correos están registrados. | ✅ |
| A2 | **Límite de intentos de login: 7 por minuto por IP, y 7 intentos fallidos por correo cada 15 minutos.** Superado el límite se responde 429. | ✅ |
| A3 | Token de acceso: 15 minutos; la app lo renueva sola con el token de renovación. | ✅ |
| A4 | Token de renovación: 30 días desde su último uso y como máximo 90 días desde el login; después hay que volver a ingresar la contraseña. Cambia en cada uso; si se reutiliza uno ya usado, se cierran todas las sesiones de ese dispositivo. | ✅ |
| A5 | Todas las rutas exigen sesión salvo las marcadas como públicas (login, renovación, cierre de sesión y, en la Etapa 4, invitaciones). | ✅ |
| A6 | Cada usuario puede ver y editar su propio perfil: nombre, teléfono y contraseña. Correo y rol los cambia solo el admin. | ✅ |
| A7 | Cambiar la propia contraseña (`POST /v1/me/password`) exige la contraseña actual, cierra las sesiones de los demás dispositivos y entrega tokens nuevos para el actual. El admin puede cambiar la de cualquier usuario sin la actual. | ✅ |
| A8 | El rol se lee de la base en cada petición (no del token): un cambio de rol o una desactivación aplica de inmediato. | ✅ |
| A9 | El login devuelve los tokens y el usuario con su rol, para que la app elija la vista de admin o de alumno. | ✅ |
| A10 | Cerrar sesión revoca solo la sesión de ese dispositivo y responde igual aunque el token no exista. | ✅ |
| A11 | En el login la contraseña no se valida contra las reglas de creación (8–128): si esas reglas cambian, las contraseñas antiguas siguen sirviendo. | ✅ |

## Invitaciones

| # | Regla | Estado |
|---|---|---|
| I1 | No hay registro abierto: un alumno solo crea su cuenta con un enlace de invitación del admin (`stronger://invite?token=…`). | ✅ |
| I2 | La invitación vence a los 7 días y sirve una sola vez. Se guarda solo el hash del token. | ✅ |
| I3 | El correo de la invitación es **opcional**. Sin correo, el admin genera el enlace y lo comparte (por ejemplo, por WhatsApp). Con correo, la invitación queda ligada a ese correo y se le envía directamente. | ✅ (el envío por correo queda pendiente) |
| I4 | Al crearla, la API devuelve el token y el enlace (única vez que se entregan). Al abrir el enlace, `GET /v1/invitations/:token` devuelve el correo y el nombre (si tiene); el **frontend** prellena y valida que el registro use ese correo. | ✅ backend · 🕒 frontend |
| I5 | El registro deja la sesión iniciada: responde con los tokens y el usuario, igual que el login. | ✅ |
| I6 | Al registrarse, el alumno queda con rol `student` y se crea su ficha con la fecha de ingreso igual al día del registro (en `America/Santiago`); el entrenador completa el resto. | ✅ |
| I7 | El backend también valida el correo: si la invitación tiene correo, un registro con otro correo se rechaza (400), aunque la app ya lo valide. | ✅ |
| I8 | El nombre de la invitación es opcional y solo sirve para prellenar el registro. | ✅ |
| I9 | El admin lista las invitaciones (por defecto las pendientes; también usadas, vencidas o todas) y puede anular una pendiente. Una usada no se borra: queda como historial de quién invitó a quién (409). | ✅ |
| I10 | Enlace que no existe: 404. Enlace usado o vencido: 410, con un mensaje distinto para cada caso (la app puede pedirle al alumno una invitación nueva). | ✅ |
| I11 | Un registro rechazado (correo de otra invitación, correo ya registrado, datos inválidos) **no gasta** la invitación. | ✅ |
| I12 | Si dos personas usan el mismo enlace a la vez, solo una crea la cuenta; la otra recibe 410. | ✅ |
| I13 | El registro tiene el mismo límite que el login: 7 intentos por minuto por IP (429). | ✅ |

## Agenda (schedule)

| # | Regla | Estado |
|---|---|---|
| S1 | Bloques de 1 hora; cupo máximo 5 por defecto, configurable por bloque (RN1). | 🕒 |
| S2 | El cupo de un bloque no puede bajar por debajo de sus reservas. | 🕒 |
| S3 | "Repetir horario N semanas" crea los bloques sin duplicar los existentes. | 🕒 |

## Planes, compras y clases (credit_info / credit_position)

| # | Regla | Estado |
|---|---|---|
| P1 | La compra nace `pendiente`; pasa a `confirmada` cuando el admin registra el pago; ahí se crean las clases y se calcula el vencimiento desde la confirmación (RN3). | 🕒 |
| P2 | Las clases vencidas no se pueden reservar, pero el admin puede cambiar su cantidad y vencimiento; cada cambio queda en historial (RN4). | 🕒 |
| P3 | Los cambios de un plan aplican solo a compras nuevas. | 🕒 |

## Reservas

| # | Regla | Estado |
|---|---|---|
| B1 | Reservar requiere al menos 1 clase vigente y descuenta 1 del paquete que vence primero (RN2). | 🕒 |
| B2 | Con el cupo lleno, la reserva falla; dos reservas simultáneas al último cupo: solo una entra (validación en el servidor, en transacción). | 🕒 |
| B3 | Se puede cancelar hasta 3 horas antes del inicio, y se devuelve la clase (RN8). | 🕒 |

## Pagos

| # | Regla | Estado |
|---|---|---|
| PG1 | El descuento lo aplica solo el admin al registrar el pago; el alumno lo ve solo en el historial y el detalle del pago confirmado (RN6). | 🕒 |
| PG2 | Cada pago confirmado genera un comprobante PDF (RN7). | 🕒 |
| PG3 | `payment_info` son las cuentas bancarias del entrenador donde el alumno transfiere. | 🕒 |

## Alertas de cobro

| # | Regla | Estado |
|---|---|---|
| AL1 | La alerta de cobro por WhatsApp se puede enviar como máximo 1 vez al día por alumno (RN5); queda registrada. | 🕒 |
