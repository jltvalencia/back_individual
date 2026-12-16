import { assertOwnership, authenticateRequest } from '../../lib/auth';
import { jsonResponse, optionsResponse, parseJsonBody } from '../../lib/http';
import { isValidUuid, validateTaskPayload } from '../../lib/validation';
import { withErrorHandling } from '../../modules/core/errorHandler';
import { ValidationError } from '../../modules/core/errors';
import { buildTasksService } from '../../modules/tasks/container';
import type { CreateTaskInput, UpdateTaskInput } from '../../modules/tasks/types';

export function OPTIONS() {
  return optionsResponse();
}

// GET: Listar tareas paginadas con búsqueda (?search=) y filtro (?status=pending|completed)
export const GET = withErrorHandling(async (request: Request) => {
  const user = await authenticateRequest(request);
  const { searchParams } = new URL(request.url);
  const service = buildTasksService();

  const id = searchParams.get('id');
  if (id) {
    if (!isValidUuid(id)) {
      throw new ValidationError({ id: 'El identificador de la tarea no es válido.' });
    }
    const item = await service.getById(user.id, id);
    assertOwnership(item.user_id, user.id);
    return jsonResponse({ ok: true, data: item });
  }

  const search = searchParams.get('search') || undefined;
  const statusParam = searchParams.get('status');
  const status =
    statusParam === 'pending' || statusParam === 'completed' || statusParam === 'all'
      ? statusParam
      : 'all';

  const pageRaw = searchParams.get('page');
  const pageSizeRaw = searchParams.get('pageSize') || searchParams.get('limit');
  const page = pageRaw ? Number(pageRaw) : 1;
  const pageSize = pageSizeRaw ? Number(pageSizeRaw) : 20;

  const paginated = await service.list(user.id, {
    search,
    status,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20,
  });

  return jsonResponse({
    ok: true,
    tasks: paginated.results,
    count: paginated.count,
    page: paginated.page,
    pageSize: paginated.pageSize,
    next: paginated.next,
    previous: paginated.previous,
    results: paginated.results,
  });
});

// POST: Crear una nueva tarea
export const POST = withErrorHandling(async (request: Request) => {
  const user = await authenticateRequest(request);

  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const validation = validateTaskPayload(body, { partial: false });
  if (!validation.valid || !validation.data) {
    throw new ValidationError(validation.errors, validation.message || undefined);
  }

  const created = await buildTasksService().create(user.id, validation.data as CreateTaskInput);
  return jsonResponse({ ok: true, data: created }, 201);
});

async function handleUpdate(request: Request, partial: boolean) {
  const user = await authenticateRequest(request);

  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const id = body.id;
  const changes = body.changes;

  if (!isValidUuid(id)) {
    throw new ValidationError({ id: 'El identificador de la tarea no es válido.' });
  }

  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    throw new ValidationError({ changes: 'Debes enviar los cambios en un objeto válido.' });
  }

  const validation = validateTaskPayload(changes as Record<string, unknown>, { partial });
  if (!validation.valid || !validation.data) {
    throw new ValidationError(validation.errors, validation.message || undefined);
  }

  const service = buildTasksService();
  const existing = await service.getById(user.id, id);
  assertOwnership(existing.user_id, user.id);

  const updated = await service.update(user.id, id, validation.data as UpdateTaskInput);
  return jsonResponse({ ok: true, data: updated });
}

// PUT / PATCH: Actualizar una tarea existente
export const PUT = withErrorHandling((request: Request) => handleUpdate(request, true));
export const PATCH = withErrorHandling((request: Request) => handleUpdate(request, true));

// DELETE: Eliminar una tarea por id perteneciente al usuario autenticado
export const DELETE = withErrorHandling(async (request: Request) => {
  const user = await authenticateRequest(request);
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!isValidUuid(id)) {
    throw new ValidationError({ id: 'Falta un id de tarea válido.' });
  }

  const service = buildTasksService();
  const existing = await service.getById(user.id, id);
  assertOwnership(existing.user_id, user.id);

  await service.delete(user.id, id);
  return jsonResponse({ ok: true });
});
