import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAdvances, useUpdateAdvanceStatus, type Advance } from '@/hooks/useAdvances'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { FileStack, Loader2, Sparkles, CheckCircle2 } from 'lucide-react'

export default function BulkReviewPage() {
  const { data: advances, isLoading } = useAdvances()
  const { role } = useAuth()
  const { t } = useTranslation()
  const updateStatus = useUpdateAdvanceStatus()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [batchId, setBatchId] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })

  const reviewable = advances?.filter(a =>
    ['pendiente', 'procesando_ia', 'en_revision', 'observado'].includes(a.status)
  ) ?? []

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const runBatchAnalysis = async () => {
    if (selected.size === 0) return
    const id = crypto.randomUUID()
    setBatchId(id)
    setRunning(true)
    const ids = [...selected]
    setProgress({ done: 0, total: ids.length })

    for (let i = 0; i < ids.length; i++) {
      await supabase.functions.invoke('analyze-advance', { body: { advance_id: ids[i] } })
      setProgress({ done: i + 1, total: ids.length })
    }
    setRunning(false)
    setSelected(new Set())
  }

  const markAllReviewed = async () => {
    for (const id of selected) {
      await updateStatus.mutateAsync({ id, status: 'en_revision' })
    }
    setSelected(new Set())
  }

  if (role === 'estudiante') {
    return <p className="text-muted-foreground p-4">{t('bulk_review.restricted')}</p>
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <FileStack className="h-5 w-5 text-violet-500" />
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t('app.module_07')}</span>
        </div>
        <h1 className="text-3xl font-bold">{t('bulk_review.title')}</h1>
        <p className="text-muted-foreground mt-1">
          {t('bulk_review.description', { batchId: batchId ?? '—' })}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          className="bg-violet-600 hover:bg-violet-700 text-white gap-2"
          disabled={selected.size === 0 || running}
          onClick={runBatchAnalysis}
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {t('bulk_review.analyze_button', { count: selected.size })}
        </Button>
        <Button variant="outline" disabled={selected.size === 0} onClick={markAllReviewed}>
          <CheckCircle2 className="h-4 w-4 mr-1" />
          {t('bulk_review.mark_review')}
        </Button>
        {running && (
          <Badge variant="secondary">
            {t('bulk_review.progress', { done: progress.done, total: progress.total })}
          </Badge>
        )}
      </div>

      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin mx-auto" />
      ) : (
        <ul className="rounded-xl border divide-y">
          {reviewable.map((adv: Advance) => (
            <li key={adv.id} className="flex items-center gap-4 p-4 hover:bg-muted/30">
              <input
                type="checkbox"
                checked={selected.has(adv.id)}
                onChange={() => toggle(adv.id)}
                className="h-4 w-4 rounded border-input"
              />
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{adv.title}</p>
                <p className="text-xs text-muted-foreground">{adv.profiles?.full_name} · {adv.status}</p>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`/advances/${adv.id}/review`}>{t('bulk_review.review_link')}</Link>
              </Button>
            </li>
          ))}
          {reviewable.length === 0 && (
            <li className="p-8 text-center text-muted-foreground text-sm">{t('bulk_review.empty')}</li>
          )}
        </ul>
      )}
    </div>
  )
}
