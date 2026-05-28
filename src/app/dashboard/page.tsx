import { useTranslation } from "react-i18next"
import {
  BookOpen, CheckCircle, Clock, AlertTriangle,
  TrendingUp, FileUp, Users, Activity, Loader2
} from "lucide-react"
import { Link } from "react-router-dom"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/hooks/useAuth"
import { useDashboard } from "@/hooks/useDashboard"
import { OrcidSection } from "@/components/orcid-section"

const STATUS_COLORS: Record<string, string> = {
  pendiente: '#94a3b8',
  procesando_ia: '#3b82f6',
  en_revision: '#f59e0b',
  observado: '#f97316',
  aprobado: '#10b981',
  rechazado: '#ef4444',
  error_ia: '#dc2626',
}

const STATUS_LABELS: Record<string, string> = {
  pendiente: 'advances.status_pendiente',
  procesando_ia: 'advances.status_procesando_ia',
  en_revision: 'advances.status_en_revision',
  observado: 'advances.status_observado',
  aprobado: 'advances.status_aprobado',
  rechazado: 'advances.status_rechazado',
  error_ia: 'advances.status_error_ia',
}

interface KPICardProps {
  title: string
  value: string | number
  description: string
  icon: React.ElementType
  color: string
}

function KPICard({ title, value, description, icon: Icon, color }: KPICardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold tracking-tight">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{description}</p>
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const { role, user } = useAuth()
  const { t } = useTranslation()
  const { data: stats, isLoading } = useDashboard()
  const isStudent = role === "estudiante"

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return t('dashboard.greeting_morning')
    if (hour < 18) return t('dashboard.greeting_afternoon')
    return t('dashboard.greeting_evening')
  }

  const pieData = stats
    ? (['pendiente', 'procesando_ia', 'en_revision', 'observado', 'aprobado', 'rechazado', 'error_ia'] as const)
        .map(key => ({ name: t(STATUS_LABELS[key]), value: stats[key], key }))
        .filter(d => d.value > 0)
    : []

  const studentKpis = stats ? [
    { title: t('dashboard.kpi_advances_sent'), value: stats.total, description: t('dashboard.kpi_total_deliveries'), icon: FileUp, color: "bg-violet-500" },
    { title: t('dashboard.kpi_in_review'), value: stats.en_revision + stats.procesando_ia, description: t('dashboard.kpi_pending_or_waiting'), icon: Clock, color: "bg-amber-500" },
    { title: t('dashboard.kpi_approved'), value: stats.aprobado, description: t('dashboard.kpi_chapters_approved'), icon: CheckCircle, color: "bg-emerald-500" },
    { title: t('dashboard.kpi_observed'), value: stats.observado, description: t('dashboard.kpi_requires_correction'), icon: AlertTriangle, color: "bg-red-500" },
  ] : []

  const staffKpis = stats ? [
    { title: t('dashboard.kpi_total_advances'), value: stats.total, description: t('dashboard.kpi_in_system'), icon: BookOpen, color: "bg-violet-500" },
    { title: t('dashboard.kpi_pending'), value: stats.pendiente + stats.procesando_ia, description: t('dashboard.kpi_unprocessed_or_ai'), icon: Clock, color: "bg-amber-500" },
    { title: t('dashboard.kpi_approved'), value: stats.aprobado, description: t('dashboard.kpi_validated'), icon: CheckCircle, color: "bg-emerald-500" },
    { title: t('dashboard.kpi_active_students'), value: stats.activeStudents, description: t('dashboard.kpi_with_at_least_one'), icon: Users, color: "bg-blue-500" },
  ] : []

  const kpis = isStudent ? studentKpis : staffKpis

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-violet-500" />
          <span className="text-sm font-medium text-muted-foreground uppercase tracking-widest">{t('app.module_03')}</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">
          {greeting()}, {user?.email?.split("@")[0]} 👋
        </h1>
        <p className="text-muted-foreground">
          {isStudent ? t('dashboard.student_title') : t('dashboard.staff_title')}
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {kpis.map(kpi => <KPICard key={kpi.title} {...kpi} />)}
          </div>

          {!isStudent && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">{t('dashboard.academic_profile')}</CardTitle>
              </CardHeader>
              <CardContent>
                <OrcidSection />
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-semibold">{t('dashboard.advances_by_month')}</CardTitle>
              </CardHeader>
              <CardContent className="h-56">
                {stats?.byMonth.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.byMonth}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#7c3aed" radius={[4, 4, 0, 0]} name={t('dashboard.advances_by_month')} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                    {t('dashboard.no_chart_data')}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">{t('dashboard.general_status')}</CardTitle>
              </CardHeader>
              <CardContent className="h-56">
                {pieData.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                        {pieData.map(entry => (
                          <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
                        ))}
                      </Pie>
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                    {t('dashboard.no_advances')}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">{t('dashboard.recent_activity')}</CardTitle>
            </CardHeader>
            <CardContent>
              {stats?.recent.length ? (
                <ul className="divide-y">
                  {stats.recent.map(adv => (
                    <li key={adv.id} className="flex items-center justify-between py-3 gap-4">
                      <div className="min-w-0">
                        <Link to={`/advances/${adv.id}/review`} className="text-sm font-medium hover:text-violet-600 truncate block">
                          {adv.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {new Date(adv.created_at).toLocaleString('es-PE')}
                          {!isStudent && adv.profiles?.full_name ? ` · ${adv.profiles.full_name}` : ''}
                        </p>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-xs">
                        {t(STATUS_LABELS[adv.status])}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-col items-center py-12 text-muted-foreground">
                  <Clock className="h-10 w-10 opacity-20 mb-2" />
                  <p className="text-sm">{t('dashboard.no_recent_activity')}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
