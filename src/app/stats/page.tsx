import { useTranslation } from 'react-i18next'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, RadarChart, PolarGrid, PolarAngleAxis, Radar, PolarRadiusAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useDashboard } from '@/hooks/useDashboard'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { BarChart3, Loader2 } from 'lucide-react'

export default function StatsPage() {
  const { t } = useTranslation()
  const { data: stats, isLoading } = useDashboard()

  const { data: gradeTimeline } = useQuery({
    queryKey: ['stats-grades'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_evaluations')
        .select('ai_grade, created_at, advances(title, version)')
        .order('created_at', { ascending: true })
        .limit(30)
      if (error) throw error
      return (data ?? []).map((e: Record<string, unknown>, i: number) => ({
        name: `#${i + 1}`,
        ia: Number(e.ai_grade) || 0,
      }))
    },
  })

  const radarData = stats ? [
    { dimKey: 'advances.status_pendiente', val: stats.pendiente },
    { dimKey: 'advances.status_en_revision', val: stats.en_revision },
    { dimKey: 'advances.status_aprobado', val: stats.aprobado },
    { dimKey: 'advances.status_observado', val: stats.observado },
  ] : []

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div>
        <BarChart3 className="h-5 w-5 text-violet-500 inline mr-2" />
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t('app.module_11')}</span>
        <h1 className="text-3xl font-bold mt-2">{t('stats.title')}</h1>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">{t('stats.chart_evolution')}</CardTitle></CardHeader>
          <CardContent className="h-64">
            {gradeTimeline?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={gradeTimeline}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 20]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="ia" stroke="#7c3aed" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-16">{t('stats.no_evaluations')}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{t('stats.chart_distribution')}</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="dimKey" tick={{ fontSize: 11 }} tickFormatter={v => t(v)} />
                <PolarRadiusAxis />
                <Radar dataKey="val" stroke="#7c3aed" fill="#7c3aed" fillOpacity={0.4} />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">{t('stats.chart_monthly')}</CardTitle></CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.byMonth ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#7c3aed" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
