import { useState, useCallback } from 'react'

// ── Tipos ─────────────────────────────────────────────────────────────────
export interface ConfigNotificacoes {
  sonecaAtivo:        boolean
  sonecaMinAntes:     number   // min antes da soneca
  compromissoAtivo:   boolean
  compromissoMinAntes: number  // min antes do compromisso
  dormirAtivo:        boolean
  dormirMinAntes:     number   // min antes de dormir à noite
}

export interface Configuracoes {
  notificacoes: ConfigNotificacoes
}

const DEFAULT: Configuracoes = {
  notificacoes: {
    sonecaAtivo:        true,
    sonecaMinAntes:     10,
    compromissoAtivo:   true,
    compromissoMinAntes: 30,
    dormirAtivo:        true,
    dormirMinAntes:     15,
  },
}

const LS_KEY = 'soninho:config'

function ler(): Configuracoes {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return DEFAULT
    // Merge com defaults para não quebrar se novos campos forem adicionados
    const salvo = JSON.parse(raw) as Partial<Configuracoes>
    return {
      notificacoes: { ...DEFAULT.notificacoes, ...salvo.notificacoes },
    }
  } catch {
    return DEFAULT
  }
}

function salvar(config: Configuracoes) {
  localStorage.setItem(LS_KEY, JSON.stringify(config))
}

// ── Hook ──────────────────────────────────────────────────────────────────
export function useConfiguracoes() {
  const [config, setConfig] = useState<Configuracoes>(ler)

  const atualizarNotif = useCallback(
    (parcial: Partial<ConfigNotificacoes>) => {
      setConfig(prev => {
        const novo: Configuracoes = {
          ...prev,
          notificacoes: { ...prev.notificacoes, ...parcial },
        }
        salvar(novo)
        return novo
      })
    },
    []
  )

  return { config, atualizarNotif }
}

// Helper para outras partes do app que só precisam ler (sem rerender)
export function lerConfig(): Configuracoes {
  return ler()
}
