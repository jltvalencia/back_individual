import type {
  ClassListFilters,
  ClassRecord,
  CreateClassInput,
  PaginatedResult,
  UpdateClassInput,
} from '../types';

/**
 * Contratos segregados de acceso a datos de clases (Principios I y D de SOLID).
 * PRIVACIDAD (capa 1 de 3): todas las operaciones reciben `userId`.
 */
export interface IClassReader {
  list(userId: string, filters?: ClassListFilters): Promise<PaginatedResult<ClassRecord>>;
  getById(userId: string, classId: string): Promise<ClassRecord | null>;
  findOverlapping(
    userId: string,
    dayOfWeek: number,
    startTime: string,
    endTime: string,
    excludeClassId?: string
  ): Promise<ClassRecord | null>;
}

export interface IClassWriter {
  create(userId: string, data: CreateClassInput): Promise<ClassRecord>;
  update(userId: string, classId: string, data: UpdateClassInput): Promise<ClassRecord | null>;
  delete(userId: string, classId: string): Promise<boolean>;
}

export interface IClassRepository extends IClassReader, IClassWriter {}
