export interface ClassRecord {
  id: string;
  user_id: string;
  subject: string;
  room: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  color: string;
  latitude?: number | null;
  longitude?: number | null;
  notification_id?: string | null;
  created_at?: string;
}

export interface ClassListFilters {
  search?: string;
  day?: number;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  count: number;
  page: number;
  pageSize: number;
  next: number | null;
  previous: number | null;
  results: T[];
}

export type CreateClassInput = {
  subject: string;
  room?: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  color?: string;
  latitude?: number | null;
  longitude?: number | null;
  notification_id?: string | null;
};

export type UpdateClassInput = Partial<CreateClassInput>;
