import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import type { RegistroAmamentacao, RegistroSono } from '../types'
import CircadianClock from './CircadianClock'
import SweetSpotCard from './SweetSpotCard'
import PlanoDoDiaCard from './PlanoDoDiaCard'
import { calcularPrevisaoDinamica } from '../lib/motorSonoDinamico'
import { preverProximaMamada } from '../lib/motorFome'
import { planejarDia } from '../lib/motorPlanoDia'

/**
 * Detalhe das previsões (relógio do dia, janela de sono e plano do dia).
 * Morava na Home; na tesoura de 29/12 a Home ficou só com as duas próximas
 * previsões em uma linha e o detalhe veio para Insights.
 */
export default function PrevisoesInsights() {
  const { bebeAtivo, sonoAtual, ultimoSono, previsaoVersion } = useBebe()
  const [historicoSonos, setHistoricoSonos] = useState<RegistroSono[]>([])
  const [historicoMamadas, setHistoricoMamadas] = useState<RegistroAmamentacao[]>([])
  const [carregando, setCarregando] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60_000)
    return () => clearInterval(id)
  }, [])

  const bebeAtivoId = bebeAtivo?.id
  useEffect(() => {
    if (!bebeAtivoId) return
    let ativo = true
    const ateAgora = new Date(Date.now() + 60_000).toISOString()
    const corte = new Date()
    corte.setDate(corte.getDate() - 14)
    const corteIso = corte.toISOString()
    Promise.all([
      supabase
        .from('amamentacao')
        .select('*')
        .eq('bebe_id', bebeAtivoId)
        .gte('horario', corteIso)
        .lte('horario', ateAgora)
        .order('horario', { ascending: false })
        .limit(300),
      supabase
        .from('sono')
        .select('*')
        .eq('bebe_id', bebeAtivoId)
        .gte('inicio', corteIso)
        .not('fim', 'is', null)
        .lte('fim', ateAgora)
        .order('inicio', { ascending: false })
        .limit(150),
    ])
      .then(([mamadasRes, sonosRes]) => {
        if (!ativo) return
        if (mamadasRes.data) setHistoricoMamadas(mamadasRes.data)
        if (sonosRes.data) setHistoricoSonos(sonosRes.data)
      })
      .catch((err) => console.warn('Falha ao carregar previsões:', err))
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [bebeAtivoId, previsaoVersion])

  const previsaoDinamica = useMemo(
    () => calcularPrevisaoDinamica({ bebeAtivo, sonoAtual, ultimoSono, historicoSonos }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bebeAtivo, sonoAtual, ultimoSono, historicoSonos, tick]
  )

  const previsaoFome = useMemo(() => {
    if (!bebeAtivo) return null
    return preverProximaMamada({ mamadas: historicoMamadas, idadeSemanas: previsaoDinamica.idadeSemanas })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bebeAtivo, historicoMamadas, previsaoDinamica.idadeSemanas, tick])

  const planoDoDia = useMemo(() => {
    if (!bebeAtivo) return null
    return planejarDia({
      idadeSemanas: previsaoDinamica.idadeSemanas,
      sonoAtual,
      ultimoSono,
      historicoSonos,
      previsao: previsaoDinamica,
      fome: previsaoFome,
    })
  }, [bebeAtivo, sonoAtual, ultimoSono, historicoSonos, previsaoDinamica, previsaoFome])

  if (carregando) {
    return (
      <div aria-busy="true" aria-label="Carregando previsões">
        <div className="skel">
          <div className="skel-bar skel-bar-curta" />
          <div className="skel-bar skel-bar-grande" />
          <div className="skel-bar" />
        </div>
      </div>
    )
  }

  return (
    <div className="rm-pilha">
      <CircadianClock
        timeline={previsaoDinamica.timelineAdaptada}
        sonoAtual={sonoAtual}
        ultimoSono={ultimoSono}
      />
      <SweetSpotCard previsao={previsaoDinamica} />
      {planoDoDia && <PlanoDoDiaCard plano={planoDoDia} fome={previsaoFome} />}
    </div>
  )
}
