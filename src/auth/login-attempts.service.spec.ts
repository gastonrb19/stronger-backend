import { HttpException } from '@nestjs/common';
import { LoginAttemptsService } from './login-attempts.service.js';

describe('LoginAttemptsService (A2)', () => {
  let attempts: LoginAttemptsService;

  beforeEach(() => {
    vi.useFakeTimers();
    attempts = new LoginAttemptsService();
  });

  afterEach(() => vi.useRealTimers());

  const fail = (email: string, times: number) => {
    for (let i = 0; i < times; i++) attempts.recordFailure(email);
  };

  it('permite hasta 6 fallos y bloquea al 7º', () => {
    fail('a@test.cl', 6);
    expect(() => attempts.assertAllowed('a@test.cl')).not.toThrow();
    fail('a@test.cl', 1);
    expect(() => attempts.assertAllowed('a@test.cl')).toThrow(HttpException);
  });

  it('responde 429', () => {
    fail('a@test.cl', 7);
    try {
      attempts.assertAllowed('a@test.cl');
      expect.unreachable();
    } catch (error) {
      expect((error as HttpException).getStatus()).toBe(429);
    }
  });

  it('el bloqueo es por correo', () => {
    fail('a@test.cl', 7);
    expect(() => attempts.assertAllowed('b@test.cl')).not.toThrow();
  });

  it('se libera a los 15 minutos', () => {
    fail('a@test.cl', 7);
    vi.advanceTimersByTime(15 * 60 * 1000 - 1);
    expect(() => attempts.assertAllowed('a@test.cl')).toThrow();
    vi.advanceTimersByTime(1);
    expect(() => attempts.assertAllowed('a@test.cl')).not.toThrow();
  });

  it('un login correcto reinicia la cuenta', () => {
    fail('a@test.cl', 6);
    attempts.recordSuccess('a@test.cl');
    fail('a@test.cl', 6);
    expect(() => attempts.assertAllowed('a@test.cl')).not.toThrow();
  });
});
