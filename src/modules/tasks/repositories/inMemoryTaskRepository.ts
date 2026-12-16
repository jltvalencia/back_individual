import type { ITaskRepository } from '../interfaces/taskRepository';
import type {
  CreateTaskInput,
  PhotoUploadPayload,
  TaskListFilters,
  TaskPage,
  TaskRecord,
  UpdateTaskInput,
} from '../types';

/**
 * Repositorio de tareas en memoria para pruebas unitarias sin tocar la base de datos (Principio L).
 */
export class InMemoryTaskRepository implements ITaskRepository {
  private items: TaskRecord[] = [];
  readonly savedPhotos = new Map<string, PhotoUploadPayload>();

  async list(userId: string, filters: TaskListFilters = {}): Promise<TaskPage> {
    const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 20));
    const page = Math.max(1, filters.page ?? 1);
    const search = filters.search?.trim().toLowerCase();

    let filtered = this.items
      .filter((item) => item.user_id === userId)
      .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime());

    if (filters.status === 'pending') {
      filtered = filtered.filter((item) => !item.is_completed);
    } else if (filters.status === 'completed') {
      filtered = filtered.filter((item) => item.is_completed);
    }

    if (search) {
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(search) ||
          (item.description ?? '').toLowerCase().includes(search)
      );
    }

    const total = filtered.length;
    const from = (page - 1) * pageSize;
    const results = filtered.slice(from, from + pageSize);

    return {
      count: total,
      page,
      pageSize,
      next: from + results.length < total ? page + 1 : null,
      previous: page > 1 ? page - 1 : null,
      results,
    };
  }

  async getById(userId: string, taskId: string): Promise<TaskRecord | null> {
    return this.items.find((item) => item.id === taskId && item.user_id === userId) ?? null;
  }

  async create(userId: string, data: CreateTaskInput): Promise<TaskRecord> {
    const record: TaskRecord = {
      id: globalThis.crypto.randomUUID(),
      user_id: userId,
      title: data.title,
      description: data.description ?? null,
      class_id: data.class_id ?? null,
      due_date: data.due_date,
      is_completed: data.is_completed ?? false,
      photo_url: data.photo_url ?? null,
      notification_id: data.notification_id ?? null,
      created_at: new Date().toISOString(),
    };
    this.items.push(record);
    return { ...record };
  }

  async update(userId: string, taskId: string, changes: UpdateTaskInput): Promise<TaskRecord | null> {
    const idx = this.items.findIndex((item) => item.id === taskId && item.user_id === userId);
    if (idx === -1) return null;

    this.items[idx] = {
      ...this.items[idx],
      ...changes,
    };
    return { ...this.items[idx] };
  }

  async delete(userId: string, taskId: string): Promise<boolean> {
    const prevLen = this.items.length;
    this.items = this.items.filter((item) => !(item.id === taskId && item.user_id === userId));
    this.savedPhotos.delete(taskId);
    return this.items.length < prevLen;
  }

  async savePhoto(
    userId: string,
    taskId: string,
    photo: PhotoUploadPayload
  ): Promise<TaskRecord | null> {
    const idx = this.items.findIndex((item) => item.id === taskId && item.user_id === userId);
    if (idx === -1) return null;

    const ext = photo.mimeType === 'image/png' ? 'png' : 'jpg';
    const photoUrl = `https://memory.storage/${userId}/${taskId}.${ext}`;
    this.savedPhotos.set(taskId, photo);
    this.items[idx] = { ...this.items[idx], photo_url: photoUrl };
    return { ...this.items[idx] };
  }
}
