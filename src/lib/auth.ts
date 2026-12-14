import { verifyAuth } from '@supabase/server/core';
import { jsonResponse } from './http';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

/**
 * Verifica el JWT del usuario mediante `@supabase/server/core` y extrae su identidad.
 */
export async function requireUser(
  request: Request
): Promise<{ user: AuthenticatedUser | null; token: string | null; errorResponse: Response | null }> {
  const { data: auth, error } = await verifyAuth(request, { auth: 'user' });

  if (error || !auth?.userClaims?.id) {
    return {
      user: null,
      token: null,
      errorResponse: jsonResponse(
        {
          ok: false,
          error: 'Tu sesión expiró o no has iniciado sesión.',
          code: error?.code || 'UNAUTHORIZED',
        },
        error?.status || 401
      ),
    };
  }

  const meta = (auth.userClaims.userMetadata || {}) as Record<string, unknown>;
  const name =
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    '';

  return {
    user: {
      id: auth.userClaims.id,
      email: auth.userClaims.email || '',
      name,
    },
    token: auth.token ?? null,
    errorResponse: null,
  };
}
