import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryAuthRepository } from '../src/modules/auth/repositories/inMemoryAuthRepository';
import { AuthService } from '../src/modules/auth/services/authService';
import { handleApiError } from '../src/modules/core/errorHandler';
import {
  ConflictError,
  NotFoundError,
  PersistenceError,
  TooManyRequestsError,
  UnauthorizedError,
  ValidationError,
} from '../src/modules/core/errors';
import { enforceRateLimit, resetRateLimits } from '../src/modules/core/rateLimit';

describe('AuthService, RateLimit (429) y ErrorHandler', () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it('registra, inicia sesión, rota el refresh token y rechaza duplicados/credenciales inválidas', async () => {
    const service = new AuthService(new InMemoryAuthRepository());

    const reg = await service.register('Ana', 'ana@correo.ec', 'ClaveSegura9');
    assert.equal(reg.user.email, 'ana@correo.ec');
    assert.ok(reg.session.access_token);

    await assert.rejects(
      () => service.register('Ana', 'ana@correo.ec', 'ClaveSegura9'),
      ConflictError
    );

    await assert.rejects(() => service.login('ana@correo.ec', 'incorrecta'), UnauthorizedError);

    const refreshed = await service.refresh(reg.session.refresh_token);
    assert.notEqual(refreshed.session.refresh_token, reg.session.refresh_token);

    // El refresh anterior ya no debe servir (rotación)
    await assert.rejects(() => service.refresh(reg.session.refresh_token), UnauthorizedError);
  });

  it('bloquea con TooManyRequestsError (429) tras superar el límite de intentos por IP', () => {
    const now = 1_700_000_000_000;
    for (let i = 0; i < 5; i++) {
      enforceRateLimit('login', '192.168.1.50', now + i * 100);
    }

    assert.throws(() => enforceRateLimit('login', '192.168.1.50', now + 600), TooManyRequestsError);

    // Otra IP no queda bloqueada y después de 61s se libera la ventana
    assert.doesNotThrow(() => enforceRateLimit('login', '192.168.1.51', now + 600));
    assert.doesNotThrow(() => enforceRateLimit('login', '192.168.1.50', now + 61_000));
  });

  it('traduce cada error de negocio a su código HTTP exacto', async () => {
    const cases: Array<[Error, number]> = [
      [new ValidationError({ email: 'Correo inválido' }), 400],
      [new UnauthorizedError(), 401],
      [new NotFoundError(), 404],
      [new ConflictError('Duplicado'), 409],
      [new TooManyRequestsError(), 429],
      [new PersistenceError(), 503],
    ];

    for (const [err, expectedStatus] of cases) {
      const res = handleApiError(err);
      assert.equal(res.status, expectedStatus);
      const body = (await res.json()) as { ok: boolean; error: string };
      assert.equal(body.ok, false);
      assert.ok(body.error);
    }
  });
});
