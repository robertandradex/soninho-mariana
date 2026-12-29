import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import type { RegistroSono } from '../types'
import { Moon } from 'lucide-react'

interface DiaSono {
  data: string
  label: string
  labelCurto: string
  sonoNoiteMin: number
  sonoSonecaMin: number
  totalMin: number
  temDados: boolean
}

function idadeSemanas(dataNascimento: string) {
  return Math.floor((Date.now() - new Date(dataNascimento).getTime()) / (1000 * 60 * 60 * 24 * 7))
}

function metaSonoMin(semanas: number): number {
  if (semanas < 6)  return 16 * 60
  if (semanas < 12) return 15 * 60
  if (semanas < 17) return 14.5 * 60
  if (semanas < 26) return 14 * 60
  if (semanas < 39) return 13.5 * 60
  if (semanas < 52) return 13 * 60
  return 12.5 * 60
}

const DIAS_PT  = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']

function formatarHoras(min: number) {
  if (min === 0) return '0h'
  const h = Math.floor(min / 60)
  const m = min % 60
  return m > 0 ? `${h}h${m}m` : `${h}h`
}

export default function PadroesSono() {
  const { bebeAtivo } = useBebe()
  const [dias, setDias]     = useState<DiaSono[]>([])
  const [loading, setLoading] = useState(true)
  const [janela, setJanela]   = useState<7 | 14>(7)
  const [diaHover, setDiaHover] = useState<DiaSono | null>(null)

  const buscarDados = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)

    const dataInicio = new Date()
    dataInicio.setDate(dataInicio.getDate() - janela)

    const { data } = await supabase
      .from('sono')
      .select('inicio, fim, tipo')
      .eq('bebe_id', bebeAtivo.id)
      .not('fim', 'is', null)
      .gte('inicio', dataInicio.toISOString())
      .order('inicio')

    // Monta o mapa de dias (do mais antigo para o mais recente)
    const mapa: Record<string, DiaSono> = {}
    for (let i = janela - 1; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = d.toLocaleDateString('sv-SE') // YYYY-MM-DD local
      mapa[key] = {
        data: key,
        label: DIAS_PT[d.getDay()] + ' ' + d.getDate(),
        labelCurto: janela === 7 ? DIAS_PT[d.getDay()] : String(d.getDate()),
        sonoNoiteMin: 0, sonoSonecaMin: 0, totalMin: 0, temDados: false,
      }
    }

    const vistos = new Set<string>()
    for (const r of (data ?? []) as RegistroSono[]) {
      if (!r.fim) continue
      const chave = `${r.inicio?.slice(0, 16)}_${r.fim?.slice(0, 16)}`
      if (vistos.has(chave)) continue
      vistos.add(chave)

      const duracaoMin = Math.round((new Date(r.fim).getTime() - new Date(r.inicio).getTime()) / 60000)
      const diaKey = new Date(r.inicio).toLocaleDateString('sv-SE')
      if (!mapa[diaKey]) continue
      if (r.tipo === 'noite') mapa[diaKey].sonoNoiteMin += duracaoMin
      else                    mapa[diaKey].sonoSonecaMin += duracaoMin
      mapa[diaKey].totalMin += duracaoMin
      mapa[diaKey].temDados  = true
    }

    setDias(Object.values(mapa))
    setLoading(false)
  }, [bebeAtivo, janela])

  useEffect(() => { buscarDados() }, [buscarDados])

  if (!bebeAtivo) return null

  const semanas = idadeSemanas(bebeAtivo.data_nascimento)
  const meta    = metaSonoMin(semanas)
  const diasComDados = dias.filter((d) => d.temDados)
  const media   = diasComDados.length > 0
    ? Math.round(diasComDados.reduce((s, d) => s + d.totalMin, 0) / diasComDados.length)
    : 0

  // Dimensões do SVG
  const LARGURA_BARRA = janela === 7 ? 30 : 18
  const ESPACO        = janela === 7 ? 48 : 30
  const ALTURA_MAX    = 140
  const SVG_W         = dias.length * ESPACO + 20
  const SVG_H         = ALTURA_MAX + 36

  const maxMin = Math.max(...dias.map((d) => d.totalMin), meta, 1)

  const barY = (min: number) => ALTURA_MAX - (min / maxMin) * ALTURA_MAX
  const barH = (min: number) => (min / maxMin) * ALTURA_MAX

  const metaY = barY(meta)

  return (
    <div className="padroes-page">

      {/* Cards de resumo */}
      <div className="padroes-resumo">
        <div className="padroes-resumo-card">
          <p className="padroes-resumo-label">Média diária</p>
          <p className="padroes-resumo-valor">{media > 0 ? formatarHoras(media) : '—'}</p>
        </div>
        <div className="padroes-resumo-card">
          <p className="padroes-resumo-label">Meta / idade</p>
          <p className="padroes-resumo-valor" style={{ color: 'var(--purple-400)' }}>{formatarHoras(meta)}</p>
        </div>
        <div className="padroes-resumo-card">
          <p className="padroes-resumo-label">Diferença</p>
          {media > 0 ? (
            <p className="padroes-resumo-valor" style={{ color: media >= meta ? '#4ade80' : '#f87171' }}>
              {media >= meta ? '+' : ''}{formatarHoras(media - meta)}
            </p>
          ) : <p className="padroes-resumo-valor">—</p>}
        </div>
      </div>

      {/* Seletor */}
      <div className="padroes-janela">
        {([7, 14] as const).map((j) => (
          <button key={j} id={`btn-janela-${j}`}
            className={`padroes-janela-btn ${janela === j ? 'padroes-janela-ativa' : ''}`}
            onClick={() => setJanela(j)}
          >{j} dias</button>
        ))}
      </div>

      {/* Tooltip flutuante */}
      {diaHover && (
        <div className="padroes-tooltip-flutuante">
          <p className="padroes-tooltip-data">{diaHover.label}</p>
          {diaHover.temDados ? (
            <>
              <p> Noite: <strong>{formatarHoras(diaHover.sonoNoiteMin)}</strong></p>
              <p> Sonecas: <strong>{formatarHoras(diaHover.sonoSonecaMin)}</strong></p>
              <p style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 4, marginTop: 4 }}>
                Total: <strong style={{ color: 'var(--purple-400)' }}>{formatarHoras(diaHover.totalMin)}</strong>
              </p>
            </>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>Sem registro</p>
          )}
        </div>
      )}

      {/* Gráfico */}
      {loading ? (
        <div className="historico-skeleton" style={{ height: 200, borderRadius: 12 }} />
      ) : (
        <div className="padroes-grafico-wrap">
          <div style={{ overflowX: 'auto', overflowY: 'visible' }}>
            <svg
              width={SVG_W}
              height={SVG_H}
              style={{ display: 'block', minWidth: '100%', overflow: 'visible' }}
            >
              {/* Linhas guia horizontais */}
              {[0.25, 0.5, 0.75, 1].map((frac) => (
                <line key={frac}
                  x1={10} y1={ALTURA_MAX - frac * ALTURA_MAX}
                  x2={SVG_W - 10} y2={ALTURA_MAX - frac * ALTURA_MAX}
                  stroke="rgba(255,255,255,0.05)" strokeWidth={1}
                />
              ))}

              {/* Linha de meta */}
              <line
                x1={10} y1={metaY} x2={SVG_W - 20} y2={metaY}
                stroke="#8b5cf6" strokeWidth={1.5} strokeDasharray="5 3" opacity={0.5}
              />
              <text x={SVG_W - 18} y={metaY + 4} fontSize={8} fill="#8b5cf6" opacity={0.7} textAnchor="end">
                meta
              </text>

              {/* Barras */}
              {dias.map((dia, i) => {
                const cx  = i * ESPACO + ESPACO / 2 + 10
                const x   = cx - LARGURA_BARRA / 2
                const noiteH  = barH(dia.sonoNoiteMin)
                const totalH  = barH(dia.totalMin)
                const sonecaH = totalH - noiteH
                const isHover = diaHover?.data === dia.data
                const acima   = dia.temDados && dia.totalMin >= meta

                return (
                  <g key={dia.data}
                    onMouseEnter={() => setDiaHover(dia)}
                    onMouseLeave={() => setDiaHover(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    {/* Fundo do dia */}
                    <rect x={x - 2} y={0} width={LARGURA_BARRA + 4} height={ALTURA_MAX}
                      rx={4} fill={isHover ? 'rgba(139,92,246,0.08)' : 'transparent'}
                    />

                    {/* Dia sem dados — linha pontilhada sutil */}
                    {!dia.temDados && (
                      <rect x={cx - 2} y={0} width={4} height={ALTURA_MAX}
                        fill="rgba(255,255,255,0.04)" rx={2}
                      />
                    )}

                    {/* Barra sonecas (cima) */}
                    {sonecaH > 0 && (
                      <motion.rect
                        x={x} width={LARGURA_BARRA} rx={3}
                        fill="#a78bfa" opacity={isHover ? 1 : 0.75}
                        initial={{ height: 0, y: ALTURA_MAX }}
                        animate={{ height: sonecaH, y: ALTURA_MAX - totalH }}
                        transition={{ duration: 0.5, delay: i * 0.03, ease: 'easeOut' }}
                      />
                    )}
                    {/* Barra noite (baixo) */}
                    {noiteH > 0 && (
                      <motion.rect
                        x={x} width={LARGURA_BARRA} rx={3}
                        fill="#5b21b6" opacity={isHover ? 1 : 0.85}
                        initial={{ height: 0, y: ALTURA_MAX }}
                        animate={{ height: noiteH, y: ALTURA_MAX - noiteH }}
                        transition={{ duration: 0.5, delay: i * 0.03, ease: 'easeOut' }}
                      />
                    )}

                    {/* Ponto acima/abaixo da meta */}
                    {dia.temDados && (
                      <circle cx={cx} cy={ALTURA_MAX - totalH - 7} r={4}
                        fill={acima ? '#4ade80' : '#f87171'}
                      />
                    )}

                    {/* Label do dia */}
                    <text x={cx} y={ALTURA_MAX + 14}
                      textAnchor="middle" fontSize={janela === 7 ? 10 : 9}
                      fill={isHover ? 'var(--purple-400)' : 'var(--text-muted)'}
                      fontWeight={isHover ? 700 : 400}
                    >
                      {dia.labelCurto}
                    </text>

                    {/* Total em horas abaixo */}
                    {dia.temDados && (
                      <text x={cx} y={ALTURA_MAX + 27}
                        textAnchor="middle" fontSize={8}
                        fill={isHover ? 'var(--purple-400)' : 'rgba(255,255,255,0.3)'}
                      >
                        {formatarHoras(dia.totalMin)}
                      </text>
                    )}
                  </g>
                )
              })}
            </svg>
          </div>

          {/* Legenda */}
          <div className="padroes-legenda">
            <span className="padroes-legenda-item"><span className="padroes-legenda-cor" style={{ background: '#5b21b6' }} />Noite</span>
            <span className="padroes-legenda-item"><span className="padroes-legenda-cor" style={{ background: '#a78bfa' }} />Sonecas</span>
            <span className="padroes-legenda-item"><span className="padroes-legenda-cor" style={{ background: '#4ade80', borderRadius: '50%', width: 8, height: 8 }} />Acima da meta</span>
            <span className="padroes-legenda-item"><span className="padroes-legenda-cor" style={{ background: '#f87171', borderRadius: '50%', width: 8, height: 8 }} />Abaixo</span>
          </div>
        </div>
      )}

      {!loading && diasComDados.length === 0 && (
        <div className="historico-vazio" style={{ marginTop: '1.5rem' }}>
          <Moon size={36} />
          <p>Sem dados suficientes ainda.</p>
          <p style={{ fontSize: '0.78rem' }}>Registre alguns dias de sono para ver os gráficos.</p>
        </div>
      )}
    </div>
  )
}
