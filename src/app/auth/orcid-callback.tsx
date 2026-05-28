import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'

export default function OrcidCallbackPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const params = new URLSearchParams(window.location.search)
        const code = params.get('code')
        const state = params.get('state')
        const success = params.get('success')
        const orcid = params.get('orcid')
        const errorParam = params.get('error')

        if (errorParam) {
          setStatus('error')
          setMessage(t('auth.orcid_error_param', { error: errorParam }))
          return
        }

        if (success && orcid) {
          setStatus('success')
          setMessage(t('auth.orcid_connected', { orcid }))
          setTimeout(() => navigate('/dashboard'), 2000)
          return
        }

        if (code && state) {
          const savedState = sessionStorage.getItem('orcid_auth_state')
          if (savedState && savedState !== state) {
            setStatus('error')
            setMessage(t('auth.orcid_security_error'))
            return
          }
          sessionStorage.removeItem('orcid_auth_state')

          // Try Edge Function first (for production)
          const { data } = await supabase.functions.invoke(
            'orcid-oauth-callback',
            { body: { code, state } }
          ).catch(() => ({ data: null }))

          if (data?.orcid) {
            setStatus('success')
            setMessage(t('auth.orcid_connected', { orcid: data.orcid }))
            setTimeout(() => navigate('/dashboard'), 2000)
            return
          }

          // Fallback: direct token exchange with ORCID (dev mode)
          const redirectUri =
            import.meta.env.VITE_ORCID_REDIRECT_URI ??
            `${window.location.origin}/auth/orcid-callback`

          const tokenBody = new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
          })

          const tokenRes = await fetch('/api/orcid-token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: tokenBody,
          })

          if (!tokenRes.ok) {
            const errText = await tokenRes.text()
            throw new Error(`ORCID token error: ${tokenRes.status} — ${errText}`)
          }

          const { access_token, orcid: orcidId } = await tokenRes.json()

          if (!orcidId) throw new Error(t('auth.orcid_invalid_response'))

          // Save to local profile
          const { error: dbError } = await supabase
            .from('profiles')
            .update({
              orcid_id: orcidId,
              orcid_access_token: access_token,
            })
            .eq('id', state)

          if (dbError) throw new Error('Error al guardar en base de datos: ' + dbError.message)

          setStatus('success')
          setMessage(t('auth.orcid_connected', { orcid: orcidId }))
          setTimeout(() => navigate('/dashboard'), 2000)
          return
        }

        setStatus('error')
        setMessage(t('auth.orcid_invalid_response'))
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : t('auth.general_error')
        console.error('ORCID callback error:', errorMsg)
        setStatus('error')
        setMessage(errorMsg)
      }
    }

    handleCallback()
  }, [navigate])

  return (
    <div className="h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="text-center space-y-6 px-6">
        {status === 'loading' && (
          <>
            <Loader2 className="h-12 w-12 animate-spin text-violet-500 mx-auto" />
            <div>
              <h1 className="text-2xl font-bold text-white mb-2">{t('auth.orcid_connecting')}</h1>
              <p className="text-slate-400">{t('auth.orcid_processing')}</p>
            </div>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
            <div>
              <h1 className="text-2xl font-bold text-white mb-2">{t('auth.orcid_success')}</h1>
              <p className="text-slate-400">{message}</p>
              <p className="text-sm text-slate-500 mt-4">{t('auth.orcid_redirecting')}</p>
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="h-12 w-12 text-red-500 mx-auto" />
            <div>
              <h1 className="text-2xl font-bold text-white mb-2">{t('auth.orcid_error')}</h1>
              <p className="text-red-400">{message}</p>
              <Button
                onClick={() => navigate('/dashboard')}
                className="mt-6 bg-violet-600 hover:bg-violet-700"
              >
                {t('auth.orcid_back_dashboard')}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
