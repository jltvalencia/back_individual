import { supabase } from '../../../lib/supabase';
import { PersistenceError } from '../../core/errors';
import { translateDbError } from '../../core/persistence';
import type { ITaskRepository } from '../interfaces/taskRepository';
import type {
  CreateTaskInput,
  PhotoUploadPayload,
  TaskListFilters,
  TaskPage,
  TaskRecord,
  UpdateTaskInput,
} from '../types';

const DEFAULT_PAGE_SIZE = 20;
const PHOTO_BUCKET = 'task-photos';

let bucketInitialized = false;

async function ensurePhotoBucket() {
  if (bucketInitialized) return;
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) {
    throw new PersistenceError('No se pudo acceder al almacenamiento de fotos.');
  }
  const exists = (buckets ?? []).some((b) => b.name === PHOTO_BUCKET);
  if (!exists) {
    const { error: createErr } = await supabase.storage.createBucket(PHOTO_BUCKET, {
      public: true,
      fileSizeLimit: 2 * 1024 * 1024,
      allowedMimeTypes: ['image/jpeg', 'image/png'],
    });
    if (createErr && !createErr.message.toLowerCase().includes('already')) {
      throw new PersistenceError('No se pudo inicializar el almacenamiento de fotos.');
    }
  }
  bucketInitialized = true;
}

function extractStoragePathFromPublicUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
}

async function deleteTaskPhotosInStorage(userId: string, taskId: string, knownUrl?: string | null) {
  try {
    const knownPath = extractStoragePathFromPublicUrl(knownUrl);
    const paths = new Set<string>();
    if (knownPath) paths.add(knownPath);

    const { data: files } = await supabase.storage.from(PHOTO_BUCKET).list(userId, { limit: 100 });
    for (const file of files ?? []) {
      if (file.name.startsWith(`${taskId}-`)) {
        paths.add(`${userId}/${file.name}`);
      }
    }

    if (paths.size > 0) {
      await supabase.storage.from(PHOTO_BUCKET).remove(Array.from(paths));
    }
  } catch {
    // Limpieza best-effort de archivos previos
  }
}

async function attachFallbackStorageUrls(userId: string, tasks: TaskRecord[]): Promise<TaskRecord[]> {
  const needsFallback = tasks.some((t) => t.photo_url === undefined);
  if (!needsFallback || tasks.length === 0) return tasks;

  try {
    const { data: files } = await supabase.storage.from(PHOTO_BUCKET).list(userId, {
      limit: 200,
      sortBy: { column: 'created_at', order: 'desc' },
    });
    if (!files || files.length === 0) return tasks;

    return tasks.map((task) => {
      if (task.photo_url !== undefined) return task;
      const match = files.find((f) => f.name.startsWith(`${task.id}-`));
      if (!match) return { ...task, photo_url: null };
      const { data: pub } = supabase.storage
        .from(PHOTO_BUCKET)
        .getPublicUrl(`${userId}/${match.name}`);
      return { ...task, photo_url: pub.publicUrl };
    });
  } catch {
    return tasks;
  }
}

function stripOptionalPhotoField<T extends Record<string, unknown>>(payload: T): Record<string, unknown> {
  const { photo_url: _photo, ...rest } = payload;
  return rest;
}

/**
 * Implementación del repositorio de tareas sobre Supabase PostgreSQL + Storage.
 */
export class SupabaseTaskRepository implements ITaskRepository {
  async list(userId: string, filters: TaskListFilters = {}): Promise<TaskPage> {
    const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? DEFAULT_PAGE_SIZE));
    const page = Math.max(1, filters.page ?? 1);
    const search = filters.search?.trim();

    let query = supabase
      .from('tasks')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('due_date', { ascending: true });

    if (filters.status === 'pending') {
      query = query.eq('is_completed', false);
    } else if (filters.status === 'completed') {
      query = query.eq('is_completed', true);
    }

    if (search) {
      const sanitized = search.replace(/[,%()]/g, ' ').trim();
      if (sanitized) {
        query = query.or(`title.ilike.%${sanitized}%,description.ilike.%${sanitized}%`);
      }
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);

    if (error) translateDbError(error);

    const rows = await attachFallbackStorageUrls(userId, (data ?? []) as TaskRecord[]);
    const total = count ?? rows.length;

    return {
      count: total,
      page,
      pageSize,
      next: from + rows.length < total ? page + 1 : null,
      previous: page > 1 ? page - 1 : null,
      results: rows,
    };
  }

  async getById(userId: string, taskId: string): Promise<TaskRecord | null> {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', taskId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) translateDbError(error);
    if (!data) return null;
    const [enriched] = await attachFallbackStorageUrls(userId, [data as TaskRecord]);
    return enriched ?? null;
  }

  async create(userId: string, input: CreateTaskInput): Promise<TaskRecord> {
    const row = { ...input, user_id: userId };
    let { data, error } = await supabase.from('tasks').insert([row]).select().single();

    if (error?.code === '42703' && input.photo_url !== undefined) {
      const retry = await supabase
        .from('tasks')
        .insert([stripOptionalPhotoField(row)])
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) translateDbError(error);
    return data as TaskRecord;
  }

  async update(userId: string, taskId: string, changes: UpdateTaskInput): Promise<TaskRecord | null> {
    let { data, error } = await supabase
      .from('tasks')
      .update(changes)
      .eq('id', taskId)
      .eq('user_id', userId)
      .select()
      .maybeSingle();

    if (error?.code === '42703' && changes.photo_url !== undefined) {
      const fallback = stripOptionalPhotoField(changes as Record<string, unknown>);
      if (Object.keys(fallback).length === 0) {
        return this.getById(userId, taskId);
      }
      const retry = await supabase
        .from('tasks')
        .update(fallback)
        .eq('id', taskId)
        .eq('user_id', userId)
        .select()
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (error) translateDbError(error);
    return (data as TaskRecord | null) ?? null;
  }

  async delete(userId: string, taskId: string): Promise<boolean> {
    const existing = await this.getById(userId, taskId);
    if (!existing) return false;

    await deleteTaskPhotosInStorage(userId, taskId, existing.photo_url);

    const { data, error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId)
      .eq('user_id', userId)
      .select('id');

    if (error) translateDbError(error);
    return Boolean(data && data.length > 0);
  }

  async savePhoto(
    userId: string,
    taskId: string,
    photo: PhotoUploadPayload
  ): Promise<TaskRecord | null> {
    const existing = await this.getById(userId, taskId);
    if (!existing) return null;

    await ensurePhotoBucket();
    await deleteTaskPhotosInStorage(userId, taskId, existing.photo_url);

    const ext = photo.mimeType === 'image/png' ? 'png' : 'jpg';
    const randomCode = globalThis.crypto.randomUUID().slice(0, 8);
    const storagePath = `${userId}/${taskId}-${randomCode}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(storagePath, photo.bytes, {
        contentType: photo.mimeType,
        upsert: true,
      });

    if (uploadErr) {
      throw new PersistenceError('No se pudo guardar la foto en el almacenamiento.');
    }

    const { data: publicUrlData } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(storagePath);
    const photoUrl = publicUrlData.publicUrl;

    const { data, error } = await supabase
      .from('tasks')
      .update({ photo_url: photoUrl })
      .eq('id', taskId)
      .eq('user_id', userId)
      .select()
      .maybeSingle();

    if (error?.code === '42703') {
      // Si aún no se ejecutó 002_gps_and_task_photos.sql, igual devolvemos la tarea con photo_url resuelta
      return { ...existing, photo_url: photoUrl };
    }

    if (error) translateDbError(error);
    return (data as TaskRecord | null) ?? null;
  }
}
