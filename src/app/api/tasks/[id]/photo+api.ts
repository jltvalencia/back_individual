import { assertOwnership, authenticateRequest } from '../../../../lib/auth';
import { jsonResponse, optionsResponse } from '../../../../lib/http';
import { isValidUuid } from '../../../../lib/validation';
import { withErrorHandling } from '../../../../modules/core/errorHandler';
import { ValidationError } from '../../../../modules/core/errors';
import { buildTasksService } from '../../../../modules/tasks/container';

export function OPTIONS() {
  return optionsResponse();
}

/**
 * POST /api/tasks/:id/photo
 * Recibe multipart/form-data con el campo "photo" (o "foto"), valida JPG/PNG <= 2 MB
 * leyendo los magic bytes reales y adjunta la foto a la tarea del usuario.
 */
export const POST = withErrorHandling(
  async (request: Request, params?: { id?: string }) => {
    const user = await authenticateRequest(request);
    const taskId = params?.id || new URL(request.url).searchParams.get('id');

    if (!isValidUuid(taskId)) {
      throw new ValidationError({ id: 'El identificador de la tarea no es válido.' });
    }

    const service = buildTasksService();
    const existing = await service.getById(user.id, taskId);
    assertOwnership(existing.user_id, user.id);

    interface WebFormData {
      get(name: string): unknown;
    }

    let formData: WebFormData;
    try {
      formData = (await request.formData()) as unknown as WebFormData;
    } catch {
      throw new ValidationError(
        { photo: 'La petición debe ser multipart/form-data con una imagen.' },
        'Formato multipart/form-data inválido.'
      );
    }

    const fileEntry = formData.get('photo') ?? formData.get('foto');
    if (
      !fileEntry ||
      typeof fileEntry !== 'object' ||
      typeof (fileEntry as { arrayBuffer?: unknown }).arrayBuffer !== 'function'
    ) {
      throw new ValidationError({ photo: 'Debes adjuntar una imagen en el campo "photo".' });
    }

    const arrayBuffer = await (fileEntry as { arrayBuffer(): Promise<ArrayBuffer> }).arrayBuffer();
    const updated = await service.uploadPhoto(user.id, taskId, new Uint8Array(arrayBuffer));

    return jsonResponse({ ok: true, data: updated });
  }
);
