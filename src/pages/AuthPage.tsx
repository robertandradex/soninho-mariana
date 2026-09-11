import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { Moon, Star, Mail, Lock, User, Eye, EyeOff, ArrowRight } from 'lucide-react'

type Modo = 'login' | 'cadastro'

export default function AuthPage() {
  const [modo, setModo] = useState<Modo>('login')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro('')
    setSucesso('')
    setLoading(true)

    try {
      if (modo === 'cadastro') {
        const { error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { data: { nome } },
        })
        if (error) throw error
        setSucesso('Conta criada! Entrando...')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
        if (error) throw error
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido'
      if (msg.includes('Invalid login credentials')) setErro('E-mail ou senha incorretos')
      else if (msg.includes('User already registered')) setErro('E-mail já cadastrado. Faça login.')
      else if (msg.includes('email rate limit')) setErro('Limite de e-mails atingido. Tente em 1 hora ou desative "Confirm email" no Supabase.')
      else setErro(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      {/* Fundo estrelado */}
      <div className="stars-bg" aria-hidden="true">
        {[...Array(60)].map((_, i) => (
          <span
            key={i}
            className="star-dot"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 4}s`,
              width: `${Math.random() * 2 + 1}px`,
              height: `${Math.random() * 2 + 1}px`,
              opacity: Math.random() * 0.7 + 0.3,
            }}
          />
        ))}
      </div>

      {/* Card central */}
      <motion.div
        className="auth-card"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        {/* Logo / ícone */}
        <div className="auth-logo">
          <Moon className="auth-moon-icon" />
          <Star className="auth-star-icon auth-star-1" />
          <Star className="auth-star-icon auth-star-2" />
        </div>

        <h1 className="auth-title">Soninho da Mariana</h1>
        <p className="auth-subtitle">
          {modo === 'login'
            ? 'Bem-vinda de volta 🌙'
            : 'Vamos começar sua jornada de sono'}
        </p>

        <form onSubmit={handleSubmit} className="auth-form" id="auth-form">
          <AnimatePresence mode="wait">
            {modo === 'cadastro' && (
              <motion.div
                key="nome"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="auth-field"
              >
                <User size={18} className="auth-field-icon" />
                <input
                  id="input-nome"
                  type="text"
                  placeholder="Seu nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required={modo === 'cadastro'}
                  className="auth-input"
                  autoComplete="name"
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="auth-field">
            <Mail size={18} className="auth-field-icon" />
            <input
              id="input-email"
              type="email"
              placeholder="Seu e-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="auth-input"
              autoComplete="email"
            />
          </div>

          <div className="auth-field">
            <Lock size={18} className="auth-field-icon" />
            <input
              id="input-senha"
              type={mostrarSenha ? 'text' : 'password'}
              placeholder="Senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
              className="auth-input"
              autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
            />
            <button
              type="button"
              onClick={() => setMostrarSenha(!mostrarSenha)}
              className="auth-toggle-senha"
              aria-label="Mostrar/ocultar senha"
            >
              {mostrarSenha ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {erro && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="auth-erro"
              role="alert"
            >
              {erro}
            </motion.p>
          )}

          {sucesso && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="auth-sucesso"
            >
              {sucesso}
            </motion.p>
          )}

          <button
            id="btn-auth-submit"
            type="submit"
            disabled={loading}
            className="auth-btn-primary"
          >
            {loading ? (
              <span className="auth-spinner" />
            ) : (
              <>
                {modo === 'login' ? 'Entrar' : 'Criar conta'}
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <p className="auth-switch">
          {modo === 'login' ? 'Não tem conta?' : 'Já tem conta?'}{' '}
          <button
            id="btn-auth-switch"
            type="button"
            onClick={() => {
              setModo(modo === 'login' ? 'cadastro' : 'login')
              setErro('')
              setSucesso('')
            }}
            className="auth-switch-link"
          >
            {modo === 'login' ? 'Criar conta' : 'Fazer login'}
          </button>
        </p>
      </motion.div>
    </div>
  )
}
