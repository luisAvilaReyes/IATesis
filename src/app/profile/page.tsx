import { User, Shield, Link2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { OrcidSection } from '@/components/orcid-section'

export default function ProfilePage() {
  const { user, role } = useAuth()
  const { t } = useTranslation()

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <User className="h-5 w-5 text-violet-500" />
          <span className="text-sm font-medium text-muted-foreground uppercase tracking-widest">
            {t('profile.badge')}
          </span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">{t('profile.title')}</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4" />
            {t('profile.general_info')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <p className="text-sm text-muted-foreground">{t('profile.email')}</p>
            <p className="font-medium">{user?.email ?? '—'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t('profile.role')}</p>
            <Badge variant="outline">{role ? t(`roles.${role}`) : '—'}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Link2 className="h-4 w-4" />
            {t('profile.academic_links')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <OrcidSection />
        </CardContent>
      </Card>
    </div>
  )
}
