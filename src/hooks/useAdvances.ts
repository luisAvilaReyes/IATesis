import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { validateThesisFile } from '@/lib/validateFile'
import { computeFileHash } from '@/lib/fileHash'

export type AdvanceStatus =
  | 'pendiente' | 'procesando_ia' | 'en_revision'
  | 'observado'  | 'aprobado'      | 'rechazado' | 'error_ia'

export type Advance = {
  id: string
  student_id: string
  template_id: string | null
  title: string
  chapter_type: 'cap1' | 'cap2' | 'cap3' | 'completo'
  version: number
  storage_path: string
  file_type: 'pdf' | 'docx'
  status: AdvanceStatus
  extracted_text: string | null
  metadata: Record<string, any> | null
  processing_started_at?: string | null
  processing_attempts?: number
  last_pipeline_error?: string | null
  file_hash?: string | null
  file_size_bytes?: number | null
  created_at: string
  profiles?: { full_name: string; academic_program: string | null }
}

export type NewAdvance = {
  title: string
  chapter_type: Advance['chapter_type']
  template_id?: string | null
  file: File
}

// ── Queries ────────────────────────────────────────────────────────

export function useAdvances() {
  const { user, role } = useAuth()
  const qc = useQueryClient()

  useEffect(() => {
    if (!user) return
    const channel = supabase
      .channel('advances-list')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'advances' }, () => {
        qc.invalidateQueries({ queryKey: ['advances'] })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user, qc])

  return useQuery({
    queryKey: ['advances', user?.id, role],
    enabled: !!user,
    queryFn: async () => {
      let query = supabase
        .from('advances')
        .select('*, profiles(full_name, academic_program)')
        .order('created_at', { ascending: false })

      // Students only see their own advances
      if (role === 'estudiante') {
        query = query.eq('student_id', user!.id)
      }

      const { data, error } = await query
      if (error) throw error
      return data as Advance[]
    },
  })
}

export function useAdvance(id: string) {
  const qc = useQueryClient()

  useEffect(() => {
    if (!id) return
    const channel = supabase
      .channel(`advance-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'advances', filter: `id=eq.${id}` },
        () => qc.invalidateQueries({ queryKey: ['advance', id] })
      )
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [id, qc])

  return useQuery({
    queryKey: ['advance', id],
    enabled: !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'pendiente' || status === 'procesando_ia' || status === 'error_ia' ? 3000 : false
    },
    queryFn: async () => {
      const { data, error } = await supabase
        .from('advances')
        .select('*, profiles(full_name, academic_program)')
        .eq('id', id)
        .single()
      if (error) throw error
      return data as Advance
    },
  })
}

// ── Mutations ──────────────────────────────────────────────────────

export function useUploadAdvance() {
  const qc = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async (payload: NewAdvance) => {
      if (!user) throw new Error('No autenticado')

      const validation = await validateThesisFile(payload.file)
      if (!validation.ok) throw new Error(validation.error)

      const fileHash = await computeFileHash(payload.file)

      const { data: inFlight } = await supabase
        .from('advances')
        .select('id, title')
        .eq('student_id', user.id)
        .in('status', ['pendiente', 'procesando_ia'])
        .maybeSingle()

      if (inFlight) {
        throw new Error(
          `Ya tienes un avance en proceso («${inFlight.title}»). Espera a que termine el análisis antes de subir otro.`
        )
      }

      const { data: duplicate } = await supabase
        .from('advances')
        .select('id, title')
        .eq('student_id', user.id)
        .eq('file_hash', fileHash)
        .in('status', ['pendiente', 'procesando_ia', 'en_revision', 'observado'])
        .maybeSingle()

      if (duplicate) {
        throw new Error(
          `Este archivo ya fue subido como «${duplicate.title}». Usa otro documento o espera la revisión.`
        )
      }

      const ext = validation.type
      const path = `advances/${user.id}/${Date.now()}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('thesis-documents')
        .upload(path, payload.file, { upsert: false })
      if (uploadError) throw uploadError

      const { data, error } = await supabase
        .from('advances')
        .insert({
          student_id: user.id,
          title: payload.title,
          chapter_type: payload.chapter_type,
          template_id: payload.template_id ?? null,
          storage_path: path,
          file_type: ext,
          status: 'pendiente',
          version: 1,
          file_hash: fileHash,
          file_size_bytes: payload.file.size,
          processing_attempts: 0,
        })
        .select()
        .single()

      if (error) {
        if (error.code === '23505') {
          throw new Error('Ya existe un avance en cola de procesamiento. Intenta en unos minutos.')
        }
        throw error
      }

      // Dispara el pipeline de IA en Supabase Edge Functions (no bloquea la UI)
      void supabase.functions
        .invoke('analyze-advance', { body: { advance_id: data.id } })
        .then(({ error: fnError }) => {
          if (fnError) console.error('Error al iniciar análisis IA:', fnError)
        })

      return data as Advance
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['advances'] }),
  })
}

export function useRetryAnalysis() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (advanceId: string) => {
      await supabase.from('advances').update({
        status: 'pendiente',
        last_pipeline_error: null,
      }).eq('id', advanceId)

      const { error } = await supabase.functions.invoke('analyze-advance', {
        body: { advance_id: advanceId },
      })
      if (error) throw error
    },
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['advances'] })
      qc.invalidateQueries({ queryKey: ['advance', id] })
    },
  })
}

export function useUpdateAdvanceStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AdvanceStatus }) => {
      const { error } = await supabase
        .from('advances')
        .update({ status })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['advances'] }),
  })
}
