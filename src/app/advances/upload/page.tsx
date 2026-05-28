import React, { useState, useRef, useEffect, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useUploadAdvance, useAdvance, type Advance, type AdvanceStatus } from '@/hooks/useAdvances'
import { useTemplates } from '@/hooks/useTemplates'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  ArrowLeft, Upload, FileText, CheckCircle2,
  Loader2, AlertTriangle, Sparkles, Clock, BookOpen
} from 'lucide-react'
import { validateThesisFile } from '@/lib/validateFile'

// ── Pipeline Steps ─────────────────────────────────────────────────
const pipelineStepsKeys = [
  { icon: Upload,        labelKey: 'upload.pipeline_step_upload',      descKey: 'upload.pipeline_step_upload_desc' },
  { icon: FileText,      labelKey: 'upload.pipeline_step_extract',     descKey: 'upload.pipeline_step_extract_desc' },
  { icon: BookOpen,      labelKey: 'upload.pipeline_step_compare',     descKey: 'upload.pipeline_step_compare_desc' },
  { icon: Sparkles,      labelKey: 'upload.pipeline_step_ai',          descKey: 'upload.pipeline_step_ai_desc' },
  { icon: CheckCircle2,  labelKey: 'upload.pipeline_step_done',        descKey: 'upload.pipeline_step_done_desc' },
]

function statusToPipelineStep(status: AdvanceStatus | undefined): number {
  switch (status) {
    case 'pendiente': return 0
    case 'procesando_ia': return 2
    case 'en_revision':
    case 'observado':
    case 'aprobado':
    case 'rechazado': return 4
    case 'error_ia': return -1
    default: return -1
  }
}

function PipelineVisual({ step }: { step: number }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-xl border bg-muted/30 p-6 space-y-4">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">
        {t('upload.pipeline_title')}
      </h3>
      <div className="space-y-3">
        {pipelineStepsKeys.map((s, i) => {
          const isDone    = i < step
          const isActive  = i === step
          const isPending = i > step
          return (
            <div key={i} className={`flex items-center gap-3 transition-all duration-300 ${isPending ? 'opacity-30' : 'opacity-100'}`}>
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-all
                ${isDone    ? 'border-emerald-500 bg-emerald-500/10'
                : isActive  ? 'border-violet-500 bg-violet-500/10 animate-pulse'
                :             'border-muted-foreground/20 bg-transparent'}`}>
                {isDone
                  ? <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  : isActive
                    ? <Loader2 className="h-4 w-4 text-violet-500 animate-spin" />
                    : <s.icon className="h-4 w-4 text-muted-foreground" />
                }
              </div>
              <div className="min-w-0">
                  <p className={`text-sm font-medium leading-tight
                    ${isDone ? 'text-emerald-600 dark:text-emerald-400'
                    : isActive ? 'text-violet-600 dark:text-violet-400'
                    : 'text-muted-foreground'}`}>
                    {t(s.labelKey)}
                  </p>
                  {isActive && (
                    <p className="text-xs text-muted-foreground mt-0.5">{t(s.descKey)}</p>
                  )}
              </div>
            </div>
          )
        })}
      </div>
      <Progress value={step === -1 ? 0 : Math.round((step / (pipelineStepsKeys.length - 1)) * 100)} className="h-1.5" />
    </div>
  )
}

// ── Dropzone ───────────────────────────────────────────────────────
function FileDropzone({
  file, onFile, onValidationError,
}: {
  file: File | null
  onFile: (f: File | null) => void
  onValidationError: (msg: string | null) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const [checking, setChecking] = useState(false)
  const { t } = useTranslation()

  const acceptFile = async (f: File | null) => {
    if (!f) { onFile(null); onValidationError(null); return }
    setChecking(true)
    onValidationError(null)
    const result = await validateThesisFile(f)
    setChecking(false)
    if (!result.ok) {
      onValidationError(result.error)
      onFile(null)
      return
    }
    onFile(f)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDrag(false)
    const f = e.dataTransfer.files[0]
    if (f) void acceptFile(f)
  }

  return (
    <div
      onClick={() => ref.current?.click()}
      onDragOver={e => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={handleDrop}
      className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-xl p-10 cursor-pointer transition-all
        ${drag ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/30'
               : 'border-muted-foreground/20 hover:border-violet-400 hover:bg-muted/40'}`}
    >
      <input ref={ref} type="file" accept=".pdf,.docx" className="hidden"
        onChange={e => void acceptFile(e.target.files?.[0] ?? null)} />
      {checking && (
        <p className="text-xs text-violet-600 flex items-center gap-1">
          <Loader2 className="h-3 w-3 animate-spin" /> {t('upload.validating_file')}
        </p>
      )}
      {file ? (
        <>
          <FileText className="h-10 w-10 text-violet-500" />
          <div className="text-center">
            <p className="font-medium text-sm truncate max-w-[240px]">{file.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
          <Button type="button" variant="ghost" size="sm"
            className="text-xs text-red-500 hover:text-red-600"
            onClick={e => { e.stopPropagation(); onFile(null) }}>
            {t('upload.remove_file')}
          </Button>
        </>
      ) : (
        <>
          <Upload className="h-10 w-10 text-muted-foreground/50" />
          <div className="text-center">
            <p className="font-medium text-sm">{t('upload.dropzone_text')}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{t('upload.dropzone_hint')}</p>
          </div>
        </>
      )}
    </div>
  )
}

function DocumentPreview({ file }: { file: File | null }) {
  const { t } = useTranslation()
  const previewUrl = useMemo(() => {
    if (!file || file.type !== 'application/pdf') return null
    return URL.createObjectURL(file)
  }, [file])

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  if (!file) return null
  if (file.type === 'application/pdf' && previewUrl) {
    return (
      <div className="rounded-xl border overflow-hidden h-48 mt-2">
        <iframe src={previewUrl} className="w-full h-full border-0" title={t('upload.preview_pdf')} />
      </div>
    )
  }
  return (
    <p className="text-xs text-muted-foreground mt-2">
      {t('upload.preview_docx')}
    </p>
  )
}

// ── Upload Page ────────────────────────────────────────────────────
export default function UploadAdvancePage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { data: templates } = useTemplates()
  const { mutateAsync, isPending } = useUploadAdvance()

  const [title, setTitle]           = useState('')
  const [chapterType, setChapterType] = useState<string>('')
  const [templateId, setTemplateId]  = useState<string>('none')
  const [file, setFile]             = useState<File | null>(null)
  const [error, setError]           = useState<string | null>(null)
  const [uploadedId, setUploadedId] = useState<string | null>(null)
  const [done, setDone]             = useState(false)

  const { data: uploadedAdvance } = useAdvance(uploadedId ?? '')
  const pipelineStep = uploadedId ? statusToPipelineStep(uploadedAdvance?.status) : -1

  useEffect(() => {
    if (uploadedAdvance?.status === 'en_revision' && !done) {
      setDone(true)
      const t = setTimeout(() => navigate('/advances'), 2000)
      return () => clearTimeout(t)
    }
    if (uploadedAdvance?.status === 'error_ia') {
      setError(uploadedAdvance.last_pipeline_error ?? t('upload.pipeline_error_retry'))
    }
  }, [uploadedAdvance?.status, uploadedAdvance?.metadata, done, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!file) { setError(t('upload.error_no_file')); return }
    if (!chapterType) { setError(t('upload.error_no_chapter')); return }

    try {
      const advance = await mutateAsync({
        title,
        chapter_type: chapterType as Advance['chapter_type'],
        template_id: templateId === 'none' ? null : templateId,
        file,
      })
      setUploadedId(advance.id)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('upload.error_upload'))
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <Button variant="ghost" size="sm" className="mb-4 -ml-2 text-muted-foreground" render={<Link to="/advances" />}>
          <ArrowLeft className="h-4 w-4 mr-1" />{t('advances.back_to_advances')}
        </Button>
        <div className="flex items-center gap-2 mb-1">
          <Upload className="h-5 w-5 text-violet-500" />
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t('app.module_04')}</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">{t('upload.title')}</h1>
        <p className="text-muted-foreground mt-1">
          {t('upload.description')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-3 space-y-6">
          {error && (
            <div className="flex items-center gap-2 text-sm text-red-500 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-3 rounded-lg">
              <AlertTriangle className="h-4 w-4 shrink-0" />{error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="adv-title">{t('upload.title_label')}</Label>
            <Input id="adv-title" placeholder={t('upload.title_placeholder')}
              value={title} onChange={e => setTitle(e.target.value)} required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{t('upload.chapter_label')}</Label>
              <Select value={chapterType} onValueChange={(v) => v && setChapterType(v)} required>
                <SelectTrigger><SelectValue placeholder={t('upload.chapter_placeholder')} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cap1">{t('advances.cap1')}</SelectItem>
                  <SelectItem value="cap2">{t('advances.cap2')}</SelectItem>
                  <SelectItem value="cap3">{t('advances.cap3')}</SelectItem>
                  <SelectItem value="completo">{t('advances.completo')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('upload.template_label')}</Label>
              <Select value={templateId} onValueChange={(v) => v && setTemplateId(v)}>
                <SelectTrigger><SelectValue placeholder={t('upload.template_placeholder')} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('upload.template_none')}</SelectItem>
                  {templates?.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{t('upload.document_label')}</Label>
            <FileDropzone file={file} onFile={setFile} onValidationError={setError} />
            <DocumentPreview file={file} />
          </div>

          <Button
            type="submit"
            disabled={isPending || !!uploadedId}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white py-6 text-base"
          >
            {done || uploadedAdvance?.status === 'en_revision' ? (
              <><CheckCircle2 className="mr-2 h-5 w-5" />{t('upload.submit_completed')}</>
            ) : uploadedId ? (
              <><Loader2 className="mr-2 h-5 w-5 animate-spin" />{t('upload.submit_analyzing')}</>
            ) : isPending ? (
              <><Loader2 className="mr-2 h-5 w-5 animate-spin" />{t('upload.submit_processing')}</>
            ) : (
              <><Upload className="mr-2 h-5 w-5" />{t('upload.submit_sending')}</>
            )}
          </Button>
        </form>

        {/* Pipeline Visual */}
        <div className="lg:col-span-2 space-y-4">
          <PipelineVisual step={pipelineStep} />
          <div className="rounded-xl border bg-muted/30 p-4 space-y-2">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-500" />{t('upload.estimated_time_title')}
            </h4>
            <p className="text-xs text-muted-foreground" dangerouslySetInnerHTML={{ __html: t('upload.estimated_time_desc') }} />

          </div>
        </div>
      </div>
    </div>
  )
}
