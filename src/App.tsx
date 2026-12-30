import { Component, lazy, Suspense } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { BebeProvider, useBebe } from './contexts/BebeContext'
import AuthPage from './pages/AuthPage'
import HomePage from './pages/HomePage'
import Icone from './components/Icone'

// Páginas secundárias carregam sob demanda (menos JS na abertura, ajuda muito no iOS)
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'))
const HistoricoPage = lazy(() => import('./pages/HistoricoPage'))
const InsightsPage = lazy(() => import('./pages/InsightsPage'))
const ExtrasPage = lazy(() => import('./pages/ExtrasPage'))
const PerfilPage = lazy(() => import('./pages/PerfilPage'))
const LegalPage = lazy(() => import('./pages/LegalPage'))

// Guard interno que decide qual tela mostrar baseado no estado de auth e onboarding
function AppRouter() {
  const { pathname } = useLocation()
  const { session, loading } = useAuth()
  const { bebes, carregandoBebe, recarregarBebe } = useBebe()

  // Privacidade e termos são públicos: acessíveis sem login, direto da tela de entrada
  if (pathname === '/privacidade' || pathname === '/termos') {
    return (
      <Suspense fallback={<SplashScreen />}>
        <LegalPage tipo={pathname === '/privacidade' ? 'privacidade' : 'termos'} />
      </Suspense>
    )
  }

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
      <Suspense fallback={<SplashScreen />}>
        <OnboardingPage
          onConcluido={() => {
            recarregarBebe()
          }}
        />
      </Suspense>
    )
  }

  return (
    <Suspense fallback={<SplashScreen />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/historico" element={<HistoricoPage />} />
        <Route path="/insights"  element={<InsightsPage />} />
        <Route path="/familia"   element={<ExtrasPage />} />
        <Route path="/perfil"    element={<PerfilPage />} />
        <Route path="*"          element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

function SplashScreen() {
  return (
    <div className="splash-screen">
      <div className="splash-logo">
        <Icone nome="moon" tamanho={56} />
      </div>
      <p className="splash-texto">Soninho Mariana</p>
      <div className="auth-spinner splash-spinner" />
    </div>
  )
}

interface ErrorBoundaryState {
  hasError: boolean
  mensagem: string
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, mensagem: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      mensagem: error?.message || 'Erro inesperado ao carregar o aplicativo.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AppErrorBoundary] Erro capturado:', error, info)
  }

  handleRecarregar = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations()
        await Promise.all(regs.map((r) => r.unregister()))
      }
    } catch {
      /* silencioso */
    }
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="splash-screen" style={{ padding: '2rem', textAlign: 'center' }}>
          <div className="splash-logo">
            <Icone nome="warning" tamanho={52} />
          </div>
          <h2 className="splash-titulo">Ops! Algo travou ao abrir o app</h2>
          <p className="splash-texto">
            Toque abaixo para limpar o cache local e recarregar a versão mais recente.
          </p>
          <button type="button" className="splash-btn-recarregar" onClick={this.handleRecarregar}>
            Recarregar aplicativo
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <BebeProvider>
            <AppRouter />
          </BebeProvider>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  )
}
