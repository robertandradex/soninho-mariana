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
  previsaoVersion: number
  carregandoBebe: boolean
  realtimeConectado: boolean

  registrarDormiu: () => Promise<void>
  registrarAcordou: () => Promise<void>
  selecionarBebe: (id: string) => void
  recarregarBebe: () => Promise<void>
}

const BebeContext = createContext<BebeContextType | null>(null)

export function BebeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()

  const [bebes, setBebes] = useState<Bebe[]>([])
  const [bebeAtivo, setBebeAtivo] = useState<Bebe | null>(null)
  const [sonoAtual, setSonoAtual] = useState<RegistroSono | null>(null)
  const [previsaoVersion, setPrevisaoVersion] = useState(0)
  const [carregandoBebe, setCarregandoBebe] = useState(true)
  const [realtimeConectado, setRealtimeConectado] = useState(false)

  // Carrega os bebês vinculados ao usuário logado
  const carregarBebes = useCallback(async () => {
    if (!user) return

    const { data } = await supabase
      .from('usuario_bebe')
      .select('bebe_id, bebes(*)')
      .eq('usuario_id', user.id)

    if (data && data.length > 0) {
      // @ts-expect-error: join retorna objeto aninhado
      const lista: Bebe[] = data.map((r) => r.bebes)
      setBebes(lista)
      setBebeAtivo((prev) => prev ?? lista[0]) // mantém seleção atual ou pega o primeiro
    }
  }, [user])

  // Carrega o registro de sono ativo (fim === null) para o bebê ativo
  const carregarSonoAtual = useCallback(async (bebeId: string) => {
    const { data } = await supabase
      .from('sono')
      .select('*')
      .eq('bebe_id', bebeId)
      .is('fim', null)
      .order('inicio', { ascending: false })
      .limit(1)
      .maybeSingle()

    setSonoAtual(data ?? null)
  }, [])

  const recarregarBebe = useCallback(async () => {
    await carregarBebes()
    if (bebeAtivo) await carregarSonoAtual(bebeAtivo.id)
  }, [carregarBebes, carregarSonoAtual, bebeAtivo])

  // Carrega ao montar e quando o user muda
  useEffect(() => {
    if (!user) {
      setBebes([])
      setBebeAtivo(null)
      setSonoAtual(null)
      setCarregandoBebe(false)
      return
    }
    setCarregandoBebe(true)
    carregarBebes().finally(() => setCarregandoBebe(false))
  }, [user, carregarBebes])

  // Quando o bebê ativo muda, carrega o sono atual dele
  useEffect(() => {
    if (!bebeAtivo) return
    carregarSonoAtual(bebeAtivo.id)
  }, [bebeAtivo, carregarSonoAtual])

  // Realtime: escuta mudanças no sono e nos dados do bebê ativo (peso, altura, etc.)
  useEffect(() => {
    if (!bebeAtivo) return

    const channel = supabase
      .channel(`bebe-sync-${bebeAtivo.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sono',
          filter: `bebe_id=eq.${bebeAtivo.id}`,
        },
        () => {
          carregarSonoAtual(bebeAtivo.id)
          setPrevisaoVersion((v) => v + 1)
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'bebes',
          filter: `id=eq.${bebeAtivo.id}`,
        },
        (payload) => {
          const novo = payload.new as Bebe
          if (novo) {
            setBebes((prev) => prev.map((b) => (b.id === novo.id ? novo : b)))
            setBebeAtivo((atual) => (atual?.id === novo.id ? novo : atual))
          }
        },
      )
      .subscribe((s) => {
        setRealtimeConectado(s === 'SUBSCRIBED')
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [bebeAtivo, carregarSonoAtual])

  // -----------------------------------------------------------------------
  // AÇÃO: bebê dormiu — abre um novo registro de sono (fim = null)
  // -----------------------------------------------------------------------
  const registrarDormiu = useCallback(async () => {
    if (!bebeAtivo || !user) return
    if (sonoAtual) return // já tem um sono aberto

    await supabase.from('sono').insert({
      bebe_id: bebeAtivo.id,
      inicio: new Date().toISOString(),
      fim: null,
      tipo: 'soneca',
      registrado_por: user.id,
    })

    // Recarrega para atualizar sonoAtual
    await carregarSonoAtual(bebeAtivo.id)
    setPrevisaoVersion((v) => v + 1)
  }, [bebeAtivo, user, sonoAtual, carregarSonoAtual])

  // -----------------------------------------------------------------------
  // AÇÃO: bebê acordou — fecha o registro aberto e chama motor-sono registrar
  // -----------------------------------------------------------------------
  const registrarAcordou = useCallback(async () => {
    if (!bebeAtivo || !user || !sonoAtual) return

    const agora = new Date().toISOString()

    // 1. Fecha o registro de sono na tabela
    await supabase
      .from('sono')
      .update({ fim: agora })
      .eq('id', sonoAtual.id)

    // 2. Chama a Edge Function pra atualizar o aprendizado (EMA)
    //    Nota: inicio_vigilia = fim do sono (agora o bebê está acordado)
    //    A próxima ação (registrarDormiu) marcará o início do próximo sono
    //    Por isso passamos a janela de vigília quando o SONO termina
    try {
      await supabase.functions.invoke('motor-sono', {
        body: {
          acao: 'registrar',
          bebe_id: bebeAtivo.id,
          inicio_vigilia: sonoAtual.inicio,  // início da vigília anterior
          fim_vigilia: agora,                 // fim = agora (bebê acordou)
          tipo: sonoAtual.tipo,
          gravar_sono: false,
        },
      })
    } catch (err) {
      // Não bloqueia a UI se o motor falhar — o sono já foi gravado
      console.warn('motor-sono registrar falhou:', err)
    }

    setSonoAtual(null)
    setPrevisaoVersion((v) => v + 1)
  }, [bebeAtivo, user, sonoAtual])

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
