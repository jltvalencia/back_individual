import { timeToMinutes } from '../../../lib/validation';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors';
import type { IClassRepository } from '../interfaces/classRepository';
import type {
  ClassListFilters,
  ClassRecord,
  CreateClassInput,
  PaginatedResult,
  UpdateClassInput,
} from '../types';

/**
 * Capa de servicio (reglas de negocio) para el CRUD de clases.
 * No conoce HTTP ni SQL: recibe el repositorio por constructor (Principio D de SOLID).
 */
export class ClassesService {
  constructor(private readonly repository: IClassRepository) {}

  async list(userId: string, filters: ClassListFilters = {}): Promise<PaginatedResult<ClassRecord>> {
    return this.repository.list(userId, {
      ...filters,
      search: filters.search?.trim() || undefined,
    });
  }

  async getById(userId: string, classId: string): Promise<ClassRecord> {
    const found = await this.repository.getById(userId, classId);
    if (!found) {
      throw new NotFoundError('Clase no encontrada.');
    }
    return found;
  }

  async create(userId: string, input: CreateClassInput): Promise<ClassRecord> {
    if (timeToMinutes(input.end_time) <= timeToMinutes(input.start_time)) {
      throw new ValidationError(
        { end_time: 'La hora de fin debe ser posterior a la hora de inicio.' },
        'La hora de fin debe ser posterior a la hora de inicio.'
      );
    }

    const conflict = await this.repository.findOverlapping(
      userId,
      input.day_of_week,
      input.start_time,
      input.end_time
    );

    if (conflict) {
      throw new ConflictError(
        `Este horario se cruza con "${conflict.subject}" (${conflict.start_time.slice(0, 5)} - ${conflict.end_time.slice(0, 5)}).`,
        { start_time: 'El horario se cruza con otra clase registrada ese día.' }
      );
    }

    return this.repository.create(userId, input);
  }

  async update(userId: string, classId: string, changes: UpdateClassInput): Promise<ClassRecord> {
    const existing = await this.getById(userId, classId);

    const nextDay = changes.day_of_week ?? existing.day_of_week;
    const nextStart = changes.start_time ?? existing.start_time;
    const nextEnd = changes.end_time ?? existing.end_time;

    if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
      throw new ValidationError(
        { end_time: 'La hora de fin debe ser posterior a la hora de inicio.' },
        'La hora de fin debe ser posterior a la hora de inicio.'
      );
    }

    const conflict = await this.repository.findOverlapping(
      userId,
      nextDay,
      nextStart,
      nextEnd,
      classId
    );

    if (conflict) {
      throw new ConflictError(
        `Este horario se cruza con "${conflict.subject}" (${conflict.start_time.slice(0, 5)} - ${conflict.end_time.slice(0, 5)}).`,
        { start_time: 'El horario se cruza con otra clase registrada ese día.' }
      );
    }

    const updated = await this.repository.update(userId, classId, changes);
    if (!updated) {
      throw new NotFoundError('Clase no encontrada.');
    }
    return updated;
  }

  async delete(userId: string, classId: string): Promise<void> {
    await this.getById(userId, classId);
    const removed = await this.repository.delete(userId, classId);
    if (!removed) {
      throw new NotFoundError('Clase no encontrada.');
    }
  }
}
