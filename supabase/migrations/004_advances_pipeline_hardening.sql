-- Estado explícito cuando falla el pipeline de IA
ALTER TYPE advance_status ADD VALUE IF NOT EXISTS 'error_ia';

-- Trazabilidad del pipeline y control de duplicados
ALTER TABLE public.advances
  ADD COLUMN IF NOT EXISTS processing_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processing_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_pipeline_error TEXT,
  ADD COLUMN IF NOT EXISTS file_hash TEXT,
  ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT;

-- Un estudiante no puede tener dos avances activos en cola de IA al mismo tiempo
CREATE UNIQUE INDEX IF NOT EXISTS idx_advances_one_active_pipeline_per_student
  ON public.advances (student_id)
  WHERE status IN ('pendiente', 'procesando_ia');

-- Evitar subir el mismo archivo (hash) mientras sigue activo
CREATE UNIQUE INDEX IF NOT EXISTS idx_advances_student_file_hash_active
  ON public.advances (student_id, file_hash)
  WHERE file_hash IS NOT NULL
    AND status IN ('pendiente', 'procesando_ia', 'en_revision', 'observado');

-- Recuperar avances atascados en procesando_ia (> 15 min)
CREATE OR REPLACE FUNCTION public.recover_stale_processing_advances()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected INT;
BEGIN
  UPDATE public.advances
  SET
    status = 'error_ia',
    last_pipeline_error = COALESCE(last_pipeline_error, 'Timeout: procesamiento excedió 15 minutos'),
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'recovered_at', NOW(),
      'recovery_reason', 'stale_processing'
    )
  WHERE status = 'procesando_ia'
    AND processing_started_at IS NOT NULL
    AND processing_started_at < NOW() - INTERVAL '15 minutes';

  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;

-- Invocable antes de analyze-advance (service role / edge function)
COMMENT ON FUNCTION public.recover_stale_processing_advances IS
  'Marca como error_ia los avances atascados en procesando_ia. Ejecutar vía cron o al inicio del pipeline.';
