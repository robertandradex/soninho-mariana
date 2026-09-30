import { useState, useEffect, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Scale, Ruler, Plus, CheckCircle2, ChevronRight, Trash2, Pencil } from 'lucide-react'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import {
  obterTabelasReferencia,
  interpolarReferencia,
  avaliarPercentil,
  type PontoReferencia,
} from '../data/tabelaCrescimentoSBP'
import { buscarMedidas, excluirMedida, type RegistroMedida } from '../lib/medidasService'
import MedidaModal from './MedidaModal'

interface CurvaCrescimentoProps {
  onAdicionarMedida?: () => void
}

function calcularIdadeMeses(dataMedicao: string, dataNasc?: string | null): number {
  if (!dataMedicao || !dataNasc) return 0
  const dMed = new Date(dataMedicao).getTime()
  const dNasc = new Date(dataNasc).getTime()
  if (isNaN(dMed) || isNaN(dNasc)) return 0
  const diffDias = (dMed - dNasc) / (1000 * 60 * 60 * 24)
  if (diffDias <= 0) return 0
  const val = Number((diffDias / 30.4375).toFixed(2))
  return isNaN(val) ? 0 : val
}

function formatarIdadeExtenso(meses: number): string {
  if (typeof meses !== 'number' || isNaN(meses) || meses <= 0) return 'Ao nascer'
  const totalDias = Math.round(meses * 30.4375)
  if (totalDias < 30) return `${totalDias} dias`
  const m = Math.floor(meses)
  const d = Math.round((meses - m) * 30.4375)
  if (d === 0) return `${m} ${m === 1 ? 'mês' : 'meses'}`
  return `${m} ${m === 1 ? 'mês' : 'meses'} e ${d}d`
}

function extrairData(dataStr?: string | null) {
  if (!dataStr) return { dia: '--', mes: '--' }
  const limpo = dataStr.includes('T') ? dataStr.split('T')[0] : dataStr
  if (limpo.includes('-')) {
    const p = limpo.split('-')
    return { dia: p[2] || '--', mes: p[1] || '--' }
  }
  if (limpo.includes('/')) {
    const p = limpo.split('/')
    return { dia: p[0] || '--', mes: p[1] || '--' }
  }
  return { dia: '--', mes: '--' }
}

export default function CurvaCrescimento({ onAdicionarMedida }: CurvaCrescimentoProps) {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()

  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['medidas'],
    userId: user?.id,
    onChange: () => {
      carregar()
    },
  })
  const [tipoGrafico, setTipoGrafico] = useState<'peso' | 'altura'>('peso')
  const [medidas, setMedidas] = useState<RegistroMedida[]>([])
  const [, setLoading] = useState(true)
  const [medidaSelecionada, setMedidaSelecionada] = useState<RegistroMedida | null>(null)
  const [modalAberto, setModalAberto] = useState(false)
  const [medidaParaEditar, setMedidaParaEditar] = useState<RegistroMedida | null>(null)

  const genero = bebeAtivo?.genero || 'menina'
  const { tabelaPeso, tabelaAltura, labelGenero } = useMemo(
    () => obterTabelasReferencia(genero),
    [genero]
  )

  const tabelaAtual = tipoGrafico === 'peso' ? tabelaPeso : tabelaAltura

  const carregar = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    try {
      const dados = await buscarMedidas(bebeAtivo.id, bebeAtivo)
      setMedidas(dados)
      if (dados.length > 0) {
        setMedidaSelecionada(dados[dados.length - 1])
      }
    } catch (err) {
      console.error('Erro ao buscar medidas:', err)
    } finally {
      setLoading(false)
    }
  }, [bebeAtivo])

  useEffect(() => {
    carregar()
  }, [carregar])

  // Medições com valores válidos para o gráfico atual
  const medidasValidas = useMemo(() => {
    if (!bebeAtivo) return []
    return medidas
      .filter((m) => {
        const val = tipoGrafico === 'peso' ? m.peso_kg : m.altura_cm
        return val !== null && val !== undefined && !isNaN(Number(val)) && Number(val) > 0
      })
      .map((m) => {
        const idadeMeses = calcularIdadeMeses(m.data, bebeAtivo.data_nascimento)
        const valor = Number(tipoGrafico === 'peso' ? m.peso_kg! : m.altura_cm!)
        const ref = interpolarReferencia(tabelaAtual, idadeMeses)
        const avaliacao = avaliarPercentil(valor, ref, tipoGrafico)
        return {
          ...m,
          idadeMeses,
          valor,
          avaliacao,
        }
      })
      .sort((a, b) => a.idadeMeses - b.idadeMeses)
  }, [medidas, tipoGrafico, bebeAtivo, tabelaAtual])

  const ultimaMedidaValida = medidasValidas[medidasValidas.length - 1]

  // Configuração SVG das Curvas SBP/OMS
  const width = 360
  const height = 240
  const padLeft = 42
  const padRight = 20
  const padTop = 20
  const padBottom = 34

  const minX = 0
  const maxX = 12
  const minY = tipoGrafico === 'peso' ? 2.0 : 44.0
  const maxY = tipoGrafico === 'peso' ? 12.5 : 82.0

  const getX = (mes: number) => {
    const safeMes = typeof mes === 'number' && !isNaN(mes) ? mes : 0
    const clamped = Math.max(minX, Math.min(maxX, safeMes))
    return padLeft + ((clamped - minX) / (maxX - minX)) * (width - padLeft - padRight)
  }

  const getY = (val: number) => {
    const safeVal = typeof val === 'number' && !isNaN(val) ? val : minY
    const clamped = Math.max(minY, Math.min(maxY, safeVal))
    return height - padBottom - ((clamped - minY) / (maxY - minY)) * (height - padTop - padBottom)
  }

  // Gera path SVG suave para cada percentil da SBP
  const gerarLinhaSvg = (chave: keyof PontoReferencia) => {
    if (!tabelaAtual || tabelaAtual.length === 0) return ''
    return tabelaAtual
      .map((pt, i) => {
        const x = getX(pt.mes)
        const y = getY(pt[chave])
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join(' ')
  }

  // Área sombreada entre p15 e p85 (faixa ideal SBP)
  const pathFaixaIdeal = useMemo(() => {
    if (!tabelaAtual || tabelaAtual.length === 0) return ''
    const ida = tabelaAtual.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(pt.mes).toFixed(1)} ${getY(pt.p85).toFixed(1)}`).join(' ')
    const volta = [...tabelaAtual].reverse().map((pt) => `L ${getX(pt.mes).toFixed(1)} ${getY(pt.p15).toFixed(1)}`).join(' ')
    return `${ida} ${volta} Z`
  }, [tabelaAtual, tipoGrafico])

  const handleExcluir = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!bebeAtivo) return
    if (confirm('Deseja excluir esta medição?')) {
      await excluirMedida(id, bebeAtivo.id)
      carregar()
    }
  }

  return (
    <div className="curva-container">
      {/* 1. Header com badge de referência e Tabs Peso/Comprimento */}
      <div className="curva-header">
        <div>
          <div className="curva-badge-sbp">
            <span className="curva-badge-dot" />
            Curva SBP / OMS • {labelGenero} (0 a 12m)
          </div>
          <h3 className="curva-titulo">Evolução do Crescimento</h3>
        </div>

        <button
          id="btn-adicionar-medida"
          className="curva-btn-add"
          onClick={() => {
            setMedidaParaEditar(null)
            setModalAberto(true)
            if (onAdicionarMedida) onAdicionarMedida()
          }}
        >
          <Plus size={16} /> Nova Medida
        </button>
      </div>

      {/* Tabs Peso / Comprimento */}
      <div className="curva-tab-bar">
        <button
          className={`curva-tab ${tipoGrafico === 'peso' ? 'curva-tab-ativo' : ''}`}
          onClick={() => setTipoGrafico('peso')}
        >
          <Scale size={16} />
          <span>Peso (kg)</span>
        </button>
        <button
          className={`curva-tab ${tipoGrafico === 'altura' ? 'curva-tab-ativo' : ''}`}
          onClick={() => setTipoGrafico('altura')}
        >
          <Ruler size={16} />
          <span>Comprimento (cm)</span>
        </button>
      </div>

      {/* 2. Card de Diagnóstico Pediátrico da Última Medição */}
      {ultimaMedidaValida && (
        <motion.div
          className="curva-status-card"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="curva-status-top">
            <div className="curva-status-val-wrap">
              <span className="curva-status-val">
                {tipoGrafico === 'peso'
                  ? `${ultimaMedidaValida.valor.toFixed(2)} kg`
                  : `${ultimaMedidaValida.valor.toFixed(1)} cm`}
              </span>
              <span className="curva-status-idade">
                {formatarIdadeExtenso(ultimaMedidaValida.idadeMeses)}
              </span>
            </div>

            <div className="curva-percentil-badge">
              <span>Percentil ~{ultimaMedidaValida.avaliacao.percentilAprox}</span>
            </div>
          </div>

          <div className="curva-status-desc">
            <CheckCircle2 size={16} className="curva-desc-icon" />
            <p>{ultimaMedidaValida.avaliacao.mensagem}</p>
          </div>
        </motion.div>
      )}

      {/* 3. Gráfico Interativo SVG */}
      <div className="curva-grafico-card">
        <div className="curva-grafico-legendas">
          <span className="legend-item"><span className="legend-dot dot-ideal" /> Faixa p15-p85 (Ideal)</span>
          <span className="legend-item"><span className="legend-line line-p50" /> p50 (Mediana)</span>
          <span className="legend-item"><span className="legend-dot dot-bebe" /> Medidas {bebeAtivo?.nome || 'do bebê'}</span>
        </div>

        <div className="curva-svg-wrap">
          <svg viewBox={`0 0 ${width} ${height}`} className="curva-svg">
            {/* Grid horizontal de linhas */}
            {[0, 0.25, 0.5, 0.75, 1].map((p, i) => {
              const val = minY + p * (maxY - minY)
              const y = getY(val)
              return (
                <g key={i}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="rgba(255,255,255,0.07)"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 4}
                    fill="rgba(255,255,255,0.4)"
                    fontSize="9"
                    textAnchor="end"
                  >
                    {tipoGrafico === 'peso' ? val.toFixed(1) : Math.round(val)}
                  </text>
                </g>
              )
            })}

            {/* Grid vertical de meses */}
            {[0, 2, 4, 6, 8, 10, 12].map((mes) => {
              const x = getX(mes)
              return (
                <g key={mes}>
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={height - padBottom}
                    stroke="rgba(255,255,255,0.05)"
                  />
                  <text
                    x={x}
                    y={height - padBottom + 16}
                    fill="rgba(255,255,255,0.45)"
                    fontSize="9.5"
                    textAnchor="middle"
                  >
                    {mes === 0 ? '0m' : `${mes}m`}
                  </text>
                </g>
              )
            })}

            {/* Faixa sombreada ideal (p15 a p85) */}
            <path d={pathFaixaIdeal} fill="rgba(52, 211, 153, 0.12)" />

            {/* Linhas percentis SBP */}
            <path d={gerarLinhaSvg('p3')} fill="none" stroke="rgba(239, 68, 68, 0.35)" strokeWidth="1" strokeDasharray="2 2" />
            <path d={gerarLinhaSvg('p15')} fill="none" stroke="rgba(52, 211, 153, 0.35)" strokeWidth="1" />
            <path d={gerarLinhaSvg('p50')} fill="none" stroke="rgba(52, 211, 153, 0.85)" strokeWidth="2" strokeDasharray="4 3" />
            <path d={gerarLinhaSvg('p85')} fill="none" stroke="rgba(52, 211, 153, 0.35)" strokeWidth="1" />
            <path d={gerarLinhaSvg('p97')} fill="none" stroke="rgba(239, 68, 68, 0.35)" strokeWidth="1" strokeDasharray="2 2" />

            {/* Linha dos pontos medidos do bebê */}
            {medidasValidas.length > 1 && (
              <path
                d={medidasValidas
                  .map((m, i) => `${i === 0 ? 'M' : 'L'} ${getX(m.idadeMeses).toFixed(1)} ${getY(m.valor).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke="#60a5fa"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Pontos medidos do bebê */}
            {medidasValidas.map((m) => {
              const cx = getX(m.idadeMeses)
              const cy = getY(m.valor)
              const selecionado = medidaSelecionada?.id === m.id
              return (
                <g key={m.id} onClick={() => setMedidaSelecionada(m)} style={{ cursor: 'pointer' }}>
                  {selecionado && (
                    <circle cx={cx} cy={cy} r="10" fill="rgba(96, 165, 250, 0.25)" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={selecionado ? 6 : 4.5}
                    fill="#38bdf8"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                </g>
              )
            })}
          </svg>
        </div>

        {/* Detalhe do Ponto Selecionado */}
        {medidaSelecionada && (
          <div className="curva-ponto-detalhe">
            <div className="ponto-info">
              <span className="ponto-data">📅 {medidaSelecionada.data} ({formatarIdadeExtenso(calcularIdadeMeses(medidaSelecionada.data, bebeAtivo?.data_nascimento || ''))})</span>
              <span className="ponto-val">
                {medidaSelecionada.peso_kg ? `Peso: ${medidaSelecionada.peso_kg} kg` : ''}
                {medidaSelecionada.peso_kg && medidaSelecionada.altura_cm ? ' • ' : ''}
                {medidaSelecionada.altura_cm ? `Alt: ${medidaSelecionada.altura_cm} cm` : ''}
              </span>
              {medidaSelecionada.observacao && (
                <span className="ponto-obs">💬 {medidaSelecionada.observacao}</span>
              )}
            </div>
            <button
              className="ponto-btn-edit"
              onClick={() => {
                setMedidaParaEditar(medidaSelecionada)
                setModalAberto(true)
              }}
            >
              Editar
            </button>
          </div>
        )}
      </div>

      {/* 4. Lista do Histórico de Medições */}
      <div className="curva-historico-secao">
        <h4 className="curva-historico-titulo">Histórico de Medições</h4>
        {medidas.length === 0 ? (
          <div className="historico-vazio">
            <Scale size={32} />
            <p>Nenhuma medição registrada ainda.</p>
          </div>
        ) : (
          <div className="curva-medidas-lista">
            {medidas
              .slice()
              .reverse()
              .map((m) => {
                const idade = calcularIdadeMeses(m.data, bebeAtivo?.data_nascimento || '')
                return (
                  <div
                    key={m.id}
                    className="curva-medida-item"
                    onClick={() => {
                      setMedidaSelecionada(m)
                      setMedidaParaEditar(m)
                      setModalAberto(true)
                    }}
                    title="Clique para editar este registro"
                  >
                    <div className="medida-item-left">
                      <div className="medida-item-data-box">
                        <span className="medida-item-dia">{extrairData(m.data).dia}</span>
                        <span className="medida-item-mes">{extrairData(m.data).mes}</span>
                      </div>
                      <div className="medida-item-dados">
                        <span className="medida-item-idade">{formatarIdadeExtenso(idade)}</span>
                        <div className="medida-item-valores">
                          {m.peso_kg && (
                            <span className="chip-medida">⚖️ {m.peso_kg} kg</span>
                          )}
                          {m.altura_cm && (
                            <span className="chip-medida">📏 {m.altura_cm} cm</span>
                          )}
                          {m.perimetro_cefalico_cm && (
                            <span className="chip-medida">🧠 {m.perimetro_cefalico_cm} cm</span>
                          )}
                        </div>
                        {m.observacao && (
                          <span className="medida-item-nota">{m.observacao}</span>
                        )}
                      </div>
                    </div>

                    <div className="medida-item-acoes">
                      <button
                        className="btn-edit-medida"
                        onClick={(e) => {
                          e.stopPropagation()
                          setMedidaParaEditar(m)
                          setModalAberto(true)
                        }}
                        title="Editar esta medição"
                      >
                        <Pencil size={13} />
                        <span>Editar</span>
                      </button>
                      <button
                        className="btn-trash-medida"
                        onClick={(e) => handleExcluir(m.id, e)}
                        title="Excluir medição"
                      >
                        <Trash2 size={15} />
                      </button>
                      <ChevronRight size={16} className="medida-arrow" />
                    </div>
                  </div>
                )
              })}
          </div>
        )}
      </div>

      {/* Modal de Registro/Edição */}
      <AnimatePresence>
        {modalAberto && (
          <MedidaModal
            onFechar={() => setModalAberto(false)}
            onSalvo={() => {
              setModalAberto(false)
              carregar()
            }}
            medidaEdicao={medidaParaEditar}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
