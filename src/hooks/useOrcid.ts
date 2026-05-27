import { useCallback } from 'react'
import { supabase } from '@/lib/supabase'

export function useOrcidAuth() {
  const getOrcidAuthUrl = useCallback(() => {
    const clientId = import.meta.env.VITE_ORCID_CLIENT_ID
    const redirectUri = `${window.location.origin}/api/orcid-callback`
    const scope = ['/authenticate', '/read-limited', '/activities/read-limited']

    return `https://orcid.org/oauth/authorize?` +
      `client_id=${clientId}` +
      `&response_type=code` +
      `&scope=${scope.join('%20')}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}`
  }, [])

  const initializeOrcidAuth = useCallback(async (userId: string) => {
    const authUrl = getOrcidAuthUrl() + `&state=${userId}`
    window.location.href = authUrl
  }, [getOrcidAuthUrl])

  const handleOrcidCallback = useCallback(async () => {
    // This is called after ORCID redirects back to the app
    // The backend handles token exchange
    // Just fetch updated profile
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('orcid_id, orcid_publications')
        .eq('id', user.id)
        .single()
      return profile
    }
  }, [])

  return {
    initializeOrcidAuth,
    handleOrcidCallback,
    getOrcidAuthUrl,
  }
}

export function useOrcidPublications(userId: string | undefined) {
  const fetchPublications = useCallback(async () => {
    if (!userId) return null

    const response = await supabase.functions.invoke('get-orcid-publications')
    if (response.error) {
      console.error('Failed to fetch ORCID publications:', response.error)
      return null
    }

    return response.data?.publications ?? []
  }, [userId])

  return { fetchPublications }
}

export function useDisconnectOrcid() {
  const disconnectOrcid = useCallback(async (userId: string) => {
    const { error } = await supabase
      .from('profiles')
      .update({
        orcid_id: null,
        orcid_access_token: null,
        orcid_publications: null,
      })
      .eq('id', userId)

    if (error) throw error
    return true
  }, [])

  return { disconnectOrcid }
}
