import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { ChevronLeft, ChevronRight, Moon, Baby, Droplets, TrendingUp, TrendingDown, Minus } from 'lucide-react'

// ── Helpers ───────────────────────────────────────────────────────────────
function startOfWeek(offset = 0): Date {
  const d = new Date()
  d.setDate(d.getDate() - d.getDay() + 1 + offset * 7) // segunda-feira
  d.setHours(0, 0, 0, 0)
  return d
}

function endOfWeek(start: Date): Date {
  const d = new Date(start)
  d.setDate(d.getDate() + 6)
  d.setHours(23, 59, 59, 999)
  return d
}

function formatDate(d: Date) {
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' })
}

function formatHoras(minutos: number) {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return h > 0 ? (m > 0 ? `${h}h${m}` : `${h}h`) : `${m}min`
}

function formatDateRange(start: Date, end: Date) {
  return `${start.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}`
}

// ── Tipos ─────────────────────────────────────────────────────────────────
interface DadoDia {
  data: Date
  sonoMin: number        // minutos totais de sono
  sonoNoiteMin: number   // só sono noturno
  nSonecas: number
  mamadas: number
  fraldas: number
  melhorStretch: number  // maior bloco contínuo em minutos
}

interface SleepRecord {
  inicio: string
  fim: string | null
  tipo: string
}

interface FeedRecord { horario: string }
interface DiaperRecord { horario: string }

// ── Gráfico de barras SVG ─────────────────────────────────────────────────
function BarChart({ dados, maxMin }: { dados: DadoDia[]; maxMin: number }) {
  const W = 320, H = 90, BAR_W = 30, GAP = 16
  const dias = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom']

  return (
    <svg viewBox={`0 0 ${W} ${H + 20}`} width="100%" className="relatorio-chart">
      {dados.map((d, i) => {
        const x = i * (BAR_W + GAP) + GAP / 2
        const pct = maxMin > 0 ? d.sonoMin / maxMin : 0
        const barH = Math.max(pct * H, 2)
        const y = H - barH
        const isHoje = d.data.toDateString() === new Date().toDateString()

        return (
          <g key={i}>
            {/* Barra fundo */}
            <rect x={x} y={0} width={BAR_W} height={H} rx={6}
              fill="rgba(255,255,255,0.04)" />
            {/* Barra sono total */}
            <rect x={x} y={y} width={BAR_W} height={barH} rx={6}
              fill={isHoje ? '#a78bfa' : '#7c3aed'}
              opacity={0.85} />
            {/* Barra noite (mais escura, sobreposta) */}
            {d.sonoNoiteMin > 0 && (() => {
              const nPct = maxMin > 0 ? d.sonoNoiteMin / maxMin : 0
              const nH = Math.max(nPct * H, 2)
              return (
                <rect x={x} y={H - nH} width={BAR_W} height={nH} rx={6}
                  fill="#4c1d95" opacity={0.6} />
              )
            })()}
            {/* Label hora */}
            {d.sonoMin > 0 && (
              <text x={x + BAR_W / 2} y={y - 4} textAnchor="middle"
                fontSize="8" fill="rgba(255,255,255,0.6)">
                {formatHoras(d.sonoMin)}
              </text>
            )}
            {/* Label dia */}
            <text x={x + BAR_W / 2} y={H + 14} textAnchor="middle"
              fontSize="9" fill={isHoje ? '#a78bfa' : 'rgba(255,255,255,0.4)'}>
              {dias[i]}
            </text>
          </g>
        )
      })}
      {/* Linha de meta (10h = 600min) */}
      {maxMin > 0 && (() => {
        const metaY = H - (Math.min(600, maxMin) / maxMin) * H
        return (
          <line x1={0} y1={metaY} x2={W} y2={metaY}
            stroke="rgba(74,222,128,0.3)" strokeWidth={1} strokeDasharray="4,4" />
        )
      })()}
    </svg>
  )
}

// ── Card de comparação ────────────────────────────────────────────────────
function DeltaBadge({ atual, anterior }: { atual: number; anterior: number }) {
  if (anterior === 0) return null
  const delta = atual - anterior
  const pct = Math.round(Math.abs(delta / anterior) * 100)
  if (pct < 3) return <span className="delta-neutro"><Minus size={11}/> igual</span>
  if (delta > 0) return <span className="delta-alta"><TrendingUp size={11}/> +{pct}%</span>
  return <span className="delta-baixa"><TrendingDown size={11}/> -{pct}%</span>
}

// ── Componente principal ──────────────────────────────────────────────────
export default function RelatorioSemanal() {
  const { bebeAtivo } = useBebe()
  const [semanaOffset, setSemanaOffset] = useState(0) // 0 = esta semana, -1 = anterior
  const [dados, setDados]     = useState<DadoDia[]>([])
  const [dadosAnt, setDadosAnt] = useState<DadoDia[]>([])
  const [loading, setLoading] = useState(true)

  const weekStart = startOfWeek(semanaOffset)
  const weekEnd   = endOfWeek(weekStart)
  const prevStart = startOfWeek(semanaOffset - 1)
  const prevEnd   = endOfWeek(prevStart)

  const parseDados = (
    sleep: SleepRecord[],
    feed: FeedRecord[],
    diapers: DiaperRecord[],
    start: Date
  ): DadoDia[] => {
    return Array.from({ length: 7 }, (_, i) => {
      const dia = new Date(start)
      dia.setDate(dia.getDate() + i)
      const diaStr = dia.toDateString()

      const sonosHoje = sleep.filter(s => {
        if (!s.fim) return false
        const d = new Date(s.inicio)
        return d.toDateString() === diaStr
      })

      // Remove duplicados aproximados por minuto
      const vistos = new Set<string>()
      const sonosUnicos: SleepRecord[] = []
      for (const s of sonosHoje) {
        const chave = `${s.inicio.slice(0, 16)}_${s.fim!.slice(0, 16)}`
        if (!vistos.has(chave)) {
          vistos.add(chave)
          sonosUnicos.push(s)
        }
      }

      let sonoMin = 0, sonoNoiteMin = 0, nSonecas = 0, melhorStretch = 0
      for (const s of sonosUnicos) {
        const dur = Math.round(
          (new Date(s.fim!).getTime() - new Date(s.inicio).getTime()) / 60_000
        )
        sonoMin += dur
        if (s.tipo === 'noite' || s.tipo === 'noturno') sonoNoiteMin += dur
        else nSonecas++
        if (dur > melhorStretch) melhorStretch = dur
      }

      const mamadas = feed.filter(f => new Date(f.horario).toDateString() === diaStr).length
      const fraldas = diapers.filter(f => new Date(f.horario).toDateString() === diaStr).length

      return { data: dia, sonoMin, sonoNoiteMin, nSonecas, mamadas, fraldas, melhorStretch }
    })
  }

  const buscar = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)

    const [{ data: s }, { data: sp }, { data: f }, { data: fp }, { data: d }, { data: dp }] =
      await Promise.all([
        supabase.from('sono').select('inicio,fim,tipo')
          .eq('bebe_id', bebeAtivo.id)
          .gte('inicio', weekStart.toISOString())
          .lte('inicio', weekEnd.toISOString()),
        supabase.from('sono').select('inicio,fim,tipo')
          .eq('bebe_id', bebeAtivo.id)
          .gte('inicio', prevStart.toISOString())
          .lte('inicio', prevEnd.toISOString()),
        supabase.from('amamentacao').select('horario')
          .eq('bebe_id', bebeAtivo.id)
          .gte('horario', weekStart.toISOString())
          .lte('horario', weekEnd.toISOString()),
        supabase.from('amamentacao').select('horario')
          .eq('bebe_id', bebeAtivo.id)
          .gte('horario', prevStart.toISOString())
          .lte('horario', prevEnd.toISOString()),
        supabase.from('fraldas').select('horario')
          .eq('bebe_id', bebeAtivo.id)
          .gte('horario', weekStart.toISOString())
          .lte('horario', weekEnd.toISOString()),
        supabase.from('fraldas').select('horario')
          .eq('bebe_id', bebeAtivo.id)
          .gte('horario', prevStart.toISOString())
          .lte('horario', prevEnd.toISOString()),
      ])

    setDados(parseDados(s ?? [], f ?? [], d ?? [], weekStart))
    setDadosAnt(parseDados(sp ?? [], fp ?? [], dp ?? [], prevStart))
    setLoading(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bebeAtivo, semanaOffset])

  useEffect(() => { buscar() }, [buscar])

  // ── Cálculo dos totais ─────────────────────────────────────────────────
  const diasComDados = dados.filter(d => d.sonoMin > 0)
  const diasAntComDados = dadosAnt.filter(d => d.sonoMin > 0)

  const mediaSono     = diasComDados.length
    ? Math.round(diasComDados.reduce((a,d) => a + d.sonoMin, 0) / diasComDados.length) : 0
  const mediaSonoAnt  = diasAntComDados.length
    ? Math.round(diasAntComDados.reduce((a,d) => a + d.sonoMin, 0) / diasAntComDados.length) : 0

  const melhorNoite   = dados.reduce((max, d) => Math.max(max, d.melhorStretch), 0)
  const melhorNoiteAnt = dadosAnt.reduce((max, d) => Math.max(max, d.melhorStretch), 0)

  const totalMamadas   = dados.reduce((a,d) => a + d.mamadas, 0)
  const totalMamadasAnt = dadosAnt.reduce((a,d) => a + d.mamadas, 0)

  const mediaSonecas  = diasComDados.length
    ? (diasComDados.reduce((a,d) => a + d.nSonecas, 0) / diasComDados.length).toFixed(1) : '0'

  const maxMin = Math.max(...dados.map(d => d.sonoMin), 1)

  const ehEstaSemana = semanaOffset === 0

  if (!bebeAtivo) return null

  return (
    <div className="relatorio-wrap">
      {/* Navegação de semana */}
      <div className="relatorio-nav">
        <button id="btn-semana-anterior" className="relatorio-nav-btn"
          onClick={() => setSemanaOffset(v => v - 1)}>
          <ChevronLeft size={18}/>
        </button>
        <div className="relatorio-nav-titulo">
          <p className="relatorio-semana-label">
            {ehEstaSemana ? 'Esta semana' : semanaOffset === -1 ? 'Semana passada' : `${Math.abs(semanaOffset)} semanas atrás`}
          </p>
          <p className="relatorio-semana-range">{formatDateRange(weekStart, weekEnd)}</p>
        </div>
        <button id="btn-proxima-semana" className="relatorio-nav-btn"
          onClick={() => setSemanaOffset(v => v + 1)}
          disabled={semanaOffset >= 0}>
          <ChevronRight size={18}/>
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={semanaOffset}
          initial={{ opacity:0, x:20 }} animate={{ opacity:1, x:0 }}
          exit={{ opacity:0, x:-20 }} transition={{ duration:0.2 }}>

          {loading ? (
            <div>{[...Array(3)].map((_,i) =>
              <div key={i} className="historico-skeleton" style={{ height:60, marginBottom:8 }}/>)}</div>
          ) : (
            <>
              {/* Cards de resumo */}
              <div className="relatorio-cards">
                <div className="relatorio-card">
                  <div className="relatorio-card-icon" style={{ background:'rgba(124,58,237,0.15)' }}>
                    <Moon size={16} color="#a78bfa"/>
                  </div>
                  <div>
                    <p className="relatorio-card-valor">{mediaSono > 0 ? formatHoras(mediaSono) : '—'}</p>
                    <p className="relatorio-card-label">Sono médio/dia</p>
                  </div>
                  <DeltaBadge atual={mediaSono} anterior={mediaSonoAnt}/>
                </div>

                <div className="relatorio-card">
                  <div className="relatorio-card-icon" style={{ background:'rgba(59,130,246,0.15)' }}>
                    <Moon size={16} color="#60a5fa"/>
                  </div>
                  <div>
                    <p className="relatorio-card-valor">{melhorNoite > 0 ? formatHoras(melhorNoite) : '—'}</p>
                    <p className="relatorio-card-label">Maior bloco contínuo</p>
                  </div>
                  <DeltaBadge atual={melhorNoite} anterior={melhorNoiteAnt}/>
                </div>

                <div className="relatorio-card">
                  <div className="relatorio-card-icon" style={{ background:'rgba(251,191,36,0.15)' }}>
                    <Baby size={16} color="#fbbf24"/>
                  </div>
                  <div>
                    <p className="relatorio-card-valor">{mediaSonecas}</p>
                    <p className="relatorio-card-label">Sonecas/dia (média)</p>
                  </div>
                </div>

                <div className="relatorio-card">
                  <div className="relatorio-card-icon" style={{ background:'rgba(236,72,153,0.15)' }}>
                    <Droplets size={16} color="#f472b6"/>
                  </div>
                  <div>
                    <p className="relatorio-card-valor">{totalMamadas > 0 ? totalMamadas : '—'}</p>
                    <p className="relatorio-card-label">Mamadas na semana</p>
                  </div>
                  <DeltaBadge atual={totalMamadas} anterior={totalMamadasAnt}/>
                </div>
              </div>

              {/* Gráfico de sono por dia */}
              <div className="relatorio-chart-wrap">
                <p className="relatorio-secao-titulo">
                  <Moon size={13}/> Sono por dia
                  <span className="relatorio-legenda">
                    <span className="leg-dot" style={{ background:'#4c1d95' }}/> noite
                    <span className="leg-dot" style={{ background:'#7c3aed' }}/> total
                  </span>
                </p>
                {diasComDados.length === 0 ? (
                  <p className="relatorio-vazio">Nenhum registro de sono nesta semana</p>
                ) : (
                  <BarChart dados={dados} maxMin={maxMin}/>
                )}
              </div>

              {/* Tabela por dia */}
              <div className="relatorio-tabela-wrap">
                <p className="relatorio-secao-titulo"><TrendingUp size={13}/> Detalhe por dia</p>
                <div className="relatorio-tabela">
                  <div className="rel-tab-header">
                    <span>Dia</span><span>🌙 Sono</span><span>🍼 Mam.</span><span>💧 Fralda</span>
                  </div>
                  {dados.map((d, i) => {
                    const ehHoje = d.data.toDateString() === new Date().toDateString()
                    return (
                      <div key={i} className={`rel-tab-row ${ehHoje ? 'rel-tab-hoje' : ''}`}>
                        <span className="rel-tab-dia">{formatDate(d.data)}</span>
                        <span>{d.sonoMin > 0 ? formatHoras(d.sonoMin) : '—'}</span>
                        <span>{d.mamadas > 0 ? d.mamadas : '—'}</span>
                        <span>{d.fraldas > 0 ? d.fraldas : '—'}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Comparação semana anterior */}
              {mediaSonoAnt > 0 && (
                <div className="relatorio-comparacao">
                  <p className="relatorio-secao-titulo">↔️ vs. semana anterior</p>
                  <div className="relatorio-comp-itens">
                    <div className="comp-item">
                      <span className="comp-label">Sono médio</span>
                      <span className="comp-val">{formatHoras(mediaSonoAnt)} → <strong>{mediaSono > 0 ? formatHoras(mediaSono) : '—'}</strong></span>
                    </div>
                    <div className="comp-item">
                      <span className="comp-label">Maior bloco</span>
                      <span className="comp-val">{formatHoras(melhorNoiteAnt)} → <strong>{melhorNoite > 0 ? formatHoras(melhorNoite) : '—'}</strong></span>
                    </div>
                    <div className="comp-item">
                      <span className="comp-label">Mamadas/semana</span>
                      <span className="comp-val">{totalMamadasAnt} → <strong>{totalMamadas}</strong></span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

