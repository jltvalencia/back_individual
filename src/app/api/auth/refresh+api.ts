import { jsonResponse, optionsResponse, parseJsonBody } from '../../../lib/http';
import { buildAuthService } from '../../../modules/auth/container';
import { withErrorHandling } from '../../../modules/core/errorHandler';
import { ValidationError } from '../../../modules/core/errors';

export function OPTIONS() {
  return optionsResponse();
}

export const POST = withErrorHandling(async (request: Request) => {
  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const refreshToken = typeof body.refresh_token === 'string' ? body.refresh_token.trim() : '';
  if (!refreshToken) {
    throw new ValidationError({ refresh_token: 'Falta el refresh_token.' }, 'Falta el refresh_token.');
  }

  const result = await buildAuthService().refresh(refreshToken);
  return jsonResponse({ ok: true, ...result });
});
