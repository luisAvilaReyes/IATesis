import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'

export function useOrcidConnect() {
  const { user } = useAuth()
  const [isConnecting, setIsConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const initiateOrcidConnection = async () => {
    if (!user?.id) return

    setIsConnecting(true)
    setError(null)

    try {
      const clientId = import.meta.env.VITE_ORCID_CLIENT_ID
      if (!clientId) {
        throw new Error('ORCID client ID not configured')
      }

      const redirectUri = `${window.location.origin}/auth/orcid-callback`
      const scope = '/authenticate /read-limited /activities/read-limited'

      const authUrl = new URL('https://orcid.org/oauth/authorize')
      authUrl.searchParams.set('client_id', clientId)
      authUrl.searchParams.set('response_type', 'code')
      authUrl.searchParams.set('scope', scope)
      authUrl.searchParams.set('redirect_uri', redirectUri)
      authUrl.searchParams.set('state', user.id)

      // Store state in sessionStorage for validation on callback
      sessionStorage.setItem('orcid_auth_state', user.id)

      window.location.href = authUrl.toString()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect ORCID')
      setIsConnecting(false)
    }
  }

  return {
    initiateOrcidConnection,
    isConnecting,
    error,
  }
}
