import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryClassRepository } from '../src/modules/classes/repositories/inMemoryClassRepository';
import { InMemoryTaskRepository } from '../src/modules/tasks/repositories/inMemoryTaskRepository';
import { TasksService } from '../src/modules/tasks/services/tasksService';
import { NotFoundError, ValidationError } from '../src/modules/core/errors';
import { PHOTO_MAX_BYTES } from '../src/lib/validation';

const VALID_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const FAKE_JPG_PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);

describe('TasksService (CRUD, aislamiento, búsqueda y foto multipart)', () => {
  const userA = 'user-a';
  const userB = 'user-b';

  it('valida que la materia vinculada pertenezca al usuario', async () => {
    const classRepo = new InMemoryClassRepository();
    const taskRepo = new InMemoryTaskRepository();
    const service = new TasksService(taskRepo, classRepo);

    const classB = await classRepo.create(userB, {
      subject: 'Clase ajena',
      day_of_week: 2,
      start_time: '08:00:00',
      end_time: '10:00:00',
    });

    await assert.rejects(
      () =>
        service.create(userA, {
          title: 'Taller 1',
          class_id: classB.id,
          due_date: '2027-01-10T18:00:00.000Z',
        }),
      ValidationError
    );

    const classA = await classRepo.create(userA, {
      subject: 'Clase propia',
      day_of_week: 2,
      start_time: '08:00:00',
      end_time: '10:00:00',
    });

    const created = await service.create(userA, {
      title: 'Taller 1',
      description: 'Entregar PDF',
      class_id: classA.id,
      due_date: '2027-01-10T18:00:00.000Z',
    });
    assert.equal(created.class_id, classA.id);
  });

  it('busca por texto, filtra por estado y protege contra acceso ajeno (404)', async () => {
    const classRepo = new InMemoryClassRepository();
    const taskRepo = new InMemoryTaskRepository();
    const service = new TasksService(taskRepo, classRepo);

    const t1 = await service.create(userA, {
      title: 'Examen Parcial',
      description: 'Repasar SOLID',
      due_date: '2027-02-01T10:00:00.000Z',
      is_completed: false,
    });
    await service.create(userA, {
      title: 'Exposición',
      due_date: '2027-02-05T10:00:00.000Z',
      is_completed: true,
    });

    const search = await service.list(userA, { search: 'solid' });
    assert.equal(search.count, 1);
    assert.equal(search.results[0].id, t1.id);

    const completed = await service.list(userA, { status: 'completed' });
    assert.equal(completed.count, 1);
    assert.equal(completed.results[0].title, 'Exposición');

    await assert.rejects(() => service.getById(userB, t1.id), NotFoundError);
    await assert.rejects(() => service.delete(userB, t1.id), NotFoundError);
  });

  it('acepta fotos JPG y PNG <= 2 MB y rechaza archivos falsos o pesados', async () => {
    const classRepo = new InMemoryClassRepository();
    const taskRepo = new InMemoryTaskRepository();
    const service = new TasksService(taskRepo, classRepo);

    const task = await service.create(userA, {
      title: 'Subir pizarra',
      due_date: '2027-03-01T12:00:00.000Z',
    });

    await assert.rejects(() => service.uploadPhoto(userA, task.id, FAKE_JPG_PDF), ValidationError);

    const oversized = new Uint8Array(PHOTO_MAX_BYTES + 1);
    oversized.set(VALID_JPEG, 0);
    await assert.rejects(() => service.uploadPhoto(userA, task.id, oversized), ValidationError);

    await assert.rejects(() => service.uploadPhoto(userB, task.id, VALID_JPEG), NotFoundError);

    const withJpg = await service.uploadPhoto(userA, task.id, VALID_JPEG);
    assert.match(withJpg.photo_url || '', /\.jpg$/);

    const withPng = await service.uploadPhoto(userA, task.id, VALID_PNG);
    assert.match(withPng.photo_url || '', /\.png$/);
  });
});
