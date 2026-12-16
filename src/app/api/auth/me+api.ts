import { authenticateRequest } from '../../../lib/auth';
import { jsonResponse, optionsResponse, parseJsonBody } from '../../../lib/http';
import { validateProfileUpdatePayload } from '../../../lib/validation';
import { buildAuthService } from '../../../modules/auth/container';
import { withErrorHandling } from '../../../modules/core/errorHandler';
import { ValidationError } from '../../../modules/core/errors';

export function OPTIONS() {
  return optionsResponse();
}

export const GET = withErrorHandling(async (request: Request) => {
  const user = await authenticateRequest(request);
  return jsonResponse({ ok: true, user });
});

export const PATCH = withErrorHandling(async (request: Request) => {
  const user = await authenticateRequest(request);

  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const validation = validateProfileUpdatePayload(body);
  if (!validation.valid || !validation.data) {
    throw new ValidationError(validation.errors, validation.message || undefined);
  }

  const updated = await buildAuthService().updateName(user.id, user.email, validation.data.name);
  return jsonResponse({ ok: true, user: updated });
});
