import { Component, lazy, Suspense } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { BebeProvider, useBebe } from './contexts/BebeContext'
import AuthPage from './pages/AuthPage'
import HomePage from './pages/HomePage'

// Páginas secundárias carregam sob demanda (menos JS na abertura, ajuda muito no iOS)
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'))
const HistoricoPage = lazy(() => import('./pages/HistoricoPage'))
const InsightsPage = lazy(() => import('./pages/InsightsPage'))
const ExtrasPage = lazy(() => import('./pages/ExtrasPage'))
const PerfilPage = lazy(() => import('./pages/PerfilPage'))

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
      <div className="splash-logo">🌙</div>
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
        <div
          className="splash-screen"
          style={{ padding: '2rem', textAlign: 'center', color: '#f0f0ff' }}
        >
          <div className="splash-logo">🌙</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
            Ops! Algo travou ao abrir o app
          </h2>
          <p
            style={{
              fontSize: '0.85rem',
              color: 'rgba(240, 240, 255, 0.65)',
              maxWidth: '320px',
              lineHeight: 1.5,
            }}
          >
            Toque abaixo para limpar o cache local e recarregar a versão mais recente.
          </p>
          <button
            type="button"
            onClick={this.handleRecarregar}
            style={{
              marginTop: '0.5rem',
              padding: '0.75rem 1.4rem',
              borderRadius: '9999px',
              background: '#8b5cf6',
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.95rem',
            }}
          >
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
