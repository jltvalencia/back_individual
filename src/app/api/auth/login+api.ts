import { jsonResponse, optionsResponse, parseJsonBody } from '../../../lib/http';
import { validateLoginPayload } from '../../../lib/validation';
import { buildAuthService } from '../../../modules/auth/container';
import { withErrorHandling } from '../../../modules/core/errorHandler';
import { ValidationError } from '../../../modules/core/errors';
import { enforceRateLimit, getClientIp } from '../../../modules/core/rateLimit';

export function OPTIONS() {
  return optionsResponse();
}

export const POST = withErrorHandling(async (request: Request) => {
  enforceRateLimit('login', getClientIp(request));

  const { data: body, errorResponse } = await parseJsonBody(request);
  if (errorResponse || !body) return errorResponse!;

  const validation = validateLoginPayload(body);
  if (!validation.valid || !validation.data) {
    throw new ValidationError(validation.errors, validation.message || undefined);
  }

  const result = await buildAuthService().login(validation.data.email, validation.data.password);
  return jsonResponse({ ok: true, ...result });
});
