import { assertOwnership, authenticateRequest } from '../../lib/auth';
import { jsonResponse, optionsResponse, parseJsonBody } from '../../lib/http';
import { isValidUuid, validateClassPayload } from '../../lib/validation';
import { buildClassesService } from '../../modules/classes/container';
import type { CreateClassInput, UpdateClassInput } from '../../modules/classes/types';
import { withErrorHandling } from '../../modules/core/errorHandler';
import { ValidationError } from '../../modules/core/errors';

export function OPTIONS() {
  return optionsResponse();
}

// GET: Listar clases paginadas con búsqueda (?search=) y filtro por día (?day=)
export const GET = withErrorHandling(async (request: Request) => {
  const user = await authenticateRequest(request);
  const { searchParams } = new URL(request.url);

  const id = searchParams.get('id');
  const service = buildClassesService();

  if (id) {
    if (!isValidUuid(id)) {
      throw new ValidationError({ id: 'El identificador de la clase no es válido.' });
    }
    const item = await service.getById(user.id, id);
    assertOwnership(item.user_id, user.id);
    return jsonResponse({ ok: true, data: item });
  }

  const search = searchParams.get('search') || undefined;
  const dayRaw = searchParams.get('day');
  const pageRaw = searchParams.get('page');
  const pageSizeRaw = searchParams.get('pageSize') || searchParams.get('limit');

  const day = dayRaw ? Number(dayRaw) : undefined;
  const page = pageRaw ? Number(pageRaw) : 1;
  const pageSize = pageSizeRaw ? Number(pageSizeRaw) : 20;

  const paginated = await service.list(user.id, {
    search,
    day: Number.isInteger(day) && day! >= 1 && day! <= 7 ? day : undefined,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20,
  });

  return jsonResponse({
    ok: true,
    classes: paginated.results,
    count: paginated.count,
    page: paginated.page,
    pageSize: paginated.pageSize,
    next: paginated.next,
    previous: paginated.previous,
    results: paginated.results,
  });
});

// POST: Crear una nueva clase
export const POST = withErrorHandling(async (request: Request) => {
  const user = await authenticateRequest(request);

  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const validation = validateClassPayload(body, { partial: false });
  if (!validation.valid || !validation.data) {
    throw new ValidationError(validation.errors, validation.message || undefined);
  }

  const created = await buildClassesService().create(
    user.id,
    validation.data as CreateClassInput
  );
  return jsonResponse({ ok: true, data: created }, 201);
});

async function handleUpdate(request: Request, partial: boolean) {
  const user = await authenticateRequest(request);

  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const id = body.id;
  const changes = body.changes;

  if (!isValidUuid(id)) {
    throw new ValidationError({ id: 'El identificador de la clase no es válido.' });
  }

  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    throw new ValidationError({ changes: 'Debes enviar los cambios en un objeto válido.' });
  }

  const validation = validateClassPayload(changes as Record<string, unknown>, { partial });
  if (!validation.valid || !validation.data) {
    throw new ValidationError(validation.errors, validation.message || undefined);
  }

  const service = buildClassesService();
  const existing = await service.getById(user.id, id);
  assertOwnership(existing.user_id, user.id);

  const updated = await service.update(user.id, id, validation.data as UpdateClassInput);
  return jsonResponse({ ok: true, data: updated });
}

// PUT / PATCH: Actualizar una clase existente del usuario autenticado
export const PUT = withErrorHandling((request: Request) => handleUpdate(request, true));
export const PATCH = withErrorHandling((request: Request) => handleUpdate(request, true));

// DELETE: Eliminar una clase por id perteneciente al usuario autenticado
export const DELETE = withErrorHandling(async (request: Request) => {
  const user = await authenticateRequest(request);
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!isValidUuid(id)) {
    throw new ValidationError({ id: 'Falta un id de clase válido.' });
  }

  const service = buildClassesService();
  const existing = await service.getById(user.id, id);
  assertOwnership(existing.user_id, user.id);

  await service.delete(user.id, id);
  return jsonResponse({ ok: true });
});
