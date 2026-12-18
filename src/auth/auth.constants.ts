/** Reglas A2, A3 y A4 de docs/reglas-negocio.md. */
export const AUTH_LIMITS = {
  /** Intentos de login (y de renovación) por IP por minuto. */
  loginPerIpPerMinute: 7,
  /** Intentos fallidos de login por correo antes de bloquearlo. */
  failedLoginsPerEmail: 7,
  /** Ventana de los intentos fallidos por correo. */
  failedLoginsWindowMs: 15 * 60 * 1000,
  accessTokenTtl: '15m',
  refreshTokenTtl: '30d',
  refreshTokenAbsoluteTtl: '90d',
} as const;

/** Nombre del throttler de @nestjs/throttler que limita por IP. */
export const IP_THROTTLER = 'ip';
