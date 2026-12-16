import {
  AppError,
  ConflictError,
  NotFoundError,
  PersistenceError,
  TooManyRequestsError,
  UnauthorizedError,
  ValidationError,
} from './errors';
import { jsonResponse } from '../../lib/http';

/**
 * Tabla de traducción Error de Negocio -> Código HTTP (Principio O de SOLID).
 * Para agregar un nuevo error de negocio basta con añadir una entrada aquí.
 */
const HTTP_STATUS_TABLE: Array<[new (...args: never[]) => AppError, number]> = [
  [UnauthorizedError, 401],
  [NotFoundError, 404],
  [ConflictError, 409],
  [TooManyRequestsError, 429],
  [PersistenceError, 503],
];

/**
 * Traduce cualquier error lanzado por Service/Repository a una respuesta HTTP JSON uniforme.
 */
export function handleApiError(error: unknown): Response {
  if (error instanceof ValidationError) {
    return jsonResponse(
      {
        ok: false,
        error: error.message,
        errors: error.errors,
        code: error.code,
      },
      400
    );
  }

  if (error instanceof ConflictError) {
    return jsonResponse(
      {
        ok: false,
        error: error.message,
        ...(error.errors ? { errors: error.errors } : {}),
        code: error.code,
      },
      409
    );
  }

  for (const [ErrorType, status] of HTTP_STATUS_TABLE) {
    if (error instanceof ErrorType) {
      return jsonResponse(
        {
          ok: false,
          error: error.message,
          code: error.code,
        },
        status
      );
    }
  }

  const message =
    error instanceof Error && error.message ? error.message : 'Error interno del servidor.';
  return jsonResponse({ ok: false, error: message }, 500);
}

/**
 * Envuelve un controlador HTTP para capturar automáticamente errores de negocio y devolver
 * el código HTTP correspondiente sin duplicar try/catch en cada ruta.
 */
export function withErrorHandling<TArgs extends unknown[]>(
  handler: (...args: TArgs) => Promise<Response>
) {
  return async (...args: TArgs): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return handleApiError(error);
    }
  };
}
