export type FieldErrors = Record<string, string>;

/**
 * Jerarquía de errores de negocio (Principio S y O de SOLID).
 * Las capas internas (Service, Repository) no conocen HTTP: lanzan estos errores
 * y el manejador centralizado los traduce a códigos HTTP.
 */
export class AppError extends Error {
  readonly code: string;

  constructor(message = 'Ocurrió un error.', code = 'APP_ERROR') {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class ValidationError extends AppError {
  readonly errors: FieldErrors;

  constructor(errors: FieldErrors, message?: string) {
    const first = Object.values(errors)[0];
    super(message || first || 'Datos no válidos.', 'VALIDATION_ERROR');
    this.errors = errors;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Tu sesión expiró o no has iniciado sesión.', code = 'UNAUTHORIZED') {
    super(message, code);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'El recurso solicitado no existe.') {
    super(message, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  readonly errors?: FieldErrors;

  constructor(message = 'La operación entra en conflicto con un dato existente.', errors?: FieldErrors) {
    super(message, 'CONFLICT');
    this.errors = errors;
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Demasiados intentos. Espera un minuto antes de volver a intentar.') {
    super(message, 'TOO_MANY_REQUESTS');
  }
}

export class PersistenceError extends AppError {
  constructor(
    message = 'No fue posible acceder a la base de datos.',
    code = 'PERSISTENCE_ERROR'
  ) {
    super(message, code);
  }
}
