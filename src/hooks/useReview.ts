import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type AiEvaluation = {
  id: string
  advance_id: string
  structure_score: number | null
  content_score: number | null
  form_score: number | null
  quality_score: number | null
  compliance_pct: number | null
  ai_grade: number | null
  executive_summary: string | null
  model_used: string
  created_at: string
}

export type AiFinding = {
  id: string
  evaluation_id: string
  section: string
  type: 'faltante' | 'error_estructural' | 'error_contenido' | 'error_forma' | 'semantico'
  severity: 'critico' | 'mayor' | 'menor' | 'sugerencia'
  description: string
  improvement_example: string | null
  human_action: 'aceptado' | 'modificado' | 'rechazado' | null
  human_comment: string | null
  human_severity: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

export function useAiEvaluation(advanceId: string) {
  return useQuery({
    queryKey: ['ai-evaluation', advanceId],
    enabled: !!advanceId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_evaluations')
        .select('*')
        .eq('advance_id', advanceId)
        .maybeSingle()
      if (error) throw error
      return data as AiEvaluation | null
    },
  })
}

export function useAiFindings(evaluationId: string | undefined) {
  return useQuery({
    queryKey: ['ai-findings', evaluationId],
    enabled: !!evaluationId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_findings')
        .select('*')
        .eq('evaluation_id', evaluationId!)
        .order('severity', { ascending: true })
      if (error) throw error
      return data as AiFinding[]
    },
  })
}

export { getSignedDocumentUrl as getSignedUrl } from '@/lib/storage'
