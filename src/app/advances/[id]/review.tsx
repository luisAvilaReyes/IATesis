import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAdvance } from '@/hooks/useAdvances'
import { useAiEvaluation, useAiFindings, getSignedUrl } from '@/hooks/useReview'
import { useQueryClient } from '@tanstack/react-query'
import { useHumanReview, useSaveHumanReview } from '@/hooks/useHumanReview'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import {
  ArrowLeft, Loader2, AlertTriangle, CheckCircle2,
  XCircle, Info, Sparkles, FileText, ChevronDown,
  ChevronUp, BarChart3, ClipboardCheck, BookMarked
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { DocumentViewer } from '@/components/document-viewer'
import { useRetryAnalysis } from '@/hooks/useAdvances'

// ── Severity config ────────────────────────────────────────────────
const severityConfig = {
  critico:    { labelKey: 'review.severity_critico',    color: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400',     icon: XCircle,       bar: 'bg-red-500' },
  mayor:      { labelKey: 'review.severity_mayor',      color: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400', icon: AlertTriangle, bar: 'bg-orange-500' },
  menor:      { labelKey: 'review.severity_menor',      color: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',   icon: Info,          bar: 'bg-amber-500' },
  sugerencia: { labelKey: 'review.severity_sugerencia', color: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400',   icon: CheckCircle2,  bar: 'bg-blue-500' },
} as const

const findingTypeLabel: Record<string, string> = {
  faltante: 'review.finding_faltante', error_estructural: 'review.finding_error_estructural',
  error_contenido: 'review.finding_error_contenido', error_forma: 'review.finding_error_forma', semantico: 'review.finding_semantico',
}

// ── Finding Card ───────────────────────────────────────────────────
function FindingCard({ finding, onAction }: { finding: any; onAction: (id: string, action: string, comment: string) => void }) {
  const [expanded, setExpanded] = useState(false)
  const [comment, setComment] = useState(finding.human_comment ?? '')
  const [saving, setSaving] = useState(false)
  const { t } = useTranslation()
  const cfg = severityConfig[finding.severity as keyof typeof severityConfig]
  const Icon = cfg.icon

  const handleAction = async (action: string) => {
    setSaving(true)
    await onAction(finding.id, action, comment)
    setSaving(false)
  }

  return (
    <div className={cn('rounded-xl border overflow-hidden transition-all', finding.human_action && 'opacity-70')}>
      <div
        className="flex items-start gap-3 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className={cn('mt-0.5 p-1.5 rounded-lg shrink-0', cfg.color)}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <Badge className={cn('text-xs', cfg.color)}>{t(cfg.labelKey)}</Badge>
            <Badge variant="outline" className="text-xs">{t(findingTypeLabel[finding.type])}</Badge>
            <span className="text-xs text-muted-foreground">{finding.section}</span>
            {finding.human_action && (
              <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-300">
                ✓ {t(`review.human_action_${finding.human_action}`)}
              </Badge>
            )}
          </div>
          <p className="text-sm leading-relaxed line-clamp-2">{finding.description}</p>
        </div>
        {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0 mt-1" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />}
      </div>

      {expanded && (
        <div className="px-4 pb-4 border-t bg-muted/20 space-y-3 pt-3">
          {finding.improvement_example && (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1">{t('review.improvement_example')}</p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">{finding.improvement_example}</p>
            </div>
          )}
          {!finding.human_action && (
            <>
              <Textarea
                placeholder={t('review.comment_placeholder')}
                value={comment}
                onChange={e => setComment(e.target.value)}
                className="text-sm h-20 resize-none"
              />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1 text-emerald-600 border-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950" onClick={() => handleAction('aceptado')} disabled={saving}>
                  {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : `✓ ${t('review.btn_accept')}`}
                </Button>
                <Button size="sm" variant="outline" className="flex-1 text-amber-600 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950" onClick={() => handleAction('modificado')} disabled={saving}>
                  ✎ {t('review.btn_modify')}
                </Button>
                <Button size="sm" variant="outline" className="flex-1 text-red-500 border-red-300 hover:bg-red-50 dark:hover:bg-red-950" onClick={() => handleAction('rechazado')} disabled={saving}>
                  ✗ {t('review.btn_reject')}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ── Score Ring ─────────────────────────────────────────────────────
function ScoreBar({ label, value }: { label: string; value: number | null }) {
  const pct = value ?? 0
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{pct.toFixed(1)}</span>
      </div>
      <Progress value={pct * 5} className="h-1.5" />
    </div>
  )
}

function HumanReviewPanel({ advanceId, maxGrade }: { advanceId: string; maxGrade: number }) {
  const { role } = useAuth()
  const { t } = useTranslation()
  const { data: review } = useHumanReview(advanceId)
  const { mutateAsync: save, isPending } = useSaveHumanReview(advanceId)
  const [grade, setGrade] = useState(String(review?.final_grade ?? ''))
  const [comment, setComment] = useState(review?.general_comment ?? '')

  useEffect(() => {
    if (review) {
      setGrade(review.final_grade != null ? String(review.final_grade) : '')
      setComment(review.general_comment ?? '')
    }
  }, [review])

  if (role === 'estudiante') {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        {t('review.human_review_by_advisor')}
      </div>
    )
  }

  const handleSave = async () => {
    const n = parseFloat(grade)
    if (isNaN(n) || n < 0 || n > maxGrade) return
    await save({
      final_grade: n,
      general_comment: comment,
      rubric_scores: review?.rubric_scores ?? {},
    })
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold">{t('review.human_grade_label')}</h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={maxGrade}
            step={0.5}
            value={grade}
            onChange={e => setGrade(e.target.value)}
            className="w-24 h-9 rounded-lg border px-2 text-sm"
          />
          <span className="text-sm text-muted-foreground">/ {maxGrade}</span>
        </div>
        <Textarea
          placeholder={t('review.human_comment_placeholder')}
          value={comment}
          onChange={e => setComment(e.target.value)}
          className="min-h-28"
        />
        <Button
          className="w-full bg-violet-600 hover:bg-violet-700 text-white"
          onClick={handleSave}
          disabled={isPending}
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('review.human_save_button')}
        </Button>
      </div>
      {review && (
        <p className="text-xs text-muted-foreground text-center">
          {t('review.human_last_review', { date: new Date(review.created_at).toLocaleString('es-PE') })}
        </p>
      )}
    </div>
  )
}

// ── Main Review Page ───────────────────────────────────────────────
export default function ReviewPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { data: advance, isLoading: loadingAdv } = useAdvance(id!)
  const retryAnalysis = useRetryAnalysis()
  const { data: evaluation } = useAiEvaluation(id!)
  const { data: findings } = useAiFindings(evaluation?.id)
  const [signedUrl, setSignedUrl] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'ia' | 'revision'>('ia')
  const [validatingRefs, setValidatingRefs] = useState(false)
  const { role } = useAuth()

  const validateReferences = async () => {
    if (!id) return
    setValidatingRefs(true)
    await supabase.functions.invoke('validate-references', { body: { advance_id: id } })
    setValidatingRefs(false)
  }

  useEffect(() => {
    if (advance?.storage_path) {
      getSignedUrl(advance.storage_path).then(setSignedUrl).catch(console.error)
    }
  }, [advance?.storage_path])

  const handleFindingAction = async (findingId: string, action: string, comment: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('ai_findings').update({
      human_action: action,
      human_comment: comment || null,
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', findingId)
    qc.invalidateQueries({ queryKey: ['ai-findings', evaluation?.id] })
  }

  if (loadingAdv) return (
    <div className="h-full flex items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  )

  const critCount = findings?.filter(f => f.severity === 'critico').length ?? 0
  const mayorCount = findings?.filter(f => f.severity === 'mayor').length ?? 0

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col">
      {/* Top Bar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-background/80 backdrop-blur shrink-0">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link to="/advances"><ArrowLeft className="h-4 w-4 mr-1" />{t('review.back')}</Link>
        </Button>
        <div className="h-4 w-px bg-border" />
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-semibold truncate">{advance?.title}</h1>
          <p className="text-xs text-muted-foreground">
            {advance?.chapter_type} · v{advance?.version} · {advance?.file_type.toUpperCase()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {role !== 'estudiante' && advance?.extracted_text && (
            <Button variant="outline" size="sm" onClick={validateReferences} disabled={validatingRefs}>
              {validatingRefs ? <Loader2 className="h-3 w-3 animate-spin" /> : <BookMarked className="h-3 w-3 mr-1" />}
              {t('review.validate_citations')}
            </Button>
          )}
        {evaluation && (
          <>
            {critCount > 0 && <Badge className="bg-red-100 text-red-700 text-xs">{t('review.critical_count', { count: critCount })}</Badge>}
            {mayorCount > 0 && <Badge className="bg-orange-100 text-orange-700 text-xs">{t('review.major_count', { count: mayorCount })}</Badge>}
            <Badge className="bg-violet-100 text-violet-700 text-xs font-mono">
              {evaluation.ai_grade?.toFixed(1) ?? '—'} / {/* max_grade placeholder */}20
            </Badge>
          </>
        )}
        </div>
      </div>

      {/* Split Layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* LEFT: visor de documento */}
        <div className="flex-1 border-r bg-muted/30 overflow-hidden flex flex-col min-w-0">
          {advance?.status === 'error_ia' && (
            <div className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 flex items-center justify-between gap-2 shrink-0">
              <p className="text-xs text-red-700 dark:text-red-300 truncate">
                {advance.last_pipeline_error ?? t('review.error_ia')}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 text-xs"
                disabled={retryAnalysis.isPending}
                onClick={() => retryAnalysis.mutate(id!)}
              >
                {retryAnalysis.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : t('review.retry_ia')}
              </Button>
            </div>
          )}
          <DocumentViewer
            signedUrl={signedUrl}
            fileType={advance?.file_type ?? 'pdf'}
            title={advance?.title}
          />
        </div>

        {/* RIGHT: Review Panel */}
        <div className="w-[420px] shrink-0 flex flex-col overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b shrink-0">
            {[
              { key: 'ia', label: t('review.tab_ai'), icon: Sparkles },
              { key: 'revision', label: t('review.tab_my_review'), icon: ClipboardCheck },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as 'ia' | 'revision')}
                className={cn(
                  'flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                  activeTab === tab.key
                    ? 'border-violet-500 text-violet-600 dark:text-violet-400'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {activeTab === 'ia' ? (
              evaluation ? (
                <>
                  {/* Score Summary */}
                  <div className="rounded-xl border bg-card p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-violet-500" />
                        {t('review.ai_scores')}
                      </h3>
                      <span className="text-2xl font-bold text-violet-600 dark:text-violet-400">
                        {evaluation.ai_grade?.toFixed(1) ?? '—'}
                      </span>
                    </div>
                    <ScoreBar label={t('review.score_structure')} value={evaluation.structure_score} />
                    <ScoreBar label={t('review.score_content')} value={evaluation.content_score} />
                    <ScoreBar label={t('review.score_form')} value={evaluation.form_score} />
                    <ScoreBar label={t('review.score_quality')} value={evaluation.quality_score} />
                    <div className="pt-1">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground">{t('review.score_compliance')}</span>
                        <span className="font-semibold">{evaluation.compliance_pct?.toFixed(0) ?? 0}%</span>
                      </div>
                      <Progress value={evaluation.compliance_pct ?? 0} className="h-2" />
                    </div>
                  </div>

                  {/* Executive Summary */}
                  {evaluation.executive_summary && (
                    <div className="rounded-xl border bg-violet-50 dark:bg-violet-950/20 border-violet-200 dark:border-violet-800 p-4">
                      <p className="text-xs font-semibold text-violet-700 dark:text-violet-400 mb-2 flex items-center gap-1">
                        <Sparkles className="h-3.5 w-3.5" /> {t('review.executive_summary')}
                      </p>
                      <p className="text-sm text-violet-900 dark:text-violet-200 leading-relaxed">
                        {evaluation.executive_summary}
                      </p>
                    </div>
                  )}

                  {/* Findings */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-muted-foreground">
                      {t('review.findings_title', { count: findings?.length ?? 0 })}
                    </h3>
                    {findings?.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-20" />
                        <p className="text-sm">{t('review.no_findings')}</p>
                      </div>
                    ) : (
                      findings?.map(f => (
                        <FindingCard key={f.id} finding={f} onAction={handleFindingAction} />
                      ))
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-60 text-muted-foreground gap-3">
                  <Sparkles className="h-10 w-10 opacity-20" />
                  <p className="text-sm text-center">
                    {t('review.ai_not_available')}
                  </p>
                  <p className="text-xs opacity-60 text-center">
                    {t('review.ai_auto_process')}
                  </p>
                </div>
              )
            ) : (
              <HumanReviewPanel advanceId={id!} maxGrade={20} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
