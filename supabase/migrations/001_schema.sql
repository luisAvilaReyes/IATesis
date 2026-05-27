-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector"; -- pgvector

-- Enums
CREATE TYPE user_role AS ENUM ('estudiante', 'asesor', 'coordinador', 'admin');
CREATE TYPE advance_chapter_type AS ENUM ('cap1', 'cap2', 'cap3', 'completo');
CREATE TYPE advance_file_type AS ENUM ('pdf', 'docx');
CREATE TYPE advance_status AS ENUM ('pendiente', 'procesando_ia', 'en_revision', 'observado', 'aprobado', 'rechazado');
CREATE TYPE finding_type AS ENUM ('faltante', 'error_estructural', 'error_contenido', 'error_forma', 'semantico');
CREATE TYPE severity_level AS ENUM ('critico', 'mayor', 'menor', 'sugerencia');
CREATE TYPE human_action_type AS ENUM ('aceptado', 'modificado', 'rechazado');
CREATE TYPE crossref_status_enum AS ENUM ('valido', 'invalido', 'pendiente', 'no_encontrado');
CREATE TYPE similarity_status AS ENUM ('seguro', 'advertencia', 'critico');

-- 1. profiles
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role user_role NOT NULL DEFAULT 'estudiante',
    full_name TEXT NOT NULL,
    academic_program TEXT,
    orcid_id TEXT,
    orcid_access_token TEXT,
    orcid_publications JSONB,
    advisor_id UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. thesis_templates
CREATE TABLE public.thesis_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    program TEXT NOT NULL,
    version INT NOT NULL DEFAULT 1,
    storage_path TEXT,
    extracted_structure JSONB,
    rubric JSONB,
    max_grade NUMERIC DEFAULT 20.0,
    embedding VECTOR(1536),
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. advances
CREATE TABLE public.advances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.profiles(id),
    template_id UUID REFERENCES public.thesis_templates(id),
    title TEXT NOT NULL,
    chapter_type advance_chapter_type NOT NULL,
    version INT NOT NULL DEFAULT 1,
    storage_path TEXT NOT NULL,
    file_type advance_file_type NOT NULL,
    status advance_status NOT NULL DEFAULT 'pendiente',
    extracted_text TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ai_evaluations
CREATE TABLE public.ai_evaluations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    advance_id UUID NOT NULL UNIQUE REFERENCES public.advances(id) ON DELETE CASCADE,
    structure_score NUMERIC,
    content_score NUMERIC,
    form_score NUMERIC,
    quality_score NUMERIC,
    compliance_pct NUMERIC,
    ai_grade NUMERIC,
    executive_summary TEXT,
    model_used TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ai_findings
CREATE TABLE public.ai_findings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    evaluation_id UUID NOT NULL REFERENCES public.ai_evaluations(id) ON DELETE CASCADE,
    section TEXT NOT NULL,
    type finding_type NOT NULL,
    severity severity_level NOT NULL,
    description TEXT NOT NULL,
    improvement_example TEXT,
    human_action human_action_type,
    human_comment TEXT,
    human_severity severity_level,
    reviewed_by UUID REFERENCES public.profiles(id),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. document_chunks
CREATE TABLE public.document_chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    advance_id UUID NOT NULL REFERENCES public.advances(id) ON DELETE CASCADE,
    chunk_index INT NOT NULL,
    content TEXT NOT NULL,
    embedding VECTOR(1536),
    program TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. bibliography_references
CREATE TABLE public.bibliography_references (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    advance_id UUID NOT NULL REFERENCES public.advances(id) ON DELETE CASCADE,
    raw_text TEXT NOT NULL,
    doi TEXT,
    crossref_status crossref_status_enum,
    crossref_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. human_reviews
CREATE TABLE public.human_reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    advance_id UUID NOT NULL REFERENCES public.advances(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES public.profiles(id),
    final_grade NUMERIC,
    rubric_scores JSONB,
    general_comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. plagiarism_alerts
CREATE TABLE public.plagiarism_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    advance_a_id UUID NOT NULL REFERENCES public.advances(id),
    advance_b_id UUID NOT NULL REFERENCES public.advances(id),
    similarity_score NUMERIC NOT NULL,
    sections JSONB,
    status similarity_status NOT NULL DEFAULT 'advertencia',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. audit_logs
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id),
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    payload JSONB,
    ip_address INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thesis_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bibliography_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.human_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plagiarism_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Auto-create profile trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'full_name', 'Usuario Nuevo'),
    'estudiante'
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
