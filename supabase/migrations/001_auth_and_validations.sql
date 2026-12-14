-- Migración inicial para autenticación por usuario, perfiles, aislamiento de datos y validaciones en Supabase
-- Ejecutar en Supabase Dashboard -> SQL Editor

-- 1. Tabla de perfiles públicos vinculados a auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Agregar user_id a classes y tasks para aislar los datos por usuario
ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_classes_user_day_time
  ON public.classes(user_id, day_of_week, start_time);

CREATE INDEX IF NOT EXISTS idx_tasks_user_due_date
  ON public.tasks(user_id, due_date);

-- 3. Restricciones de integridad (CHECK constraints) en base de datos
DO $$
BEGIN
  ALTER TABLE public.classes
    ADD CONSTRAINT classes_subject_length_chk
    CHECK (char_length(btrim(subject)) BETWEEN 2 AND 80);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.classes
    ADD CONSTRAINT classes_day_of_week_chk
    CHECK (day_of_week BETWEEN 1 AND 7);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.classes
    ADD CONSTRAINT classes_time_order_chk
    CHECK (end_time > start_time);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.classes
    ADD CONSTRAINT classes_color_hex_chk
    CHECK (color IS NULL OR color ~ '^#[0-9A-Fa-f]{6}$');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.tasks
    ADD CONSTRAINT tasks_title_length_chk
    CHECK (char_length(btrim(title)) BETWEEN 2 AND 120);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 4. Trigger automático para sincronizar perfiles al crear usuario en auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'name'), ''), split_part(NEW.email, '@', 1)),
    lower(NEW.email)
  )
  ON CONFLICT (id) DO UPDATE
    SET name = EXCLUDED.name,
        email = EXCLUDED.email,
        updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "classes_crud_own" ON public.classes;
CREATE POLICY "classes_crud_own" ON public.classes
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "tasks_crud_own" ON public.tasks;
CREATE POLICY "tasks_crud_own" ON public.tasks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
