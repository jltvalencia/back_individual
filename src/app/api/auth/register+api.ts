import { createPublicSupabaseClient, supabase } from '../../../lib/supabase';
import { jsonResponse, optionsResponse, parseJsonBody } from '../../../lib/http';
import { validateRegisterPayload } from '../../../lib/validation';

export function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const validation = validateRegisterPayload(body);
  if (!validation.valid || !validation.data) {
    return jsonResponse(
      { ok: false, error: validation.message, errors: validation.errors },
      400
    );
  }

  const { name, email, password } = validation.data;

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (createError || !created?.user) {
    const msg = (createError?.message || '').toLowerCase();
    const isDuplicate =
      msg.includes('already') || msg.includes('registered') || msg.includes('exists');
    if (isDuplicate) {
      return jsonResponse(
        {
          ok: false,
          error: 'Ya existe una cuenta registrada con este correo electrónico.',
          errors: { email: 'Este correo ya está registrado.' },
        },
        409
      );
    }

    return jsonResponse(
      { ok: false, error: createError?.message || 'No se pudo crear la cuenta.' },
      400
    );
  }

  // Sincronización best-effort con public.profiles si ya existe la tabla
  await supabase
    .from('profiles')
    .upsert({ id: created.user.id, name, email }, { onConflict: 'id' })
    .then(() => null, () => null);

  const publicClient = createPublicSupabaseClient();
  const { data: signInData, error: signInError } = await publicClient.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError || !signInData.session) {
    return jsonResponse(
      {
        ok: false,
        error: 'Cuenta creada, pero no se pudo iniciar sesión automáticamente. Intenta iniciar sesión.',
      },
      201
    );
  }

  return jsonResponse(
    {
      ok: true,
      user: {
        id: created.user.id,
        email: created.user.email || email,
        name,
      },
      session: {
        access_token: signInData.session.access_token,
        refresh_token: signInData.session.refresh_token,
        expires_at: signInData.session.expires_at ?? null,
      },
    },
    201
  );
}
