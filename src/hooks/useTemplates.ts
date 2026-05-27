import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type Template = {
  id: string
  name: string
  program: string
  version: number
  storage_path: string | null
  extracted_structure: Record<string, any> | null
  rubric: Record<string, any> | null
  max_grade: number
  created_by: string | null
  created_at: string
}

export type NewTemplate = Omit<Template, 'id' | 'created_at' | 'extracted_structure' | 'embedding'>

export function useTemplates() {
  return useQuery({
    queryKey: ['templates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('thesis_templates')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Template[]
    },
  })
}

export function useCreateTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      fields,
      file,
    }: {
      fields: { name: string; program: string; max_grade: number }
      file: File | null
    }) => {
      let storage_path: string | null = null

      if (file) {
        const ext = file.name.split('.').pop()
        const path = `templates/${Date.now()}.${ext}`
        const { error: uploadError } = await supabase.storage
          .from('thesis-documents')
          .upload(path, file, { upsert: false })
        if (uploadError) throw uploadError
        storage_path = path
      }

      const { data: userData } = await supabase.auth.getUser()
      const { data, error } = await supabase
        .from('thesis_templates')
        .insert({
          name: fields.name,
          program: fields.program,
          max_grade: fields.max_grade,
          version: 1,
          storage_path,
          created_by: userData.user?.id,
        })
        .select()
        .single()

      if (error) throw error

      if (storage_path) {
        void supabase.functions
          .invoke('extract-template-structure', { body: { template_id: data.id } })
          .then(({ error: fnError }) => {
            if (fnError) console.error('Error extracción estructura:', fnError)
          })
      }

      return data as Template
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['templates'] }),
  })
}

export function useDeleteTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: tpl } = await supabase
        .from('thesis_templates')
        .select('storage_path')
        .eq('id', id)
        .single()

      if (tpl?.storage_path) {
        await supabase.storage.from('thesis-documents').remove([tpl.storage_path])
      }

      const { error } = await supabase
        .from('thesis_templates')
        .delete()
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['templates'] }),
  })
}
