import { SupabaseClassRepository } from '../classes/repositories/supabaseClassRepository';
import { SupabaseTaskRepository } from './repositories/supabaseTaskRepository';
import { TasksService } from './services/tasksService';

/**
 * Raíz de composición del módulo de tareas.
 */
export function buildTasksService(): TasksService {
  return new TasksService(new SupabaseTaskRepository(), new SupabaseClassRepository());
}
