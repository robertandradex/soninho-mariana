import { useState, useEffect, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import RegistroModal from './RegistroModal'
import type { TipoModal } from './RegistroModal'

type CategoriaCard = 'alimentacao' | 'fralda' | 'ordenha'

interface UltimoRegistro {
  horario: string
  detalhe?: string
}

const cards: { tipo: CategoriaCard; emoji: string; label: string; cor: string; id: string }[] = [
  { tipo: 'alimentacao', emoji: '🍼', label: 'Alimentação', cor: 'quick-card-azul',   id: 'btn-quick-alimentacao' },
  { tipo: 'fralda',      emoji: '💧', label: 'Fralda',       cor: 'quick-card-verde',  id: 'btn-quick-fralda'      },
  { tipo: 'ordenha',     emoji: '🤱', label: 'Ordenha',      cor: 'quick-card-roxo',   id: 'btn-quick-ordenha'     },
]

export default function QuickCards() {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()
  const [modalConfig, setModalConfig] = useState<TipoModal | null>(null)
  const [ultimos, setUltimos] = useState<Partial<Record<CategoriaCard, UltimoRegistro>>>({})
  const [agora, setAgora] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])

  const buscarUltimos = useCallback(async () => {
    if (!bebeAtivo) return

    // Alimentação
    const { data: alim } = await supabase
      .from('amamentacao')
      .select('tipo, horario, lado, duracao_min, volume_ml, origem')
      .eq('bebe_id', bebeAtivo.id)
      .lte('horario', new Date(Date.now() + 60_000).toISOString())
      .order('horario', { ascending: false })
      .limit(1)

    if (alim?.[0]) {
      const r = alim[0]
      const det = r.tipo === 'peito'
        ? [r.lado, r.duracao_min ? `${r.duracao_min}min` : null].filter(Boolean).join(' · ')
        : [r.volume_ml ? `${r.volume_ml}ml` : null, r.origem].filter(Boolean).join(' · ')
      setUltimos((prev) => ({ ...prev, alimentacao: { horario: r.horario, detalhe: det || undefined } }))
    }

    // Fralda
    const { data: fralda } = await supabase
      .from('fraldas')
      .select('tipo, horario')
      .eq('bebe_id', bebeAtivo.id)
      .lte('horario', new Date(Date.now() + 60_000).toISOString())
      .order('horario', { ascending: false })
      .limit(1)

    if (fralda?.[0]) {
      const EMOJI: Record<string, string> = { xixi: '💦 Xixi', coco: '💩 Cocô', ambos: '💦💩' }
      setUltimos((prev) => ({ ...prev, fralda: { horario: fralda[0].horario, detalhe: EMOJI[fralda[0].tipo] } }))
    }

    // Ordenha
    const { data: ord } = await supabase
      .from('ordenha')
      .select('volume_ml, lado, horario')
      .eq('bebe_id', bebeAtivo.id)
      .lte('horario', new Date(Date.now() + 60_000).toISOString())
      .order('horario', { ascending: false })
      .limit(1)

    if (ord?.[0]) {
      const r = ord[0]
      const det = [r.volume_ml ? `${r.volume_ml}ml` : null, r.lado].filter(Boolean).join(' · ')
      setUltimos((prev) => ({ ...prev, ordenha: { horario: r.horario, detalhe: det || undefined } }))
    }
  }, [bebeAtivo])

  useEffect(() => { buscarUltimos() }, [buscarUltimos])

  // Realtime: atualiza os cards imediatamente quando qualquer usuário registrar
  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['amamentacao', 'fraldas', 'ordenha'],
    userId: user?.id,
    onChange: buscarUltimos,
  })

  const tempoDecorrido = (horario: string) => {
    const diffMin = Math.floor((agora.getTime() - new Date(horario).getTime()) / 60_000)
    if (diffMin < 0) {
      if (diffMin >= -2) return 'agora mesmo'
      return 'recente'
    }
    if (diffMin < 1) return 'agora mesmo'
    if (diffMin < 60) return `há ${diffMin}min`
    const h = Math.floor(diffMin / 60)
    const m = diffMin % 60
    return m > 0 ? `há ${h}h ${m}min` : `há ${h}h`
  }

  const abrirModal = (tipo: CategoriaCard) => {
    if (!bebeAtivo || !user) return
    setModalConfig({ modo: 'criar', categoria: tipo })
  }

  const aoSalvar = () => {
    buscarUltimos()
    setModalConfig(null)
  }

  return (
    <>
      <div className="quick-cards-grid-3">
        {cards.map((card) => {
          const ult = ultimos[card.tipo]
          return (
            <motion.button
              key={card.tipo}
              id={card.id}
              className={`quick-card quick-card-lg ${card.cor}`}
              onClick={() => abrirModal(card.tipo)}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              disabled={!bebeAtivo}
            >
              <span className="quick-card-emoji-lg">{card.emoji}</span>
              <span className="quick-card-label">{card.label}</span>
              {ult ? (
                <div className="quick-card-ultimo">
                  <span className="quick-card-tempo">{tempoDecorrido(ult.horario)}</span>
                  {ult.detalhe && <span className="quick-card-detalhe">{ult.detalhe}</span>}
                </div>
              ) : (
                <span className="quick-card-vazio-label">toque para registrar</span>
              )}
            </motion.button>
          )
        })}
      </div>

      <AnimatePresence>
        {modalConfig && (
          <RegistroModal
            config={modalConfig}
            onFechar={() => setModalConfig(null)}
            onSalvo={aoSalvar}
          />
        )}
      </AnimatePresence>
    </>
  )
}
