import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { supabase } from './lib/supabase'
import { useAuth } from './hooks/useAuth'
import { ThemeProvider } from './components/theme-provider'
import { Toaster } from 'sonner'

// Layouts
import Layout from './app/layout'

const queryClient = new QueryClient()

// Pages
import Login from './app/(auth)/login'
import DashboardPage from './app/dashboard/page'
import TemplatesPage from './app/templates/page'
import AdvancesPage from './app/advances/page'
import UploadAdvancePage from './app/advances/upload/page'
import ReviewPage from './app/advances/[id]/review'
import BulkReviewPage from './app/bulk-review/page'
import PlagiarismPage from './app/plagiarism/page'
import ReportsPage from './app/reports/page'
import StatsPage from './app/stats/page'
import AdminPage from './app/admin/page'
import ProfilePage from './app/profile/page'
import OrcidCallbackPage from './app/auth/orcid-callback'

// Private Route Wrapper
const PrivateRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuth()
  const { t } = useTranslation()

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          <p className="text-sm text-muted-foreground">{t('app.loading')}</p>
        </div>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const { setUser, fetchRole } = useAuth()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null, session)
      if (session?.user) fetchRole(session.user.id)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null, session)
      if (session?.user) fetchRole(session.user.id)
    })

    return () => subscription.unsubscribe()
  }, [setUser, fetchRole])

  return (
    <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="dark" storageKey="revision-ia-theme">
      <Toaster richColors position="bottom-right" />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/auth/orcid-callback" element={<PrivateRoute><OrcidCallbackPage /></PrivateRoute>} />

          {/* Protected Routes */}
          <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            {/* Next modules will go here */}
            <Route path="advances" element={<AdvancesPage />} />
            <Route path="advances/upload" element={<UploadAdvancePage />} />
            <Route path="advances/:id/review" element={<ReviewPage />} />
            <Route path="templates" element={<TemplatesPage />} />
            <Route path="bulk-review" element={<BulkReviewPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="plagiarism" element={<PlagiarismPage />} />
            <Route path="stats" element={<StatsPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
    </QueryClientProvider>
  )
}
