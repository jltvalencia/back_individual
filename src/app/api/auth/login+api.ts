import { createPublicSupabaseClient } from '../../../lib/supabase';
import { jsonResponse, optionsResponse, parseJsonBody } from '../../../lib/http';
import { validateLoginPayload } from '../../../lib/validation';

export function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const validation = validateLoginPayload(body);
  if (!validation.valid || !validation.data) {
    return jsonResponse(
      { ok: false, error: validation.message, errors: validation.errors },
      400
    );
  }

  const { email, password } = validation.data;
  const publicClient = createPublicSupabaseClient();
  const { data, error } = await publicClient.auth.signInWithPassword({ email, password });

  if (error || !data.session || !data.user) {
    return jsonResponse(
      { ok: false, error: 'Correo o contraseña incorrectos.' },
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
      email: data.user.email || email,
      name,
    },
    session: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at ?? null,
    },
  });
}
