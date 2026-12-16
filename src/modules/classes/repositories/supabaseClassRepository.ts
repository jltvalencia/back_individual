import { supabase } from '../../../lib/supabase';
import { timesOverlap } from '../../../lib/validation';
import { translateDbError } from '../../core/persistence';
import type { IClassRepository } from '../interfaces/classRepository';
import type {
  ClassListFilters,
  ClassRecord,
  CreateClassInput,
  PaginatedResult,
  UpdateClassInput,
} from '../types';

const DEFAULT_PAGE_SIZE = 20;

function stripOptionalGpsFields<T extends Record<string, unknown>>(payload: T): Record<string, unknown> {
  const { latitude: _lat, longitude: _lng, ...rest } = payload;
  return rest;
}

/**
 * Implementación del repositorio de clases sobre Supabase PostgreSQL.
 */
export class SupabaseClassRepository implements IClassRepository {
  async list(userId: string, filters: ClassListFilters = {}): Promise<PaginatedResult<ClassRecord>> {
    const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? DEFAULT_PAGE_SIZE));
    const page = Math.max(1, filters.page ?? 1);
    const search = filters.search?.trim();

    let query = supabase
      .from('classes')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('start_time', { ascending: true });

    if (typeof filters.day === 'number' && filters.day >= 1 && filters.day <= 7) {
      query = query.eq('day_of_week', filters.day);
    }

    if (search) {
      const sanitized = search.replace(/[,%()]/g, ' ').trim();
      if (sanitized) {
        query = query.or(`subject.ilike.%${sanitized}%,room.ilike.%${sanitized}%`);
      }
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);

    if (error) translateDbError(error);

    const rows = (data ?? []) as ClassRecord[];
    const total = count ?? rows.length;
    const hasNext = from + rows.length < total;

    return {
      count: total,
      page,
      pageSize,
      next: hasNext ? page + 1 : null,
      previous: page > 1 ? page - 1 : null,
      results: rows,
    };
  }

  async getById(userId: string, classId: string): Promise<ClassRecord | null> {
    const { data, error } = await supabase
      .from('classes')
      .select('*')
      .eq('id', classId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) translateDbError(error);
    return (data as ClassRecord | null) ?? null;
  }

  async findOverlapping(
    userId: string,
    dayOfWeek: number,
    startTime: string,
    endTime: string,
    excludeClassId?: string
  ): Promise<ClassRecord | null> {
    let query = supabase
      .from('classes')
      .select('id, user_id, subject, room, day_of_week, start_time, end_time, color')
      .eq('user_id', userId)
      .eq('day_of_week', dayOfWeek);

    if (excludeClassId) {
      query = query.neq('id', excludeClassId);
    }

    const { data, error } = await query;
    if (error) translateDbError(error);

    const conflict = ((data ?? []) as ClassRecord[]).find((item) =>
      timesOverlap(startTime, endTime, item.start_time, item.end_time)
    );
    return conflict ?? null;
  }

  async create(userId: string, input: CreateClassInput): Promise<ClassRecord> {
    const row = { ...input, user_id: userId };
    let { data, error } = await supabase.from('classes').insert([row]).select().single();

    if (error?.code === '42703' && (input.latitude !== undefined || input.longitude !== undefined)) {
      const retry = await supabase
        .from('classes')
        .insert([stripOptionalGpsFields(row)])
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) translateDbError(error);
    return data as ClassRecord;
  }

  async update(userId: string, classId: string, changes: UpdateClassInput): Promise<ClassRecord | null> {
    let { data, error } = await supabase
      .from('classes')
      .update(changes)
      .eq('id', classId)
      .eq('user_id', userId)
      .select()
      .maybeSingle();

    if (
      error?.code === '42703' &&
      (changes.latitude !== undefined || changes.longitude !== undefined)
    ) {
      const fallbackChanges = stripOptionalGpsFields(changes as Record<string, unknown>);
      if (Object.keys(fallbackChanges).length === 0) {
        return this.getById(userId, classId);
      }
      const retry = await supabase
        .from('classes')
        .update(fallbackChanges)
        .eq('id', classId)
        .eq('user_id', userId)
        .select()
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (error) translateDbError(error);
    return (data as ClassRecord | null) ?? null;
  }

  async delete(userId: string, classId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('classes')
      .delete()
      .eq('id', classId)
      .eq('user_id', userId)
      .select('id');

    if (error) translateDbError(error);
    return Boolean(data && data.length > 0);
  }
}
