-- Storage bucket for thesis documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'thesis-documents',
  'thesis-documents',
  false,
  52428800,
  ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO NOTHING;

-- Helper: current user role
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- ── profiles ───────────────────────────────────────────────────────
CREATE POLICY "profiles_select_own_or_staff"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR public.get_user_role() IN ('asesor', 'coordinador', 'admin')
  );

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

-- ── thesis_templates ───────────────────────────────────────────────
CREATE POLICY "templates_select_authenticated"
  ON public.thesis_templates FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "templates_insert_staff"
  ON public.thesis_templates FOR INSERT
  TO authenticated
  WITH CHECK (public.get_user_role() IN ('coordinador', 'admin'));

CREATE POLICY "templates_update_staff"
  ON public.thesis_templates FOR UPDATE
  TO authenticated
  USING (public.get_user_role() IN ('coordinador', 'admin'));

CREATE POLICY "templates_delete_staff"
  ON public.thesis_templates FOR DELETE
  TO authenticated
  USING (public.get_user_role() IN ('coordinador', 'admin'));

-- ── advances ───────────────────────────────────────────────────────
CREATE POLICY "advances_select_own_or_staff"
  ON public.advances FOR SELECT
  TO authenticated
  USING (
    student_id = auth.uid()
    OR public.get_user_role() IN ('asesor', 'coordinador', 'admin')
  );

CREATE POLICY "advances_insert_student"
  ON public.advances FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "advances_update_own_or_staff"
  ON public.advances FOR UPDATE
  TO authenticated
  USING (
    student_id = auth.uid()
    OR public.get_user_role() IN ('asesor', 'coordinador', 'admin')
  );

-- ── ai_evaluations / ai_findings (via advance) ─────────────────────
CREATE POLICY "ai_evaluations_select"
  ON public.ai_evaluations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.advances a
      WHERE a.id = advance_id
        AND (a.student_id = auth.uid() OR public.get_user_role() IN ('asesor', 'coordinador', 'admin'))
    )
  );

CREATE POLICY "ai_findings_select"
  ON public.ai_findings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ai_evaluations e
      JOIN public.advances a ON a.id = e.advance_id
      WHERE e.id = evaluation_id
        AND (a.student_id = auth.uid() OR public.get_user_role() IN ('asesor', 'coordinador', 'admin'))
    )
  );

CREATE POLICY "ai_findings_update_staff"
  ON public.ai_findings FOR UPDATE
  TO authenticated
  USING (public.get_user_role() IN ('asesor', 'coordinador', 'admin'));

-- ── document_chunks ────────────────────────────────────────────────
CREATE POLICY "document_chunks_select"
  ON public.document_chunks FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.advances a
      WHERE a.id = advance_id
        AND (a.student_id = auth.uid() OR public.get_user_role() IN ('asesor', 'coordinador', 'admin'))
    )
  );

-- ── human_reviews ──────────────────────────────────────────────────
CREATE POLICY "human_reviews_select"
  ON public.human_reviews FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.advances a
      WHERE a.id = advance_id
        AND (a.student_id = auth.uid() OR public.get_user_role() IN ('asesor', 'coordinador', 'admin'))
    )
  );

CREATE POLICY "human_reviews_insert_staff"
  ON public.human_reviews FOR INSERT
  TO authenticated
  WITH CHECK (public.get_user_role() IN ('asesor', 'coordinador', 'admin'));

CREATE POLICY "human_reviews_update_staff"
  ON public.human_reviews FOR UPDATE
  TO authenticated
  USING (reviewer_id = auth.uid() OR public.get_user_role() IN ('coordinador', 'admin'));

-- ── plagiarism_alerts ──────────────────────────────────────────────
CREATE POLICY "plagiarism_alerts_select_staff"
  ON public.plagiarism_alerts FOR SELECT
  TO authenticated
  USING (public.get_user_role() IN ('coordinador', 'admin', 'asesor'));

-- ── bibliography_references ────────────────────────────────────────
CREATE POLICY "bibliography_select"
  ON public.bibliography_references FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.advances a
      WHERE a.id = advance_id
        AND (a.student_id = auth.uid() OR public.get_user_role() IN ('asesor', 'coordinador', 'admin'))
    )
  );

-- ── Storage policies ───────────────────────────────────────────────
CREATE POLICY "storage_read_own_or_staff"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'thesis-documents'
    AND (
      (storage.foldername(name))[1] = 'advances' AND (storage.foldername(name))[2] = auth.uid()::text
      OR public.get_user_role() IN ('asesor', 'coordinador', 'admin')
      OR (storage.foldername(name))[1] = 'templates'
    )
  );

CREATE POLICY "storage_insert_advances"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'thesis-documents'
    AND (
      ((storage.foldername(name))[1] = 'advances' AND (storage.foldername(name))[2] = auth.uid()::text)
      OR (public.get_user_role() IN ('coordinador', 'admin') AND (storage.foldername(name))[1] = 'templates')
    )
  );

CREATE POLICY "storage_delete_staff_or_own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'thesis-documents'
    AND (
      ((storage.foldername(name))[1] = 'advances' AND (storage.foldername(name))[2] = auth.uid()::text)
      OR public.get_user_role() IN ('coordinador', 'admin')
    )
  );
