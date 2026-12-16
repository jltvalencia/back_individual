import type { PaginatedResult } from '../classes/types';

export interface TaskRecord {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  class_id: string | null;
  due_date: string;
  is_completed: boolean;
  photo_url?: string | null;
  notification_id?: string | null;
  created_at?: string;
}

export interface TaskListFilters {
  search?: string;
  status?: 'all' | 'pending' | 'completed';
  page?: number;
  pageSize?: number;
}

export type CreateTaskInput = {
  title: string;
  description?: string | null;
  class_id?: string | null;
  due_date: string;
  is_completed?: boolean;
  photo_url?: string | null;
  notification_id?: string | null;
};

export type UpdateTaskInput = Partial<CreateTaskInput>;

export interface PhotoUploadPayload {
  bytes: Uint8Array;
  mimeType: 'image/jpeg' | 'image/png';
}

export type TaskPage = PaginatedResult<TaskRecord>;
