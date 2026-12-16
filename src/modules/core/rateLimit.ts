import { TooManyRequestsError } from './errors';

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

/**
 * Interpreta tasas tipo "5/min" o "10/min". Por defecto devuelve el respaldo indicado.
 */
export function parseThrottleRate(raw: string | undefined, fallbackMax: number): {
  maxRequests: number;
  windowMs: number;
} {
  if (!raw) return { maxRequests: fallbackMax, windowMs: 60_000 };
  const match = /^(\d+)\s*\/\s*(s|sec|m|min|h|hour)$/i.exec(raw.trim());
  if (!match) return { maxRequests: fallbackMax, windowMs: 60_000 };

  const maxRequests = Math.max(1, Number(match[1]));
  const unit = match[2].toLowerCase();
  const windowMs = unit.startsWith('h') ? 3_600_000 : unit.startsWith('s') ? 1_000 : 60_000;
  return { maxRequests, windowMs };
}

/**
 * Extrae una IP identificable del request HTTP.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || 'local-client';
}

/**
 * Limitador de intentos por IP y ámbito (equivalente a ScopedRateThrottle de DRF).
 * Lanza TooManyRequestsError (HTTP 429) cuando se excede la cuota en la ventana de tiempo.
 */
export function enforceRateLimit(
  scope: 'login' | 'register',
  clientKey: string,
  now = Date.now()
): void {
  const envValue =
    scope === 'login' ? process.env.THROTTLE_LOGIN : process.env.THROTTLE_REGISTRO || process.env.THROTTLE_REGISTER;
  const fallback = scope === 'login' ? 5 : 10;
  const { maxRequests, windowMs } = parseThrottleRate(envValue, fallback);

  const key = `${scope}:${clientKey}`;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  const cutoff = now - windowMs;
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    buckets.set(key, bucket);
    throw new TooManyRequestsError(
      scope === 'login'
        ? 'Demasiados intentos de inicio de sesión. Espera un minuto.'
        : 'Demasiados intentos de registro. Espera un minuto.'
    );
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
}

/**
 * Limpia los contadores (útil en pruebas automáticas).
 */
export function resetRateLimits(): void {
  buckets.clear();
}
