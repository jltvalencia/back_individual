import { timesOverlap } from '../../../lib/validation';
import type { IClassRepository } from '../interfaces/classRepository';
import type {
  ClassListFilters,
  ClassRecord,
  CreateClassInput,
  PaginatedResult,
  UpdateClassInput,
} from '../types';

/**
 * Repositorio en memoria para pruebas unitarias sin tocar la base de datos (Principio L).
 */
export class InMemoryClassRepository implements IClassRepository {
  private items: ClassRecord[] = [];

  async list(userId: string, filters: ClassListFilters = {}): Promise<PaginatedResult<ClassRecord>> {
    const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 20));
    const page = Math.max(1, filters.page ?? 1);
    const search = filters.search?.trim().toLowerCase();

    let filtered = this.items
      .filter((item) => item.user_id === userId)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));

    if (typeof filters.day === 'number' && filters.day >= 1 && filters.day <= 7) {
      filtered = filtered.filter((item) => item.day_of_week === filters.day);
    }

    if (search) {
      filtered = filtered.filter(
        (item) =>
          item.subject.toLowerCase().includes(search) ||
          (item.room ?? '').toLowerCase().includes(search)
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

  async getById(userId: string, classId: string): Promise<ClassRecord | null> {
    return this.items.find((item) => item.id === classId && item.user_id === userId) ?? null;
  }

  async findOverlapping(
    userId: string,
    dayOfWeek: number,
    startTime: string,
    endTime: string,
    excludeClassId?: string
  ): Promise<ClassRecord | null> {
    return (
      this.items.find(
        (item) =>
          item.user_id === userId &&
          item.day_of_week === dayOfWeek &&
          item.id !== excludeClassId &&
          timesOverlap(startTime, endTime, item.start_time, item.end_time)
      ) ?? null
    );
  }

  async create(userId: string, data: CreateClassInput): Promise<ClassRecord> {
    const record: ClassRecord = {
      id: globalThis.crypto.randomUUID(),
      user_id: userId,
      subject: data.subject,
      room: data.room ?? null,
      day_of_week: data.day_of_week,
      start_time: data.start_time,
      end_time: data.end_time,
      color: data.color ?? '#7C3AED',
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      notification_id: data.notification_id ?? null,
      created_at: new Date().toISOString(),
    };
    this.items.push(record);
    return { ...record };
  }

  async update(userId: string, classId: string, changes: UpdateClassInput): Promise<ClassRecord | null> {
    const idx = this.items.findIndex((item) => item.id === classId && item.user_id === userId);
    if (idx === -1) return null;

    this.items[idx] = {
      ...this.items[idx],
      ...changes,
    };
    return { ...this.items[idx] };
  }

  async delete(userId: string, classId: string): Promise<boolean> {
    const prevLen = this.items.length;
    this.items = this.items.filter((item) => !(item.id === classId && item.user_id === userId));
    return this.items.length < prevLen;
  }
}
