# Pendientes — Backend StrongerApp (R1)

Lo que quedó por hacer o por decidir, para la siguiente etapa o sesión.
Al resolver uno, se borra de aquí (y si es una decisión, pasa a `reglas-negocio.md`).

## Por decidir

- [ ] **Dónde se publica la API** (Render, Railway, Fly.io, Mau…). Necesario antes del piloto en TestFlight: iOS exige HTTPS.
- [ ] **Proveedor de correo** para "recuperar contraseña" (ej. Resend, plan gratuito).
- [ ] **Calendario de R1**: el plan cerraba el 24 dic; reprogramar con el entrenador (agenda y cobros primero).
- [ ] **Confirmar el límite de login (A2)**: se interpretó "7" como 7 intentos por minuto por IP y 7 fallidos por correo cada 15 min.

## Por hacer

- [ ] Recuperar contraseña por correo (`PasswordResetService`), cuando haya proveedor de correo.
- [ ] Endpoint de salud `/v1/health` (útil al publicar la API).
- [ ] README del backend con el setup real (Docker, `.env`, migraciones, seed del admin, IP de la LAN para Expo).
- [ ] Enlazar NestJS Observe: `npx @nestjs/observe link`.
- [ ] Probar las migraciones contra Supabase (pooler en modo sesión, `DATABASE_SSL=true`) y verificar que la `anon key` no lee nada.
- [ ] El límite de intentos de login (por IP y por correo) vive en memoria: si la API corre en más de una instancia, pasar a un almacenamiento compartido (Redis).
- [ ] Al publicar detrás de un proxy o balanceador, activar `trust proxy` para que el límite por IP use la IP real del cliente y no la del proxy.
- [ ] Al publicar, generar un `JWT_ACCESS_SECRET` propio para producción (no reutilizar el del `.env` de desarrollo).
- [ ] Paginación del listado de usuarios si crece el número de alumnos (hoy devuelve todos).

## Invitaciones

- [ ] Enviar la invitación por correo cuando el admin indique un correo (regla I3). Depende del proveedor de correo (ver "Por decidir"). Hoy la invitación con correo se crea y queda ligada a ese correo, pero el admin debe compartir el enlace.
- [ ] Al probar con Expo Go, poner en `.env` `INVITE_LINK_BASE=exp://<IP-de-tu-Mac>:8081/--/invite` (el esquema `stronger://` solo funciona en un build propio de la app).
- [ ] Opcional: borrar periódicamente las invitaciones vencidas hace más de N meses (hoy se conservan).

##### Frontend

> Decisión: la validación del correo de la invitación se hace en la app (regla I4).

- [ ] Abrir el enlace `stronger://invite?token=…` (deep link de Expo) y consultar la invitación con su token.
- [ ] Si la invitación trae correo: prellenar el campo y validar que el registro use ese mismo correo.
- [ ] Si no trae correo: el alumno lo escribe.
- [ ] Enviar el token y los datos del alumno al registro.
- [ ] Mostrar un mensaje claro si la invitación venció o ya se usó.
- [ ] Admin: botón para compartir el enlace (hoja de compartir de iOS / WhatsApp).

## Limpieza

- [ ] Volumen de Docker viejo `stronger-backend_postgres-data` (base `test` anterior). Si no se necesita: `docker volume rm stronger-backend_postgres-data`.
