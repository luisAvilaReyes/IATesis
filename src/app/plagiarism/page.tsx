import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useTranslation } from 'react-i18next'
import { useAdvances } from '@/hooks/useAdvances'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Shield, Loader2, AlertTriangle } from 'lucide-react'
import { useState } from 'react'

type PlagiarismAlert = {
  id: string
  advance_a_id: string
  advance_b_id: string
  similarity_score: number
  status: string
  created_at: string
}

export default function PlagiarismPage() {
  const { role } = useAuth()
  const { t } = useTranslation()
  const { data: advances } = useAdvances()
  const [scanning, setScanning] = useState<string | null>(null)

  const { data: alerts, isLoading, refetch } = useQuery({
    queryKey: ['plagiarism-alerts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('plagiarism_alerts')
        .select('*')
        .order('similarity_score', { ascending: false })
      if (error) throw error
      return data as PlagiarismAlert[]
    },
    enabled: role !== 'estudiante',
  })

  const runScan = async (advanceId: string) => {
    setScanning(advanceId)
    await supabase.functions.invoke('detect-plagiarism', { body: { advance_id: advanceId } })
    await refetch()
    setScanning(null)
  }

  if (role === 'estudiante') {
    return <p className="text-muted-foreground p-4">{t('plagiarism.restricted')}</p>
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <Shield className="h-5 w-5 text-violet-500 inline mr-2" />
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t('app.module_08')}</span>
        <h1 className="text-3xl font-bold mt-2">{t('plagiarism.title')}</h1>
        <p className="text-muted-foreground">{t('plagiarism.description')}</p>
      </div>

      <div className="rounded-xl border p-4 space-y-3">
        <h2 className="text-sm font-semibold">{t('plagiarism.scan_section')}</h2>
        <ul className="space-y-2 max-h-48 overflow-y-auto">
          {advances?.slice(0, 20).map(a => (
            <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate">{a.title}</span>
              <Button
                size="sm" variant="outline"
                disabled={scanning === a.id}
                onClick={() => runScan(a.id)}
              >
                {scanning === a.id ? <Loader2 className="h-3 w-3 animate-spin" /> : t('plagiarism.scan_button')}
              </Button>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border overflow-hidden">
        <div className="px-4 py-3 border-b bg-muted/40 font-medium text-sm">{t('plagiarism.alerts_title')}</div>
        {isLoading ? (
          <div className="p-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : alerts?.length ? (
          <ul className="divide-y">
            {alerts.map(alert => (
              <li key={alert.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  <span className="text-sm">
                    {t('plagiarism.alert_text', { score: (alert.similarity_score * 100).toFixed(1) })}
                  </span>
                </div>
                <Badge variant={alert.status === 'critico' ? 'destructive' : 'secondary'}>
                  {alert.status}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-8 text-center text-muted-foreground text-sm">{t('plagiarism.no_alerts')}</p>
        )}
      </div>
    </div>
  )
}
