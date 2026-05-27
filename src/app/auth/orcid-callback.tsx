import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function OrcidCallbackPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const params = new URLSearchParams(window.location.search)
        const success = params.get('success')
        const orcid = params.get('orcid')
        const error = params.get('error')

        if (error) {
          setStatus('error')
          setMessage('Error al conectar ORCID: ' + error)
          return
        }

        if (success && orcid) {
          setStatus('success')
          setMessage(`¡ORCID conectado! (${orcid})`)
          // Redirect to dashboard after 2 seconds
          setTimeout(() => navigate('/dashboard'), 2000)
        } else {
          setStatus('error')
          setMessage('Respuesta inválida de ORCID')
        }
      } catch (err) {
        setStatus('error')
        setMessage(err instanceof Error ? err.message : 'Error desconocido')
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
              <h1 className="text-2xl font-bold text-white mb-2">Conectando ORCID...</h1>
              <p className="text-slate-400">Un momento, estamos procesando tu autenticación</p>
            </div>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
            <div>
              <h1 className="text-2xl font-bold text-white mb-2">¡Éxito!</h1>
              <p className="text-slate-400">{message}</p>
              <p className="text-sm text-slate-500 mt-4">Redirigiendo al dashboard...</p>
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="h-12 w-12 text-red-500 mx-auto" />
            <div>
              <h1 className="text-2xl font-bold text-white mb-2">Error</h1>
              <p className="text-red-400">{message}</p>
              <Button
                onClick={() => navigate('/dashboard')}
                className="mt-6 bg-violet-600 hover:bg-violet-700"
              >
                Volver al Dashboard
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
