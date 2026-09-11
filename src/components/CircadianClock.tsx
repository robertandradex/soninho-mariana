import { useEffect, useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import type { EventoTimeline, RegistroSono } from '../types'

interface Props {
  timeline: EventoTimeline[]
  sonoAtual: RegistroSono | null
}

// ── Geometria do relógio ───────────────────────────────────────────────────
const CX = 130, CY = 130
const R_BG    = 112   // anel de fundo (dia/noite)
const R_SLEEP = 93    // anel das sonecas previstas
const S_BG    = 18    // espessura anel de fundo
const S_SLEEP = 12    // espessura anel de sonecas
const R_DOT   = 107   // raio do ponto de hora atual

// Converte hora decimal → ângulo SVG (0h = topo, sentido horário)
function timeToAngle(h: number): number {
  return (h / 24) * 360 - 90
}

function polar(r: number, angleDeg: number) {
  const rad = angleDeg * Math.PI / 180
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) }
}

function arcPath(r: number, startH: number, endH: number): string {
  const a1 = timeToAngle(startH)
  const a2 = timeToAngle(endH)
  const p1 = polar(r, a1)
  const p2 = polar(r, a2)
  const spanH = ((endH - startH) + 24) % 24
  const large = spanH > 12 ? 1 : 0
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
}

function parseHora(s: string): number {
  const [h, m] = s.split(':').map(Number)
  return h + (m || 0) / 60
}

function horasAgora(): number {
  const n = new Date()
  return n.getHours() + n.getMinutes() / 60
}

// ── Marcadores de hora (a cada 3h: 0,3,6,9,12,15,18,21) ──────────────────
const TICKS = [
  { h: 0,  label: '0h' },
  { h: 6,  label: '6h' },
  { h: 12, label: '12h' },
  { h: 18, label: '18h' },
]

export default function CircadianClock({ timeline, sonoAtual }: Props) {
  const [agora, setAgora] = useState(horasAgora())

  useEffect(() => {
    const id = setInterval(() => setAgora(horasAgora()), 30_000)
    return () => clearInterval(id)
  }, [])

  // Sonecas previstas da timeline
  const sonecasPrevistas = useMemo(() =>
    timeline.filter((e): e is Extract<EventoTimeline, { evento: 'soneca' }> => e.evento === 'soneca'),
    [timeline]
  )

  // Ponto do horário atual
  const dotPos = polar(R_DOT, timeToAngle(agora))

  // Sono atual (se dormindo): arco do início até agora
  const sonoAtualH = sonoAtual
    ? parseHora(new Date(sonoAtual.inicio).toTimeString().slice(0, 5))
    : null

  return (
    <div className="clock-wrap">
      <svg viewBox="0 0 260 260" className="clock-svg">
        <defs>
          {/* Glow filter para o ponto atual */}
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          {/* Gradient dia */}
          <linearGradient id="dayGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0.4" />
          </linearGradient>
        </defs>

        {/* ── Anel de fundo completo (cinza escuro) */}
        <circle cx={CX} cy={CY} r={R_BG}
          fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={S_BG} />

        {/* ── Arco de NOITE (20h → 6h = 10h) */}
        <path
          d={arcPath(R_BG, 20, 6)}
          fill="none"
          stroke="#3730a3"
          strokeWidth={S_BG}
          strokeLinecap="round"
          opacity={0.65}
        />

        {/* ── Arco de DIA (6h → 20h = 14h) */}
        <path
          d={arcPath(R_BG, 6, 20)}
          fill="none"
          stroke="#fbbf24"
          strokeWidth={S_BG}
          strokeLinecap="round"
          opacity={0.45}
        />

        {/* ── Marcadores de hora */}
        {TICKS.map(({ h, label }) => {
          const pos = polar(R_BG + S_BG / 2 + 10, timeToAngle(h))
          return (
            <text key={h} x={pos.x} y={pos.y}
              textAnchor="middle" dominantBaseline="middle"
              fontSize="9" fill="rgba(255,255,255,0.3)" fontFamily="Inter, sans-serif"
            >{label}</text>
          )
        })}

        {/* ── Traços de hora (a cada 3h) */}
        {Array.from({ length: 8 }, (_, i) => i * 3).map((h) => {
          const inner = polar(R_BG - S_BG / 2 - 1, timeToAngle(h))
          const outer = polar(R_BG + S_BG / 2 + 1, timeToAngle(h))
          return (
            <line key={h} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y}
              stroke="rgba(255,255,255,0.15)" strokeWidth={1} />
          )
        })}

        {/* ── Sono atual (arco do início até agora) */}
        {sonoAtual && sonoAtualH !== null && (
          <path
            d={arcPath(R_BG, sonoAtualH, agora)}
            fill="none"
            stroke="#8b5cf6"
            strokeWidth={S_BG}
            strokeLinecap="round"
            opacity={0.85}
          />
        )}

        {/* ── Anel interno: sonecas previstas */}
        {sonecasPrevistas.map((s, i) => {
          const startH = parseHora(s.horaInicioPrevista)
          const endH   = startH + s.duracaoPrevistaMin / 60
          const isNext = i === 0
          return (
            <motion.path
              key={i}
              d={arcPath(R_SLEEP, startH, endH)}
              fill="none"
              stroke={isNext ? '#a78bfa' : '#6d28d9'}
              strokeWidth={isNext ? S_SLEEP : S_SLEEP - 2}
              strokeLinecap="round"
              opacity={isNext ? 0.9 : 0.45}
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.8, delay: i * 0.15 }}
            />
          )
        })}

        {/* ── Círculo central */}
        <circle cx={CX} cy={CY} r={74}
          fill="rgba(10,10,20,0.7)"
          stroke="rgba(139,92,246,0.2)"
          strokeWidth={1}
        />

        {/* ── Ponto do horário atual */}
        <motion.circle
          cx={dotPos.x} cy={dotPos.y} r={7}
          fill="white"
          filter="url(#glow)"
          animate={{ r: [6, 8, 6] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
        />
        {/* Linha do centro ao ponto */}
        <line x1={CX} y1={CY} x2={dotPos.x} y2={dotPos.y}
          stroke="rgba(255,255,255,0.15)" strokeWidth={1} />

        {/* ── Texto central: estado */}
        <text x={CX} y={CY - 14} textAnchor="middle"
          fontSize="28" dominantBaseline="middle">
          {sonoAtual ? '🌙' : '☀️'}
        </text>
        <text x={CX} y={CY + 12} textAnchor="middle"
          fontSize="11" fill={sonoAtual ? '#a78bfa' : '#fbbf24'}
          fontFamily="Inter, sans-serif" fontWeight="600">
          {sonoAtual ? 'Dormindo' : 'Acordada'}
        </text>
        <text x={CX} y={CY + 28} textAnchor="middle"
          fontSize="9" fill="rgba(255,255,255,0.4)"
          fontFamily="Inter, sans-serif">
          agora {String(Math.floor(agora)).padStart(2, '0')}:{String(Math.round((agora % 1) * 60)).padStart(2, '0')}
        </text>
      </svg>

      {/* Legenda */}
      <div className="clock-legenda">
        <span className="clock-leg-item">
          <span className="clock-leg-dot" style={{ background: '#fbbf24' }} />Dia
        </span>
        <span className="clock-leg-item">
          <span className="clock-leg-dot" style={{ background: '#3730a3' }} />Noite
        </span>
        <span className="clock-leg-item">
          <span className="clock-leg-dot" style={{ background: '#a78bfa' }} />Soneca prevista
        </span>
      </div>
    </div>
  )
}
