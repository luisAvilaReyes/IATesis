import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useOrcidConnect } from '@/hooks/useOrcidConnect'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ExternalLink, Loader2, Link2, Unlink2 } from 'lucide-react'
import { cn } from '@/lib/utils'

type Publication = {
  title?: string
  year?: string
  doi?: string
  url?: string
  type?: string
}

export function OrcidSection() {
  const { user } = useAuth()
  const { t } = useTranslation()
  const { initiateOrcidConnection, isConnecting, error } = useOrcidConnect()
  const [orcidId, setOrcidId] = useState<string | null>(null)
  const [publications, setPublications] = useState<Publication[]>([])
  const [loadingPubs, setLoadingPubs] = useState(false)

  // Load ORCID data when component mounts
  useEffect(() => {
    if (!user?.id) return

    const loadOrcidData = async () => {
      const { data: profile } = await supabase
        .from('profiles')
        .select('orcid_id, orcid_publications')
        .eq('id', user.id)
        .single()

      if (profile?.orcid_id) {
        setOrcidId(profile.orcid_id)
        setPublications(profile.orcid_publications ?? [])
      }
    }

    loadOrcidData()
  }, [user?.id])

  const handleDisconnect = async () => {
    if (!user?.id) return

    await supabase
      .from('profiles')
      .update({
        orcid_id: null,
        orcid_access_token: null,
        orcid_publications: null,
      })
      .eq('id', user.id)

    setOrcidId(null)
    setPublications([])
  }

  const handleRefreshPublications = async () => {
    if (!user?.id) return

    setLoadingPubs(true)
    try {
      const response = await supabase.functions.invoke('get-orcid-publications')
      if (!response.error && response.data?.publications) {
        setPublications(response.data.publications)
      }
    } catch (err) {
      console.error('Failed to fetch publications:', err)
    } finally {
      setLoadingPubs(false)
    }
  }

  return (
    <div className="rounded-xl border bg-card p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{t('orcid.title')}</h3>
        {orcidId && (
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
            {t('orcid.connected')}
          </Badge>
        )}
      </div>

      {!orcidId ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {t('orcid.not_connected_desc')}
          </p>
          {error && (
            <div className="rounded-lg bg-red-50 text-red-700 p-3 text-sm">
              {error}
            </div>
          )}
          <Button
            onClick={initiateOrcidConnection}
            disabled={isConnecting}
            className="gap-2"
          >
            {isConnecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4" />
            )}
            {t('orcid.connect_button')}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
            <div>
              <p className="text-sm font-medium">ORCID ID</p>
              <p className="text-xs text-muted-foreground">{orcidId}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDisconnect}
              className="text-red-600 border-red-300 hover:bg-red-50"
            >
              <Unlink2 className="h-3.5 w-3.5 mr-1" />
              {t('orcid.disconnect_button')}
            </Button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">{t('orcid.publications_title', { count: publications.length })}</h4>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefreshPublications}
                disabled={loadingPubs}
              >
                {loadingPubs ? <Loader2 className="h-3 w-3 animate-spin" /> : t('orcid.refresh_button')}
              </Button>
            </div>

            {publications.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {t('orcid.no_publications')}
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {publications.map((pub, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      'rounded-lg border p-3 hover:bg-muted/50 transition-colors',
                      pub.url ? 'cursor-pointer' : ''
                    )}
                    onClick={() => pub.url && window.open(pub.url, '_blank')}
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium line-clamp-2">{pub.title || t('orcid.no_title')}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {pub.year && (
                            <Badge variant="secondary" className="text-xs">
                              {pub.year}
                            </Badge>
                          )}
                          {pub.type && (
                            <Badge variant="outline" className="text-xs">
                              {pub.type}
                            </Badge>
                          )}
                        </div>
                        {pub.doi && (
                          <p className="text-xs text-muted-foreground mt-1">DOI: {pub.doi}</p>
                        )}
                      </div>
                      {pub.url && (
                        <ExternalLink className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
