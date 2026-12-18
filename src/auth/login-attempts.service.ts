import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { AUTH_LIMITS } from './auth.constants.js';

interface Attempts {
  count: number;
  resetAt: number;
}

/**
 * Intentos fallidos de login por correo (regla A2): frena a quien prueba
 * contraseñas desde varias IP. En memoria: sirve para una instancia (ver
 * docs/pendientes.md). Cuenta igual exista o no el correo, así no revela nada.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly attempts = new Map<string, Attempts>();

  /** 429 si el correo superó los intentos fallidos de la ventana. */
  assertAllowed(email: string): void {
    const entry = this.current(email);
    if (entry && entry.count >= AUTH_LIMITS.failedLoginsPerEmail) {
      const seconds = Math.ceil((entry.resetAt - Date.now()) / 1000);
      throw new HttpException(
        `Demasiados intentos fallidos. Intenta de nuevo en ${Math.ceil(seconds / 60)} minutos.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  recordFailure(email: string): void {
    this.prune();
    const entry = this.current(email);
    if (entry) entry.count += 1;
    else
      this.attempts.set(email, {
        count: 1,
        resetAt: Date.now() + AUTH_LIMITS.failedLoginsWindowMs,
      });
  }

  recordSuccess(email: string): void {
    this.attempts.delete(email);
  }

  private current(email: string): Attempts | undefined {
    const entry = this.attempts.get(email);
    if (entry && entry.resetAt <= Date.now()) {
      this.attempts.delete(email);
      return undefined;
    }
    return entry;
  }

  /** Evita que el mapa crezca sin límite con correos inventados. */
  private prune(): void {
    if (this.attempts.size < 10_000) return;
    const now = Date.now();
    for (const [email, entry] of this.attempts)
      if (entry.resetAt <= now) this.attempts.delete(email);
  }
}
