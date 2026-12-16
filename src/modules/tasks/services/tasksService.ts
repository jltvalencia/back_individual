import { validatePhotoBytes } from '../../../lib/validation';
import type { IClassReader } from '../../classes/interfaces/classRepository';
import { NotFoundError, ValidationError } from '../../core/errors';
import type { ITaskRepository } from '../interfaces/taskRepository';
import type {
  CreateTaskInput,
  TaskListFilters,
  TaskPage,
  TaskRecord,
  UpdateTaskInput,
} from '../types';

/**
 * Capa de servicio (reglas de negocio) para el CRUD de tareas y fotos de apuntes.
 * Recibe sus repositorios por constructor (Inversión de dependencias, Principio D).
 */
export class TasksService {
  constructor(
    private readonly repository: ITaskRepository,
    private readonly classReader: IClassReader
  ) {}

  async list(userId: string, filters: TaskListFilters = {}): Promise<TaskPage> {
    return this.repository.list(userId, {
      ...filters,
      search: filters.search?.trim() || undefined,
    });
  }

  async getById(userId: string, taskId: string): Promise<TaskRecord> {
    const found = await this.repository.getById(userId, taskId);
    if (!found) {
      throw new NotFoundError('Actividad no encontrada.');
    }
    return found;
  }

  async create(userId: string, input: CreateTaskInput): Promise<TaskRecord> {
    if (typeof input.class_id === 'string') {
      await this.verifyOwnedClass(userId, input.class_id);
    }
    return this.repository.create(userId, input);
  }

  async update(userId: string, taskId: string, changes: UpdateTaskInput): Promise<TaskRecord> {
    await this.getById(userId, taskId);

    if (typeof changes.class_id === 'string') {
      await this.verifyOwnedClass(userId, changes.class_id);
    }

    const updated = await this.repository.update(userId, taskId, changes);
    if (!updated) {
      throw new NotFoundError('Actividad no encontrada.');
    }
    return updated;
  }

  async delete(userId: string, taskId: string): Promise<void> {
    await this.getById(userId, taskId);
    const removed = await this.repository.delete(userId, taskId);
    if (!removed) {
      throw new NotFoundError('Actividad no encontrada.');
    }
  }

  async uploadPhoto(userId: string, taskId: string, rawBytes: Uint8Array): Promise<TaskRecord> {
    // 1. Verificar existencia y propiedad ANTES de procesar el archivo.
    await this.getById(userId, taskId);

    // 2. Validar imagen real (magic bytes JPG/PNG) y peso máximo 2 MB.
    const photoCheck = validatePhotoBytes(rawBytes);
    if (!photoCheck.valid || !photoCheck.mimeType) {
      throw new ValidationError(photoCheck.errors, photoCheck.message || 'Imagen no válida.');
    }

    const updated = await this.repository.savePhoto(userId, taskId, {
      bytes: rawBytes,
      mimeType: photoCheck.mimeType,
    });

    if (!updated) {
      throw new NotFoundError('Actividad no encontrada.');
    }
    return updated;
  }

  private async verifyOwnedClass(userId: string, classId: string): Promise<void> {
    const ownedClass = await this.classReader.getById(userId, classId);
    if (!ownedClass) {
      throw new ValidationError(
        { class_id: 'Materia inválida.' },
        'La materia vinculada no existe o no pertenece a tu cuenta.'
      );
    }
  }
}
