import { createPublicSupabaseClient } from '../../../lib/supabase';
import { jsonResponse, optionsResponse, parseJsonBody } from '../../../lib/http';

export function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const refreshToken = typeof body.refresh_token === 'string' ? body.refresh_token.trim() : '';
  if (!refreshToken) {
    return jsonResponse({ ok: false, error: 'Falta el refresh_token.' }, 400);
  }

  const publicClient = createPublicSupabaseClient();
  const { data, error } = await publicClient.auth.refreshSession({ refresh_token: refreshToken });

  if (error || !data.session || !data.user) {
    return jsonResponse(
      { ok: false, error: 'Tu sesión expiró. Inicia sesión nuevamente.' },
      401
    );
  }

  const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
  const name =
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    data.user.email?.split('@')[0] ||
    '';

  return jsonResponse({
    ok: true,
    user: {
      id: data.user.id,
      email: data.user.email || '',
      name,
    },
    session: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at ?? null,
    },
  });
}
