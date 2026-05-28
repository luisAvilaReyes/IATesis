import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type UserRole = 'estudiante' | 'asesor' | 'coordinador' | 'admin'

export type AdminProfile = {
  id: string
  full_name: string
  role: UserRole
  academic_program: string | null
  is_active: boolean
  created_at: string
  orcid_id?: string | null
}

export type CreateUserPayload = {
  email: string
  password: string
  full_name: string
  role: UserRole
  academic_program?: string
  is_active: boolean
}

export type UpdateUserPayload = {
  id: string
  full_name: string
  role: UserRole
  academic_program?: string | null
  is_active: boolean
}

export function useAdminUsers() {
  return useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role, academic_program, is_active, created_at, orcid_id')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as AdminProfile[]
    },
  })
}

export function useCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateUserPayload) => {
      const { data, error } = await supabase.functions.invoke('admin-manage-user', {
        body: {
          action: 'create',
          email: payload.email,
          password: payload.password,
          full_name: payload.full_name,
          role: payload.role,
          academic_program: payload.academic_program ?? null,
          is_active: payload.is_active,
        },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: UpdateUserPayload) => {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: payload.full_name,
          role: payload.role,
          academic_program: payload.academic_program ?? null,
          is_active: payload.is_active,
        })
        .eq('id', payload.id)
      if (error) throw error

      const { error: fnError } = await supabase.functions.invoke('admin-manage-user', {
        body: { action: 'sync_auth_status', user_id: payload.id, is_active: payload.is_active },
      })
      if (fnError) console.warn('sync_auth_status:', fnError)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })
}

export function useDeactivateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: profile, error: fetchErr } = await supabase
        .from('profiles')
        .select('full_name, role, academic_program')
        .eq('id', id)
        .single()
      if (fetchErr || !profile) throw new Error('Usuario no encontrado')

      const { error } = await supabase
        .from('profiles')
        .update({ is_active: false })
        .eq('id', id)
      if (error) throw error

      await supabase.functions.invoke('admin-manage-user', {
        body: { action: 'sync_auth_status', user_id: id, is_active: false },
      })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })
}
