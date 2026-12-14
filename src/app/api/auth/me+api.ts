import { requireUser } from '../../../lib/auth';
import { jsonResponse, optionsResponse, parseJsonBody } from '../../../lib/http';
import { supabase } from '../../../lib/supabase';
import { validateProfileUpdatePayload } from '../../../lib/validation';

export function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  return jsonResponse({ ok: true, user });
}

export async function PATCH(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { data: body, errorResponse: parseErr } = await parseJsonBody(request);
  if (parseErr || !body) return parseErr!;

  const validation = validateProfileUpdatePayload(body);
  if (!validation.valid || !validation.data) {
    return jsonResponse(
      { ok: false, error: validation.message, errors: validation.errors },
      400
    );
  }

  const { name } = validation.data;
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    user_metadata: { name },
  });

  if (error) {
    return jsonResponse({ ok: false, error: 'No se pudo actualizar el perfil.' }, 500);
  }

  await supabase
    .from('profiles')
    .upsert({ id: user.id, name, email: user.email, updated_at: new Date().toISOString() })
    .then(() => null, () => null);

  return jsonResponse({
    ok: true,
    user: { ...user, name },
  });
}
