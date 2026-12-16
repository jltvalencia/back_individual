import { PersistenceError, ValidationError } from './errors';

export interface DbErrorLike {
  code?: string;
  message?: string;
}

/**
 * Traduce errores técnicos de Supabase/PostgreSQL a errores de negocio comprensibles
 * sin filtrar detalles internos ni SQL al cliente.
 */
export function translateDbError(error: DbErrorLike): never {
  if (error.code === '42703') {
    throw new PersistenceError(
      'Falta aplicar la migración de base de datos en Supabase. Ejecuta los archivos en supabase/migrations/.',
      'MIGRATION_REQUIRED'
    );
  }

  if (error.code === '23503') {
    throw new ValidationError(
      { class_id: 'La referencia seleccionada no existe o no es válida.' },
      'La referencia seleccionada no existe o no es válida.'
    );
  }

  if (error.code === '23514') {
    throw new ValidationError(
      { general: 'Los datos no cumplen las restricciones de validación.' },
      'Los datos no cumplen las restricciones de validación.'
    );
  }

  throw new PersistenceError(error.message || 'No fue posible acceder a la base de datos.');
}
