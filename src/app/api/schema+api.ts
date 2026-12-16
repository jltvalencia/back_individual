import { CORS_HEADERS, optionsResponse } from '../../lib/http';

export function OPTIONS() {
  return optionsResponse();
}

export function GET(request: Request) {
  const origin = new URL(request.url).origin;

  const spec = {
    openapi: '3.0.3',
    info: {
      title: 'API Mi Horario',
      version: '1.0.0',
      description:
        'Backend por capas (Controller -> Service -> Repository) con JWT, RLS, throttling, búsqueda/paginación y subida multipart de fotos.',
    },
    servers: [{ url: `${origin}/api` }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/auth/register': {
        post: {
          tags: ['Cuentas'],
          summary: 'Registrar nueva cuenta (límite 10/min)',
          security: [],
          responses: { '201': { description: 'Usuario creado' }, '409': { description: 'Correo duplicado' }, '429': { description: 'Demasiados intentos' } },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Cuentas'],
          summary: 'Iniciar sesión y obtener access + refresh JWT (límite 5/min)',
          security: [],
          responses: { '200': { description: 'Sesión iniciada' }, '401': { description: 'Credenciales inválidas' }, '429': { description: 'Demasiados intentos' } },
        },
      },
      '/auth/refresh': {
        post: {
          tags: ['Cuentas'],
          summary: 'Renovar token de acceso usando refresh_token',
          security: [],
          responses: { '200': { description: 'Tokens renovados' }, '401': { description: 'Refresh inválido o vencido' } },
        },
      },
      '/auth/me': {
        get: { tags: ['Cuentas'], summary: 'Obtener perfil autenticado', responses: { '200': { description: 'Perfil' }, '401': { description: 'No autenticado' } } },
        patch: { tags: ['Cuentas'], summary: 'Actualizar nombre del perfil', responses: { '200': { description: 'Actualizado' } } },
      },
      '/classes': {
        get: {
          tags: ['Clases'],
          summary: 'Listar clases del usuario (búsqueda, filtro por día y paginación)',
          parameters: [
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'day', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 7 } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 20 } },
          ],
          responses: { '200': { description: 'Lista paginada de clases' } },
        },
        post: { tags: ['Clases'], summary: 'Crear clase (incluye coordenadas GPS opcionales)', responses: { '201': { description: 'Creada' }, '409': { description: 'Cruce de horario' } } },
        put: { tags: ['Clases'], summary: 'Actualizar clase', responses: { '200': { description: 'Actualizada' }, '404': { description: 'No existe o es ajena' } } },
        delete: { tags: ['Clases'], summary: 'Eliminar clase (?id=uuid)', responses: { '200': { description: 'Eliminada' }, '404': { description: 'No existe o es ajena' } } },
      },
      '/tasks': {
        get: {
          tags: ['Tareas'],
          summary: 'Listar tareas del usuario (búsqueda, estado y paginación)',
          parameters: [
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['all', 'pending', 'completed'] } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 20 } },
          ],
          responses: { '200': { description: 'Lista paginada de tareas' } },
        },
        post: { tags: ['Tareas'], summary: 'Crear actividad', responses: { '201': { description: 'Creada' } } },
        put: { tags: ['Tareas'], summary: 'Actualizar actividad', responses: { '200': { description: 'Actualizada' } } },
        delete: { tags: ['Tareas'], summary: 'Eliminar actividad (?id=uuid)', responses: { '200': { description: 'Eliminada' } } },
      },
      '/tasks/{id}/photo': {
        post: {
          tags: ['Tareas'],
          summary: 'Subir foto de apunte/entrega (multipart/form-data, JPG/PNG <= 2 MB)',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Tarea actualizada con photo_url' }, '400': { description: 'Formato o tamaño inválido' }, '404': { description: 'Tarea no encontrada' } },
        },
      },
    },
  };

  return Response.json(spec, { status: 200, headers: CORS_HEADERS });
}
