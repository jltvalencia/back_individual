import { supabase } from '../../lib/supabase';
import { requireUser } from '../../lib/auth';
import {
  handleDatabaseError,
  jsonResponse,
  optionsResponse,
  parseJsonBody,
} from '../../lib/http';
import { isValidUuid, validateTaskPayload } from '../../lib/validation';

export function OPTIONS() {
  return optionsResponse();
}

async function verifyOwnedClass(userId: string, classId: string) {
  const { data, error } = await supabase
    .from('classes')
    .select('id')
    .eq('id', classId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) return { valid: false, error };
  return { valid: Boolean(data), error: null };
}

// GET: Obtener todas las tareas del usuario autenticado
export async function GET(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', user.id)
    .order('due_date', { ascending: true });

  if (error) return handleDatabaseError(error);

  return jsonResponse({ ok: true, tasks: data ?? [] });
}

// POST: Crear una nueva tarea
export async function POST(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { data: body, errorResponse: parseErr } = await parseJsonBody(request);
  if (parseErr || !body) return parseErr!;

  const validation = validateTaskPayload(body, { partial: false });
  if (!validation.valid || !validation.data) {
    return jsonResponse(
      { ok: false, error: validation.message, errors: validation.errors },
      400
    );
  }

  const classId = validation.data.class_id;
  if (typeof classId === 'string') {
    const { valid, error: classErr } = await verifyOwnedClass(user.id, classId);
    if (classErr) return handleDatabaseError(classErr);
    if (!valid) {
      return jsonResponse(
        {
          ok: false,
          error: 'La materia vinculada no existe o no pertenece a tu cuenta.',
          errors: { class_id: 'Materia inválida.' },
        },
        400
      );
    }
  }

  const { data, error } = await supabase
    .from('tasks')
    .insert([{ ...validation.data, user_id: user.id }])
    .select()
    .single();

  if (error) return handleDatabaseError(error);

  return jsonResponse({ ok: true, data }, 201);
}

// PUT: Actualizar una tarea existente del usuario autenticado
export async function PUT(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { data: body, errorResponse: parseErr } = await parseJsonBody(request);
  if (parseErr || !body) return parseErr!;

  const id = body.id;
  const changes = body.changes;

  if (!isValidUuid(id)) {
    return jsonResponse({ ok: false, error: 'El identificador de la tarea no es válido.' }, 400);
  }

  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    return jsonResponse({ ok: false, error: 'Debes enviar los cambios en un objeto válido.' }, 400);
  }

  const validation = validateTaskPayload(changes as Record<string, unknown>, { partial: true });
  if (!validation.valid || !validation.data) {
    return jsonResponse(
      { ok: false, error: validation.message, errors: validation.errors },
      400
    );
  }

  const classId = validation.data.class_id;
  if (typeof classId === 'string') {
    const { valid, error: classErr } = await verifyOwnedClass(user.id, classId);
    if (classErr) return handleDatabaseError(classErr);
    if (!valid) {
      return jsonResponse(
        {
          ok: false,
          error: 'La materia vinculada no existe o no pertenece a tu cuenta.',
          errors: { class_id: 'Materia inválida.' },
        },
        400
      );
    }
  }

  const { data, error } = await supabase
    .from('tasks')
    .update(validation.data)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .maybeSingle();

  if (error) return handleDatabaseError(error);
  if (!data) {
    return jsonResponse({ ok: false, error: 'Actividad no encontrada.' }, 404);
  }

  return jsonResponse({ ok: true, data });
}

// DELETE: Eliminar una tarea por id perteneciente al usuario autenticado
export async function DELETE(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!isValidUuid(id)) {
    return jsonResponse({ ok: false, error: 'Falta un id de tarea válido.' }, 400);
  }

  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id');

  if (error) return handleDatabaseError(error);
  if (!data || data.length === 0) {
    return jsonResponse({ ok: false, error: 'Actividad no encontrada.' }, 404);
  }

  return jsonResponse({ ok: true });
}
