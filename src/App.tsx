import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { BebeProvider, useBebe } from './contexts/BebeContext'
import AuthPage from './pages/AuthPage'
import OnboardingPage from './pages/OnboardingPage'
import HomePage from './pages/HomePage'
import HistoricoPage from './pages/HistoricoPage'
import InsightsPage from './pages/InsightsPage'
import ExtrasPage from './pages/ExtrasPage'
import PerfilPage from './pages/PerfilPage'

// Guard interno que decide qual tela mostrar baseado no estado de auth e onboarding
function AppRouter() {
  const { session, loading } = useAuth()
  const { bebes, carregandoBebe } = useBebe()
  const [inicializado, setInicializado] = useState(false)
  const [onboardingConcluido, setOnboardingConcluido] = useState(false)

  // Quando os dados iniciais carregam, marca como inicializado e decide onboarding
  useEffect(() => {
    if (!carregandoBebe && !loading) {
      setInicializado(true)
      setOnboardingConcluido(bebes.length > 0)
    }
  }, [bebes, carregandoBebe, loading])

  // Só mostra SplashScreen na carga inicial fria do app (NUNCA durante o uso em background)
  if (!inicializado && (loading || (session && carregandoBebe))) {
    return <SplashScreen />
  }

  if (!session) {
    return <AuthPage />
  }

  if (!onboardingConcluido) {
    return (
      <OnboardingPage
        onConcluido={() => setOnboardingConcluido(true)}
      />
    )
  }

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/historico" element={<HistoricoPage />} />
      <Route path="/insights"  element={<InsightsPage />} />
      <Route path="/familia"   element={<ExtrasPage />} />
      <Route path="/perfil"    element={<PerfilPage />} />
      <Route path="*"          element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function SplashScreen() {
  return (
    <div className="splash-screen">
      <div className="splash-logo">🌙</div>
      <div className="auth-spinner splash-spinner" />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BebeProvider>
          <AppRouter />
        </BebeProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
