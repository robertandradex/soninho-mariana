import { useEffect, useState, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import {
  Check,
  Zap,
  AlertCircle,
  Lightbulb,
  Sparkles,
  Moon,
} from 'lucide-react'

interface Salto {
  id: number
  nome: string
  semana_ini: number
  semana_fim: number
  descricao: string
  cor: string
  sinais: string[]
  como_ajudar: string[]
}

interface Habilidade {
  id: number
  salto_id: number | null
  semana_ini: number
  semana_fim: number
  categoria: string
  nome: string
  descricao: string
  registrada?: boolean
}

interface Atividade {
  id: number
  salto_id: number
  nome: string
  descricao: string
  duracao_min: number | null
  categoria: string
  materiais: string
}

function idadeSemanas(dataNascimento: string) {
  const diff = Date.now() - new Date(dataNascimento).getTime()
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24 * 7)))
}

function idadeFormatada(dataNascimento: string) {
  const diffDias = Math.max(0, Math.floor((Date.now() - new Date(dataNascimento).getTime()) / (1000 * 60 * 60 * 24)))
  const meses = Math.floor(diffDias / 30.4375)
  const diasRestantes = Math.floor(diffDias % 30.4375)
  if (meses > 0) {
    return `${meses}m e ${diasRestantes}d`
  }
  return `${diffDias} dias`
}

export default function SaltosPage() {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()

  const [saltos, setSaltos] = useState<Salto[]>([])
  const [habilidades, setHabilidades] = useState<Habilidade[]>([])
  const [atividades, setAtividades] = useState<Atividade[]>([])
  const [saltoSelecionadoId, setSaltoSelecionadoId] = useState<number | null>(null)
  const [subAba, setSubAba] = useState<'habilidades' | 'sinais' | 'brincadeiras' | 'ajuda'>('habilidades')
  const [loading, setLoading] = useState(true)

  const semanaAtual = bebeAtivo ? idadeSemanas(bebeAtivo.data_nascimento) : 0
  const idadeStr = bebeAtivo ? idadeFormatada(bebeAtivo.data_nascimento) : ''

  // Busca dados de saltos, habilidades e atividades
  const buscarDados = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)

    const [{ data: s }, { data: h }, { data: a }, { data: reg }] = await Promise.all([
      supabase.from('saltos_referencia').select('*').order('semana_ini'),
      supabase.from('habilidades_referencia').select('*').order('semana_ini'),
      supabase.from('atividades_referencia').select('*'),
      supabase
        .from('habilidades_registradas')
        .select('habilidade_id, registrado_em')
        .eq('bebe_id', bebeAtivo.id),
    ])

    const registradas = new Set((reg ?? []).map((r) => r.habilidade_id))
    const habilidadesComStatus = (h ?? []).map((hab) => ({
      ...hab,
      registrada: registradas.has(hab.id),
    }))

    setSaltos(s ?? [])
    setHabilidades(habilidadesComStatus)
    setAtividades(a ?? [])
    setLoading(false)
  }, [bebeAtivo])

  useEffect(() => {
    buscarDados()
  }, [buscarDados])

  // Recarrega apenas o status das habilidades sem piscar a tela
  const recarregarHabilidades = useCallback(async () => {
    if (!bebeAtivo) return
    const { data: reg } = await supabase
      .from('habilidades_registradas')
      .select('habilidade_id, registrado_em')
      .eq('bebe_id', bebeAtivo.id)

    const registradas = new Set((reg ?? []).map((r) => r.habilidade_id))
    setHabilidades((prev) =>
      prev.map((hab) => ({
        ...hab,
        registrada: registradas.has(hab.id),
      }))
    )
  }, [bebeAtivo])

  // Realtime: sincroniza marcação de habilidades instantaneamente entre marido e esposa
  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['habilidades_registradas'],
    userId: user?.id,
    onChange: recarregarHabilidades,
  })

  // Seleciona automaticamente o salto atual ou o próximo
  useEffect(() => {
    if (saltos.length === 0) return
    const atual = saltos.find((s) => semanaAtual >= s.semana_ini && semanaAtual <= s.semana_fim)
    const proximo = saltos.find((s) => s.semana_ini > semanaAtual)
    if (atual) setSaltoSelecionadoId(atual.id)
    else if (proximo) setSaltoSelecionadoId(proximo.id)
    else setSaltoSelecionadoId(saltos[0].id)
  }, [saltos, semanaAtual])

  // Alterna status da habilidade e sincroniza no Supabase
  const toggleHabilidade = async (hab: Habilidade) => {
    if (!bebeAtivo || !user) return

    // Otimista
    setHabilidades((prev) =>
      prev.map((h) => (h.id === hab.id ? { ...h, registrada: !h.registrada } : h))
    )

    if (hab.registrada) {
      await supabase
        .from('habilidades_registradas')
        .delete()
        .eq('bebe_id', bebeAtivo.id)
        .eq('habilidade_id', hab.id)
    } else {
      await supabase.from('habilidades_registradas').insert({
        bebe_id: bebeAtivo.id,
        habilidade_id: hab.id,
        registrado_por: user.id,
      })
    }
  }

  // Estado do salto (atual, próximo, passado ou futuro)
  const obterStatusSalto = (s: Salto) => {
    if (semanaAtual >= s.semana_ini && semanaAtual <= s.semana_fim) return 'atual'
    if (s.semana_ini > semanaAtual && s.semana_ini - semanaAtual <= 4) return 'proximo'
    if (s.semana_fim < semanaAtual) return 'passado'
    return 'futuro'
  }

  // Salto atualmente em andamento ou próximo
  const saltoAtual = useMemo(
    () => saltos.find((s) => semanaAtual >= s.semana_ini && semanaAtual <= s.semana_fim),
    [saltos, semanaAtual]
  )

  const saltoProximo = useMemo(
    () => saltos.find((s) => s.semana_ini > semanaAtual),
    [saltos, semanaAtual]
  )

  // Salto ativo na visualização detalhada
  const saltoVisivel = useMemo(() => {
    if (!saltoSelecionadoId) return saltos[0] || null
    return saltos.find((s) => s.id === saltoSelecionadoId) || saltos[0] || null
  }, [saltos, saltoSelecionadoId])

  const habsDoSalto = useMemo(
    () => (saltoVisivel ? habilidades.filter((h) => h.salto_id === saltoVisivel.id) : []),
    [habilidades, saltoVisivel]
  )

  const habsConcluidas = useMemo(
    () => habsDoSalto.filter((h) => h.registrada).length,
    [habsDoSalto]
  )

  const atividadesDoSalto = useMemo(
    () => (saltoVisivel ? atividades.filter((a) => a.salto_id === saltoVisivel.id) : []),
    [atividades, saltoVisivel]
  )

  if (!bebeAtivo) return null

  return (
    <div className="saltos-page-napper">
      {/* 1. Badge de Idade da Mariana */}
      <div className="napper-age-card">
        <div className="napper-age-left">
          <span className="napper-age-avatar"><Sparkles size={26} /></span>
          <div>
            <h3 className="napper-age-title">Mariana na Semana {semanaAtual}</h3>
            <p className="napper-age-sub">{idadeStr} de vida • Idade corrigida</p>
          </div>
        </div>
        <span className="napper-age-badge">Semana {semanaAtual}</span>
      </div>

      {loading ? (
        <div className="historico-loading">
          <span className="auth-spinner" />
          <p>Carregando as Semanas Mágicas...</p>
        </div>
      ) : (
        <>
          {/* 2. Card do Momento Atual (Radar das Semanas Mágicas) */}
          <div className="napper-leap-hero">
            {saltoAtual ? (
              <div className="napper-storm-phase">
                <div className="napper-phase-badge storm-badge">
                  <Zap size={13} />
                  <span>Salto {saltoAtual.id} em Andamento</span>
                </div>
                <h2 className="napper-leap-hero-title">{saltoAtual.nome}</h2>
                <p className="napper-leap-hero-desc">
                  Mariana está na fase de expansão cognitiva deste salto (Semana {saltoAtual.semana_ini} a {saltoAtual.semana_fim}).
                  O cérebro dela está aprendendo novos padrões, o que pode causar maior apego ao colo, mamadas mais frequentes e despertares no sono.
                </p>
                <div className="napper-phase-footer">
                  <span> Fase mais sensível do sono</span>
                  <span className="napper-phase-dot">•</span>
                  <span>Passa em breve </span>
                </div>
              </div>
            ) : saltoProximo ? (
              <div className="napper-calm-phase">
                <div className="napper-phase-badge calm-badge">
                  <Sparkles size={13} />
                  <span>Fase Solar & Serena</span>
                </div>
                <h2 className="napper-leap-hero-title">Consolidando Habilidades</h2>
                <p className="napper-leap-hero-desc">
                  Período mais estável e tranquilo! O próximo salto (
                  <strong>{saltoProximo.nome}</strong>) está previsto para a{' '}
                  <strong>Semana {saltoProximo.semana_ini}</strong> (em{' '}
                  {saltoProximo.semana_ini - semanaAtual} semanas).
                </p>
                <div className="napper-phase-footer">
                  <span> Sono mais previsível</span>
                  <span className="napper-phase-dot">•</span>
                  <span>Aproveite para fixar a rotina</span>
                </div>
              </div>
            ) : null}
          </div>

          {/* 3. Linha do Tempo Horizontal dos 10 Saltos (Pills Interativas) */}
          <div className="napper-leaps-timeline-wrap">
            <div className="napper-leaps-timeline-header">
              <span className="napper-timeline-title">Os 10 Saltos de Desenvolvimento</span>
              <span className="napper-timeline-sub">Toque para explorar</span>
            </div>

            <div className="napper-leaps-scroll">
              {saltos.map((s) => {
                const st = obterStatusSalto(s)
                const selecionado = saltoSelecionadoId === s.id
                return (
                  <button
                    key={s.id}
                    className={`napper-leap-pill ${selecionado ? 'napper-leap-pill-ativo' : ''} ${
                      st === 'atual' ? 'napper-leap-pill-atual' : ''
                    }`}
                    onClick={() => setSaltoSelecionadoId(s.id)}
                  >
                    <div className="napper-leap-pill-top">
                      <span className="napper-leap-pill-num">
                        {st === 'passado' ? '✓' : st === 'atual' ? '' : s.id}
                      </span>
                      <span className="napper-leap-pill-sem">sem {s.semana_ini}</span>
                    </div>
                    <span className="napper-leap-pill-name">{s.nome}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 4. Detalhes Ricos do Salto Selecionado */}
          {saltoVisivel && (
            <motion.div
              key={saltoVisivel.id}
              className="napper-leap-details-card"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              {/* Header do Salto */}
              <div className="napper-leap-head">
                <div>
                  <span className="napper-leap-tag" style={{ color: saltoVisivel.cor }}>
                    Salto {saltoVisivel.id} • Semana {saltoVisivel.semana_ini} a {saltoVisivel.semana_fim}
                  </span>
                  <h3 className="napper-leap-name">{saltoVisivel.nome}</h3>
                </div>
                <div className="napper-leap-score">
                  <span className="napper-score-num">{habsConcluidas}/{habsDoSalto.length}</span>
                  <span className="napper-score-label">habilidades</span>
                </div>
              </div>

              <p className="napper-leap-summary">{saltoVisivel.descricao}</p>

              {/* Sub-abas do Salto */}
              <div className="napper-leap-subtabs">
                {[
                  { id: 'habilidades', label: `Habilidades (${habsConcluidas})`, ico: '' },
                  { id: 'sinais', label: 'Sono & Sinais', ico: '' },
                  { id: 'brincadeiras', label: `Brincadeiras (${atividadesDoSalto.length})`, ico: '' },
                  { id: 'ajuda', label: 'Como Ajudar', ico: '' },
                ].map((t) => (
                  <button
                    key={t.id}
                    className={`napper-subtab-btn ${subAba === t.id ? 'napper-subtab-ativo' : ''}`}
                    onClick={() => setSubAba(t.id as any)}
                  >
                    <span>{t.ico}</span>
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              {/* Conteúdo das Sub-abas */}
              <div className="napper-subtab-body">
                {/* 1. HABILIDADES COM CHECKLIST TÁTIL */}
                {subAba === 'habilidades' && (
                  <div className="napper-habs-list">
                    <p className="napper-habs-intro">
                      Toque para marcar o que a Mariana já começou a demonstrar. Sincroniza em tempo real!
                    </p>
                    {habsDoSalto.length === 0 ? (
                      <p className="napper-empty-text">Habilidades sendo catalogadas...</p>
                    ) : (
                      habsDoSalto.map((hab) => (
                        <div
                          key={hab.id}
                          className={`napper-hab-item ${hab.registrada ? 'napper-hab-checked' : ''}`}
                          onClick={() => toggleHabilidade(hab)}
                        >
                          <div className={`napper-hab-checkbox ${hab.registrada ? 'checked' : ''}`}>
                            {hab.registrada && <Check size={14} strokeWidth={3} />}
                          </div>
                          <div className="napper-hab-info">
                            <span className="napper-hab-title">{hab.nome}</span>
                            <span className="napper-hab-desc">{hab.descricao}</span>
                            <span className="napper-hab-cat">{hab.categoria}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* 2. SINAIS E SONO */}
                {subAba === 'sinais' && (
                  <div className="napper-sinais-box">
                    <div className="napper-sinais-group">
                      <h4 className="napper-group-title">
                        <AlertCircle size={15} /> Sinais Comuns Nesta Fase
                      </h4>
                      <ul className="napper-list-bullets">
                        {(saltoVisivel.sinais ?? []).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="napper-sinais-group" style={{ marginTop: '1rem' }}>
                      <h4 className="napper-group-title">
                        <Moon size={15} /> O Que Muda no Sono?
                      </h4>
                      <p className="napper-group-text">
                        Durante este salto, o cérebro processa novos estímulos mesmo enquanto dorme.
                        É muito frequente:
                      </p>
                      <ul className="napper-list-bullets">
                        <li>Lutar mais contra o sono na hora das sonecas.</li>
                        <li>Despertares mais frequentes nas primeiras horas da noite.</li>
                        <li>Necessidade de mais aconchego e contato físico para relaxar.</li>
                      </ul>
                    </div>
                  </div>
                )}

                {/* 3. BRINCADEIRAS E ATIVIDADES */}
                {subAba === 'brincadeiras' && (
                  <div className="napper-atv-list">
                    {atividadesDoSalto.length === 0 ? (
                      <p className="napper-empty-text">Atividades recomendadas para esta semana.</p>
                    ) : (
                      atividadesDoSalto.map((atv) => (
                        <div key={atv.id} className="napper-atv-card">
                          <div className="napper-atv-head">
                            <h4 className="napper-atv-title">{atv.nome}</h4>
                            {atv.duracao_min && (
                              <span className="napper-atv-duration">~{atv.duracao_min} min</span>
                            )}
                          </div>
                          <p className="napper-atv-desc">{atv.descricao}</p>
                          {atv.materiais && (
                            <div className="napper-atv-materials">
                              <span> Materiais:</span> {atv.materiais}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* 4. COMO AJUDAR */}
                {subAba === 'ajuda' && (
                  <div className="napper-ajuda-box">
                    <h4 className="napper-group-title">
                      <Lightbulb size={15} /> Dicas para Acalmar & Estimular
                    </h4>
                    <ul className="napper-list-bullets">
                      {(saltoVisivel.como_ajudar ?? []).map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </>
      )}

      <div style={{ height: '5.5rem' }} />
    </div>
  )
}
