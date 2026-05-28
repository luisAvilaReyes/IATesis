import { useTranslation } from 'react-i18next'
import { useAdvances } from '@/hooks/useAdvances'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { FileText, Download, Mail } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useState } from 'react'
import { toast } from 'sonner'

export default function ReportsPage() {
  const { t } = useTranslation()
  const { data: advances } = useAdvances()
  const { user } = useAuth()
  const [sending, setSending] = useState(false)

  const sendTestEmail = async () => {
    if (!user?.email) return
    setSending(true)
    try {
      const { error } = await supabase.functions.invoke('send-notification', {
        body: {
          type: 'status_changed',
          to: user.email,
          data: {
            user_name: user.email.split('@')[0],
            title: 'Prueba de Integración Resend',
            new_status: 'Exitoso (Prueba)',
            advance_id: 'test'
          }
        }
      })
      if (error) throw error
      toast.success('¡Correo de prueba enviado a ' + user.email + ' con éxito!')
    } catch (err) {
      console.error(err)
      toast.error('Error al enviar el correo. Abre la consola para ver detalles.')
    } finally {
      setSending(false)
    }
  }

  const { data: evaluations } = useQuery({
    queryKey: ['report-evaluations'],
    queryFn: async () => {
      const { data, error } = await supabase.from('ai_evaluations').select('*, advances(title, chapter_type)')
      if (error) throw error
      return data
    },
  })

  const exportCsv = () => {
    if (!evaluations?.length) return
    const headers = ['advance_id', 'title', 'ai_grade', 'compliance_pct', 'model_used']
    const rows = evaluations.map((e: Record<string, unknown>) => {
      const adv = e.advances as { title?: string } | null
      return [
        e.advance_id,
        adv?.title ?? '',
        e.ai_grade,
        e.compliance_pct,
        e.model_used,
      ].join(',')
    })
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `reporte-avances-${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <FileText className="h-5 w-5 text-violet-500 inline mr-2" />
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t('app.module_10')}</span>
        <h1 className="text-3xl font-bold mt-2">{t('reports.title')}</h1>
        <p className="text-muted-foreground">{t('reports.description')}</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-xl border p-6 space-y-3">
          <h3 className="font-semibold">{t('reports.export_csv_title')}</h3>
          <p className="text-sm text-muted-foreground">
            {t('reports.export_csv_desc', { count: evaluations?.length ?? 0 })}
          </p>
          <Button onClick={exportCsv} className="gap-2 bg-violet-600 hover:bg-violet-700 text-white">
            <Download className="h-4 w-4" />
            {t('reports.export_csv_button')}
          </Button>
        </div>
        <div className="rounded-xl border p-6 space-y-3">
          <h3 className="font-semibold flex items-center gap-2">
            <Mail className="h-4 w-4" />
            Prueba de Correo (Resend)
          </h3>
          <p className="text-sm text-muted-foreground">
            Envía un correo de prueba a <strong>{user?.email}</strong>.
          </p>
          <Button onClick={sendTestEmail} disabled={sending || !user?.email} className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white">
            <Mail className="h-4 w-4" />
            {sending ? 'Enviando...' : 'Enviar correo de prueba'}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border p-4">
        <h3 className="text-sm font-semibold mb-3">{t('reports.advances_with_eval')}</h3>
        <ul className="text-sm space-y-2 max-h-64 overflow-y-auto">
          {advances?.filter(a => a.status !== 'pendiente').map(a => (
            <li key={a.id} className="flex justify-between border-b pb-2">
              <span className="truncate">{a.title}</span>
              <span className="text-muted-foreground shrink-0 ml-2">{a.status}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
