import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import type { Advance, AdvanceStatus } from '@/hooks/useAdvances'

export type DashboardStats = {
  total: number
  pendiente: number
  procesando_ia: number
  en_revision: number
  observado: number
  aprobado: number
  rechazado: number
  activeStudents: number
  byMonth: { month: string; count: number }[]
  recent: Advance[]
}

function countByStatus(advances: Advance[]) {
  const counts: Record<AdvanceStatus, number> = {
    pendiente: 0, procesando_ia: 0, en_revision: 0,
    observado: 0, aprobado: 0, rechazado: 0, error_ia: 0,
  }
  for (const a of advances) counts[a.status]++
  return counts
}

function groupByMonth(advances: Advance[]) {
  const map = new Map<string, number>()
  for (const a of advances) {
    const d = new Date(a.created_at)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, count]) => ({
      month: new Date(month + '-01').toLocaleDateString('es-PE', { month: 'short', year: '2-digit' }),
      count,
    }))
}

export function useDashboard() {
  const { user, role } = useAuth()
  const qc = useQueryClient()

  useEffect(() => {
    if (!user) return
    const channel = supabase
      .channel('dashboard-advances')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'advances' },
        () => {
          qc.invalidateQueries({ queryKey: ['dashboard'] })
          qc.invalidateQueries({ queryKey: ['advances'] })
        }
      )
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user, qc])

  return useQuery({
    queryKey: ['dashboard', user?.id, role],
    enabled: !!user,
    refetchInterval: 30_000,
    queryFn: async () => {
      let query = supabase
        .from('advances')
        .select('*, profiles(full_name, academic_program)')
        .order('created_at', { ascending: false })

      if (role === 'estudiante') {
        query = query.eq('student_id', user!.id)
      }

      const { data, error } = await query
      if (error) throw error
      const advances = (data ?? []) as Advance[]
      const counts = countByStatus(advances)
      const studentIds = new Set(advances.map(a => a.student_id))

      return {
        total: advances.length,
        ...counts,
        activeStudents: studentIds.size,
        byMonth: groupByMonth(advances),
        recent: advances.slice(0, 8),
      } satisfies DashboardStats
    },
  })
}
