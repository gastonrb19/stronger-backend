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

## Limpieza

- [ ] Volumen de Docker viejo `stronger-backend_postgres-data` (base `test` anterior). Si no se necesita: `docker volume rm stronger-backend_postgres-data`.
