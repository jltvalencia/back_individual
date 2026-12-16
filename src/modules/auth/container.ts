import { SupabaseAuthRepository } from './repositories/supabaseAuthRepository';
import { AuthService } from './services/authService';

/**
 * Raíz de composición del módulo de cuentas.
 */
export function buildAuthService(): AuthService {
  return new AuthService(new SupabaseAuthRepository());
}
