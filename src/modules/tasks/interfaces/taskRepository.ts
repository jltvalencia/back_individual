import type {
  CreateTaskInput,
  PhotoUploadPayload,
  TaskListFilters,
  TaskPage,
  TaskRecord,
  UpdateTaskInput,
} from '../types';

/**
 * Contratos segregados de acceso a datos de tareas (Principios I y D de SOLID).
 * PRIVACIDAD (capa 1 de 3): todas las operaciones reciben `userId`.
 */
export interface ITaskReader {
  list(userId: string, filters?: TaskListFilters): Promise<TaskPage>;
  getById(userId: string, taskId: string): Promise<TaskRecord | null>;
}

export interface ITaskWriter {
  create(userId: string, data: CreateTaskInput): Promise<TaskRecord>;
  update(userId: string, taskId: string, data: UpdateTaskInput): Promise<TaskRecord | null>;
  delete(userId: string, taskId: string): Promise<boolean>;
}

export interface ITaskPhotoStorage {
  savePhoto(userId: string, taskId: string, photo: PhotoUploadPayload): Promise<TaskRecord | null>;
}

export interface ITaskRepository extends ITaskReader, ITaskWriter, ITaskPhotoStorage {}
