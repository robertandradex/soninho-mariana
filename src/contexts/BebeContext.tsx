import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import type { Bebe, RegistroSono } from '../types'

interface BebeContextType {
  bebeAtivo: Bebe | null
  bebes: Bebe[]
  sonoAtual: RegistroSono | null
  ultimoSono: RegistroSono | null
  previsaoVersion: number
  carregandoBebe: boolean
  realtimeConectado: boolean

  registrarDormiu: (opcoes?: { tipo?: 'soneca' | 'noite'; como?: string; dificuldade?: string; observacao?: string; horarioInicio?: string }) => Promise<void>
  registrarAcordou: (opcoes?: { como_acordou?: string; humor?: string; observacao?: string; horarioFim?: string }) => Promise<void>
  selecionarBebe: (id: string) => void
  recarregarBebe: () => Promise<void>
}

const BebeContext = createContext<BebeContextType | null>(null)

export function BebeProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()

  // Inicializa a partir do cache local se disponível para renderização instantânea
  const [bebes, setBebes] = useState<Bebe[]>(() => {
    try {
      const saved = localStorage.getItem('mariana_cache_bebes')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [bebeAtivo, setBebeAtivo] = useState<Bebe | null>(() => {
    try {
      const saved = localStorage.getItem('mariana_cache_bebe_ativo')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [sonoAtual, setSonoAtual] = useState<RegistroSono | null>(null)
  const [ultimoSono, setUltimoSono] = useState<RegistroSono | null>(null)
  const [previsaoVersion, setPrevisaoVersion] = useState(0)
  const [carregandoBebe, setCarregandoBebe] = useState(true)
  const [realtimeConectado, setRealtimeConectado] = useState(false)

  const userId = user?.id
  const bebeAtivoId = bebeAtivo?.id

  // Carrega os bebês vinculados ao usuário logado
  const carregarBebes = useCallback(async () => {
    if (!userId) return

    try {
      const { data, error } = await supabase
        .from('usuario_bebe')
        .select('bebe_id, bebes(*)')
        .eq('usuario_id', userId)

      if (error) {
        console.error('Erro ao carregar bebês:', error)
        return
      }

      if (data && data.length > 0) {
        // @ts-expect-error: join retorna objeto aninhado
        const lista: Bebe[] = data.map((r) => r.bebes).filter(Boolean)
        setBebes(lista)
        setBebeAtivo((prev) => {
          const ativo = prev ? (lista.find((b) => b.id === prev.id) ?? lista[0]) : lista[0]
          try {
            localStorage.setItem('mariana_cache_bebe_ativo', JSON.stringify(ativo))
            localStorage.setItem('mariana_cache_bebes', JSON.stringify(lista))
          } catch {
            /* ignore */
          }
          return ativo
        })
      } else {
        setBebes([])
        setBebeAtivo(null)
      }
    } catch (err) {
      console.error('Falha na consulta de bebês:', err)
    }
  }, [userId])

  // Carrega o registro de sono ativo (fim === null) e o último sono já concluído (ignorando datas no futuro)
  const carregarSonoAtual = useCallback(async (bebeId: string) => {
    // Folga de 2 min apenas para pequenas diferenças de relógio entre dispositivos
    const ateAgora = new Date(Date.now() + 2 * 60_000).toISOString()

    const [abertoRes, fechadoRes] = await Promise.all([
      supabase
        .from('sono')
        .select('*')
        .eq('bebe_id', bebeId)
        .is('fim', null)
        .lte('inicio', ateAgora)
        .order('inicio', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('sono')
        .select('*')
        .eq('bebe_id', bebeId)
        .not('fim', 'is', null)
        .lte('fim', ateAgora)
        .order('fim', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])
    const aberto = abertoRes.data
    const fechado = fechadoRes.data

    setSonoAtual((prev) => {
      const proximo = aberto ?? null
      if (prev?.id === proximo?.id && prev?.inicio === proximo?.inicio && prev?.fim === proximo?.fim) {
        return prev
      }
      return proximo
    })
    setUltimoSono((prev) => {
      const proximo = fechado ?? null
      if (prev?.id === proximo?.id && prev?.inicio === proximo?.inicio && prev?.fim === proximo?.fim) {
        return prev
      }
      return proximo
    })
  }, [])

  const recarregarBebe = useCallback(async () => {
    await carregarBebes()
    if (bebeAtivoId) await carregarSonoAtual(bebeAtivoId)
  }, [carregarBebes, carregarSonoAtual, bebeAtivoId])

  // Carrega ao montar e quando o user muda
  useEffect(() => {
    if (authLoading) return

    if (!userId) {
      setBebes([])
      setBebeAtivo(null)
      setSonoAtual(null)
      setCarregandoBebe(false)
      try {
        localStorage.removeItem('mariana_cache_bebes')
        localStorage.removeItem('mariana_cache_bebe_ativo')
      } catch {
        /* ignore */
      }
      return
    }

    let ativo = true
    setCarregandoBebe(true)

    // Timeout de segurança para não prender o Splash no iOS em conexões instáveis
    const safetyTimer = window.setTimeout(() => {
      if (ativo) setCarregandoBebe(false)
    }, 8000)

    carregarBebes().finally(() => {
      window.clearTimeout(safetyTimer)
      if (ativo) setCarregandoBebe(false)
    })

    return () => {
      ativo = false
      window.clearTimeout(safetyTimer)
    }
  }, [userId, authLoading, carregarBebes])

  // Quando o ID do bebê ativo muda, carrega o sono atual dele
  useEffect(() => {
    if (!bebeAtivoId) return
    carregarSonoAtual(bebeAtivoId)
  }, [bebeAtivoId, carregarSonoAtual])

  // Realtime: escuta mudanças no sono e nos dados do bebê ativo (peso, altura, etc.)
  useEffect(() => {
    if (!bebeAtivoId) return

    const channel = supabase
      .channel(`bebe-sync-${bebeAtivoId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sono',
        },
        (payload) => {
          const bId = (payload.new as any)?.bebe_id ?? (payload.old as any)?.bebe_id
          if (!bId || bId === bebeAtivoId) {
            carregarSonoAtual(bebeAtivoId)
            setPrevisaoVersion((v) => v + 1)
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'bebes',
        },
        (payload) => {
          const novo = payload.new as Bebe
          if (novo && novo.id === bebeAtivoId) {
            setBebes((prev) => prev.map((b) => (b.id === novo.id ? novo : b)))
            setBebeAtivo(novo)
          }
        },
      )
      .subscribe((s) => {
        setRealtimeConectado(s === 'SUBSCRIBED')
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [bebeAtivoId, carregarSonoAtual])

  // Sincronização ao voltar do background (iOS/Android) + Polling leve de segurança a cada 8s
  useEffect(() => {
    if (!bebeAtivoId) return

    const sincronizar = () => {
      if (document.visibilityState === 'visible') {
        carregarSonoAtual(bebeAtivoId)
        setPrevisaoVersion((v) => v + 1)
      }
    }

    document.addEventListener('visibilitychange', sincronizar)
    window.addEventListener('focus', sincronizar)

    // Polling a cada 8 segundos para garantir sync mesmo se o WebSocket do celular oscilar
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        carregarSonoAtual(bebeAtivoId)
      }
    }, 8_000)

    return () => {
      document.removeEventListener('visibilitychange', sincronizar)
      window.removeEventListener('focus', sincronizar)
      clearInterval(interval)
    }
  }, [bebeAtivoId, carregarSonoAtual])

  // -----------------------------------------------------------------------
  // AÇÃO: bebê dormiu — fecha qualquer sono anterior e abre novo registro
  // -----------------------------------------------------------------------
  const registrarDormiu = useCallback(async (opcoes?: { tipo?: 'soneca' | 'noite'; como?: string; dificuldade?: string; observacao?: string; horarioInicio?: string }) => {
    if (!bebeAtivo || !user) return

    const agora = opcoes?.horarioInicio || new Date().toISOString()

    // Garante que não fique nenhum sono anterior aberto para este bebê
    await supabase
      .from('sono')
      .update({ fim: agora })
      .eq('bebe_id', bebeAtivo.id)
      .is('fim', null)

    const dInicio = new Date(agora)
    const horaLocal = dInicio.getHours()
    const ehNoiteAuto = horaLocal >= 20 || horaLocal < 7
    const tipoDefinido = opcoes?.tipo || (ehNoiteAuto ? 'noite' : 'soneca')

    const payload: Record<string, unknown> = {
      bebe_id: bebeAtivo.id,
      inicio: agora,
      fim: null,
      tipo: tipoDefinido,
      onde: opcoes?.como,
      registrado_por: user.id,
    }
    if (opcoes?.como) payload.como = opcoes.como
    if (opcoes?.dificuldade) payload.dificuldade = opcoes.dificuldade
    if (opcoes?.observacao) payload.observacao = opcoes.observacao

    let { error } = await supabase.from('sono').insert(payload)
    if (error && (error.code === '42703' || error.message?.includes('column'))) {
      // Fallback sem colunas estendidas caso a migration não tenha sido rodada no Supabase
      const res = await supabase.from('sono').insert({
        bebe_id: bebeAtivo.id,
        inicio: agora,
        fim: null,
        tipo: tipoDefinido,
        onde: opcoes?.como,
        registrado_por: user.id,
      })
      error = res.error
    }
    if (error) {
      console.error('Erro ao registrar dormiu:', error)
      throw error
    }

    // Recarrega para atualizar sonoAtual
    await carregarSonoAtual(bebeAtivo.id)
    setPrevisaoVersion((v) => v + 1)
  }, [bebeAtivo, user, carregarSonoAtual])

  // -----------------------------------------------------------------------
  // AÇÃO: bebê acordou — fecha TODOS os registros abertos deste bebê
  // -----------------------------------------------------------------------
  const registrarAcordou = useCallback(async (opcoes?: { como_acordou?: string; humor?: string; observacao?: string; horarioFim?: string }) => {
    if (!bebeAtivo || !user) return

    const agora = opcoes?.horarioFim || new Date().toISOString()
    const inicioSono = sonoAtual?.inicio ?? agora
    const tipoSono = sonoAtual?.tipo ?? 'soneca'

    const updatePayload: Record<string, unknown> = { fim: agora }
    if (opcoes?.como_acordou) updatePayload.como_acordou = opcoes.como_acordou
    if (opcoes?.humor) updatePayload.humor = opcoes.humor
    if (opcoes?.observacao) updatePayload.observacao = opcoes.observacao

    // 1. Fecha com segurança TODOS os registros abertos deste bebê no banco
    let { error } = await supabase
      .from('sono')
      .update(updatePayload)
      .eq('bebe_id', bebeAtivo.id)
      .is('fim', null)

    if (error && (error.code === '42703' || error.message?.includes('column'))) {
      const res = await supabase
        .from('sono')
        .update({ fim: agora })
        .eq('bebe_id', bebeAtivo.id)
        .is('fim', null)
      error = res.error
    }
    if (error) {
      console.error('Erro ao registrar acordou:', error)
      throw error
    }

    // Atualiza estado local imediatamente
    setSonoAtual(null)
    setPrevisaoVersion((v) => v + 1)

    // 2. Chama a Edge Function pra atualizar o aprendizado (EMA) sem duplicar registro
    try {
      await supabase.functions.invoke('motor-sono', {
        body: {
          acao: 'registrar',
          bebe_id: bebeAtivo.id,
          inicio_vigilia: inicioSono,
          fim_vigilia: agora,
          tipo: tipoSono,
          gravar_sono: false,
        },
      })
    } catch (err) {
      console.warn('motor-sono registrar falhou:', err)
    }

    // Recarrega confirmação do banco
    await carregarSonoAtual(bebeAtivo.id)
  }, [bebeAtivo, user, sonoAtual, carregarSonoAtual])

  const selecionarBebe = useCallback((id: string) => {
    const found = bebes.find((b) => b.id === id)
    if (found) setBebeAtivo(found)
  }, [bebes])

  return (
    <BebeContext.Provider
      value={{
        bebeAtivo,
        bebes,
        sonoAtual,
        ultimoSono,
        previsaoVersion,
        carregandoBebe,
        realtimeConectado,
        registrarDormiu,
        registrarAcordou,
        selecionarBebe,
        recarregarBebe,
      }}
    >
      {children}
    </BebeContext.Provider>
  )
}

export function useBebe() {
  const ctx = useContext(BebeContext)
  if (!ctx) throw new Error('useBebe deve ser usado dentro de BebeProvider')
  return ctx
}
