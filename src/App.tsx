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
  const { bebes, carregandoBebe, recarregarBebe } = useBebe()

  // 1. Enquanto a autenticação estiver carregando a sessão inicial: Splash
  if (loading) {
    return <SplashScreen />
  }

  // 2. Não autenticado: Tela de Login/Cadastro
  if (!session) {
    return <AuthPage />
  }

  // 3. Autenticado mas ainda buscando dados do bebê sem cache: Splash
  if (carregandoBebe && bebes.length === 0) {
    return <SplashScreen />
  }

  // 4. Autenticado mas não possui nenhum bebê cadastrado: Onboarding
  if (bebes.length === 0) {
    return (
      <OnboardingPage
        onConcluido={() => {
          recarregarBebe()
        }}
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
