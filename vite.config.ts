import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  plugins: [
    react(),
    tailwindcss(),

    // Proxy ORCID token exchange server-side (avoids CORS + hides client_secret)
    {
      name: 'orcid-token-proxy',
      configureServer(server) {
        server.middlewares.use('/api/orcid-token', async (req, res) => {
          let body = ''
          req.on('data', chunk => body += chunk)
          req.on('end', async () => {
            try {
              const params = new URLSearchParams(body)
              params.set('client_id', env.ORCID_CLIENT_ID || params.get('client_id') || '')
              params.set('client_secret', env.ORCID_CLIENT_SECRET || params.get('client_secret') || '')

              const response = await fetch('https://orcid.org/oauth/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: params.toString(),
              })
              const text = await response.text()
              res.writeHead(response.status, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
              })
              res.end(text)
            } catch (err) {
              res.writeHead(500, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'Proxy error' }))
            }
          })
        })
      },
    },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        'react-is': path.resolve(__dirname, './src/shims/react-is.ts'),
      },
    },
    worker: {
      format: 'es',
    },
    optimizeDeps: {
      include: ['pdfjs-dist/build/pdf.worker'],
    },
  }
})
