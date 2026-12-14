import { supabase } from '../../lib/supabase';
import { requireUser } from '../../lib/auth';
import {
  handleDatabaseError,
  jsonResponse,
  optionsResponse,
  parseJsonBody,
} from '../../lib/http';
import {
  isValidUuid,
  timesOverlap,
  timeToMinutes,
  validateClassPayload,
} from '../../lib/validation';

export function OPTIONS() {
  return optionsResponse();
}

async function checkClassOverlap(
  userId: string,
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  excludeClassId?: string
) {
  let query = supabase
    .from('classes')
    .select('id, subject, start_time, end_time')
    .eq('user_id', userId)
    .eq('day_of_week', dayOfWeek);

  if (excludeClassId) {
    query = query.neq('id', excludeClassId);
  }

  const { data, error } = await query;
  if (error) return { conflict: null, error };

  const conflict = (data || []).find((item) =>
    timesOverlap(startTime, endTime, item.start_time, item.end_time)
  );
  return { conflict: conflict || null, error: null };
}

// GET: Obtener todas las clases del usuario autenticado
export async function GET(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { data, error } = await supabase
    .from('classes')
    .select('*')
    .eq('user_id', user.id)
    .order('start_time', { ascending: true });

  if (error) return handleDatabaseError(error);

  return jsonResponse({ ok: true, classes: data ?? [] });
}

// POST: Crear una nueva clase
export async function POST(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { data: body, errorResponse: parseErr } = await parseJsonBody(request);
  if (parseErr || !body) return parseErr!;

  const validation = validateClassPayload(body, { partial: false });
  if (!validation.valid || !validation.data) {
    return jsonResponse(
      { ok: false, error: validation.message, errors: validation.errors },
      400
    );
  }

  const payload = validation.data as {
    day_of_week: number;
    start_time: string;
    end_time: string;
  };

  const { conflict, error: overlapErr } = await checkClassOverlap(
    user.id,
    payload.day_of_week,
    payload.start_time,
    payload.end_time
  );
  if (overlapErr) return handleDatabaseError(overlapErr);

  if (conflict) {
    return jsonResponse(
      {
        ok: false,
        error: `Este horario se cruza con "${conflict.subject}" (${conflict.start_time.slice(0, 5)} - ${conflict.end_time.slice(0, 5)}).`,
        errors: {
          start_time: 'El horario se cruza con otra clase registrada ese día.',
        },
      },
      409
    );
  }

  const { data, error } = await supabase
    .from('classes')
    .insert([{ ...validation.data, user_id: user.id }])
    .select()
    .single();

  if (error) return handleDatabaseError(error);

  return jsonResponse({ ok: true, data }, 201);
}

// PUT: Actualizar una clase existente del usuario autenticado
export async function PUT(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { data: body, errorResponse: parseErr } = await parseJsonBody(request);
  if (parseErr || !body) return parseErr!;

  const id = body.id;
  const changes = body.changes;

  if (!isValidUuid(id)) {
    return jsonResponse({ ok: false, error: 'El identificador de la clase no es válido.' }, 400);
  }

  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    return jsonResponse({ ok: false, error: 'Debes enviar los cambios en un objeto válido.' }, 400);
  }

  const validation = validateClassPayload(changes as Record<string, unknown>, { partial: true });
  if (!validation.valid || !validation.data) {
    return jsonResponse(
      { ok: false, error: validation.message, errors: validation.errors },
      400
    );
  }

  const { data: existing, error: fetchErr } = await supabase
    .from('classes')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (fetchErr) return handleDatabaseError(fetchErr);
  if (!existing) {
    return jsonResponse({ ok: false, error: 'Clase no encontrada.' }, 404);
  }

  const nextDay = (validation.data.day_of_week as number | undefined) ?? existing.day_of_week;
  const nextStart = (validation.data.start_time as string | undefined) ?? existing.start_time;
  const nextEnd = (validation.data.end_time as string | undefined) ?? existing.end_time;

  if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
    return jsonResponse(
      {
        ok: false,
        error: 'La hora de fin debe ser posterior a la hora de inicio.',
        errors: { end_time: 'La hora de fin debe ser posterior a la hora de inicio.' },
      },
      400
    );
  }

  const { conflict, error: overlapErr } = await checkClassOverlap(
    user.id,
    nextDay,
    nextStart,
    nextEnd,
    id
  );
  if (overlapErr) return handleDatabaseError(overlapErr);

  if (conflict) {
    return jsonResponse(
      {
        ok: false,
        error: `Este horario se cruza con "${conflict.subject}" (${conflict.start_time.slice(0, 5)} - ${conflict.end_time.slice(0, 5)}).`,
        errors: {
          start_time: 'El horario se cruza con otra clase registrada ese día.',
        },
      },
      409
    );
  }

  const { data, error } = await supabase
    .from('classes')
    .update(validation.data)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return handleDatabaseError(error);

  return jsonResponse({ ok: true, data });
}

// DELETE: Eliminar una clase por id perteneciente al usuario autenticado
export async function DELETE(request: Request) {
  const { user, errorResponse } = await requireUser(request);
  if (errorResponse || !user) return errorResponse!;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!isValidUuid(id)) {
    return jsonResponse({ ok: false, error: 'Falta un id de clase válido.' }, 400);
  }

  const { data, error } = await supabase
    .from('classes')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id');

  if (error) return handleDatabaseError(error);
  if (!data || data.length === 0) {
    return jsonResponse({ ok: false, error: 'Clase no encontrada.' }, 404);
  }

  return jsonResponse({ ok: true });
}
