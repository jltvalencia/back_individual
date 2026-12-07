import { supabase } from '../../lib/supabase';

// GET: Obtener todas las clases ordenadas por hora de inicio
export async function GET() {
  const { data, error } = await supabase
    .from('classes')
    .select('*')
    .order('start_time', { ascending: true });

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, classes: data });
}

// POST: Crear una nueva clase
export async function POST(request: Request) {
  const body = await request.json();

  const { data, error } = await supabase
    .from('classes')
    .insert([body])
    .select()
    .single();

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, data });
}

// PUT: Actualizar una clase existente
export async function PUT(request: Request) {
  const { id, changes } = await request.json();

  const { data, error } = await supabase
    .from('classes')
    .update(changes)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, data });
}

// DELETE: Eliminar una clase por id
export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return Response.json({ ok: false, error: 'Falta el id de la clase' }, { status: 400 });
  }

  const { error } = await supabase
    .from('classes')
    .delete()
    .eq('id', id);

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true });
}