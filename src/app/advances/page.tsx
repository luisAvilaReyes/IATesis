import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAdvances, type AdvanceStatus } from '@/hooks/useAdvances'
import { useAuth } from '@/hooks/useAuth'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  FolderUp, Plus, Search, Loader2, FileText,
  CalendarDays, Eye, Filter
} from 'lucide-react'

// ── Status helpers ─────────────────────────────────────────────────
const statusConfig: Record<AdvanceStatus, { labelKey: string; variant: 'default' | 'secondary' | 'outline' | 'destructive'; className: string }> = {
  pendiente:      { labelKey: 'advances.status_pendiente',      variant: 'outline',     className: 'border-slate-400 text-slate-500' },
  procesando_ia:  { labelKey: 'advances.status_procesando_ia',  variant: 'secondary',   className: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' },
  en_revision:    { labelKey: 'advances.status_en_revision',    variant: 'secondary',   className: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  observado:      { labelKey: 'advances.status_observado',      variant: 'secondary',   className: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300' },
  aprobado:       { labelKey: 'advances.status_aprobado',       variant: 'secondary',   className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  rechazado:      { labelKey: 'advances.status_rechazado',      variant: 'destructive', className: '' },
  error_ia:       { labelKey: 'advances.status_error_ia',       variant: 'destructive', className: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' },
}

const chapterLabels: Record<string, string> = {
  cap1: 'advances.cap1', cap2: 'advances.cap2',
  cap3: 'advances.cap3', completo: 'advances.completo',
}

// ── Page ──────────────────────────────────────────────────────────
export default function AdvancesPage() {
  const { data: advances, isLoading, isError } = useAdvances()
  const { role } = useAuth()
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<AdvanceStatus | 'all'>('all')

  const filtered = advances?.filter(a => {
    const matchSearch =
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      (a.profiles?.full_name ?? '').toLowerCase().includes(search.toLowerCase())
    const matchStatus = statusFilter === 'all' || a.status === statusFilter
    return matchSearch && matchStatus
  })

  const isStudent = role === 'estudiante'

  return (
    <div className="space-y-8 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FolderUp className="h-5 w-5 text-violet-500" />
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t('app.module_04')}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            {isStudent ? t('advances.title_student') : t('advances.title_staff')}
          </h1>
          <p className="text-muted-foreground mt-1">
            {isStudent ? t('advances.desc_student') : t('advances.desc_staff')}
          </p>
        </div>
        {isStudent && (
          <Button asChild className="bg-violet-600 hover:bg-violet-700 text-white gap-2">
            <Link to="/advances/upload">
              <Plus className="h-4 w-4" />
              {t('advances.upload_button')}
            </Link>
          </Button>
        )}
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={isStudent ? t('advances.search_placeholder_student') : t('advances.search_placeholder_staff')}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as AdvanceStatus | 'all')}
          className="h-9 rounded-lg border border-input bg-background dark:bg-slate-950 dark:border-slate-700 px-3 text-sm text-foreground dark:text-slate-100 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
        >
          <option value="all" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{t('advances.filter_all')}</option>
            {(Object.keys(statusConfig) as AdvanceStatus[]).map(s => (
              <option key={s} value={s} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                {t(statusConfig[s].labelKey)}
              </option>
            ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[30%]">{t('advances.col_title')}</TableHead>
              {!isStudent && <TableHead>{t('advances.col_student')}</TableHead>}
              <TableHead>{t('advances.col_chapter')}</TableHead>
              <TableHead className="text-center">{t('advances.col_version')}</TableHead>
              <TableHead>{t('advances.col_type')}</TableHead>
              <TableHead>{t('advances.col_status')}</TableHead>
              <TableHead className="text-right">{t('advances.col_date')}</TableHead>
              <TableHead className="w-[80px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={isStudent ? 7 : 8} className="h-40 text-center">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={isStudent ? 7 : 8} className="h-40 text-center text-red-500">
                  {t('advances.error_loading')}
                </TableCell>
              </TableRow>
            ) : filtered?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isStudent ? 7 : 8}>
                  <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-3">
                    <FolderUp className="h-10 w-10 opacity-20" />
                    <p className="text-sm">
                      {search ? t('advances.empty_search') : t('advances.empty_no_advances')}
                    </p>
                    {isStudent && !search && (
                      <Button asChild variant="outline" size="sm">
                        <Link to="/advances/upload">{t('advances.upload_first')}</Link>
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered?.map(adv => {
                const st = statusConfig[adv.status]
                return (
                  <TableRow key={adv.id} className="group">
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="truncate max-w-[220px]">{adv.title}</span>
                      </div>
                    </TableCell>
                    {!isStudent && (
                      <TableCell className="text-sm text-muted-foreground">
                        {adv.profiles?.full_name ?? '—'}
                      </TableCell>
                    )}
                    <TableCell>
                      <Badge variant="outline" className="font-normal text-xs">
                        {t(chapterLabels[adv.chapter_type])}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline">v{adv.version}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="uppercase text-xs font-mono">
                        {adv.file_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-xs ${st.className}`}>
                        {t(st.labelKey)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">
                      <span className="flex items-center justify-end gap-1">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {new Date(adv.created_at).toLocaleDateString('es-PE')}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                          <Link to={`/advances/${adv.id}/review`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
