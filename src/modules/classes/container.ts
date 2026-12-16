import { SupabaseClassRepository } from './repositories/supabaseClassRepository';
import { ClassesService } from './services/classesService';

/**
 * Raíz de composición del módulo de clases.
 * Es el único archivo que conecta el servicio con el repositorio real de Supabase.
 */
export function buildClassesService(): ClassesService {
  return new ClassesService(new SupabaseClassRepository());
}
