import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Usuario } from '../types'

interface AuthContextType {
  session: Session | null
  user: User | null
  perfil: Usuario | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [perfil, setPerfil] = useState<Usuario | null>(() => {
    try {
      const saved = localStorage.getItem('mariana_cache_perfil')
      return saved ? (JSON.parse(saved) as Usuario) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let ativo = true

    const aplicarSessao = (sessao: Session | null) => {
      if (!ativo) return
      setSession(sessao)
      const u = sessao?.user ?? null
      setUser((prev) => {
        if (prev?.id === u?.id) return prev
        return u
      })
      if (!u) {
        setPerfil(null)
        try {
          localStorage.removeItem('mariana_cache_perfil')
        } catch {
          /* ignore */
        }
      }
      setLoading(false)
    }

    // Timeout de segurança: impede que o Splash trave no iOS se getSession/refresh demorar
    const fallbackTimer = window.setTimeout(() => {
      if (ativo) setLoading(false)
    }, 5000)

    // Carrega sessão inicial (sem bloquear em consulta de perfil)
    supabase.auth
      .getSession()
      .then(({ data: { session: sessaoInicial } }) => {
        window.clearTimeout(fallbackTimer)
        aplicarSessao(sessaoInicial)
      })
      .catch(() => {
        window.clearTimeout(fallbackTimer)
        if (ativo) setLoading(false)
      })

    // Escuta mudanças de auth em tempo real (sem fazer queries async dentro do callback)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, sessionAtual) => {
      window.clearTimeout(fallbackTimer)
      aplicarSessao(sessionAtual)
    })

    return () => {
      ativo = false
      window.clearTimeout(fallbackTimer)
      subscription.unsubscribe()
    }
  }, [])

  // Carrega o perfil do usuário em segundo plano sempre que o user.id muda
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let ativo = true

    supabase
      .from('usuarios')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!ativo || !data) return
        setPerfil(data)
        try {
          localStorage.setItem('mariana_cache_perfil', JSON.stringify(data))
        } catch {
          /* ignore */
        }
      })
      .then(undefined, (err) => console.error('Erro ao carregar perfil:', err))

    return () => {
      ativo = false
    }
  }, [userId])

  const signOut = async () => {
    try {
      localStorage.removeItem('mariana_cache_perfil')
    } catch {
      /* ignore */
    }
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ session, user, perfil, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider')
  return ctx
}
