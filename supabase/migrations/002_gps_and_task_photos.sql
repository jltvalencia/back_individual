-- Migración 002: Coordenadas GPS opcionales en classes y URL de foto de apunte en tasks
-- Ejecutar en Supabase Dashboard -> SQL Editor

ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision;

DO $$
BEGIN
  ALTER TABLE public.classes
    ADD CONSTRAINT classes_latitude_chk
    CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.classes
    ADD CONSTRAINT classes_longitude_chk
    CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS photo_url text;
