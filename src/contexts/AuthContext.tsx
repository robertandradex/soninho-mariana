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
  const [perfil, setPerfil] = useState<Usuario | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let ativo = true

    // Carrega sessão inicial e perfil
    supabase.auth.getSession().then(({ data: { session: sessaoInicial } }) => {
      if (!ativo) return
      setSession(sessaoInicial)
      const u = sessaoInicial?.user ?? null
      setUser(u)

      // Libera o app imediatamente: o perfil carrega em segundo plano
      // (esperar essa consulta deixava o app lento para abrir, principalmente no iOS)
      setLoading(false)

      if (u) {
        supabase
          .from('usuarios')
          .select('*')
          .eq('id', u.id)
          .maybeSingle()
          .then(({ data }) => {
            if (ativo && data) setPerfil(data)
          })
          .then(undefined, (err) => console.error('Erro ao carregar perfil inicial:', err))
      }
    }).catch(() => {
      if (ativo) setLoading(false)
    })

    // Escuta mudanças de auth em tempo real
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, sessionAtual) => {
      if (!ativo) return
      setSession(sessionAtual)
      const u = sessionAtual?.user ?? null
      setUser(u)

      if (!sessionAtual) {
        setPerfil(null)
        setLoading(false)
      } else if (u) {
        try {
          const { data } = await supabase
            .from('usuarios')
            .select('*')
            .eq('id', u.id)
            .maybeSingle()
          if (ativo && data) setPerfil(data)
        } catch {
          /* silencioso */
        }
      }
    })

    return () => {
      ativo = false
      subscription.unsubscribe()
    }
  }, [])

  const signOut = async () => {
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
