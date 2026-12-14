export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
};

/**
 * Responde con JSON e incluye encabezados CORS consistentes.
 */
export function jsonResponse(payload: Record<string, unknown>, status = 200) {
  return Response.json(payload, {
    status,
    headers: CORS_HEADERS,
  });
}

/**
 * Maneja peticiones preflight OPTIONS.
 */
export function optionsResponse() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

/**
 * Parsea el cuerpo JSON de la petición de forma segura sin lanzar excepciones no controladas.
 */
export async function parseJsonBody<T = Record<string, unknown>>(
  request: Request
): Promise<{ data: T | null; errorResponse: Response | null }> {
  try {
    const raw = await request.text();
    if (!raw.trim()) {
      return {
        data: null,
        errorResponse: jsonResponse(
          { ok: false, error: 'El cuerpo de la petición no puede estar vacío.' },
          400
        ),
      };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        data: null,
        errorResponse: jsonResponse(
          { ok: false, error: 'El cuerpo de la petición debe ser un objeto JSON válido.' },
          400
        ),
      };
    }

    return { data: parsed as T, errorResponse: null };
  } catch {
    return {
      data: null,
      errorResponse: jsonResponse(
        { ok: false, error: 'JSON inválido en el cuerpo de la petición.' },
        400
      ),
    };
  }
}

/**
 * Mapea errores comunes de Postgres/Supabase a respuestas HTTP comprensibles.
 */
export function handleDatabaseError(error: { code?: string; message?: string }) {
  if (error.code === '42703') {
    return jsonResponse(
      {
        ok: false,
        error:
          'Falta aplicar la migración de base de datos en Supabase (columna user_id). Ejecuta supabase/migrations/001_auth_and_validations.sql.',
        code: 'MIGRATION_REQUIRED',
      },
      503
    );
  }

  if (error.code === '23503') {
    return jsonResponse(
      { ok: false, error: 'La referencia seleccionada no existe o no es válida.' },
      400
    );
  }

  if (error.code === '23514') {
    return jsonResponse(
      { ok: false, error: 'Los datos no cumplen las restricciones de validación.' },
      400
    );
  }

  return jsonResponse({ ok: false, error: error.message || 'Error interno del servidor.' }, 500);
}
