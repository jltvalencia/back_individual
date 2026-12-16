import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryClassRepository } from '../src/modules/classes/repositories/inMemoryClassRepository';
import { ClassesService } from '../src/modules/classes/services/classesService';
import { ConflictError, NotFoundError, ValidationError } from '../src/modules/core/errors';

describe('ClassesService (sin base de datos, InMemoryClassRepository)', () => {
  const userA = 'user-a';
  const userB = 'user-b';

  it('crea y lista clases filtrando por usuario, búsqueda y día', async () => {
    const repo = new InMemoryClassRepository();
    const service = new ClassesService(repo);

    await service.create(userA, {
      subject: 'Programación Móvil',
      room: 'Lab 4',
      day_of_week: 2,
      start_time: '08:00:00',
      end_time: '10:00:00',
      latitude: -0.2202,
      longitude: -78.5122,
    });
    await service.create(userA, {
      subject: 'Base de Datos',
      room: 'Aula 201',
      day_of_week: 3,
      start_time: '10:00:00',
      end_time: '12:00:00',
    });
    await service.create(userB, {
      subject: 'Redes',
      room: 'Lab 1',
      day_of_week: 2,
      start_time: '08:00:00',
      end_time: '10:00:00',
    });

    const allA = await service.list(userA);
    assert.equal(allA.count, 2);

    const searchA = await service.list(userA, { search: 'móvil' });
    assert.equal(searchA.count, 1);
    assert.equal(searchA.results[0].subject, 'Programación Móvil');
    assert.equal(searchA.results[0].latitude, -0.2202);

    const dayA = await service.list(userA, { day: 3 });
    assert.equal(dayA.count, 1);
    assert.equal(dayA.results[0].subject, 'Base de Datos');
  });

  it('lanza ConflictError (409) si el horario se cruza ese mismo día', async () => {
    const service = new ClassesService(new InMemoryClassRepository());

    const created = await service.create(userA, {
      subject: 'Cálculo',
      day_of_week: 2,
      start_time: '08:00:00',
      end_time: '10:00:00',
    });

    await assert.rejects(
      () =>
        service.create(userA, {
          subject: 'Física',
          day_of_week: 2,
          start_time: '09:00:00',
          end_time: '11:00:00',
        }),
      ConflictError
    );

    // Editar la misma clase ajustando su propia franja sí está permitido
    const updated = await service.update(userA, created.id, {
      start_time: '08:30:00',
      end_time: '10:00:00',
    });
    assert.equal(updated.start_time, '08:30:00');
  });

  it('rechaza hora fin menor o igual a inicio (ValidationError)', async () => {
    const service = new ClassesService(new InMemoryClassRepository());
    await assert.rejects(
      () =>
        service.create(userA, {
          subject: 'Álgebra',
          day_of_week: 4,
          start_time: '10:00:00',
          end_time: '09:00:00',
        }),
      ValidationError
    );
  });

  it('devuelve NotFoundError (404) si otro usuario intenta ver, editar o borrar la clase', async () => {
    const service = new ClassesService(new InMemoryClassRepository());
    const owned = await service.create(userA, {
      subject: 'Sistemas Operativos',
      day_of_week: 5,
      start_time: '14:00:00',
      end_time: '16:00:00',
    });

    await assert.rejects(() => service.getById(userB, owned.id), NotFoundError);
    await assert.rejects(() => service.update(userB, owned.id, { room: 'Hack' }), NotFoundError);
    await assert.rejects(() => service.delete(userB, owned.id), NotFoundError);
  });

  it('pagina los resultados de 20 en 20 por defecto', async () => {
    const service = new ClassesService(new InMemoryClassRepository());
    for (let i = 0; i < 23; i++) {
      const hour = String(Math.floor(i / 4) + 7).padStart(2, '0');
      const day = (i % 7) + 1;
      await service.create(userA, {
        subject: `Materia ${i + 1}`,
        day_of_week: day,
        start_time: `${hour}:00:00`,
        end_time: `${hour}:45:00`,
      });
    }

    const page1 = await service.list(userA, { page: 1 });
    assert.equal(page1.count, 23);
    assert.equal(page1.results.length, 20);
    assert.equal(page1.next, 2);
    assert.equal(page1.previous, null);

    const page2 = await service.list(userA, { page: 2 });
    assert.equal(page2.results.length, 3);
    assert.equal(page2.next, null);
    assert.equal(page2.previous, 1);
  });
});
