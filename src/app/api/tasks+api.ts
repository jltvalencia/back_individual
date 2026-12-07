import { supabase } from '../../lib/supabase';

// GET: Obtener todas las tareas ordenadas por fecha de entrega
export async function GET() {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .order('due_date', { ascending: true });

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, tasks: data });
}

// POST: Crear una nueva tarea
export async function POST(request: Request) {
  const body = await request.json();

  const { data, error } = await supabase
    .from('tasks')
    .insert([body])
    .select()
    .single();

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, data });
}

// PUT: Actualizar una tarea (sirve tanto para editar como para toggleComplete)
export async function PUT(request: Request) {
  const { id, changes } = await request.json();

  const { data, error } = await supabase
    .from('tasks')
    .update(changes)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, data });
}

// DELETE: Eliminar una tarea por id
export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return Response.json({ ok: false, error: 'Falta el id de la tarea' }, { status: 400 });
  }

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', id);

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true });
}