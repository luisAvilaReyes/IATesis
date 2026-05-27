import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type HumanReview = {
  id: string
  advance_id: string
  reviewer_id: string
  final_grade: number | null
  rubric_scores: Record<string, number> | null
  general_comment: string | null
  created_at: string
}

export function useHumanReview(advanceId: string) {
  return useQuery({
    queryKey: ['human-review', advanceId],
    enabled: !!advanceId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('human_reviews')
        .select('*')
        .eq('advance_id', advanceId)
        .maybeSingle()
      if (error) throw error
      return data as HumanReview | null
    },
  })
}

export function useSaveHumanReview(advanceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      final_grade: number
      general_comment: string
      rubric_scores: Record<string, number>
    }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('No autenticado')

      const existing = await supabase
        .from('human_reviews')
        .select('id')
        .eq('advance_id', advanceId)
        .maybeSingle()

      if (existing.data?.id) {
        const { error } = await supabase
          .from('human_reviews')
          .update({
            final_grade: payload.final_grade,
            general_comment: payload.general_comment,
            rubric_scores: payload.rubric_scores,
          })
          .eq('id', existing.data.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('human_reviews').insert({
          advance_id: advanceId,
          reviewer_id: user.id,
          final_grade: payload.final_grade,
          general_comment: payload.general_comment,
          rubric_scores: payload.rubric_scores,
        })
        if (error) throw error
      }

      await supabase.from('advances').update({ status: 'aprobado' }).eq('id', advanceId)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['human-review', advanceId] })
      qc.invalidateQueries({ queryKey: ['advance', advanceId] })
      qc.invalidateQueries({ queryKey: ['advances'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
