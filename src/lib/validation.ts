export type FieldErrors = Record<string, string>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

function firstErrorMessage(errors: FieldErrors, fallback = 'Datos inválidos.') {
  const keys = Object.keys(errors);
  return keys.length > 0 ? errors[keys[0]] : fallback;
}

export function normalizeTimeToSeconds(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(raw.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] ? Number(match[3]) : 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);
  return sA < eB && sB < eA;
}

export function validateRegisterPayload(body: Record<string, unknown>) {
  const errors: FieldErrors = {};

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword =
    typeof body.confirmPassword === 'string' ? body.confirmPassword : undefined;

  if (!name) {
    errors.name = 'Ingresa tu nombre completo.';
  } else if (name.length < 2 || name.length > 80) {
    errors.name = 'El nombre debe tener entre 2 y 80 caracteres.';
  }

  if (!email) {
    errors.email = 'Ingresa tu correo electrónico.';
  } else if (!EMAIL_REGEX.test(email) || email.length > 120) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }

  if (!password) {
    errors.password = 'Ingresa una contraseña.';
  } else if (password.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'La contraseña debe incluir al menos una letra y un número.';
  } else if (password.length > 72) {
    errors.password = 'La contraseña no puede superar los 72 caracteres.';
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    errors.confirmPassword = 'Las contraseñas no coinciden.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false as const, errors, message: firstErrorMessage(errors), data: null };
  }

  return { valid: true as const, errors: {}, message: null, data: { name, email, password } };
}

export function validateLoginPayload(body: Record<string, unknown>) {
  const errors: FieldErrors = {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email) {
    errors.email = 'Ingresa tu correo electrónico.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'El formato del correo electrónico no es válido.';
  }

  if (!password) {
    errors.password = 'Ingresa tu contraseña.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false as const, errors, message: firstErrorMessage(errors), data: null };
  }

  return { valid: true as const, errors: {}, message: null, data: { email, password } };
}

export function validateProfileUpdatePayload(body: Record<string, unknown>) {
  const errors: FieldErrors = {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';

  if (!name) {
    errors.name = 'Ingresa tu nombre.';
  } else if (name.length < 2 || name.length > 80) {
    errors.name = 'El nombre debe tener entre 2 y 80 caracteres.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false as const, errors, message: firstErrorMessage(errors), data: null };
  }

  return { valid: true as const, errors: {}, message: null, data: { name } };
}

export function validateClassPayload(
  body: Record<string, unknown>,
  { partial = false }: { partial?: boolean } = {}
) {
  const errors: FieldErrors = {};
  const sanitized: Record<string, unknown> = {};

  if (!partial || body.subject !== undefined) {
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    if (!subject) {
      errors.subject = 'Ingresa el nombre de la materia.';
    } else if (subject.length < 2 || subject.length > 80) {
      errors.subject = 'La materia debe tener entre 2 y 80 caracteres.';
    } else {
      sanitized.subject = subject;
    }
  }

  if (body.room !== undefined) {
    if (body.room === null || body.room === '') {
      sanitized.room = null;
    } else if (typeof body.room !== 'string') {
      errors.room = 'El aula debe ser texto.';
    } else {
      const room = body.room.trim();
      if (room.length > 60) {
        errors.room = 'El aula no puede superar los 60 caracteres.';
      } else {
        sanitized.room = room || null;
      }
    }
  }

  if (!partial || body.day_of_week !== undefined) {
    const day = Number(body.day_of_week);
    if (!Number.isInteger(day) || day < 1 || day > 7) {
      errors.day_of_week = 'Selecciona un día válido de la semana (1 a 7).';
    } else {
      sanitized.day_of_week = day;
    }
  }

  if (!partial || body.start_time !== undefined) {
    const normalizedStart = normalizeTimeToSeconds(body.start_time);
    if (!normalizedStart) {
      errors.start_time = 'La hora de inicio debe tener formato HH:MM.';
    } else {
      sanitized.start_time = normalizedStart;
    }
  }

  if (!partial || body.end_time !== undefined) {
    const normalizedEnd = normalizeTimeToSeconds(body.end_time);
    if (!normalizedEnd) {
      errors.end_time = 'La hora de fin debe tener formato HH:MM.';
    } else {
      sanitized.end_time = normalizedEnd;
    }
  }

  if (
    typeof sanitized.start_time === 'string' &&
    typeof sanitized.end_time === 'string' &&
    timeToMinutes(sanitized.end_time) <= timeToMinutes(sanitized.start_time)
  ) {
    errors.end_time = 'La hora de fin debe ser posterior a la hora de inicio.';
  }

  if (body.color !== undefined) {
    if (typeof body.color !== 'string' || !HEX_COLOR_REGEX.test(body.color.trim())) {
      errors.color = 'El color debe ser un código hexadecimal válido (#RRGGBB).';
    } else {
      sanitized.color = body.color.trim();
    }
  } else if (!partial) {
    sanitized.color = '#7C3AED';
  }

  if (body.notification_id !== undefined) {
    if (body.notification_id === null || body.notification_id === '') {
      sanitized.notification_id = null;
    } else if (typeof body.notification_id === 'string' && body.notification_id.length <= 160) {
      sanitized.notification_id = body.notification_id;
    } else {
      errors.notification_id = 'Identificador de notificación inválido.';
    }
  }

  if (partial && Object.keys(sanitized).length === 0 && Object.keys(errors).length === 0) {
    errors.changes = 'Debes enviar al menos un campo para actualizar.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false as const, errors, message: firstErrorMessage(errors), data: null };
  }

  return { valid: true as const, errors: {}, message: null, data: sanitized };
}

export function validateTaskPayload(
  body: Record<string, unknown>,
  { partial = false }: { partial?: boolean } = {}
) {
  const errors: FieldErrors = {};
  const sanitized: Record<string, unknown> = {};

  if (!partial || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      errors.title = 'Ingresa el título de la actividad.';
    } else if (title.length < 2 || title.length > 120) {
      errors.title = 'El título debe tener entre 2 y 120 caracteres.';
    } else {
      sanitized.title = title;
    }
  }

  if (body.description !== undefined) {
    if (body.description === null || body.description === '') {
      sanitized.description = null;
    } else if (typeof body.description !== 'string') {
      errors.description = 'La descripción debe ser texto.';
    } else {
      const description = body.description.trim();
      if (description.length > 500) {
        errors.description = 'La descripción no puede superar los 500 caracteres.';
      } else {
        sanitized.description = description || null;
      }
    }
  }

  if (!partial || body.due_date !== undefined) {
    if (typeof body.due_date !== 'string' || !body.due_date.trim()) {
      errors.due_date = 'Ingresa una fecha y hora límite válida.';
    } else {
      const parsed = new Date(body.due_date);
      if (Number.isNaN(parsed.getTime())) {
        errors.due_date = 'La fecha límite no es válida.';
      } else {
        sanitized.due_date = parsed.toISOString();
      }
    }
  }

  if (body.class_id !== undefined) {
    if (body.class_id === null || body.class_id === '') {
      sanitized.class_id = null;
    } else if (typeof body.class_id !== 'string' || !UUID_REGEX.test(body.class_id.trim())) {
      errors.class_id = 'La materia vinculada no tiene un identificador válido.';
    } else {
      sanitized.class_id = body.class_id.trim();
    }
  }

  if (body.is_completed !== undefined) {
    if (typeof body.is_completed !== 'boolean') {
      errors.is_completed = 'El estado completado debe ser verdadero o falso.';
    } else {
      sanitized.is_completed = body.is_completed;
    }
  }

  if (body.notification_id !== undefined) {
    if (body.notification_id === null || body.notification_id === '') {
      sanitized.notification_id = null;
    } else if (typeof body.notification_id === 'string' && body.notification_id.length <= 160) {
      sanitized.notification_id = body.notification_id;
    } else {
      errors.notification_id = 'Identificador de notificación inválido.';
    }
  }

  if (partial && Object.keys(sanitized).length === 0 && Object.keys(errors).length === 0) {
    errors.changes = 'Debes enviar al menos un campo para actualizar.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false as const, errors, message: firstErrorMessage(errors), data: null };
  }

  return { valid: true as const, errors: {}, message: null, data: sanitized };
}

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}
